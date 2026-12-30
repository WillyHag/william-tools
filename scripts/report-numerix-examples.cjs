/* eslint-disable @typescript-eslint/no-require-imports -- Offline documentation builder. */
const fs=require("node:fs");
require("../tests/game-platform-loader.cjs");
const { levels, assess }=require("../features/games/numerix/difficulty.ts");
const { solvePuzzle }=require("../features/games/numerix/engine.ts");
const rows=JSON.parse(fs.readFileSync("features/games/numerix/catalogue.json","utf8"));
const names={easy:"Lett",medium:"Middels",hard:"Vanskelig",expert:"Ekspert"};
const unreachable={easy:[[1,2,3,4],59],medium:[[2,3,4,5],97],hard:[[4,5,6,7],149],expert:[[6,7,8,9],199]};
let out="# Numerix · oppgaveeksempler\n\nEksemplene kommer fra den versjonerte katalogen. Løsningene er én mulig fremgangsmåte.\n";
for(const level of levels) {
  out+="\n## "+names[level]+"\n\n| Brikker | Mål | Poeng | Mulig løsning |\n| --- | ---: | ---: | --- |\n";
  for(const row of rows[level].slice(0,10)) {
    const numbers=row.slice(0,4),target=row[4],s=solvePuzzle({numbers,target});
    if(!s) throw Error("Ingen løsning");
    out+="| "+numbers.join(", ")+" | "+target+" | "+row[5]+" | "+s.expression+" |\n";
  }
  const other=levels.find(l=>l!==level);
  const row=rows[other][0], rating=assess(row.slice(0,4),row[4]);
  out+="\nAvvist for "+names[level]+": "+row.slice(0,4).join(", ")+" → "+row[4]+
    " får "+rating.score+" poeng og tilhører "+names[rating.level]+".\n";
  const [numbers,target]=unreachable[level];
  if (assess(numbers,target)) throw Error("Eksempelet skal være avvist");
  out+="Avvist som uløselig: "+numbers.join(", ")+" → "+target+".\n";
}
fs.writeFileSync("docs/polymath-phase-2/numerix-examples.md",out);
