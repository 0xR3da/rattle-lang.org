export type TrustStatus = 'verified' | 'trusted' | 'caveat' | 'bug';

export interface WalkthroughLine {
  num: number;
  text: string;
}

export interface WalkthroughStep {
  id: string;
  label: string;
  highlightLines: number[];
  status: TrustStatus;
  statusLabel: string;
  whatItDoes: string;
  provedVsTrusted: string;
  takeaway: string;
}

export interface Walkthrough {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  sourceLabel: string;
  sourceUrl: string;
  filename: string;
  lines: WalkthroughLine[];
  steps: WalkthroughStep[];
  footerNote: string;
}

export const WALKTHROUGHS: Walkthrough[] = [
  {
    id: 'vec-at',
    badge: 'Walkthrough 01 · Memory Safety & Contracts',
    title: 'Vec::at — Removing bounds checks with a proof',
    subtitle:
      'How a Rust-like unsafe pointer read becomes provably safe by asking callers to prove the index is in bounds before calling.',
    sourceLabel: 'anthropics/rattle README & vec/src/lib.rt',
    sourceUrl: 'https://github.com/anthropics/rattle/blob/main/rattle/tests/programs/vec/vec/src/lib.rt',
    filename: 'rattle/tests/programs/vec/vec/src/lib.rt',
    lines: [
      { num: 1, text: '#[total]' },
      { num: 2, text: 'pub fn at(&self, index: usize) -> &T' },
      { num: 3, text: '    requires { index < length self.now }' },
      { num: 4, text: '    ensures { specs.IsAt self.now index result.now }' },
      { num: 5, text: '{' },
      { num: 6, text: '    unsafe { &*self.buffer.as_ptr().add(index) }' },
      { num: 7, text: '}' },
    ],
    steps: [
      {
        id: 'total',
        label: '1. #[total]',
        highlightLines: [1],
        status: 'verified',
        statusLabel: 'Proved at MIR level',
        whatItDoes:
          'Promises that `at` always finishes and never panics or loops forever (assuming no blocking I/O and enough runtime memory).',
        provedVsTrusted:
          'Checked by AnTT over MIR (the compiler’s mid-level intermediate representation). One caveat: the backend proof still allows a stack overflow at any call site, so totality does not prevent running out of stack or heap.',
        takeaway: 'In Rattle, termination is a real compiler-checked promise, not just a doc comment.',
      },
      {
        id: 'requires',
        label: '2. requires { ... }',
        highlightLines: [3],
        status: 'verified',
        statusLabel: 'Caller obligation',
        whatItDoes:
          'Precondition written in AnTT. `self.now` means the logical value of `self` at this moment. Every caller must prove `index < length self.now` at compile time, so the binary needs no runtime bounds check.',
        provedVsTrusted:
          'AnTT checks that every caller supplies a valid proof. However, parsing the contract text from `.rt` source into MIR is still part of the trusted frontend.',
        takeaway: 'Preconditions turn defensive runtime branches into compile-time obligations.',
      },
      {
        id: 'ensures',
        label: '3. ensures { ... }',
        highlightLines: [4],
        status: 'trusted',
        statusLabel: 'Spec needs review',
        whatItDoes:
          'Postcondition promising that the returned reference’s logical value (`result.now`) is the element at `index`, as defined by the helper predicate `specs.IsAt`.',
        provedVsTrusted:
          'AnTT automatically verifies that the function body satisfies `ensures`. You still need to read `specs.IsAt` yourself, though — if a spec says the wrong thing, the proof only confirms the wrong behavior.',
        takeaway: 'You can skip reading `proofs/`, but always read `specs/` and function contracts.',
      },
      {
        id: 'unsafe',
        label: '4. unsafe pointer read',
        highlightLines: [6],
        status: 'verified',
        statusLabel: 'Verified unsafe',
        whatItDoes:
          'Does raw pointer math directly into `self.buffer` with zero bounds-check branch in the compiled x86-64 machine code.',
        provedVsTrusted:
          'Unlike standard Rust (where `unsafe` trusts the programmer), Rattle verifies `unsafe` blocks against MIR semantics and allocator contracts, and the verified backend carries that guarantee down to x86-64 bytes.',
        takeaway: 'When no foreign C code is linked, verified `unsafe` has the same UB-freedom guarantee as safe code (within the trusted computing base).',
      },
    ],
    footerNote:
      'Heads up: running `rattle build --unproved` skips AnTT completely, removing all guarantees even for safe code.',
  },
  {
    id: 'zlib-blocks',
    badge: 'Walkthrough 02 · Performance & Verified Assembly',
    title: 'zlib Blocks::repeat — Fast heuristics, verified output',
    subtitle:
      'How Rattle lets you swap in faster algorithms — even hand-written inline AVX-512 assembly — without touching any proofs above the contract boundary.',
    sourceLabel: 'anthropics/rattle/rattle/examples/zlib/README.md',
    sourceUrl: 'https://github.com/anthropics/rattle/blob/main/rattle/examples/zlib/README.md',
    filename: 'rattle/examples/zlib/blocks/src/lib.rt',
    lines: [
      { num: 1, text: 'pub fn repeat(&mut self, distance: usize, len: usize)' },
      { num: 2, text: '    requires room { 0 < self.old.room }' },
      { num: 3, text: '    requires next { specs.IsMatch self.old.input self.old.at distance len }' },
      { num: 4, text: '    ensures kept { specs.Keeps self.old self.new }' },
      { num: 5, text: '    ensures moves { (self.new.at ≡ self.old.at + len) × (self.new.room + 1 ≡ self.old.room) }' },
      { num: 6, text: '' },
      { num: 7, text: '// Callers see only the contract boundary:' },
      { num: 8, text: 'deflate::deflate(data, level, Kernels::Avx512, out)' },
    ],
    steps: [
      {
        id: 'heuristic-boundary',
        label: '1. Named requires',
        highlightLines: [2, 3],
        status: 'verified',
        statusLabel: 'Decouples heuristics',
        whatItDoes:
          'Before emitting a back-reference token, any compression heuristic must prove two things: there is buffer space left (`self.old.room > 0`), and `(distance, len)` actually matches the upcoming input bytes.',
        provedVsTrusted:
          'A weak heuristic might produce a bigger compressed file, but AnTT guarantees it can never emit invalid data that fails to decompress.',
        takeaway: 'You don’t need to verify every optimization heuristic — just the invariant that keeps output valid.',
      },
      {
        id: 'state-ensures',
        label: '2. Postconditions (≡, ×)',
        highlightLines: [4, 5],
        status: 'verified',
        statusLabel: 'AnTT contract syntax',
        whatItDoes:
          'For `&mut self`, `self.old` is the state on entry and `self.new` is the state on return. AnTT writes equality as `≡` and logical AND as `×` (a pair/product type). This guarantees earlier output stays intact, `at` advances by `len`, and `room` drops by 1.',
        provedVsTrusted:
          'Checked inside AnTT’s kernel against the MIR program logic.',
        takeaway: 'Once you read `old`/`new` and `≡`/`×`, Rattle contracts feel very close to everyday Rust specs.',
      },
      {
        id: 'avx512-swap',
        label: '3. Inline AVX-512 swap',
        highlightLines: [7, 8],
        status: 'caveat',
        statusLabel: 'Preliminary benchmark',
        whatItDoes:
          'Switching between `Kernels::None` and `Kernels::Avx512` (or between the three zlib variants in `BUILD.bazel`) changes zero proofs above this contract.',
        provedVsTrusted:
          'The inline x86-64 assembly is verified against the repo’s x86-64 model. Benchmark context: the "~1.5x faster than libdeflate" number is specifically for decompression on Anthropic’s preliminary Silesia/Canterbury test run.',
        takeaway: 'Strong contract boundaries make aggressive low-level optimization much easier to trust.',
      },
    ],
    footerNote:
      'Keep in mind: the x86-64 model is tested against real Intel/AMD CPUs, not mathematically proved equal to physical silicon.',
  },
  {
    id: 'parser-bugs',
    badge: 'Walkthrough 03 · Spec vs. Intent Case Study',
    title: 'Three bugs in the verified parser (modulovalue)',
    subtitle:
      'A practical lesson from day 1: proving a parser matches its formal grammar still can’t catch cases where the grammar itself wasn’t what the authors meant.',
    sourceLabel: 'modulovalue.com/blog/bugs-in-a-verified-parser/',
    sourceUrl: 'https://modulovalue.com/blog/bugs-in-a-verified-parser/',
    filename: 'minimal-repros/parser_bugs.rt',
    lines: [
      { num: 1, text: '// Bug 1: #[allow(...)] rejected before char/string/byte literal' },
      { num: 2, text: 'match c {' },
      { num: 3, text: '    #[allow(unreachable_patterns)]' },
      { num: 4, text: "    'a' => 1,   // falsely rejected (1 => 1 is accepted)" },
      { num: 5, text: '    _ => 0,' },
      { num: 6, text: '}' },
      { num: 7, text: '' },
      { num: 8, text: '// Bug 2: contract keyword `spec` breaks trait bound list' },
      { num: 9, text: 'trait Shown: spec {}           // rejected' },
      { num: 10, text: 'trait Shown: spec + Sized {}   // accepted' },
      { num: 11, text: '' },
      { num: 12, text: "// Bug 3: target clause `for \"...\"` misread as `for<'a>` bound" },
      { num: 13, text: 'fn f() -> impl Copy for "x86-64-v3" { .. } { 1 } // rejected' },
      { num: 14, text: 'fn f() -> impl Copy ensures { .. } { 1 }         // accepted' },
    ],
    steps: [
      {
        id: 'bug1',
        label: 'Bug 1: Attribute + literal',
        highlightLines: [2, 3, 4, 5, 6],
        status: 'bug',
        statusLabel: 'Grammar edge case',
        whatItDoes:
          'Rattle accepts attributes like `#[allow(unreachable_patterns)]` before match arms and ignores them. However, its token check accidentally inspects the token right *after* `]` and rejects string, char, or byte literals.',
        provedVsTrusted:
          'Independently reproduced by HN readers who built the compiler locally (`error: expected a pattern`). Changing `\'a\'` to `1` compiles fine.',
        takeaway: 'The parser faithfully matched its grammar spec — the spec itself had an unintended restriction.',
      },
      {
        id: 'bug2',
        label: 'Bug 2: `spec` trait name',
        highlightLines: [9, 10],
        status: 'bug',
        statusLabel: 'Keyword ambiguity',
        whatItDoes:
          'Contract starters (`always`, `canceled`, `panics_only_if`, `spec`, `total_if`) are contextual keywords. After a bound list, the parser stops when it sees one followed by `{` — even in a `trait` declaration where contracts aren’t allowed.',
        provedVsTrusted:
          'Adding `+ Sized` avoids the stop condition and compiles (`error: expected \'{\'` without it).',
        takeaway: 'Small interactions between contextual keywords and identifiers are hard to spot in formal grammars too.',
      },
      {
        id: 'bug3',
        label: 'Bug 3: `for "..."` clause',
        highlightLines: [13, 14],
        status: 'bug',
        statusLabel: 'Lookahead bug',
        whatItDoes:
          'Higher-ranked trait bounds (`for<\'a> Fn(&\'a u8)`) and target-specific contracts (`for "x86-64-v3" { .. }`) both start with `for`. After `impl Copy`, the parser assumes `for` starts another bound instead of checking for `<`.',
        provedVsTrusted:
          'Also note from `THREAT_MODEL.md`: lowering surface `.rt` code to MIR has no formal semantics yet, so the frontend is explicitly part of the trusted base.',
        takeaway: 'Formal verification proves code matches its spec. Careful human review and testing are still what catch spec mistakes.',
      },
    ],
    footerNote:
      'All three minimal examples and their passing controls come from Modestas Valauskas’s Dec 2026 write-up.',
  },
];
