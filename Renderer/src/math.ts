// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

/**
 * Constrained, deterministic expression evaluator for MarkAll computed
 * documents. No filesystem, network, or arbitrary code execution: a small
 * recursive-descent parser supports numbers, variables, the standard
 * arithmetic and comparison operators, conditionals, and a fixed set of
 * mathematical functions.
 */

export type ExprValue = number | boolean;

export interface ExprContext {
  variables: Map<string, ExprValue>;
  /** Maximum iterations for summation, to bound runtime. */
  maxIterations?: number;
}

const FUNCTIONS = new Set<string>([
  'abs', 'sqrt', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2',
  'sinh', 'cosh', 'tanh', 'exp', 'log', 'log10', 'ln', 'pow', 'floor',
  'ceil', 'round', 'min', 'max', 'sign', 'mod',
]);

const BUILTIN_CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};

export interface EvalResult {
  value: ExprValue;
  /** Variables referenced during evaluation. */
  referenced: Set<string>;
  /** Errors encountered, if any. */
  errors: string[];
}

// Cache only syntax. Each sample still evaluates against its own variable scope.
const expressions = new Map<string, Node>();

/** Evaluate an expression string against a context. */
export function evaluate(expr: string, ctx: ExprContext): EvalResult {
  const errors: string[] = [];
  const referenced = new Set<string>();
  let ast = expressions.get(expr);
  try {
    if (!ast) {
      const parser = new Parser(expr);
      ast = parser.parseExpression();
      parser.expectEnd();
      if (expr.length <= 2048) {
        if (expressions.size >= 128) expressions.clear();
        expressions.set(expr, ast);
      }
    }
  } catch (err) {
    errors.push((err as Error).message);
    return { value: NaN, referenced, errors };
  }
  const value = evalNode(ast, ctx, referenced, errors, ctx.maxIterations ?? 10000);
  return { value, referenced, errors };
}

/** Detect circular variable references given a set of definitions. */
export function detectCircularVars(defs: Map<string, string>): string[][] {
  const deps = new Map<string, Set<string>>();
  for (const [name, expr] of defs) {
    const set = new Set<string>();
    const parser = new Parser(expr);
    try {
      const ast = parser.parseExpression();
      collectRefs(ast, set);
    } catch {
      // ignore parse errors here; evaluate reports them.
    }
    deps.set(name, set);
  }
  const cycles: string[][] = [];
  const state = new Map<string, 'white' | 'gray' | 'black'>();
  const dfs = (node: string, stack: string[]) => {
    state.set(node, 'gray');
    stack.push(node);
    for (const dep of deps.get(node) ?? []) {
      const s = state.get(dep);
      if (s === 'gray') {
        const idx = stack.indexOf(dep);
        if (idx >= 0) cycles.push([...stack.slice(idx), dep]);
      } else if (s !== 'black') {
        dfs(dep, stack);
      }
    }
    stack.pop();
    state.set(node, 'black');
  };
  for (const name of defs.keys()) if (!state.has(name)) dfs(name, []);
  return cycles;
}

function collectRefs(node: Node, set: Set<string>): void {
  if (node.type === 'var') set.add(node.name);
  if (node.type === 'unary') collectRefs(node.operand, set);
  for (const child of node.children ?? []) collectRefs(child, set);
}

type Node =
  | { type: 'num'; value: number; children?: never }
  | { type: 'var'; name: string; children?: never }
  | { type: 'bool'; value: boolean; children?: never }
  | { type: 'unary'; op: string; operand: Node; children?: [Node] }
  | { type: 'binary'; op: string; left: Node; right: Node; children: [Node, Node] }
  | { type: 'call'; name: string; args: Node[]; children: Node[] }
  | { type: 'cond'; cond: Node; then: Node; else: Node; children: [Node, Node, Node] };

class Parser {
  private pos = 0;
  constructor(private src: string) {}

  parseExpression(): Node {
    return this.parseCond();
  }

  expectEnd(): void {
    this.skipWs();
    if (this.pos < this.src.length) {
      throw new Error(`Unexpected character at ${this.pos}: ${this.src[this.pos]}`);
    }
  }

  private parseCond(): Node {
    const cond = this.parseOr();
    this.skipWs();
    if (this.peek() === '?') {
      this.pos += 1;
      const then = this.parseCond();
      this.skipWs();
      if (this.peek() !== ':') throw new Error('Expected ":" in conditional');
      this.pos += 1;
      const els = this.parseCond();
      return { type: 'cond', cond, then, else: els, children: [cond, then, els] };
    }
    return cond;
  }

  private parseOr(): Node {
    let left = this.parseAnd();
    while (this.matchTok('||')) {
      const right = this.parseAnd();
      left = { type: 'binary', op: '||', left, right, children: [left, right] };
    }
    return left;
  }

  private parseAnd(): Node {
    let left = this.parseEq();
    while (this.matchTok('&&')) {
      const right = this.parseEq();
      left = { type: 'binary', op: '&&', left, right, children: [left, right] };
    }
    return left;
  }

  private parseEq(): Node {
    let left = this.parseRel();
    while (true) {
      const op = this.matchTok('==') ?? this.matchTok('!=');
      if (!op) break;
      const right = this.parseRel();
      left = { type: 'binary', op, left, right, children: [left, right] };
    }
    return left;
  }

  private parseRel(): Node {
    let left = this.parseAdd();
    while (true) {
      const op = this.matchTok('<=') ?? this.matchTok('>=') ?? this.matchTok('<') ?? this.matchTok('>');
      if (!op) break;
      const right = this.parseAdd();
      left = { type: 'binary', op, left, right, children: [left, right] };
    }
    return left;
  }

  private parseAdd(): Node {
    let left = this.parseMul();
    while (true) {
      const op = this.matchTok('+') ?? this.matchTok('-');
      if (!op) break;
      const right = this.parseMul();
      left = { type: 'binary', op, left, right, children: [left, right] };
    }
    return left;
  }

  private parseMul(): Node {
    let left = this.parseUnary();
    while (true) {
      const op = this.matchTok('*') ?? this.matchTok('/') ?? this.matchTok('%');
      if (!op) break;
      const right = this.parseUnary();
      left = { type: 'binary', op, left, right, children: [left, right] };
    }
    return left;
  }

  private parseUnary(): Node {
    this.skipWs();
    const op = this.matchTok('!') ?? this.matchTok('-') ?? this.matchTok('+');
    if (op) {
      const operand = this.parseUnary();
      return { type: 'unary', op, operand, children: [operand] };
    }
    return this.parsePower();
  }

  private parsePower(): Node {
    const base = this.parseAtom();
    if (this.matchTok('^')) {
      const exp = this.parseUnary();
      return { type: 'binary', op: '^', left: base, right: exp, children: [base, exp] };
    }
    return base;
  }

  private parseAtom(): Node {
    this.skipWs();
    const ch = this.peek();
    if (ch === '(') {
      this.pos += 1;
      const inner = this.parseCond();
      this.skipWs();
      if (this.peek() !== ')') throw new Error('Expected ")"');
      this.pos += 1;
      return inner;
    }
    if (ch === '"' || ch === "'") throw new Error('Strings are not supported');
    if (ch && /[0-9.]/.test(ch)) {
      const start = this.pos;
      while (this.pos < this.src.length && /[0-9.eE+-]/.test(this.src[this.pos]!)) {
        // Stop a leading + or - from being consumed as an operator.
        if ((this.src[this.pos] === '+' || this.src[this.pos] === '-') && this.pos > start && !/[eE]/.test(this.src[this.pos - 1]!)) break;
        this.pos += 1;
      }
      const text = this.src.slice(start, this.pos);
      const n = Number.parseFloat(text);
      if (Number.isNaN(n)) throw new Error(`Invalid number: ${text}`);
      return { type: 'num', value: n };
    }
    if (ch && /[A-Za-z_]/.test(ch)) {
      const start = this.pos;
      while (this.pos < this.src.length && /[A-Za-z0-9_]/.test(this.src[this.pos]!)) this.pos += 1;
      const name = this.src.slice(start, this.pos);
      this.skipWs();
      if (this.peek() === '(') {
        if (!FUNCTIONS.has(name)) throw new Error(`Unknown function: ${name}`);
        this.pos += 1;
        const args: Node[] = [];
        this.skipWs();
        if (this.peek() !== ')') {
          args.push(this.parseCond());
          while (this.matchTok(',')) args.push(this.parseCond());
        }
        this.skipWs();
        if (this.peek() !== ')') throw new Error('Expected ")" in call');
        this.pos += 1;
        return { type: 'call', name, args, children: args };
      }
      if (name === 'true') return { type: 'bool', value: true };
      if (name === 'false') return { type: 'bool', value: false };
      return { type: 'var', name };
    }
    throw new Error(`Unexpected character at ${this.pos}: ${ch ?? '<end>'}`);
  }

  private peek(): string | undefined {
    return this.src[this.pos];
  }

  private skipWs(): void {
    while (this.pos < this.src.length && /\s/.test(this.src[this.pos]!)) this.pos += 1;
  }

  private matchTok(tok: string): string | null {
    this.skipWs();
    if (this.src.slice(this.pos, this.pos + tok.length) === tok) {
      this.pos += tok.length;
      return tok;
    }
    return null;
  }
}

function evalNode(
  node: Node,
  ctx: ExprContext,
  referenced: Set<string>,
  errors: string[],
  budget: number,
): ExprValue {
  switch (node.type) {
    case 'num':
      return node.value;
    case 'bool':
      return node.value;
    case 'var': {
      referenced.add(node.name);
      if (!ctx.variables.has(node.name) && Object.hasOwn(BUILTIN_CONSTANTS,node.name)) return BUILTIN_CONSTANTS[node.name]!;
      const v = ctx.variables.get(node.name);
      if (v === undefined) {
        errors.push(`Undefined variable: ${node.name}`);
        return NaN;
      }
      return v;
    }
    case 'unary': {
      const v = evalNode(node.operand, ctx, referenced, errors, budget);
      if (node.op === '-') return -toNum(v);
      if (node.op === '+') return toNum(v);
      if (node.op === '!') return !toBool(v);
      return NaN;
    }
    case 'binary': {
      const l = evalNode(node.left, ctx, referenced, errors, budget);
      const r = evalNode(node.right, ctx, referenced, errors, budget);
      switch (node.op) {
        case '+': return toNum(l) + toNum(r);
        case '-': return toNum(l) - toNum(r);
        case '*': return toNum(l) * toNum(r);
        case '/': return toNum(l) / toNum(r);
        case '%': return toNum(l) % toNum(r);
        case '^': return Math.pow(toNum(l), toNum(r));
        case '<': return toNum(l) < toNum(r);
        case '>': return toNum(l) > toNum(r);
        case '<=': return toNum(l) <= toNum(r);
        case '>=': return toNum(l) >= toNum(r);
        case '==': return l === r;
        case '!=': return l !== r;
        case '&&': return toBool(l) && toBool(r);
        case '||': return toBool(l) || toBool(r);
      }
      return NaN;
    }
    case 'cond': {
      const c = evalNode(node.cond, ctx, referenced, errors, budget);
      return toBool(c) ? evalNode(node.then, ctx, referenced, errors, budget) : evalNode(node.else, ctx, referenced, errors, budget);
    }
    case 'call': {
      const args = node.args.map((a) => evalNode(a, ctx, referenced, errors, budget));
      return callFunc(node.name, args.map(toNum), errors, budget);
    }
  }
}

function callFunc(name: string, args: number[], errors: string[], budget: number): number {
  const n = args[0] ?? 0;
  switch (name) {
    case 'abs': return Math.abs(n);
    case 'sqrt': return Math.sqrt(n);
    case 'sin': return Math.sin(n);
    case 'cos': return Math.cos(n);
    case 'tan': return Math.tan(n);
    case 'asin': return Math.asin(n);
    case 'acos': return Math.acos(n);
    case 'atan': return Math.atan(n);
    case 'atan2': return Math.atan2(n, args[1] ?? 0);
    case 'sinh': return Math.sinh(n);
    case 'cosh': return Math.cosh(n);
    case 'tanh': return Math.tanh(n);
    case 'exp': return Math.exp(n);
    case 'ln':
    case 'log': return Math.log(n);
    case 'log10': return Math.log10(n);
    case 'pow': return Math.pow(n, args[1] ?? 0);
    case 'floor': return Math.floor(n);
    case 'ceil': return Math.ceil(n);
    case 'round': return Math.round(n);
    case 'min': return Math.min(...args);
    case 'max': return Math.max(...args);
    case 'sign': return Math.sign(n);
    case 'mod': return n % (args[1] ?? 1);
    default:
      errors.push(`Unknown function: ${name}`);
      return NaN;
  }
}

function toNum(v: ExprValue): number {
  return typeof v === 'boolean' ? (v ? 1 : 0) : v;
}

function toBool(v: ExprValue): boolean {
  return typeof v === 'boolean' ? v : v !== 0 && !Number.isNaN(v);
}
