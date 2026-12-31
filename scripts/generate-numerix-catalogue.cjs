/* eslint-disable @typescript-eslint/no-require-imports -- Offline catalogue builder. */
const fs = require("node:fs");
require("../tests/game-platform-loader.cjs");
const { assess, canonical, difficultyModel, levels } = require("../features/games/numerix/difficulty.ts");
const { calculate, operators } = require("../features/games/numerix/arithmetic.ts");
let seed = 0x51a7c0de;
function random(n) {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  return (seed >>> 0) % n;
}
function candidate(numbers) {
  const values = [...numbers];
  while (values.length > 1) {
    const a=values.splice(random(values.length),1)[0], b=values.splice(random(values.length),1)[0];
    const op=operators[random(4)], v=calculate(a,b,op);
    if (v === null || (op === "×" && (a === 1 || b === 1 || !a || !b)) ||
      (op === "÷" && (b === 1 || !a)) || (op === "+" && (!a || !b)) ||
      (op === "−" && (!b || a === b))) return null;
    values.push(v);
  }
  return values[0];
}
const requested = Number(process.argv[2] || 1000);
const output = {}, used = new Set();
const start = Date.now();
for (const level of levels) {
  const model=difficultyModel[level], rows=[];
  const numberCounts=new Map(), targetCounts=new Map();
  const numberCap={easy:6,medium:4,hard:3,expert:3}[level];
  const targetCap={easy:45,medium:25,hard:20,expert:15}[level];
  let attempts=0;
  while (rows.length < requested && attempts++ < requested * 1500) {
    const min=level === "easy" ? 1 : 2;
    const numbers=Array.from({length:4},()=>min+random(model.maxNumber-min+1)).sort((a,b)=>a-b);
    const target=candidate(numbers);
    if (target === null || target < 2 || target > model.maxTarget || numbers.includes(target)) continue;
    const key=canonical(numbers,target);
    if (used.has(key)) continue;
    const numberKey=numbers.join("-");
    if ((numberCounts.get(numberKey)||0) >= numberCap || (targetCounts.get(target)||0) >= targetCap) continue;
    const assessment=assess(numbers,target);
    if (!assessment || assessment.level !== level) continue;
    used.add(key); rows.push([...numbers,target,assessment.score]);
    numberCounts.set(numberKey,(numberCounts.get(numberKey)||0)+1);
    targetCounts.set(target,(targetCounts.get(target)||0)+1);
  }
  console.log(level,rows.length,"forsøk",attempts,"tid ms",Date.now()-start);
  if (rows.length !== requested) throw Error("For få oppgaver for " + level);
  output[level]=rows;
}
fs.writeFileSync("features/games/numerix/catalogue.json",JSON.stringify(output)+"\n");
