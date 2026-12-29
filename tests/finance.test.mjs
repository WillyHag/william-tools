import test from "node:test";
import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const require=createRequire(import.meta.url), ts=require("typescript");
function compile(relative,dependencies={}) {
  const filename=fileURLToPath(new URL(relative,import.meta.url)), m=new Module(filename);
  m.filename=filename;
  m.require=id=>Object.hasOwn(dependencies,id)?dependencies[id]:require(id);
  m._compile(ts.transpileModule(readFileSync(filename,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,filename);
  return m.exports;
}
const budget=compile("../app/budget/budget-core.ts");
const annual=compile("../app/aarsplan/annual-core.ts",{"../budget/budget-core":budget});
const f=compile("../app/finance/finance-core.ts",{"../budget/budget-core":budget,"../aarsplan/annual-core":annual});
const start="2027-01";
test("scenario removes several specific posts and changes a selected amount without altering the base",()=>{
  const data=f.blankFinance(start);
  const loan=annual.entry("Boliglån","expense",900000,start);
  const insurance=annual.entry("Boligforsikring","expense",90000,start,"quarterly");
  const power=annual.entry("Strøm","expense",150000,start);
  const unrelated=annual.entry("Studielån","expense",180000,start);
  insurance.overrides["2027-04"]=95000;
  data.plan.entries=[loan,insurance,power,unrelated];
  const before=JSON.stringify(data);
  const scenario={id:"s",name:"Eie til leie",start:"2027-03",adjustments:[
    ...[loan,insurance,power].map((e,i)=>({id:"r"+i,name:e.name,kind:"expense",entryId:e.id,action:"remove",monthly:0})),
    {id:"change",name:unrelated.name,kind:"expense",entryId:unrelated.id,action:"set",monthly:160000}
  ]};
  assert.ok(f.parseFinance(JSON.stringify({...data,scenarios:[scenario]})));
  const plan=f.simulate(data,scenario), months=annual.project(plan);
  assert.equal(JSON.stringify(data),before);
  assert.equal(months[1].expense,1230000);
  assert.equal(months[2].expense,160000);
  assert.equal(months[3].expense,160000);
  assert.equal(months[6].expense,160000);
  assert.equal(annual.amountAt(plan.entries[1],"2027-04"),0);
  assert.ok(f.parseFinance(JSON.stringify({...data,plan,scenarios:[scenario]})));
});
test("finite removal and set affect only the selected payment periods",()=>{
  const data=f.blankFinance(start), e=annual.entry("Strøm","expense",100000,start);
  data.plan.entries=[e];
  const plan=f.simulate(data,{id:"s",name:"Test",start:"2027-02",adjustments:[
    {id:"r",name:e.name,kind:"expense",entryId:e.id,action:"remove",monthly:0,end:"2027-03"}
  ]});
  assert.deepEqual(annual.project(plan).slice(0,4).map(m=>m.expense),[100000,0,0,100000]);
});
test("goal icons and deadlines survive backup; old goals remain valid",()=>{
  const data=f.blankFinance(start);
  data.goals=[{id:"g",name:"Reise",target:100000,saved:0,monthly:0,deadline:"2027-12-31",icon:"plane"}];
  assert.deepEqual(f.parseFinance(JSON.stringify(data)).goals,data.goals);
  delete data.goals[0].icon;
  assert.ok(f.parseFinance(JSON.stringify(data)));
  data.goals[0].icon="unknown";
  assert.equal(f.parseFinance(JSON.stringify(data)),null);
});
test("legacy budget migration preserves cents and leaves source untouched",()=>{
  const raw=JSON.stringify({monthlyIncome:35000.25,expenses:[{id:"e",name:"Leie",amount:10000.5,category:"Bolig",date:"",recurring:true}],savingsGoals:[{id:"g",name:"Reise",target:20000,saved:1000,deadline:"",icon:""}]});
  const result=f.migrateBudget(raw,start);
  assert.ok(result);assert.equal(result.plan.entries[0].amount,3500025);
  assert.equal(result.plan.entries[1].id,"e");
  assert.equal(f.budgetSummary(result).free,2499975);
  assert.equal(result.goals[0].monthly,0);
  assert.equal(f.migrateBudget("{bad",start),null);
  assert.equal(JSON.parse(raw).monthlyIncome,35000.25);
});
test("applying a permanent scenario updates the baseline and preserves monthly exceptions",()=>{
  const data=f.blankFinance(start),rent=annual.entry("Bolig","expense",100000,start);
  rent.overrides["2027-02"]=120000;data.plan.entries=[rent];
  const plan=f.simulate(data,{id:"s",name:"Ny bolig",start,adjustments:[
    {id:"a",name:"Endring",kind:"expense",monthly:-20000,entryId:rent.id}
  ]});
  assert.equal(f.budgetSummary({...data,plan}).fixed,80000);
  assert.equal(annual.project(plan)[1].expense,120000);
  assert.equal(data.plan.entries[0].amount,100000);
  assert.ok(f.parseFinance(JSON.stringify({...data,plan})));
});
test("annual migration preserves monthly overrides and independent records",()=>{
  const p=annual.emptyPlan(start);
  const e=annual.entry("Forsikring","expense",120000,start,"quarterly");
  e.overrides["2027-04"]=140000;p.entries.push(e);
  const result=f.migrateAnnual(JSON.stringify(p));assert.ok(result);
  const m=annual.project(result.plan);
  assert.equal(m[0].expense,120000);assert.equal(m[1].expense,0);
  assert.equal(m[3].expense,140000);assert.equal(m[11].expense,0);
  assert.equal(f.budgetSummary(result).fixed,40000);
  assert.equal(annual.summarize(m).end,-500000);
});
test("payment frequencies, partial years and balance reconcile",()=>{
  const p=annual.emptyPlan(start);p.balance=100000;
  for(const freq of ["monthly","quarterly","semiannual","annual","once"])
    p.entries.push(annual.entry(freq,"expense",12000,"2027-03",freq));
  const m=annual.project(p),s=annual.summarize(m);
  assert.equal(m[0].expense,0);assert.equal(m[2].expense,60000);
  assert.equal(s.expense,(10+4+2+1+1)*12000);
  assert.equal(s.end,p.balance+s.flow);
});
test("scenario is isolated, supports targeted periodic changes and finite additions",()=>{
  const data=f.blankFinance(start);
  const rent=annual.entry("Bolig","expense",100000,start,"quarterly");
  data.plan.entries=[rent,annual.entry("Lønn","income",4000000,start)];
  const before=JSON.stringify(data);
  const scenario={id:"s",name:"Test",start:"2027-04",adjustments:[
    {id:"a",name:"Mindre bolig",kind:"expense",monthly:-20000,entryId:rent.id},
    {id:"b",name:"Ekstra",kind:"saving",monthly:10000,end:"2027-05"}
  ]};
  const p=f.simulate(data,scenario),m=annual.project(p);
  assert.equal(JSON.stringify(data),before);
  assert.equal(m[3].expense,80000);assert.equal(m[4].saving,10000);
  assert.equal(m[5].saving,0);assert.equal(m[6].expense,80000);
});
test("goals distinguish recorded savings and linked contributions",()=>{
  const data=f.blankFinance(start),saving=annual.entry("Sparing","saving",100000,start);
  data.plan.entries=[saving];
  const g={id:"g",name:"Mål",target:1000000,saved:200000,monthly:0,deadline:"2027-04-30",entryId:saving.id};
  const stats=f.goalStats(g,data,start);
  assert.equal(stats.remaining,800000);assert.equal(stats.months,8);
  assert.equal(stats.required,200000);assert.equal(stats.completion,"2027-08");
  assert.equal(f.budgetSummary(data).saving,100000);
});
test("history aggregates invoices by month and excludes missing months",()=>{
  const h=[{id:"1",name:"A",category:"Strøm",date:"2027-01-01",amount:10000},
    {id:"2",name:"B",category:"Strøm",date:"2027-01-22",amount:30000},
    {id:"3",name:"C",category:"Strøm",date:"2027-03-01",amount:20000}];
  const s=f.historyStats(h,"Strøm","2027-03");
  assert.equal(s.average,30000);assert.equal(s.high[1],40000);assert.equal(s.values.length,2);
});
test("versioned backup round trip and invalid or duplicate records rejected",()=>{
  const data=f.exampleFinance(start);
  for(let i=0;i<10;i++){
    data.plan.entries[0].amount+=25;
    assert.deepEqual(f.parseFinance(JSON.stringify(data)),data);
  }
  assert.equal(f.parseFinance("{bad"),null);
  assert.equal(f.parseFinance(JSON.stringify({...data,version:9})),null);
  data.plan.entries.push(data.plan.entries[0]);
  assert.equal(f.parseFinance(JSON.stringify(data)),null);
});
