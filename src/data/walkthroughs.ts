export type TrustStatus = 'verified' | 'trusted' | 'caveat' | 'bug';

export interface WalkthroughLine {
  num: number;
  text: string;
}

export interface SymbolLegendItem {
  symbol: string;
  meaning: string;
}

export interface RustComparison {
  filename: string;
  summary: string;
  lines: WalkthroughLine[];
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
  symbolLegend?: SymbolLegendItem[];
  rustComparison?: RustComparison;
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
    symbolLegend: [
      { symbol: '#[total]', meaning: 'always finishes, never panics' },
      { symbol: 'self.now', meaning: 'logical value of self right now' },
      { symbol: 'requires', meaning: 'caller must prove before calling' },
      { symbol: 'ensures', meaning: 'function guarantees on return' },
    ],
    rustComparison: {
      filename: 'Equivalent in plain Rust (stdlib)',
      summary:
        'In plain Rust you must choose between a runtime bounds check (&self[index], which panics on OOB) or get_unchecked(index), where `unsafe` trusts the caller with zero compiler verification.',
      lines: [
        { num: 1, text: '// Option A: Safe Rust — keeps a runtime branch & panic path' },
        { num: 2, text: 'pub fn at(&self, index: usize) -> &T {' },
        { num: 3, text: '    &self[index]  // emits cmp + conditional jump to panic' },
        { num: 4, text: '}' },
        { num: 5, text: '' },
        { num: 6, text: '// Option B: Unsafe Rust — fast, but caller bugs cause UB' },
        { num: 7, text: 'pub unsafe fn at_unchecked(&self, index: usize) -> &T {' },
        { num: 8, text: '    &*self.as_ptr().add(index)  // compiler trusts programmer' },
        { num: 9, text: '}' },
      ],
    },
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
          'Promises [[totality|totality]]: `at` always finishes and never panics or loops forever (assuming no blocking I/O and enough runtime memory).',
        provedVsTrusted:
          'Checked by AnTT over [[mir|MIR]] (the compiler’s mid-level intermediate representation). One caveat: the backend proof still allows a stack overflow at any call site, so totality does not prevent running out of stack or heap.',
        takeaway: 'In Rattle, termination is a real compiler-checked promise, not just a doc comment.',
      },
      {
        id: 'requires',
        label: '2. requires { ... }',
        highlightLines: [3],
        status: 'verified',
        statusLabel: 'Caller obligation',
        whatItDoes:
          'A compile-time precondition written in AnTT. `self.now` means the logical value of `self` at this moment. Every caller must prove `index < length self.now` before calling, so the binary needs no runtime bounds check.',
        provedVsTrusted:
          'AnTT checks that every caller supplies a valid proof. However, parsing the contract text from `.rt` source into [[mir|MIR]] is still part of the trusted frontend.',
        takeaway: 'Preconditions turn defensive runtime branches into compile-time obligations.',
      },
      {
        id: 'ensures',
        label: '3. ensures { ... }',
        highlightLines: [4],
        status: 'trusted',
        statusLabel: 'Spec needs review',
        whatItDoes:
          'A postcondition promising that the returned reference’s logical value (`result.now`) is the element at `index`, as defined by the helper predicate `specs.IsAt`.',
        provedVsTrusted:
          'AnTT automatically verifies that the function body satisfies `ensures`. You still need to read `specs.IsAt` yourself, though — if a [[spec-vs-proof|spec]] says the wrong thing, the proof only confirms the wrong behavior.',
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
          'Unlike standard Rust (where `unsafe` trusts the programmer), Rattle verifies `unsafe` blocks against [[mir|MIR]] semantics and allocator contracts, and the verified backend carries that guarantee down to x86-64 bytes.',
        takeaway: 'When no foreign C code is linked, verified `unsafe` has the same UB-freedom guarantee as safe code (within the [[tcb|TCB]]).',
      },
      {
        id: 'what-breaks',
        label: '5. What breaks if caller forgets?',
        highlightLines: [3, 6],
        status: 'bug',
        statusLabel: 'Compile-time rejection',
        whatItDoes:
          'If a caller writes `v.at(i)` without proving `i < length v.now` (for example, forgetting an `if i < v.len()` check or loop invariant), the build fails in AnTT — it never compiles into an out-of-bounds read or runtime panic.',
        provedVsTrusted:
          'This only holds for verified builds. Passing `rattle build --unproved` disables AnTT completely, turning the same missing check into silent undefined behavior.',
        takeaway: 'Think of `requires` like a type error for invariants: callers can’t accidentally skip the check.',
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
    symbolLegend: [
      { symbol: 'self.old / self.new', meaning: 'state on function entry / exit' },
      { symbol: '≡', meaning: 'equals (like ==)' },
      { symbol: '×', meaning: 'logical AND (like &&)' },
    ],
    rustComparison: {
      filename: 'Equivalent in plain Rust / C (e.g. libdeflate)',
      summary:
        'In C or Rust, adding hand-written AVX-512 compression kernels means auditing pointer math by hand and relying on fuzzing to catch rare corrupt-output bugs.',
      lines: [
        { num: 1, text: 'pub fn repeat(&mut self, distance: usize, len: usize) {' },
        { num: 2, text: '    // Debug-only check; erased in release builds' },
        { num: 3, text: '    debug_assert!(self.room > 0);' },
        { num: 4, text: '    // No compile-time guarantee that (distance, len) actually' },
        { num: 5, text: '    // matches the input bytes — a heuristic bug emits corrupt gzip' },
        { num: 6, text: '    self.emit_backref_unchecked(distance, len);' },
        { num: 7, text: '}' },
      ],
    },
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
          'Before emitting a back-reference token, any compression heuristic must prove two things: there is buffer space left (`self.old.room > 0`), and `(distance, len)` actually matches the upcoming input bytes. This [[gatekeeper-pattern|gatekeeper pattern]] keeps zlib’s proof overhead down to ~1.8× lines of proof per line of code (vs. ~16× in `unsafe` `Vec`).',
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
          'Checked inside AnTT’s kernel against the [[mir|MIR]] program logic.',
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
          'The inline x86-64 assembly is verified against the repo’s x86-64 model. Benchmark context: the “~1.5× faster than `libdeflate`” number is specifically for whole-file decompression on Anthropic’s preliminary Silesia/Canterbury test run (fresh 4 KB inputs drop to ~0.2–0.36×, and there is no streaming API yet).',
        takeaway: 'Strong contract boundaries make aggressive low-level optimization much easier to trust.',
      },
      {
        id: 'zlib-breaks',
        label: '4. What breaks if a heuristic lies?',
        highlightLines: [2, 3, 8],
        status: 'bug',
        statusLabel: 'Caught before emit',
        whatItDoes:
          'Suppose a hash-table heuristic has an off-by-one bug and proposes a `distance` or `len` that doesn’t actually match the input bytes. To call `repeat()`, the caller must supply proof of `specs.IsMatch` — so the buggy heuristic fails verification before it can ever emit corrupt compressed output.',
        provedVsTrusted:
          'The proof guarantees round-trip validity (decompressing yields the original bytes). It does *not* prove compression ratio or speed — those still rely on benchmarks.',
        takeaway: 'You can aggressively tune heuristics (or let an AI agent rewrite them) while the gatekeeper contract prevents silent data corruption.',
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
      'A practical lesson from Dec 18, 2026: proving a parser matches its formal grammar still can’t catch cases where the grammar itself wasn’t what the authors meant.',
    sourceLabel: 'modulovalue.com/blog/bugs-in-a-verified-parser/',
    sourceUrl: 'https://modulovalue.com/blog/bugs-in-a-verified-parser/',
    filename: 'minimal-repros/parser_bugs.rt',
    symbolLegend: [
      { symbol: 'spec', meaning: 'contextual keyword for contracts' },
      { symbol: 'for "x86-64-v3"', meaning: 'CPU-target-specific contract clause' },
      { symbol: "for<'a>", meaning: 'Rust higher-ranked lifetime bound' },
    ],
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
      { num: 12, text: '// Bug 3: target clause `for "..."` misread as `for<\'a>` bound' },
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
        takeaway: 'The parser faithfully matched its grammar [[spec-vs-proof|spec]] — the spec itself had an unintended restriction.',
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
          '[[higher-ranked-trait-bounds|Higher-ranked trait bounds]] (`for<\'a> Fn(&\'a u8)`) and target-specific contracts (`for "x86-64-v3" { .. }`) both start with `for`. After `impl Copy`, the parser assumes `for` starts another bound instead of checking for `<`.',
        provedVsTrusted:
          'Also note from `THREAT_MODEL.md`: lowering surface `.rt` code to [[mir|MIR]] has no formal semantics yet, so the frontend is explicitly part of the [[tcb|trusted base]].',
        takeaway: 'Formal verification proves code matches its spec. Careful human review and testing are still what catch spec mistakes.',
      },
    ],
    footerNote:
      'All three minimal examples and their passing controls come from Modestas Valauskas’s Dec 2026 write-up.',
  },
  {
    id: 'rattlesnake-sbpf',
    badge: 'Walkthrough 04 · Community Verified VM & Spec Testing',
    title: 'rattlesnake — Proving a Solana sBPF interpreter against its spec',
    subtitle:
      'A Dec 19, 2026 community project showing the complete verification workflow: prove the Rattle implementation equals a formal spec, then differentially fuzz the spec against production software.',
    sourceLabel: 'github.com/BastianMIllan/rattlesnake',
    sourceUrl: 'https://github.com/BastianMIllan/rattlesnake',
    filename: 'rattlesnake/src/lib.rt (entry contract)',
    symbolLegend: [
      { symbol: '#[total]', meaning: 'terminates for every program & budget' },
      { symbol: '≡', meaning: 'exact behavioral equivalence' },
      { symbol: 'sBPF', meaning: 'Solana bytecode VM (eBPF derivative)' },
    ],
    lines: [
      { num: 1, text: '#[total]' },
      { num: 2, text: 'pub fn run_v3(prog, text, funcs, sys, budget, entry, regs, mem)' },
      { num: 3, text: '    ensures { result ≡ sbpf.run v3 prog text funcs sys budget entry regs mem }' },
      { num: 4, text: '{' },
      { num: 5, text: '    // Verified sBPF v0/v3 interpreter, ELF loader, verifier, metering & 11 syscalls' },
      { num: 6, text: '    // Differential check: 16.5M+ bug-hunt runs vs. Agave 4.3.2 -> 0 differences' },
      { num: 7, text: '}' },
    ],
    steps: [
      {
        id: 'sbpf-total',
        label: '1. Total VM execution',
        highlightLines: [1, 2],
        status: 'verified',
        statusLabel: 'No panics / UB',
        whatItDoes:
          'Marks the [[sbpf|sBPF]] interpreter entry point [[totality|total]]: for every input program, memory layout, and compute budget, execution must terminate cleanly without panicking or triggering undefined behavior.',
        provedVsTrusted:
          'Checked by AnTT over [[mir|MIR]] and lowered through Rattle’s verified x86-64 backend. As with all Rattle programs, Rattle’s research-preview [[tcb|TCB]] (frontend, fast kernel, stack-overflow caveat) still applies.',
        takeaway: 'Metered VM interpreters are a natural fit for #[total] because compute budgets bound loops statically.',
      },
      {
        id: 'sbpf-ensures',
        label: '2. Spec equivalence',
        highlightLines: [3],
        status: 'verified',
        statusLabel: 'Re-checked every build',
        whatItDoes:
          'Asserts exact behavioral equivalence (`≡`) against the formal `sbpf.run` model: identical exit or fault, registers, memory bytes, compute units, and logs across sBPF v0/v3, the verifier, and 11 syscalls.',
        provedVsTrusted:
          'AnTT re-verifies this contract on every build, and the author reports 0.72×–0.98× the runtime of Agave’s own Rust interpreter across 12 benchmarked programs (Agave’s JIT remains faster).',
        takeaway: 'A single top-level equivalence contract lets readers audit what the entire VM promises without reading every proof file.',
      },
      {
        id: 'sbpf-fuzz',
        label: '3. Fuzzing the spec itself',
        highlightLines: [5, 6],
        status: 'trusted',
        statusLabel: 'Validates spec vs. reality',
        whatItDoes:
          'As the author notes, “a proof only shows that the code matches the spec.” To test whether `sbpf.run` matches Solana’s real runtime, they ran 16.5M+ bug-hunt executions, 40,730 damaged ELFs, SPL programs, and `lean-svm` examples against Agave 4.3.2 with 0 diffs.',
        provedVsTrusted:
          '[[differential-fuzzing|Differential fuzzing]] does not mathematically prove spec equivalence against Agave, and rattlesnake is an independent, unaudited research project — not affiliated with Anthropic or Anza.',
        takeaway: 'Formal proofs eliminate implementation bugs; differential testing against a reference oracle is how you catch spec bugs.',
      },
      {
        id: 'sbpf-breaks',
        label: '4. What breaks if spec & Agave drift?',
        highlightLines: [3, 6],
        status: 'caveat',
        statusLabel: 'Spec-vs-reality gap',
        whatItDoes:
          'If Solana upgrades an sBPF syscall or edge-case fault code in Agave, `run_v3` would still pass AnTT verification against the old `sbpf.run` model — only the differential fuzz suite against Agave catches that drift.',
        provedVsTrusted:
          'This illustrates the golden rule of formal verification: proofs lock implementation to spec, while testing locks spec to the real world.',
        takeaway: 'Never treat a green proof as a replacement for testing your spec against real-world behavior.',
      },
    ],
    footerNote:
      'Contract snippet and test figures come from Bastian Milan’s Dec 19, 2026 announcement and companion paper at rattlesnake.codes.',
  },
];
