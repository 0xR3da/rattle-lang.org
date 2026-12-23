// Lightweight, zero-dependency browser simulator for a Rattle-like subset.
// Honestly models bounded/exhaustive contract checking (overflow, OOB, requires/ensures)
// so visitors can feel Rattle's workflow without downloading a 350 MB compiler.

export type IntType = 'u8' | 'u16' | 'u32' | 'usize' | 'int';

export type SimValue =
  | { kind: 'int'; value: number; ty: IntType }
  | { kind: 'bool'; value: boolean }
  | { kind: 'array'; items: SimValue[]; elemTy: IntType };

export interface TestCaseResult {
  label: string;
  passed: boolean;
  detail: string;
}

export interface VerifyResult {
  ok: boolean;
  parseError?: string;
  verdict: 'PROVED' | 'REJECTED' | 'PARSE_ERROR';
  headline: string;
  checkedCases: number;
  elapsedMs: number;
  counterexample?: {
    inputs: string;
    reason: string;
    clause?: string;
    output?: string;
  };
  note?: string;
}

export interface RustComparison {
  badge: string;
  tone: 'ok' | 'warn' | 'err';
  detail: string;
}

export interface PresetConfig {
  id: 'bank' | 'average' | 'vec-at' | 'weak-spec';
  number: string;
  title: string;
  shortTitle: string;
  tag: string;
  credit?: { label: string; url: string };
  summary: string;
  lesson: string;
  domainDescription: string;
  buggyCode: string;
  fixedCode: string;
  rustCode: string;
  altAction?: { label: string; code: string };
}

export function getRustComparison(
  presetId: PresetConfig['id'],
  verdict: VerifyResult['verdict'],
  code: string,
): RustComparison {
  if (verdict === 'PARSE_ERROR') {
    return {
      badge: '[SYNTAX ERROR]',
      tone: 'err',
      detail: 'Both `rustc` and `rattle` reject invalid syntax before type-checking.',
    };
  }

  if (presetId === 'bank') {
    if (verdict === 'REJECTED') {
      const missingReq = !code.includes('requires');
      return missingReq
        ? {
            badge: '[COMPILES · RUNTIME PANIC]',
            tone: 'warn',
            detail:
              'Safe Rust compiles this and catches out-of-range account IDs by panicking at runtime (no UB), whereas Rattle rejects invalid callers at compile time.',
          }
        : {
            badge: '[COMPILES · BUG SHIPS]',
            tone: 'err',
            detail:
              'Passes borrow check & all 3 unit tests. At runtime, `transfer(Alice, Alice, 50)` silently turns `[100, 50]` into `[150, 50]` — no UB, but free money!',
          };
    }
    return {
      badge: '[COMPILES · UNPROVED]',
      tone: 'warn',
      detail:
        'Safe Rust compiles and passes tests, but `rustc` cannot prove `sum(balances)` is conserved for all inputs without an external prover (e.g. Verus/Kani).',
    };
  }

  if (presetId === 'average') {
    if (verdict === 'REJECTED') {
      return {
        badge: '[WRAPS IN --RELEASE]',
        tone: 'err',
        detail:
          'Passes all 3 unit tests. In debug builds `255u8 + 1` panics; in `cargo build --release`, Rust silently wraps to `0` so `average(255, 1) == 0`!',
      };
    }
    return {
      badge: '[COMPILES · SAFE]',
      tone: 'ok',
      detail:
        'Widening to `u16` prevents overflow in Rust too — though `rustc` trusts the final `as u8` cast without proving it can never truncate.',
    };
  }

  if (presetId === 'vec-at') {
    if (verdict === 'REJECTED') {
      return {
        badge: '[SAFE PANICS / UNSAFE = UB]',
        tone: 'err',
        detail:
          'Safe Rust `arr[index]` prevents UB via a runtime bounds check (panics on `index == len`). Dropping the check via `unsafe { get_unchecked }` compiles with zero warning and causes UB.',
      };
    }
    return {
      badge: '[RUNTIME BOUNDS CHECK]',
      tone: 'warn',
      detail:
        'Safe Rust `arr[index]` still emits a runtime bounds check unless LLVM can prove it away; `get_unchecked` remains unverified `unsafe`. Rattle proves it safe with zero runtime check.',
    };
  }

  // weak-spec
  const hasPerm = code.includes('is_permutation');
  if (verdict === 'PROVED' && !hasPerm) {
    return {
      badge: '[UNIT TEST CATCHES IT]',
      tone: 'ok',
      detail:
        'Rust compiles `Vec::new()`, and the unit test `sort([3, 1, 2])` catches it immediately! Proofs never replace good specs or sanity tests.',
    };
  }
  if (verdict === 'REJECTED') {
    return {
      badge: '[COMPILES · TEST CATCHES]',
      tone: 'warn',
      detail:
        'Rust still compiles `Vec::new()` and relies on runtime tests to catch it; Rattle now rejects it at compile time because the spec requires `is_permutation`.',
    };
  }
  return {
    badge: '[COMPILES · TESTS PASS]',
    tone: 'ok',
    detail:
      'Compiles cleanly and passes tests (with runtime bounds checks on `out[j - 1]`), while Rattle checks both sortedness and permutation invariants.',
  };
}

// ---------------------------------------------------------------------------
// Presets
// ---------------------------------------------------------------------------

export const PRESETS: PresetConfig[] = [
  {
    id: 'bank',
    number: '01',
    title: 'Tiny Bank Transfer (Self-Transfer Glitch)',
    shortTitle: 'Tiny Bank',
    tag: 'CONSERVATION',
    credit: {
      label: 'Inspired by @benbykovski’s Dec 22 demo (praised by @sujayakar314)',
      url: 'https://x.com/sujayakar314/status/2135545286529597481',
    },
    summary:
      'Normal tests transfer money from Alice (0) to Bob (1) and pass. Click Verify Contract to see Rattle catch Alice sending money to herself — and try removing the account-ID bounds check to see the fake-ID exploit too.',
    lesson:
      'Reading both balances into locals before writing back works whenever `from != to`, so unit tests stay green. When `from == to`, writing `balances[to] = dst + amount` overwrites the debit and prints free money.',
    domainDescription:
      'All 2–3 account ledgers with balances in {0, 10, 50, 100}, all account IDs (including self-transfers & out-of-range IDs), and amounts in {0, 1, 10, 50, 100}',
    buggyCode: `// Try running Unit Tests first (they pass!), then Verify Contract.
pub fn transfer(balances: &mut [u32], from: usize, to: usize, amount: u32) -> bool
    requires { from < balances.len() && to < balances.len() }
    ensures  { sum(balances) == sum(old_balances) }
{
    let src = balances[from];
    let dst = balances[to];
    if src < amount {
        return false;
    }
    balances[from] = src - amount;
    balances[to] = dst + amount;
    true
}`,
    fixedCode: `// Fixed: reject or no-op self-transfers (or debit balances[from] before reading balances[to]).
pub fn transfer(balances: &mut [u32], from: usize, to: usize, amount: u32) -> bool
    requires { from < balances.len() && to < balances.len() }
    ensures  { sum(balances) == sum(old_balances) }
{
    if balances[from] < amount {
        return false;
    }
    if from == to {
        return true;
    }
    balances[from] = balances[from] - amount;
    balances[to] = balances[to] + amount;
    true
}`,
    rustCode: `// Equivalent Rust (.rs) — compiles cleanly with rustc!
// Memory-safe (no UB), passes all 3 unit tests, yet Alice doubles her money
// at runtime when from == to because rustc has no conservation contract.
pub fn transfer(balances: &mut [u32], from: usize, to: usize, amount: u32) -> bool {
    let src = balances[from]; // panics at runtime if from >= len
    let dst = balances[to];   // panics at runtime if to >= len
    if src < amount {
        return false;
    }
    balances[from] = src - amount;
    balances[to] = dst + amount; // overwrites debit when from == to!
    true
}

// #[test] fn alice_to_bob() -> PASSES!
// transfer(&mut [100, 50], 0, 0, 50) -> balances becomes [150, 50]!`,
  },
  {
    id: 'average',
    number: '02',
    title: 'Sensor Average (u8 Overflow)',
    shortTitle: 'u8 Average',
    tag: 'ARITHMETIC',
    summary:
      'Averages two u8 sensor readings. Unit tests (20, 30) and (100, 50) pass, but in Rattle integer overflow is a proof failure — not silent wraparound.',
    lesson:
      'Every arithmetic operator in Rattle carries a compile-time no-overflow obligation. Widen to `u16` before adding (e.g. `((left as u16 + right as u16) / 2) as u8`) or split the division to prove it across all 65,536 byte pairs.',
    domainDescription: 'Exhaustive check of all 65,536 (left, right) ∈ [0..255] × [0..255] pairs',
    buggyCode: `// Unit tests pass on small numbers, but u8 + u8 overflows at 255 + 1.
pub fn average(left: u8, right: u8) -> u8
    ensures { result == (left + right) / 2 }
{
    (left + right) / 2
}`,
    fixedCode: `// Fixed: widen to u16 so addition can never overflow u8.
pub fn average(left: u8, right: u8) -> u8
    ensures { result == (left + right) / 2 }
{
    ((left as u16 + right as u16) / 2) as u8
}`,
    rustCode: `// Equivalent Rust (.rs) — identical body, no ensures contract.
// Compiles cleanly with rustc and passes unit tests on small inputs.
pub fn average(left: u8, right: u8) -> u8 {
    (left + right) / 2
}

// cargo test (debug):       average(255, 1) -> PANICS at runtime (overflow)
// cargo run --release:      average(255, 1) -> SILENTLY WRAPS to (0 / 2) == 0!
// Idiomatic Rust fix:       left.midpoint(right)  // safe, but unproved by rustc`,
  },
  {
    id: 'vec-at',
    number: '03',
    title: 'Bounds-Free Vec::at (Off-by-One)',
    shortTitle: 'Vec::at',
    tag: 'MEMORY SAFETY',
    summary:
      'Rattle lets `unsafe` indexing skip runtime bounds checks when callers prove the precondition. Spot the off-by-one bug in `requires` below.',
    lesson:
      'With `index <= arr.len()`, callers are allowed to pass `index == arr.len()`, causing an out-of-bounds read inside `unsafe`. Tightening the precondition to `index < arr.len()` proves every access is in bounds.',
    domainDescription: 'Arrays of length 0..4 with indices 0..5',
    buggyCode: `// Spot the off-by-one in requires: tests pass, but the proof obligation fails!
#[total]
pub fn at(arr: &[u8], index: usize) -> u8
    requires { index <= arr.len() }
    ensures  { result == arr[index] }
{
    unsafe { arr[index] }
}`,
    fixedCode: `// Fixed: strict < rules out index == arr.len(), proving unsafe access safe.
#[total]
pub fn at(arr: &[u8], index: usize) -> u8
    requires { index < arr.len() }
    ensures  { result == arr[index] }
{
    unsafe { arr[index] }
}`,
    rustCode: `// Equivalent Rust (.rs) — two choices in rustc:

// Option A (Safe Rust): always safe, emits a runtime bounds check
// unless LLVM can statically prove index < arr.len().
pub fn at_safe(arr: &[u8], index: usize) -> u8 {
    arr[index] // panics at runtime if index >= arr.len()
}

// Option B (Unsafe Rust): zero runtime check, but rustc does NOT
// check your // SAFETY comment — passing index == arr.len() is UB!
pub unsafe fn at_unchecked(arr: &[u8], index: usize) -> u8 {
    unsafe { *arr.get_unchecked(index) }
}`,
  },
  {
    id: 'weak-spec',
    number: '04',
    title: 'The Weak-Spec Trap (Empty Sort)',
    shortTitle: 'Weak Spec',
    tag: 'SPEC STRENGTH',
    summary:
      'A proof only guarantees your code matches its contract — never that your contract is strong enough. Click Verify Contract on this broken `sort` that throws away all data.',
    lesson:
      'An empty vector is trivially sorted! Because `ensures { is_sorted(result) }` never requires the output to contain the input elements, `Vec::new()` is mathematically valid. Add `&& is_permutation(result, xs)` to catch it.',
    domainDescription: 'All small u8 slices of length 0..4 over {1, 2, 3} (121 inputs)',
    buggyCode: `// Wait — why does Verify Contract say PROVED on a sort that returns []?!
pub fn sort(xs: &[u8]) -> Vec<u8>
    ensures { is_sorted(result) }
{
    Vec::new()
}`,
    altAction: {
      label: 'Strengthen Spec',
      code: `// Now the spec requires a permutation — watch Vec::new() get rejected!
pub fn sort(xs: &[u8]) -> Vec<u8>
    ensures { is_sorted(result) && is_permutation(result, xs) }
{
    Vec::new()
}`,
    },
    fixedCode: `// Both spec and implementation fixed: insertion sort proved on bounded inputs.
pub fn sort(xs: &[u8]) -> Vec<u8>
    ensures { is_sorted(result) && is_permutation(result, xs) }
{
    let mut out = xs.clone();
    let mut i = 1;
    while i < out.len() {
        let mut j = i;
        while j > 0 && out[j - 1] > out[j] {
            let tmp = out[j - 1];
            out[j - 1] = out[j];
            out[j] = tmp;
            j = j - 1;
        }
        i = i + 1;
    }
    out
}`,
    rustCode: `// Equivalent Rust (.rs) — rustc compiles this, and a basic unit test catches it!
// Lesson: formal proofs only check code against your spec, so a weak spec
// (is_sorted alone) can pass a broken function that unit tests catch immediately.
pub fn sort(_xs: &[u8]) -> Vec<u8> {
    Vec::new()
}

#[test]
fn catches_empty_sort() {
    assert_eq!(sort(&[3, 1, 2]), vec![1, 2, 3]); // FAILS -> bug caught!
}`,
  },
];

// ---------------------------------------------------------------------------
// Tokenizer & Parser for Rattle-subset functions + requires/ensures clauses
// ---------------------------------------------------------------------------

type TokKind =
  | 'ident'
  | 'num'
  | 'op'
  | 'punc'
  | 'eof';

interface Token {
  kind: TokKind;
  text: string;
  pos: number;
}

const TWO_CHAR_OPS = new Set(['==', '!=', '<=', '>=', '&&', '||', '+=', '-=', '->', '::', '..']);

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '/' && src[i + 1] === '/') {
      while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && src[i + 1] === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    if (ch === '#' && src[i + 1] === '[') {
      // Skip attribute like #[total]
      while (i < src.length && src[i] !== ']') i++;
      i++;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      const start = i;
      while (i < src.length && /[A-Za-z0-9_]/.test(src[i])) i++;
      tokens.push({ kind: 'ident', text: src.slice(start, i), pos: start });
      continue;
    }
    if (/[0-9]/.test(ch)) {
      const start = i;
      while (i < src.length && /[0-9_]/.test(src[i])) i++;
      tokens.push({ kind: 'num', text: src.slice(start, i).replace(/_/g, ''), pos: start });
      continue;
    }
    if (ch === '≡') {
      tokens.push({ kind: 'op', text: '==', pos: i });
      i++;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (TWO_CHAR_OPS.has(two)) {
      tokens.push({ kind: 'op', text: two, pos: i });
      i += 2;
      continue;
    }
    if ('+-*/%<>=!&|'.includes(ch)) {
      tokens.push({ kind: 'op', text: ch, pos: i });
      i++;
      continue;
    }
    if ('(){}[],;:.'.includes(ch)) {
      tokens.push({ kind: 'punc', text: ch, pos: i });
      i++;
      continue;
    }
    throw new Error(`Unexpected character '${ch}' at offset ${i}`);
  }
  tokens.push({ kind: 'eof', text: '', pos: src.length });
  return tokens;
}

type Expr =
  | { kind: 'num'; value: number }
  | { kind: 'bool'; value: boolean }
  | { kind: 'var'; name: string }
  | { kind: 'arrayLit'; items: Expr[] }
  | { kind: 'unary'; op: string; expr: Expr }
  | { kind: 'binary'; op: string; left: Expr; right: Expr }
  | { kind: 'cast'; expr: Expr; target: IntType }
  | { kind: 'index'; target: Expr; index: Expr }
  | { kind: 'call'; name: string; args: Expr[] }
  | { kind: 'method'; target: Expr; method: string; args: Expr[] }
  | { kind: 'unsafeBlock'; stmts: Stmt[]; tail?: Expr };

type Stmt =
  | { kind: 'let'; name: string; expr: Expr }
  | { kind: 'assign'; name: string; op: string; expr: Expr }
  | { kind: 'indexAssign'; target: string; index: Expr; op: string; expr: Expr }
  | { kind: 'if'; cond: Expr; thenBranch: Stmt[]; elseBranch?: Stmt[] }
  | { kind: 'while'; cond: Expr; body: Stmt[] }
  | { kind: 'return'; expr?: Expr }
  | { kind: 'expr'; expr: Expr };

interface ParsedFn {
  name: string;
  params: { name: string; ty: string }[];
  retTy: string;
  requires: Expr[];
  ensures: Expr[];
  body: Stmt[];
}

class Parser {
  private toks: Token[];
  private idx = 0;

  constructor(toks: Token[]) {
    this.toks = toks;
  }

  private peek(offset = 0): Token {
    return this.toks[Math.min(this.idx + offset, this.toks.length - 1)];
  }

  private next(): Token {
    return this.toks[this.idx++];
  }

  private match(text: string): boolean {
    if (this.peek().text === text) {
      this.idx++;
      return true;
    }
    return false;
  }

  private expect(text: string): Token {
    const t = this.peek();
    if (t.text !== text) {
      throw new Error(`Expected '${text}', found '${t.text || 'end of input'}'`);
    }
    return this.next();
  }

  parseFunction(): ParsedFn {
    this.match('pub');
    this.expect('fn');
    const nameTok = this.next();
    if (nameTok.kind !== 'ident') {
      throw new Error(`Expected function name, found '${nameTok.text}'`);
    }
    this.expect('(');
    const params: { name: string; ty: string }[] = [];
    while (this.peek().text !== ')' && this.peek().kind !== 'eof') {
      this.match('mut');
      const pName = this.next().text;
      this.expect(':');
      const ty = this.parseTypeString();
      params.push({ name: pName, ty });
      if (!this.match(',')) break;
    }
    this.expect(')');

    let retTy = '()';
    if (this.match('->')) {
      retTy = this.parseTypeString();
    }

    const requires: Expr[] = [];
    const ensures: Expr[] = [];
    while (this.peek().text === 'requires' || this.peek().text === 'ensures') {
      const clauseKind = this.next().text;
      this.expect('{');
      const expr = this.parseExpr();
      this.expect('}');
      if (clauseKind === 'requires') requires.push(expr);
      else ensures.push(expr);
    }

    const body = this.parseBlock();
    return { name: nameTok.text, params, retTy, requires, ensures, body };
  }

  private parseTypeString(): string {
    let out = '';
    let depth = 0;
    while (this.peek().kind !== 'eof') {
      const t = this.peek().text;
      if (depth === 0 && (t === ',' || t === ')' || t === '{' || t === 'requires' || t === 'ensures')) {
        break;
      }
      if (t === '[' || t === '<') depth++;
      if (t === ']' || t === '>') depth = Math.max(0, depth - 1);
      out += (out && t !== '[' && t !== ']' && t !== '<' && t !== '>' && !out.endsWith('&') && !out.endsWith('[') && !out.endsWith('<') ? ' ' : '') + this.next().text;
    }
    return out.trim();
  }

  private parseBlock(): Stmt[] {
    this.expect('{');
    const stmts: Stmt[] = [];
    while (this.peek().text !== '}' && this.peek().kind !== 'eof') {
      stmts.push(this.parseStmt());
    }
    this.expect('}');
    return stmts;
  }

  private parseStmt(): Stmt {
    const t = this.peek().text;
    if (t === 'let') {
      this.next();
      this.match('mut');
      const name = this.next().text;
      if (this.match(':')) {
        // Optional type annotation
        while (this.peek().text !== '=' && this.peek().kind !== 'eof') this.next();
      }
      this.expect('=');
      const expr = this.parseExpr();
      this.expect(';');
      return { kind: 'let', name, expr };
    }
    if (t === 'return') {
      this.next();
      if (this.match(';')) return { kind: 'return' };
      const expr = this.parseExpr();
      this.match(';');
      return { kind: 'return', expr };
    }
    if (t === 'if') {
      this.next();
      const cond = this.parseExpr();
      const thenBranch = this.parseBlock();
      let elseBranch: Stmt[] | undefined;
      if (this.match('else')) {
        if (this.peek().text === 'if') {
          elseBranch = [this.parseStmt()];
        } else {
          elseBranch = this.parseBlock();
        }
      }
      return { kind: 'if', cond, thenBranch, elseBranch };
    }
    if (t === 'while') {
      this.next();
      const cond = this.parseExpr();
      const body = this.parseBlock();
      return { kind: 'while', cond, body };
    }

    // Check for assignment: ident (= | += | -=) expr; OR ident[idx] (= | += | -=) expr;
    if (this.peek().kind === 'ident') {
      const saved = this.idx;
      const name = this.next().text;
      if (this.peek().text === '=' || this.peek().text === '+=' || this.peek().text === '-=') {
        const op = this.next().text;
        const expr = this.parseExpr();
        this.expect(';');
        return { kind: 'assign', name, op, expr };
      }
      if (this.match('[')) {
        const index = this.parseExpr();
        if (this.match(']') && (this.peek().text === '=' || this.peek().text === '+=' || this.peek().text === '-=')) {
          const op = this.next().text;
          const expr = this.parseExpr();
          this.expect(';');
          return { kind: 'indexAssign', target: name, index, op, expr };
        }
      }
      this.idx = saved;
    }

    const expr = this.parseExpr();
    const hadSemi = this.match(';');
    if (!hadSemi && this.peek().text === '}') {
      return { kind: 'return', expr };
    }
    return { kind: 'expr', expr };
  }

  private parseExpr(): Expr {
    return this.parseOr();
  }

  private parseOr(): Expr {
    let left = this.parseAnd();
    while (this.match('||')) {
      left = { kind: 'binary', op: '||', left, right: this.parseAnd() };
    }
    return left;
  }

  private parseAnd(): Expr {
    let left = this.parseCmp();
    while (this.match('&&')) {
      left = { kind: 'binary', op: '&&', left, right: this.parseCmp() };
    }
    return left;
  }

  private parseCmp(): Expr {
    let left = this.parseBitOr();
    while (['==', '!=', '<', '<=', '>', '>='].includes(this.peek().text)) {
      const op = this.next().text;
      left = { kind: 'binary', op, left, right: this.parseBitOr() };
    }
    return left;
  }

  private parseBitOr(): Expr {
    let left = this.parseBitAnd();
    while (this.match('|')) {
      left = { kind: 'binary', op: '|', left, right: this.parseBitAnd() };
    }
    return left;
  }

  private parseBitAnd(): Expr {
    let left = this.parseAdd();
    while (this.match('&')) {
      left = { kind: 'binary', op: '&', left, right: this.parseAdd() };
    }
    return left;
  }

  private parseAdd(): Expr {
    let left = this.parseMul();
    while (this.peek().text === '+' || this.peek().text === '-') {
      const op = this.next().text;
      left = { kind: 'binary', op, left, right: this.parseMul() };
    }
    return left;
  }

  private parseMul(): Expr {
    let left = this.parseCast();
    while (this.peek().text === '*' || this.peek().text === '/' || this.peek().text === '%') {
      const op = this.next().text;
      left = { kind: 'binary', op, left, right: this.parseCast() };
    }
    return left;
  }

  private parseCast(): Expr {
    let expr = this.parseUnary();
    while (this.match('as')) {
      const ty = this.next().text;
      if (ty !== 'u8' && ty !== 'u16' && ty !== 'u32' && ty !== 'usize') {
        throw new Error(`Unsupported cast target '${ty}' (supported: u8, u16, u32, usize)`);
      }
      expr = { kind: 'cast', expr, target: ty };
    }
    return expr;
  }

  private parseUnary(): Expr {
    if (this.peek().text === '!' || this.peek().text === '-') {
      const op = this.next().text;
      return { kind: 'unary', op, expr: this.parseUnary() };
    }
    return this.parsePostfix();
  }

  private parsePostfix(): Expr {
    let expr = this.parsePrimary();
    while (true) {
      if (this.match('[')) {
        const index = this.parseExpr();
        this.expect(']');
        expr = { kind: 'index', target: expr, index };
      } else if (this.match('.')) {
        const method = this.next().text;
        if (this.match('(')) {
          const args: Expr[] = [];
          while (this.peek().text !== ')' && this.peek().kind !== 'eof') {
            args.push(this.parseExpr());
            if (!this.match(',')) break;
          }
          this.expect(')');
          expr = { kind: 'method', target: expr, method, args };
        } else {
          // Support field-style `.len` in specs as equivalent to `.len()`
          expr = { kind: 'method', target: expr, method, args: [] };
        }
      } else {
        break;
      }
    }
    return expr;
  }

  private parsePrimary(): Expr {
    const t = this.peek();
    if (t.kind === 'num') {
      this.next();
      return { kind: 'num', value: Number(t.text) };
    }
    if (t.text === 'true' || t.text === 'false') {
      this.next();
      return { kind: 'bool', value: t.text === 'true' };
    }
    if (t.text === 'unsafe') {
      this.next();
      const stmts = this.parseBlock();
      return { kind: 'unsafeBlock', stmts };
    }
    if (t.text === '(') {
      this.next();
      const inner = this.parseExpr();
      this.expect(')');
      return inner;
    }
    if (t.text === '[') {
      this.next();
      const items: Expr[] = [];
      while (this.peek().text !== ']' && this.peek().kind !== 'eof') {
        items.push(this.parseExpr());
        if (!this.match(',')) break;
      }
      this.expect(']');
      return { kind: 'arrayLit', items };
    }
    if (t.kind === 'ident') {
      this.next();
      let fullName = t.text;
      if (this.match('::')) {
        fullName += '::' + this.next().text;
      }
      if (this.match('(')) {
        const args: Expr[] = [];
        while (this.peek().text !== ')' && this.peek().kind !== 'eof') {
          args.push(this.parseExpr());
          if (!this.match(',')) break;
        }
        this.expect(')');
        return { kind: 'call', name: fullName, args };
      }
      return { kind: 'var', name: fullName };
    }
    throw new Error(`Unexpected token '${t.text || 'end of input'}'`);
  }
}

// ---------------------------------------------------------------------------
// Runtime Evaluator (Strict Rattle overflow & bounds semantics)
// ---------------------------------------------------------------------------

class ProofTrap extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProofTrap';
  }
}

class ReturnSignal {
  value: SimValue;
  constructor(value: SimValue) {
    this.value = value;
  }
}

function intBounds(ty: IntType): { min: number; max: number } {
  switch (ty) {
    case 'u8':
      return { min: 0, max: 255 };
    case 'u16':
      return { min: 0, max: 65535 };
    case 'u32':
      return { min: 0, max: 4294967295 };
    case 'usize':
      return { min: 0, max: 4294967295 };
    case 'int':
      return { min: Number.MIN_SAFE_INTEGER, max: Number.MAX_SAFE_INTEGER };
  }
}

function coerceType(a: IntType, b: IntType): IntType {
  if (a === 'int') return b;
  if (b === 'int') return a;
  if (a === b) return a;
  throw new ProofTrap(`type mismatch between ${a} and ${b} (use an explicit cast like \`as u16\`)`);
}

function checkBounds(val: number, ty: IntType, opLabel: string): number {
  const { min, max } = intBounds(ty);
  if (!Number.isFinite(val) || val < min || val > max) {
    throw new ProofTrap(`${opLabel} overflow on ${ty}: value ${val} outside [${min}, ${max}]`);
  }
  return val;
}

function cloneVal(v: SimValue): SimValue {
  if (v.kind === 'array') {
    return { kind: 'array', elemTy: v.elemTy, items: v.items.map(cloneVal) };
  }
  return { ...v };
}

interface EvalCtx {
  env: Map<string, SimValue>;
  steps: number;
  maxSteps: number;
  specMode: boolean; // In spec/contract expressions, arithmetic is exact mathematical integers
}

function evalExpr(expr: Expr, ctx: EvalCtx): SimValue {
  if (++ctx.steps > ctx.maxSteps) {
    throw new ProofTrap('step limit exceeded (possible non-terminating loop)');
  }

  switch (expr.kind) {
    case 'num':
      return { kind: 'int', value: expr.value, ty: 'int' };
    case 'bool':
      return { kind: 'bool', value: expr.value };
    case 'var': {
      const v = ctx.env.get(expr.name);
      if (!v) throw new ProofTrap(`unknown identifier '${expr.name}'`);
      return v;
    }
    case 'arrayLit': {
      const items = expr.items.map((e) => evalExpr(e, ctx));
      return { kind: 'array', items, elemTy: 'u8' };
    }
    case 'unsafeBlock': {
      let last: SimValue = { kind: 'bool', value: true };
      try {
        for (const s of expr.stmts) {
          evalStmt(s, ctx);
        }
      } catch (e) {
        if (e instanceof ReturnSignal) return e.value;
        throw e;
      }
      return last;
    }
    case 'unary': {
      const v = evalExpr(expr.expr, ctx);
      if (expr.op === '!') {
        if (v.kind !== 'bool') throw new ProofTrap('operator ! expects bool');
        return { kind: 'bool', value: !v.value };
      }
      if (expr.op === '-') {
        if (v.kind !== 'int') throw new ProofTrap('unary - expects integer');
        if (!ctx.specMode && v.ty !== 'int') {
          throw new ProofTrap(`cannot negate unsigned type ${v.ty}`);
        }
        return { kind: 'int', value: -v.value, ty: v.ty };
      }
      throw new ProofTrap(`unsupported unary op '${expr.op}'`);
    }
    case 'cast': {
      const v = evalExpr(expr.expr, ctx);
      if (v.kind !== 'int') throw new ProofTrap('cast expects integer');
      const val = ctx.specMode ? v.value : checkBounds(v.value, expr.target, `cast to ${expr.target}`);
      return { kind: 'int', value: val, ty: expr.target };
    }
    case 'binary': {
      if (expr.op === '&&') {
        const l = evalExpr(expr.left, ctx);
        if (l.kind !== 'bool') throw new ProofTrap('&& expects bool');
        if (!l.value) return { kind: 'bool', value: false };
        const r = evalExpr(expr.right, ctx);
        if (r.kind !== 'bool') throw new ProofTrap('&& expects bool');
        return { kind: 'bool', value: r.value };
      }
      if (expr.op === '||') {
        const l = evalExpr(expr.left, ctx);
        if (l.kind !== 'bool') throw new ProofTrap('|| expects bool');
        if (l.value) return { kind: 'bool', value: true };
        const r = evalExpr(expr.right, ctx);
        if (r.kind !== 'bool') throw new ProofTrap('|| expects bool');
        return { kind: 'bool', value: r.value };
      }
      const l = evalExpr(expr.left, ctx);
      const r = evalExpr(expr.right, ctx);
      if (expr.op === '==' || expr.op === '!=') {
        let eq = false;
        if (l.kind === 'int' && r.kind === 'int') eq = l.value === r.value;
        else if (l.kind === 'bool' && r.kind === 'bool') eq = l.value === r.value;
        else throw new ProofTrap(`cannot compare ${l.kind} and ${r.kind}`);
        return { kind: 'bool', value: expr.op === '==' ? eq : !eq };
      }
      if (l.kind !== 'int' || r.kind !== 'int') {
        throw new ProofTrap(`operator '${expr.op}' expects integers`);
      }
      if (['<', '<=', '>', '>='].includes(expr.op)) {
        const res =
          expr.op === '<'
            ? l.value < r.value
            : expr.op === '<='
              ? l.value <= r.value
              : expr.op === '>'
                ? l.value > r.value
                : l.value >= r.value;
        return { kind: 'bool', value: res };
      }

      const ty: IntType = ctx.specMode ? 'int' : coerceType(l.ty, r.ty);
      if ((expr.op === '/' || expr.op === '%') && r.value === 0) {
        throw new ProofTrap('division by zero');
      }
      let raw: number;
      switch (expr.op) {
        case '+':
          raw = l.value + r.value;
          break;
        case '-':
          raw = l.value - r.value;
          break;
        case '*':
          raw = l.value * r.value;
          break;
        case '/':
          raw = Math.trunc(l.value / r.value);
          break;
        case '%':
          raw = l.value % r.value;
          break;
        case '&':
          raw = l.value & r.value;
          break;
        case '|':
          raw = l.value | r.value;
          break;
        default:
          throw new ProofTrap(`unsupported operator '${expr.op}'`);
      }
      const checked = ctx.specMode ? raw : checkBounds(raw, ty, `arithmetic (${expr.op})`);
      return { kind: 'int', value: checked, ty };
    }
    case 'index': {
      const target = evalExpr(expr.target, ctx);
      const idx = evalExpr(expr.index, ctx);
      if (target.kind !== 'array' || idx.kind !== 'int') {
        throw new ProofTrap('indexing requires an array and integer index');
      }
      if (idx.value < 0 || idx.value >= target.items.length) {
        throw new ProofTrap(
          `index out of bounds: index ${idx.value} >= len ${target.items.length}`,
        );
      }
      return target.items[idx.value];
    }
    case 'method': {
      const target = evalExpr(expr.target, ctx);
      if (target.kind !== 'array') {
        throw new ProofTrap(`method .${expr.method}() only supported on arrays/slices`);
      }
      if (expr.method === 'len') {
        return { kind: 'int', value: target.items.length, ty: 'usize' };
      }
      if (expr.method === 'clone') {
        return cloneVal(target);
      }
      if (expr.method === 'push') {
        if (expr.args.length !== 1) throw new ProofTrap('push expects 1 argument');
        target.items.push(cloneVal(evalExpr(expr.args[0], ctx)));
        return { kind: 'bool', value: true };
      }
      throw new ProofTrap(`unsupported method .${expr.method}()`);
    }
    case 'call': {
      if (expr.name === 'Vec::new') {
        return { kind: 'array', items: [], elemTy: 'u8' };
      }
      if (expr.name === 'sum') {
        if (expr.args.length !== 1) throw new ProofTrap('sum() expects 1 array argument');
        const arr = evalExpr(expr.args[0], ctx);
        if (arr.kind !== 'array') throw new ProofTrap('sum() expects an array');
        const total = arr.items.reduce(
          (acc, item) => acc + (item.kind === 'int' ? item.value : 0),
          0,
        );
        return { kind: 'int', value: total, ty: 'int' };
      }
      if (expr.name === 'is_sorted') {
        if (expr.args.length !== 1) throw new ProofTrap('is_sorted() expects 1 array argument');
        const arr = evalExpr(expr.args[0], ctx);
        if (arr.kind !== 'array') throw new ProofTrap('is_sorted() expects an array');
        for (let i = 1; i < arr.items.length; i++) {
          const prev = arr.items[i - 1];
          const cur = arr.items[i];
          if (prev.kind === 'int' && cur.kind === 'int' && prev.value > cur.value) {
            return { kind: 'bool', value: false };
          }
        }
        return { kind: 'bool', value: true };
      }
      if (expr.name === 'is_permutation') {
        if (expr.args.length !== 2) throw new ProofTrap('is_permutation() expects 2 array arguments');
        const a = evalExpr(expr.args[0], ctx);
        const b = evalExpr(expr.args[1], ctx);
        if (a.kind !== 'array' || b.kind !== 'array') {
          throw new ProofTrap('is_permutation() expects arrays');
        }
        if (a.items.length !== b.items.length) return { kind: 'bool', value: false };
        const sa = a.items.map((x) => (x.kind === 'int' ? x.value : -1)).sort((x, y) => x - y);
        const sb = b.items.map((x) => (x.kind === 'int' ? x.value : -1)).sort((x, y) => x - y);
        for (let i = 0; i < sa.length; i++) {
          if (sa[i] !== sb[i]) return { kind: 'bool', value: false };
        }
        return { kind: 'bool', value: true };
      }
      throw new ProofTrap(`unknown function '${expr.name}'`);
    }
  }
}

function evalStmt(stmt: Stmt, ctx: EvalCtx): void {
  if (++ctx.steps > ctx.maxSteps) {
    throw new ProofTrap('step limit exceeded (possible non-terminating loop)');
  }
  switch (stmt.kind) {
    case 'let': {
      ctx.env.set(stmt.name, cloneVal(evalExpr(stmt.expr, ctx)));
      return;
    }
    case 'assign': {
      const val = evalExpr(stmt.expr, ctx);
      if (stmt.op === '=') {
        ctx.env.set(stmt.name, cloneVal(val));
        return;
      }
      const cur = ctx.env.get(stmt.name);
      if (!cur || cur.kind !== 'int' || val.kind !== 'int') {
        throw new ProofTrap(`cannot apply ${stmt.op} to '${stmt.name}'`);
      }
      const ty = coerceType(cur.ty, val.ty);
      const raw = stmt.op === '+=' ? cur.value + val.value : cur.value - val.value;
      ctx.env.set(stmt.name, { kind: 'int', value: checkBounds(raw, ty, stmt.op), ty });
      return;
    }
    case 'indexAssign': {
      const arr = ctx.env.get(stmt.target);
      const idx = evalExpr(stmt.index, ctx);
      const val = evalExpr(stmt.expr, ctx);
      if (!arr || arr.kind !== 'array' || idx.kind !== 'int') {
        throw new ProofTrap(`cannot index-assign into '${stmt.target}'`);
      }
      if (idx.value < 0 || idx.value >= arr.items.length) {
        throw new ProofTrap(`index out of bounds: index ${idx.value} >= len ${arr.items.length}`);
      }
      if (stmt.op === '=') {
        if (val.kind === 'int') {
          const checked = checkBounds(val.value, arr.elemTy, 'array store');
          arr.items[idx.value] = { kind: 'int', value: checked, ty: arr.elemTy };
        } else {
          arr.items[idx.value] = cloneVal(val);
        }
        return;
      }
      const cur = arr.items[idx.value];
      if (cur.kind !== 'int' || val.kind !== 'int') {
        throw new ProofTrap(`cannot apply ${stmt.op} to array element`);
      }
      const ty = coerceType(cur.ty, val.ty);
      const raw = stmt.op === '+=' ? cur.value + val.value : cur.value - val.value;
      arr.items[idx.value] = { kind: 'int', value: checkBounds(raw, ty, stmt.op), ty };
      return;
    }
    case 'if': {
      const cond = evalExpr(stmt.cond, ctx);
      if (cond.kind !== 'bool') throw new ProofTrap('if condition must be bool');
      const branch = cond.value ? stmt.thenBranch : stmt.elseBranch ?? [];
      for (const s of branch) evalStmt(s, ctx);
      return;
    }
    case 'while': {
      while (true) {
        const cond = evalExpr(stmt.cond, ctx);
        if (cond.kind !== 'bool') throw new ProofTrap('while condition must be bool');
        if (!cond.value) break;
        for (const s of stmt.body) evalStmt(s, ctx);
      }
      return;
    }
    case 'return': {
      const val = stmt.expr ? evalExpr(stmt.expr, ctx) : ({ kind: 'bool', value: true } as SimValue);
      throw new ReturnSignal(val);
    }
    case 'expr': {
      evalExpr(stmt.expr, ctx);
      return;
    }
  }
}

function runFunction(fn: ParsedFn, args: Record<string, SimValue>): {
  result: SimValue;
  finalEnv: Map<string, SimValue>;
} {
  const env = new Map<string, SimValue>();
  for (const [k, v] of Object.entries(args)) {
    env.set(k, cloneVal(v));
  }
  const ctx: EvalCtx = { env, steps: 0, maxSteps: 5000, specMode: false };
  let result: SimValue = { kind: 'bool', value: true };
  try {
    for (const stmt of fn.body) {
      evalStmt(stmt, ctx);
    }
  } catch (e) {
    if (e instanceof ReturnSignal) {
      result = e.value;
    } else {
      throw e;
    }
  }
  // Check return type bounds if integer
  if (result.kind === 'int' && (fn.retTy === 'u8' || fn.retTy === 'u16' || fn.retTy === 'u32' || fn.retTy === 'usize')) {
    checkBounds(result.value, fn.retTy, `return value (${fn.retTy})`);
    result = { kind: 'int', value: result.value, ty: fn.retTy };
  }
  return { result, finalEnv: env };
}

function checkClauses(
  clauses: Expr[],
  env: Map<string, SimValue>,
): { ok: boolean; error?: string } {
  for (const c of clauses) {
    const ctx: EvalCtx = { env, steps: 0, maxSteps: 2000, specMode: true };
    const v = evalExpr(c, ctx);
    if (v.kind !== 'bool') return { ok: false, error: 'contract clause did not evaluate to bool' };
    if (!v.value) return { ok: false };
  }
  return { ok: true };
}

function mkArray(nums: number[], elemTy: IntType): SimValue {
  return { kind: 'array', elemTy, items: nums.map((n) => ({ kind: 'int', value: n, ty: elemTy })) };
}

function fmtVal(v: SimValue): string {
  if (v.kind === 'int') return String(v.value);
  if (v.kind === 'bool') return String(v.value);
  return `[${v.items.map(fmtVal).join(', ')}]`;
}

export function parseRattleSnippet(code: string): ParsedFn {
  const toks = tokenize(code);
  const parser = new Parser(toks);
  return parser.parseFunction();
}

// ---------------------------------------------------------------------------
// Public API: Unit Tests & Bounded/Exhaustive Contract Verification
// ---------------------------------------------------------------------------

export function runUnitTests(presetId: PresetConfig['id'], code: string): {
  parseError?: string;
  results: TestCaseResult[];
} {
  let fn: ParsedFn;
  try {
    fn = parseRattleSnippet(code);
  } catch (e) {
    return { parseError: e instanceof Error ? e.message : String(e), results: [] };
  }

  const results: TestCaseResult[] = [];

  if (presetId === 'bank') {
    const cases = [
      {
        label: 'Alice → Bob (50)',
        balances: [100, 50],
        from: 0,
        to: 1,
        amount: 50,
        expectRet: true,
        expectBal: '[50, 100]',
      },
      {
        label: 'Insufficient funds (200)',
        balances: [100, 50],
        from: 0,
        to: 1,
        amount: 200,
        expectRet: false,
        expectBal: '[100, 50]',
      },
      {
        label: 'Zero-value transfer (0)',
        balances: [40, 60],
        from: 1,
        to: 0,
        amount: 0,
        expectRet: true,
        expectBal: '[40, 60]',
      },
    ];
    for (const c of cases) {
      try {
        const { result, finalEnv } = runFunction(fn, {
          balances: mkArray(c.balances, 'u32'),
          from: { kind: 'int', value: c.from, ty: 'usize' },
          to: { kind: 'int', value: c.to, ty: 'usize' },
          amount: { kind: 'int', value: c.amount, ty: 'u32' },
        });
        const balStr = fmtVal(finalEnv.get('balances')!);
        const passed = result.kind === 'bool' && result.value === c.expectRet && balStr === c.expectBal;
        results.push({
          label: c.label,
          passed,
          detail: passed
            ? `returned ${fmtVal(result)}, balances = ${balStr}`
            : `expected (${c.expectRet}, ${c.expectBal}), got (${fmtVal(result)}, ${balStr})`,
        });
      } catch (e) {
        results.push({
          label: c.label,
          passed: false,
          detail: e instanceof Error ? e.message : String(e),
        });
      }
    }
  } else if (presetId === 'average') {
    const cases = [
      { left: 20, right: 30, expect: 25 },
      { left: 100, right: 50, expect: 75 },
      { left: 0, right: 0, expect: 0 },
    ];
    for (const c of cases) {
      try {
        const { result } = runFunction(fn, {
          left: { kind: 'int', value: c.left, ty: 'u8' },
          right: { kind: 'int', value: c.right, ty: 'u8' },
        });
        const passed = result.kind === 'int' && result.value === c.expect;
        results.push({
          label: `average(${c.left}, ${c.right}) == ${c.expect}`,
          passed,
          detail: passed ? `returned ${fmtVal(result)}` : `expected ${c.expect}, got ${fmtVal(result)}`,
        });
      } catch (e) {
        results.push({
          label: `average(${c.left}, ${c.right})`,
          passed: false,
          detail: e instanceof Error ? e.message : String(e),
        });
      }
    }
  } else if (presetId === 'vec-at') {
    const cases = [
      { arr: [10, 20, 30], idx: 0, expect: 10 },
      { arr: [10, 20, 30], idx: 2, expect: 30 },
    ];
    for (const c of cases) {
      try {
        const { result } = runFunction(fn, {
          arr: mkArray(c.arr, 'u8'),
          index: { kind: 'int', value: c.idx, ty: 'usize' },
        });
        const passed = result.kind === 'int' && result.value === c.expect;
        results.push({
          label: `at([${c.arr.join(', ')}], ${c.idx}) == ${c.expect}`,
          passed,
          detail: passed ? `returned ${fmtVal(result)}` : `expected ${c.expect}, got ${fmtVal(result)}`,
        });
      } catch (e) {
        results.push({
          label: `at([${c.arr.join(', ')}], ${c.idx})`,
          passed: false,
          detail: e instanceof Error ? e.message : String(e),
        });
      }
    }
  } else if (presetId === 'weak-spec') {
    const cases = [
      { xs: [], expect: '[]' },
      { xs: [3, 1, 2], expect: '[1, 2, 3]' },
    ];
    for (const c of cases) {
      try {
        const { result } = runFunction(fn, { xs: mkArray(c.xs, 'u8') });
        const got = fmtVal(result);
        const passed = got === c.expect;
        results.push({
          label: `sort([${c.xs.join(', ')}]) == ${c.expect}`,
          passed,
          detail: passed ? `returned ${got}` : `expected ${c.expect}, got ${got}`,
        });
      } catch (e) {
        results.push({
          label: `sort([${c.xs.join(', ')}])`,
          passed: false,
          detail: e instanceof Error ? e.message : String(e),
        });
      }
    }
  }

  return { results };
}

export function verifyContract(presetId: PresetConfig['id'], code: string): VerifyResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let fn: ParsedFn;
  try {
    fn = parseRattleSnippet(code);
  } catch (e) {
    return {
      ok: false,
      verdict: 'PARSE_ERROR',
      parseError: e instanceof Error ? e.message : String(e),
      headline: 'Syntax error — could not parse snippet',
      checkedCases: 0,
      elapsedMs: 0,
    };
  }

  let checked = 0;
  const elapsed = () =>
    Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));

  const runSingleCase = (
    args: Record<string, SimValue>,
    oldBindings: Record<string, SimValue>,
    inputLabel: string,
  ): VerifyResult | null => {
    // 1. Check requires clauses
    const reqEnv = new Map<string, SimValue>();
    for (const [k, v] of Object.entries(args)) reqEnv.set(k, cloneVal(v));
    if (fn.requires.length > 0) {
      try {
        const req = checkClauses(fn.requires, reqEnv);
        if (req.error) {
          return {
            ok: false,
            verdict: 'REJECTED',
            headline: 'Precondition error',
            checkedCases: checked,
            elapsedMs: elapsed(),
            counterexample: { inputs: inputLabel, reason: req.error, clause: 'requires' },
          };
        }
        if (!req.ok) return null; // Input outside precondition — skipped
      } catch (e) {
        return {
          ok: false,
          verdict: 'REJECTED',
          headline: 'Precondition evaluation failed',
          checkedCases: checked,
          elapsedMs: elapsed(),
          counterexample: {
            inputs: inputLabel,
            reason: e instanceof Error ? e.message : String(e),
            clause: 'requires',
          },
        };
      }
    }

    checked++;

    // 2. Execute body with strict Rattle overflow & OOB traps
    let out: { result: SimValue; finalEnv: Map<string, SimValue> };
    try {
      out = runFunction(fn, args);
    } catch (e) {
      return {
        ok: false,
        verdict: 'REJECTED',
        headline: 'Proof obligation failed (UB / overflow / OOB)',
        checkedCases: checked,
        elapsedMs: elapsed(),
        counterexample: {
          inputs: inputLabel,
          reason: e instanceof Error ? e.message : String(e),
          clause: 'body safety',
        },
      };
    }

    // 3. Check ensures clauses
    const ensEnv = new Map<string, SimValue>();
    for (const [k, v] of out.finalEnv.entries()) ensEnv.set(k, v);
    for (const [k, v] of Object.entries(oldBindings)) ensEnv.set(k, v);
    ensEnv.set('result', out.result);

    if (fn.ensures.length > 0) {
      try {
        const ens = checkClauses(fn.ensures, ensEnv);
        if (!ens.ok) {
          const extra =
            presetId === 'bank' && out.finalEnv.get('balances')
              ? `balances became ${fmtVal(out.finalEnv.get('balances')!)} (returned ${fmtVal(out.result)})`
              : `returned ${fmtVal(out.result)}`;
          return {
            ok: false,
            verdict: 'REJECTED',
            headline: 'Postcondition (`ensures`) violated',
            checkedCases: checked,
            elapsedMs: elapsed(),
            counterexample: {
              inputs: inputLabel,
              reason: ens.error ?? 'ensures clause evaluated to false',
              clause: 'ensures',
              output: extra,
            },
          };
        }
      } catch (e) {
        return {
          ok: false,
          verdict: 'REJECTED',
          headline: 'Postcondition evaluation failed',
          checkedCases: checked,
          elapsedMs: elapsed(),
          counterexample: {
            inputs: inputLabel,
            reason: e instanceof Error ? e.message : String(e),
            clause: 'ensures',
          },
        };
      }
    }

    return null;
  };

  if (presetId === 'bank') {
    const ledgers = [
      [100, 50],
      [50, 0],
      [0, 100],
      [100, 50, 25],
    ];
    const amounts = [50, 10, 1, 0, 100];
    // Order self-transfers early so Alice -> Alice surfaces cleanly first
    for (const ledger of ledgers) {
      const ids = Array.from({ length: ledger.length + 1 }, (_, i) => i); // includes 1 OOB fake ID
      for (const from of ids) {
        const toOrder = [from, ...ids.filter((id) => id !== from)];
        for (const to of toOrder) {
          for (const amount of amounts) {
            const bal = mkArray(ledger, 'u32');
            const fail = runSingleCase(
              {
                balances: bal,
                from: { kind: 'int', value: from, ty: 'usize' },
                to: { kind: 'int', value: to, ty: 'usize' },
                amount: { kind: 'int', value: amount, ty: 'u32' },
              },
              { old_balances: cloneVal(bal) },
              `balances = [${ledger.join(', ')}], from = ${from}, to = ${to}, amount = ${amount}`,
            );
            if (fail) return fail;
          }
        }
      }
    }
    return {
      ok: true,
      verdict: 'PROVED',
      headline: `Contract holds across all ${checked.toLocaleString('en-US')} checked bank states`,
      checkedCases: checked,
      elapsedMs: elapsed(),
      note: 'No self-transfer duplication, fake-ID OOB access, or u32 underflow/overflow found.',
    };
  }

  if (presetId === 'average') {
    // Check high-signal boundary pairs first so 255 + 1 surfaces immediately, then exhaust all 65,536
    const priority: [number, number][] = [
      [255, 1],
      [255, 255],
      [128, 128],
      [0, 0],
    ];
    for (const [l, r] of priority) {
      const fail = runSingleCase(
        { left: { kind: 'int', value: l, ty: 'u8' }, right: { kind: 'int', value: r, ty: 'u8' } },
        {},
        `left = ${l}, right = ${r}`,
      );
      if (fail) return fail;
    }
    for (let l = 0; l <= 255; l++) {
      for (let r = 0; r <= 255; r++) {
        const fail = runSingleCase(
          { left: { kind: 'int', value: l, ty: 'u8' }, right: { kind: 'int', value: r, ty: 'u8' } },
          {},
          `left = ${l}, right = ${r}`,
        );
        if (fail) return fail;
      }
    }
    return {
      ok: true,
      verdict: 'PROVED',
      headline: 'Contract proved exhaustively across all 65,536 u8 × u8 pairs',
      checkedCases: 65536,
      elapsedMs: elapsed(),
      note: 'Because u8 × u8 is finite (65,536 inputs), this check is actually exhaustive!',
    };
  }

  if (presetId === 'vec-at') {
    const arrays = [[], [10], [10, 20], [10, 20, 30], [5, 15, 25, 35]];
    for (const arr of arrays) {
      for (let idx = 0; idx <= arr.length + 1; idx++) {
        const fail = runSingleCase(
          { arr: mkArray(arr, 'u8'), index: { kind: 'int', value: idx, ty: 'usize' } },
          {},
          `arr = [${arr.join(', ')}], index = ${idx}`,
        );
        if (fail) return fail;
      }
    }
    return {
      ok: true,
      verdict: 'PROVED',
      headline: `Safe across all ${checked} checked (slice, index) pairs`,
      checkedCases: checked,
      elapsedMs: elapsed(),
      note: 'Every caller satisfying `requires` is guaranteed in-bounds — Rattle emits zero runtime bounds checks.',
    };
  }

  // weak-spec (sort)
  const inputs: number[][] = [[]];
  const vals = [1, 2, 3];
  for (const a of vals) {
    inputs.push([a]);
    for (const b of vals) {
      inputs.push([a, b]);
      for (const c of vals) {
        inputs.push([a, b, c]);
        for (const d of vals) {
          inputs.push([a, b, c, d]);
        }
      }
    }
  }
  for (const xs of inputs) {
    const fail = runSingleCase({ xs: mkArray(xs, 'u8') }, {}, `xs = [${xs.join(', ')}]`);
    if (fail) return fail;
  }

  // Detect if the user still has the weak spec without is_permutation
  const mentionsPerm = code.includes('is_permutation');
  return {
    ok: true,
    verdict: 'PROVED',
    headline: mentionsPerm
      ? `Strong contract holds across all ${checked} bounded slices`
      : `PROVED — but watch out: your spec is too weak! (${checked} slices checked)`,
    checkedCases: checked,
    elapsedMs: elapsed(),
    note: mentionsPerm
      ? 'Output is both sorted AND a permutation of the input on every tested slice.'
      : 'Your `ensures` clause only checks `is_sorted(result)`, so returning `[]` satisfies the proof! Click “Strengthen Spec” to add `&& is_permutation(result, xs)`.',
  };
}
