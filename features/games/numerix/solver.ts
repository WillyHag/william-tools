import { calculate, operators, type Operator } from "./arithmetic";

export type Shape = { key: string; op?: Operator; parts?: Shape[] };
export type Tile = { id: string; value: number; expression: string; shape?: Shape };
export type Step = { a: string; b: string; op: Operator; value: number };
type Node = { id: string; value: number; key: string; op?: Operator; parts?: Node[]; cost: number; divisions: number; clean: boolean; first: string[] };
export type Solution = { key: string; steps: Step[]; cost: number; divisions: number; clean: boolean; openings: string[]; expression: string };
export const tiles = (numbers: readonly number[]): Tile[] => numbers.map((value, i) => ({ id: "n" + i, value, expression: String(value), shape: { key: "n" + value } }));
export function combineShape(a: Shape, b: Shape, op: Operator): Shape {
  const sum=op === "+" || op === "−", terms: string[] = [];
  function collect(n: Shape, sign: number) {
    if (n.parts && (sum ? n.op === "+" || n.op === "−" : n.op === "×" || n.op === "÷")) {
      n.parts.forEach((part,i) => collect(part,sign * (i === 1 && (n.op === "−" || n.op === "÷") ? -1 : 1)));
    } else terms.push((sign > 0 ? "+" : "−") + n.key);
  }
  collect(a,1); collect(b,op === "−" || op === "÷" ? -1 : 1);
  terms.sort();
  return { op, parts:[a,b], key:(sum ? "S" : "P") + "(" + terms.join(",") + ")" };
}

function opening(a: number, b: number, op: Operator): string {
  if ((op === "+" || op === "×") && a > b) [a, b] = [b, a];
  return a + op + b;
}
function neutral(a: number, b: number, op: Operator): boolean {
  return (op === "×" && (a === 1 || b === 1 || a === 0 || b === 0)) ||
    (op === "÷" && (b === 1 || a === 0)) || (op === "+" && (a === 0 || b === 0)) ||
    (op === "−" && (b === 0 || a === b));
}
// Detect cancellation even when it is nested inside a sum or product.
// For example, 8 − (8 − (7 − 4)) contains a cancelling pair of eights.
function cancelsWithin(shape: Shape, sum: boolean): boolean {
  const positive = new Set<string>(), negative = new Set<string>();
  let cancelled = false;
  function visit(n: Shape, sign: number) {
    if (n.parts && (sum ? n.op === "+" || n.op === "−" : n.op === "×" || n.op === "÷")) {
      n.parts.forEach((part, i) => visit(part, sign * (i === 1 && (n.op === "−" || n.op === "÷") ? -1 : 1)));
    } else {
      const own = sign > 0 ? positive : negative, opposite = sign > 0 ? negative : positive;
      if (opposite.has(n.key)) cancelled = true;
      own.add(n.key);
    }
  }
  visit(shape, 1);
  return cancelled;
}
function join(a: Node, b: Node, op: Operator, value: number): Node {
  let parts: Node[] = [a, b];
  if (op === "+" || op === "×") {
    parts = parts.flatMap(n => n.op === op ? n.parts! : [n]).sort((x,y) => x.key < y.key ? -1 : x.key > y.key ? 1 : 0);
  }
  const shape = combineShape(a,b,op), key = shape.key;
  const leafPair = !a.op && !b.op;
  const contains = (n: Node, part: Node) => n.parts?.some(p => p.key === part.key) ?? false;
  const cancel = ((op === "−" || op === "÷") && a.key === b.key) ||
    (op === "−" && a.op === "+" && contains(a,b)) ||
    (op === "÷" && a.op === "×" && contains(a,b)) ||
    (op === "+" && ((a.op === "−" && a.parts?.[1].key === b.key) || (b.op === "−" && b.parts?.[1].key === a.key))) ||
    (op === "×" && ((a.op === "÷" && a.parts?.[1].key === b.key) || (b.op === "÷" && b.parts?.[1].key === a.key)));
  const cost = a.cost + b.cost + (op === "×" ? 1 : op === "÷" ? 2 : 0) +
    (value < 0 ? 2 : 0) + (Math.abs(value) > 50 ? 1 : 0) + (Math.abs(value) > 150 ? 2 : 0);
  return { id: "", value, key, op, parts, cost, divisions: a.divisions + b.divisions + Number(op === "÷"),
    clean: a.clean && b.clean && !neutral(a.value, b.value, op) && !cancel && !cancelsWithin(shape,op === "+" || op === "−"),
    first: [...a.first, ...b.first, ...(leafPair ? [opening(a.value,b.value,op)] : [])] };
}
function leaves(input: readonly Tile[]): Node[] {
  return input.map(t => ({ id:t.id, value:t.value, key:"n" + t.value, cost:0, divisions:0, clean:true, first:[] }));
}
function expression(n: Node): string {
  return n.op ? "(" + n.parts!.map(expression).join(" " + n.op + " ") + ")" : String(n.value);
}

// Merge reordered signed sums and factors, and equal-valued leaves. Distinct
// legal opening moves are retained even when they lead to the same structure.
export function solutions(input: readonly Tile[], target: number): Solution[] {
  if (input.length < 1 || input.length > 4 || !Number.isSafeInteger(target) ||
    input.some(t => calculate(t.value, 0, "+") === null) || new Set(input.map(t => t.id)).size !== input.length) return [];
  const found = new Map<string, Solution>();
  function visit(nodes: Node[], steps: Step[]) {
    if (nodes.length === 1) {
      const n = nodes[0];
      if (n.value !== target) return;
      const old = found.get(n.key);
      const openings = [...new Set([...(old?.openings ?? []), ...(n.clean ? n.first : [])])];
      if (old) {
        if ((n.clean && !old.clean) || (n.clean === old.clean && n.cost < old.cost))
          found.set(n.key, { key:n.key, steps, cost:n.cost, divisions:n.divisions, clean:n.clean, openings, expression:expression(n) });
        else old.openings = openings;
        return;
      }
      found.set(n.key, { key:n.key, steps, cost:n.cost, divisions:n.divisions, clean:n.clean, openings, expression:expression(n) });
      return;
    }
    for (let i=0;i<nodes.length;i++) for (let j=i+1;j<nodes.length;j++) {
      const a=nodes[i], b=nodes[j];
      for (const op of operators) for (const [left,right] of op === "+" || op === "×" ? [[a,b]] : [[a,b],[b,a]]) {
        const value=calculate(left.value,right.value,op);
        if (value === null) continue;
        const id="s" + steps.length;
        const next=join(left,right,op,value); next.id=id;
        visit([...nodes.filter((_,k) => k !== i && k !== j),next], [...steps,{a:left.id,b:right.id,op,value}]);
      }
    }
  }
  visit(leaves(input),[]);
  return [...found.values()].sort((a,b) => Number(b.clean)-Number(a.clean) || a.cost-b.cost || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

// Only one path is needed for an on-demand hint. The search keeps real tile IDs.
export function solveOne(input: readonly Tile[], target: number): Solution | null {
  if (input.length < 1 || input.length > 4 || !Number.isSafeInteger(target) ||
    input.some(t => calculate(t.value,0,"+") === null) || new Set(input.map(t => t.id)).size !== input.length) return null;
  const dead = new Set<string>();
  function search(ts: Tile[], steps: Step[], exprs: string[]): Solution | null {
    if (ts.length === 1) return ts[0].value === target ?
      { key:"", steps, cost:0, divisions:steps.filter(s => s.op === "÷").length, clean:true, openings:[], expression:exprs[0] } : null;
    const key=ts.map(t => t.value).sort((a,b) => a-b).join(",");
    if (dead.has(key)) return null;
    for (let i=0;i<ts.length;i++) for (let j=i+1;j<ts.length;j++) {
      for (const op of operators) for (const [x,y] of op === "+" || op === "×" ? [[i,j]] : [[i,j],[j,i]]) {
        const a=ts[x], b=ts[y], value=calculate(a.value,b.value,op);
        if (value === null || neutral(a.value,b.value,op)) continue;
        const id="s" + steps.length;
        const rest=ts.filter((_,k) => k !== i && k !== j);
        const restExpr=exprs.filter((_,k) => k !== i && k !== j);
        const found=search([...rest,{id,value,expression:""}], [...steps,{a:a.id,b:b.id,op,value}],
          [...restExpr,"(" + exprs[x] + " " + op + " " + exprs[y] + ")"]);
        if (found) return found;
      }
    }
    dead.add(key);
    return null;
  }
  const clean = search([...input],[],input.map(t => t.expression));
  if (clean) return clean;
  // Players may have made a neutral move. It remains legal to finish from there.
  const other = solutions(input,target)[0];
  return other ?? null;
}
