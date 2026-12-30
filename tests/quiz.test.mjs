import test from "node:test";
import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ts = createRequire(import.meta.url)("typescript");
function loadTypeScript(url) {
  const filename = fileURLToPath(url);
  const compiled = new Module(filename);
  compiled._compile(ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, filename);
  return compiled.exports;
}
const { countries, continents, isInContinent } = loadTypeScript(new URL("../app/lib/countries.ts", import.meta.url));
const { findAnswer, normalizeAnswer, elapsedSeconds } = loadTypeScript(new URL("../app/verdensquiz/quiz-core.ts", import.meta.url));

test("Norwegian, English, aliases and diacritics resolve to the same country", () => {
  assert.equal(findAnswer(countries, "Norge")?.english, "Norway");
  assert.equal(findAnswer(countries, "norway")?.norwegian, "Norge");
  assert.equal(findAnswer(countries, "Sor-Korea")?.english, "South Korea");
  assert.equal(findAnswer(countries, "Turkey")?.norwegian, "Tyrkia");
  assert.equal(normalizeAnswer("São Tomé"), "sao tome");
  assert.equal(findAnswer(countries, "unknown"), undefined);
  assert.equal(findAnswer(countries, ""), undefined);
});

test("country ids are unique and cross-continent selection is supported", () => {
  assert.equal(new Set(countries.map(country => country.id)).size, countries.length);
  const russia = findAnswer(countries, "Russia");
  assert.ok(isInContinent(russia, "Europe"));
  assert.ok(isInContinent(russia, "Asia"));
  for (const continent of continents.slice(1)) {
    assert.ok(countries.some(country => isInContinent(country, continent.id)));
  }
});

test("elapsed time includes map penalties and respects a resumed start", () => {
  assert.equal(elapsedSeconds(10999, 1000, 2), 11);
  assert.equal(elapsedSeconds(11000, 1000, 0), 10);
  assert.equal(elapsedSeconds(2000, 5000, 0), 0);
});

test("Q1: every Norwegian, English and alias resolves in the full dataset", () => {
  const variants = countries.flatMap(country =>
    [country.norwegian, country.english, ...(country.aliases ?? [])].map(name => [name, country.id]));
  for (const [name, id] of variants) {
    assert.equal(findAnswer(countries, " " + name.toUpperCase() + " ")?.id, id, name);
  }
  assert.equal(findAnswer(countries, " Côte d'Ivoire ")?.norwegian, "Elfenbenskysten");
  assert.equal(findAnswer(countries, "Guinea – Bissau")?.english, "Guinea-Bissau");
});

test("Q1: character-by-character recognition registers overlaps immediately and ignores duplicates", () => {
  const registered = new Set();
  let input = "";
  const type = text => {
    const accepted = [];
    for (const character of text) {
      input += character;
      const match = findAnswer(countries, input);
      if (match && !registered.has(match.id)) {
        registered.add(match.id);
        accepted.push(match.english);
        input = "";
      }
    }
    return accepted;
  };
  assert.deepEqual(type("UK"), ["United Kingdom"]);
  assert.deepEqual(type("UKRAINE"), ["Ukraine"]);
  assert.deepEqual(type("NIGER"), ["Niger"]);
  assert.deepEqual(type("NIGERIA"), ["Nigeria"]);
  assert.deepEqual(type("NIGER"), []);
  assert.equal(input, "NIGER");
  input = "";
  assert.deepEqual(type("Guinea"), ["Guinea"]);
  assert.deepEqual(type("Guinea-Bissau"), ["Guinea-Bissau"]);
  assert.deepEqual(type("Dominica"), ["Dominica"]);
  assert.deepEqual(type("Dominican Republic"), ["Dominican Republic"]);
  assert.deepEqual(type("NorgeJapan"), ["Norway", "Japan"]);
});

test("duplikater beholdes mens et annet land kan fullføres", () => {
  const { hasCountryContinuation }=loadTypeScript(new URL("../app/verdensquiz/quiz-core.ts",import.meta.url));
  assert.equal(hasCountryContinuation(countries,"UK","united-kingdom"),true);
  assert.equal(hasCountryContinuation(countries,"Guinea","guinea"),true);
  assert.equal(hasCountryContinuation(countries,"Niger","niger"),true);
  assert.equal(hasCountryContinuation(countries,"Nigeria","nigeria"),false);
  assert.equal(hasCountryContinuation(countries,"Norway","norway"),false);
  assert.equal(hasCountryContinuation(countries,"",""),false);
});

test("fortsettelse bruker bare gjenstående godkjente aliaser", () => {
  const {canExtendAnswer}=loadTypeScript(new URL("../app/verdensquiz/quiz-core.ts",import.meta.url));
  for (const [prefix, short, long] of [["UK","united-kingdom","ukraine"],["Niger","niger","nigeria"],["Guinea","guinea","guinea-bissau"]]) {
    assert.equal(canExtendAnswer(countries,prefix,new Set([short])),true);
    assert.equal(canExtendAnswer(countries,prefix,new Set([short,long])),false);
  }
});

test("alle overlappende navn og aliaser kan fortsette til et annet land", () => {
  const {canExtendAnswer}=loadTypeScript(new URL("../app/verdensquiz/quiz-core.ts",import.meta.url));
  const variants=countries.flatMap(c=>[c.norwegian,c.english,...(c.aliases??[])]
    .map(name=>({id:c.id,name,normalized:normalizeAnswer(name)})));
  const prefixes=new Map();
  for(const short of variants) {
    const longer=variants.find(v=>v.id!==short.id && v.normalized.startsWith(short.normalized) && v.normalized.length>short.normalized.length);
    if(longer) prefixes.set(short.normalized,{short,longer});
  }
  for(const name of ["congo","guinea","niger","uk","dominica","us"]) assert.ok(prefixes.has(name),name);
  for(const {short,longer} of prefixes.values()) {
    const registered=new Set([short.id]);
    assert.ok(canExtendAnswer(countries,short.name,registered),short.name+" → "+longer.name);
    assert.ok(!canExtendAnswer(countries,short.name,new Set(countries.map(c=>c.id))),short.name);
  }
});
