export type Operator = "+" | "−" | "×" | "÷";
export const operators: readonly Operator[] = ["+", "−", "×", "÷"];

// All intermediate values must be integers within this bound.
export const MAX_ABS = 1_000_000;
export function calculate(a: number, b: number, op: Operator): number | null {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || Math.abs(a) > MAX_ABS || Math.abs(b) > MAX_ABS) return null;
  let value: number;
  switch (op) {
    case "+": value = a + b; break;
    case "−": value = a - b; break;
    case "×": value = a * b; break;
    case "÷": if (b === 0 || a % b !== 0) return null; value = a / b; break;
    default: return null;
  }
  return Number.isSafeInteger(value) && Math.abs(value) <= MAX_ABS ? value : null;
}
