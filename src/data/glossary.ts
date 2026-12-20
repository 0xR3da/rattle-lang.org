export type GlossaryCategory = 'verification' | 'type-theory' | 'compiler' | 'systems';

export interface GlossaryEntry {
  id: string;
  term: string;
  category: GlossaryCategory;
  categoryLabel: string;
  plain: string;
  sweAnalogy: string;
  inRattle: string;
}

export const GLOSSARY_CATEGORIES: Record<GlossaryCategory, string> = {
  verification: 'Verification & Safety',
  'type-theory': 'Type Theory & AnTT',
  compiler: 'Compilers & IR',
  systems: 'Hardware & Systems',
};

export const GLOSSARY: GlossaryEntry[] = [
  {
    id: 'tcb',
    term: 'TCB (Trusted Computing Base)',
    category: 'verification',
    categoryLabel: 'Verification & Safety',
    plain:
      'Every piece of software, hardware, or assumption that you have to trust without a mathematical proof. If anything inside the TCB has a bug, the proof guarantees no longer hold.',
    sweAnalogy:
      'Like trusting your compiler, Linux kernel, and CPU when your unit tests pass — your tests don’t verify the CPU itself.',
    inRattle:
      'Rattle’s TCB includes the surface parser/frontend, AnTT’s fast Rust kernel, the x86/Linux model’s match to real silicon, and any foreign C axioms.',
  },
  {
    id: 'soundness',
    term: 'Soundness (and Soundness Holes)',
    category: 'verification',
    categoryLabel: 'Verification & Safety',
    plain:
      'A verifier is sound if it never accepts a false proof or an unsafe program. A “soundness hole” is a bug in the verifier or compiler that lets broken code slip through with a green checkmark.',
    sweAnalogy:
      'Like a bug in TypeScript’s or Rust’s type checker that lets you cast a string into a pointer without an error.',
    inRattle:
      'Anthropic documents known soundness holes (such as dyn ghost members and closure contracts) and warns not to use Rattle in production yet.',
  },
  {
    id: 'totality',
    term: 'Totality (#[total])',
    category: 'verification',
    categoryLabel: 'Verification & Safety',
    plain:
      'A guarantee that a function always finishes and returns a value — it cannot panic, abort, or enter an infinite loop on any valid input.',
    sweAnalogy:
      'Like proving a function has a hard loop bound and zero unwrap()/panic! paths, checked at compile time.',
    inRattle:
      'Marked with #[total]. Caveat: Rattle’s backend still allows a stack overflow abort at any call site, and total functions cannot do blocking I/O.',
  },
  {
    id: 'spec-vs-proof',
    term: 'Spec vs. Proof',
    category: 'verification',
    categoryLabel: 'Verification & Safety',
    plain:
      'A spec (specification) states WHAT a function is supposed to do. A proof is the step-by-step mathematical argument showing HOW the implementation satisfies that spec.',
    sweAnalogy:
      'The spec is the API contract or test oracle; the proof is an exhaustive, compiler-checked justification that passes for every possible input.',
    inRattle:
      'AnTT checks proofs/ automatically, so humans focus code review on specs/ and function contracts (requires/ensures).',
  },
  {
    id: 'vacuous-clause',
    term: 'Vacuous Clause',
    category: 'verification',
    categoryLabel: 'Verification & Safety',
    plain:
      'A logical condition that is trivially satisfied because its assumptions contradict each other or never happen — allowing a proof to “pass” without actually proving anything useful.',
    sweAnalogy:
      'Like a unit test whose assertion is inside an if (false) branch: CI turns green, but nothing was tested.',
    inRattle:
      'Listed as a known hole with multiple dyn traits or hidden types, and the reason Rattle’s Agent Skills recommend deliberately breaking code to confirm proofs fail.',
  },
  {
    id: 'axiom',
    term: 'Axiom (Unverified Assumption)',
    category: 'verification',
    categoryLabel: 'Verification & Safety',
    plain:
      'A statement accepted as true without a proof. If even one axiom is wrong, a proof checker can derive anything — including proving buggy code is “safe”.',
    sweAnalogy:
      'Like writing // SAFETY: trust me on an unsafe FFI wrapper — the compiler takes your word for it.',
    inRattle:
      'Foreign C function contracts are taken as axioms and listed in NAME.verdict.axioms so reviewers can audit every unproved assumption.',
  },
  {
    id: 'differential-fuzzing',
    term: 'Differential Fuzzing',
    category: 'verification',
    categoryLabel: 'Verification & Safety',
    plain:
      'Running millions of generated or mutated inputs through two independent implementations (or a formal spec and a production system) and flagging any difference in output.',
    sweAnalogy:
      'Like shadow-testing a rewritten microservice against the old service on live traffic and alerting on any diff.',
    inRattle:
      'Used by projects like rattlesnake (16.5M+ runs against Solana’s Agave) to catch spec bugs that formal proofs alone cannot detect.',
  },
  {
    id: 'gatekeeper-pattern',
    term: 'Gatekeeper Pattern',
    category: 'verification',
    categoryLabel: 'Verification & Safety',
    plain:
      'Separating messy optimization heuristics from a small, strictly verified “gatekeeper” function whose contract ensures only valid outputs can ever be emitted.',
    sweAnalogy:
      'Like letting an untrusted recommendation engine propose items, while a small, strictly validated checkout service enforces inventory and pricing rules.',
    inRattle:
      'Used in examples/zlib so fast compression heuristics don’t need proofs — keeping proof overhead around ~1.8× instead of ~16×.',
  },
  {
    id: 'liveness',
    term: 'Liveness',
    category: 'verification',
    categoryLabel: 'Verification & Safety',
    plain:
      'The property that “something good eventually happens” (e.g., a thread eventually gets scheduled, a request eventually gets a response, no deadlock or starvation).',
    sweAnalogy:
      'Safety says “nothing bad happens” (no memory corruption); liveness says “the system actually makes progress and doesn’t hang forever.”',
    inRattle:
      'Rattle’s verified builds do not prove general liveness, timing bounds, or resistance to thread starvation.',
  },
  {
    id: 'dependent-types',
    term: 'Dependent Types',
    category: 'type-theory',
    categoryLabel: 'Type Theory & AnTT',
    plain:
      'Types that can depend on runtime values — for example, a vector type whose length is part of the type itself, or a type representing “a proof that index < len”.',
    sweAnalogy:
      'Like TypeScript generics on steroids, where you can put actual values and math equations inside the angle brackets.',
    inRattle:
      'Only AnTT (the proof language) is dependently typed; Rattle’s executable runtime code uses Rust-style const generics so runtime behavior stays explicit.',
  },
  {
    id: 'const-generics',
    term: 'Const Generics',
    category: 'type-theory',
    categoryLabel: 'Type Theory & AnTT',
    plain:
      'Allowing compile-time constant values (like an integer array length N) as generic parameters on types and functions, without full dependent types.',
    sweAnalogy:
      'Identical to Rust’s [T; const N: usize] or C++’s std::array<T, N>.',
    inRattle:
      'Rattle core uses Rust-style const generics for executable code, keeping dependent types isolated to AnTT specs and proofs.',
  },
  {
    id: 'cubical-type-theory',
    term: 'Cartesian Cubical Type Theory',
    category: 'type-theory',
    categoryLabel: 'Type Theory & AnTT',
    plain:
      'A modern flavor of dependent type theory that treats equality as a continuous “path” rather than a static rule, making certain mathematical equivalences work natively without extra axioms.',
    sweAnalogy:
      'Think of it as a newer “engine architecture” for a proof checker — trading Lean’s larger ecosystem for cleaner equality rules and parallel checking.',
    inRattle:
      'Powers AnTT (inspired by Cubical Agda and cooltt), giving it native function extensionality and univalence.',
  },
  {
    id: 'univalence',
    term: 'Function Extensionality & Univalence',
    category: 'type-theory',
    categoryLabel: 'Type Theory & AnTT',
    plain:
      'Function extensionality says two functions that return the same output for every input are equal. Univalence extends that idea to types: two structurally equivalent types can be treated as equal.',
    sweAnalogy:
      'Like structural typing for proofs: if two implementations behave identically on all inputs, you can swap one for the other without rewriting downstream proofs.',
    inRattle:
      'Supported natively by AnTT’s cubical kernel, unlike Lean 4 or Bend which require axioms or workarounds.',
  },
  {
    id: 'controlled-unfolding',
    term: 'Controlled Unfolding',
    category: 'type-theory',
    categoryLabel: 'Type Theory & AnTT',
    plain:
      'Keeping helper definitions “opaque” (collapsed) by default during proof checking, and only expanding their internals when a proof explicitly asks to.',
    sweAnalogy:
      'Like mocking or encapsulating a module boundary so the type checker doesn’t waste time expanding 10,000 lines of implementation details on every check.',
    inRattle:
      'One of AnTT’s key performance techniques (from cooltt) for keeping proof checking fast and predictable.',
  },
  {
    id: 'smt-solver',
    term: 'SMT Solver (e.g., Z3)',
    category: 'type-theory',
    categoryLabel: 'Type Theory & AnTT',
    plain:
      'An automated decision engine (Satisfiability Modulo Theories) that searches for counterexamples or proves arithmetic/logic constraints automatically without hand-written proof steps.',
    sweAnalogy:
      'Like an automated constraint solver that can instantly tell you “no 64-bit integer can make this assertion fail.”',
    inRattle:
      'Verus uses Z3 (fast to write, but Z3 is huge and must be trusted). Rattle/AnTT avoids putting an SMT solver in its TCB by checking explicit proof terms instead.',
  },
  {
    id: 'elaborator',
    term: 'Elaborator',
    category: 'type-theory',
    categoryLabel: 'Type Theory & AnTT',
    plain:
      'The front part of a proof checker (proof assistant) that takes human-friendly or AI-written proof scripts and tactics and expands them into a low-level, fully explicit proof term for the small kernel to verify.',
    sweAnalogy:
      'Like a macro expander + type inference pass that produces verbose, explicit code for a tiny, strict validator.',
    inRattle:
      'Even if the elaborator has a bug, AnTT’s kernel is supposed to reject any invalid proof term — though AnTT’s fast Rust kernel is still new and unaudited.',
  },
  {
    id: 'mir',
    term: 'MIR (Mid-level Intermediate Representation)',
    category: 'compiler',
    categoryLabel: 'Compilers & IR',
    plain:
      'A simplified, explicit control-flow representation of a program that sits between surface source code and machine assembly. Sugar like for-loops and method calls is stripped down to basic blocks.',
    sweAnalogy:
      'The same concept as Rust’s MIR or LLVM IR — a clean internal format that makes analysis and optimization tractable.',
    inRattle:
      'Rattle’s formal guarantees start at MIR. Lowering .rt source into MIR is currently trusted (not yet formally verified), while MIR → x86-64 is proved.',
  },
  {
    id: 'self-hosted',
    term: 'Self-Hosted Compiler',
    category: 'compiler',
    categoryLabel: 'Compilers & IR',
    plain:
      'A compiler written in the very language it compiles (e.g., rustc is written in Rust, Go’s compiler is written in Go).',
    sweAnalogy:
      'Dogfooding at the compiler level — the language is mature enough to compile itself.',
    inRattle:
      'rattle/compiler is written in .rt, not Rust. GitHub’s language bar shows ~90% Rust only because GitHub Linguist doesn’t recognize .rt files yet.',
  },
  {
    id: 'two-stage-bootstrap',
    term: 'Two-Stage Bootstrap',
    category: 'compiler',
    categoryLabel: 'Compilers & IR',
    plain:
      'Building the compiler from a reference implementation (stage 1), then using that compiler to compile itself twice (stage 2 & 3) and verifying the resulting binaries are byte-for-byte identical.',
    sweAnalogy:
      'A reproducibility check proving the compiler can reliably build itself without hidden drift or tampered prebuilt binaries.',
    inRattle:
      'Takes 4–6 hours on 12 cores / 32 GiB RAM. Unofficial prebuilt binaries skip this chain, which is why they should only be used in a sandbox.',
  },
  {
    id: 'monomorphization',
    term: 'Monomorphization',
    category: 'compiler',
    categoryLabel: 'Compilers & IR',
    plain:
      'Compiling a generic function (like Vec<T>::push) by stamping out a separate copy of machine code for every concrete type T used in the program.',
    sweAnalogy:
      'What Rust and C++ templates do: fast at runtime, but slow to compile and link because of duplicated code.',
    inRattle:
      'Rattle’s debug builds avoid monomorphization by using runtime witness tables instead — a major reason its debug builds are ~5–7× faster than rustc.',
  },
  {
    id: 'witness-tables',
    term: 'Runtime Witness Tables',
    category: 'compiler',
    categoryLabel: 'Compilers & IR',
    plain:
      'Small lookup tables passed at runtime that describe a generic type’s size, alignment, and trait methods, allowing one compiled copy of a generic function to work for any type.',
    sweAnalogy:
      'Very similar to Swift’s witness tables or vtables/fat pointers in Rust and Go interfaces.',
    inRattle:
      'Used in Rattle debug builds alongside in-place binary patching to achieve 2–5 ms incremental rebuilds.',
  },
  {
    id: 'higher-ranked-trait-bounds',
    term: "Higher-Ranked Trait Bounds (for<'a>)",
    category: 'compiler',
    categoryLabel: 'Compilers & IR',
    plain:
      'Rust syntax (for<\'a> Fn(&\'a u8)) meaning a trait bound must hold for EVERY possible lifetime \'a, not just one fixed lifetime chosen by the caller.',
    sweAnalogy:
      'Saying “this callback must accept any temporary reference I hand it later,” rather than one specific reference from outside.',
    inRattle:
      'Caused one of the day-1 parser bugs: Rattle also uses for "x86-64-v3" for CPU-target contracts, and the parser confused the two for clauses.',
  },
  {
    id: 'x86-tso',
    term: 'x86-TSO (Total Store Order)',
    category: 'systems',
    categoryLabel: 'Hardware & Systems',
    plain:
      'The formal concurrency memory model for x86-64 CPUs. It describes which memory reads and writes can be reordered by CPU store buffers across multiple cores.',
    sweAnalogy:
      'The exact rulebook behind why multithreaded lock-free code behaves differently on x86 than on ARM without memory barriers.',
    inRattle:
      'x86-model combines Intel XED instruction semantics with x86-TSO so Rattle can reason about multithreaded machine code.',
  },
  {
    id: 'intel-xed',
    term: 'Intel XED',
    category: 'systems',
    categoryLabel: 'Hardware & Systems',
    plain:
      'Intel’s official X86 Encoder Decoder library — the authoritative reference table describing how x86-64 machine instructions are encoded into bytes and decoded.',
    sweAnalogy:
      'Like an official binary protocol spec straight from Intel for every x86 instruction opcode.',
    inRattle:
      'Used to generate and validate the instruction decoding tables in Rattle’s x86-model.',
  },
  {
    id: 'sbpf',
    term: 'sBPF (Solana BPF)',
    category: 'systems',
    categoryLabel: 'Hardware & Systems',
    plain:
      'Solana’s bytecode instruction set and sandboxed virtual machine (derived from eBPF) used to run smart contracts with deterministic compute metering.',
    sweAnalogy:
      'Like WebAssembly (WASM) or the JVM, but tailored for deterministic blockchain execution with a strict instruction budget.',
    inRattle:
      'Featured in Walkthrough 04 (rattlesnake), where a community developer proved an sBPF interpreter matches its formal spec and fuzzed it against Solana’s Agave.',
  },
];

export const GLOSSARY_MAP: Record<string, GlossaryEntry> = Object.fromEntries(
  GLOSSARY.map((entry) => [entry.id, entry]),
);
