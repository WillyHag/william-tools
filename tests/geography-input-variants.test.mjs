import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const {previewInputVariant}=require("../features/games/geography/input-variants.ts");
test("bare forhåndsvisning aktiverer sammenligningsvariantene",()=>{
  for(const variant of ["a","b","c","d"]){
    assert.equal(previewInputVariant(variant,{VERCEL_ENV:"preview",NODE_ENV:"production"}),variant);
    assert.equal(previewInputVariant(variant,{VERCEL_ENV:"production",NODE_ENV:"production",SPILL_PUBLIC_BETA:"1"}),"a");
    assert.equal(previewInputVariant(variant,{NODE_ENV:"production"}),"a");
  }
  assert.equal(previewInputVariant(["c"],{VERCEL_ENV:"preview"}),"a");
  assert.equal(previewInputVariant("unknown",{VERCEL_ENV:"preview"}),"a");
});
