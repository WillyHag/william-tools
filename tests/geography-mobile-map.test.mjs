import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const {compactFrame,resizeFrame}=require("../app/verdensquiz/mobile-map.ts");

test("Mobilrammen fyller formatet innenfor kartets grenser",()=>{
 const world={x:0,y:0,width:1000,height:500};
 for(const ratio of [.4,.65,1,2,3]){
  const v=compactFrame(world,ratio,true);
  assert.ok(Math.abs(v.width/v.height-ratio)<.001);
  assert.ok(v.x>=0&&v.x+v.width<=1000&&v.y>=0&&v.y+v.height<=500);
 }
 const ocean=compactFrame({x:775,y:205,width:355,height:215},.6,false,500);
 assert.ok(ocean.x>=500&&ocean.x+ocean.width<=1500);
});
test("Endret visuell viewport beholder kartets sentrum og breddegradsspenn",()=>{
 const view={x:420,y:100,width:120,height:240};
 const next=resizeFrame(view,{x:0,y:0,width:400,height:500},0);
 assert.equal(next.x+next.width/2,view.x+view.width/2);
 assert.equal(next.y+next.height/2,view.y+view.height/2);
 assert.equal(next.height,view.height);
});
