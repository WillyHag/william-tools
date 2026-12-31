import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
require("./game-platform-loader.cjs");
const {countryCamera}=require("../app/verdensquiz/map-camera.ts");
const ring=(x,y,w,h)=>`M${x},${y}L${x+w},${y}L${x+w},${y+h}L${x},${y+h}Z`;
const shape=(id,d)=>({id,d});
test("Små land får nærvisning med kontekst",()=>{
 const s=[shape("monaco",ring(535,125,.1,.1))];
 const camera=countryCamera(s,s,"monaco");
 assert.equal(camera.projection,"world");
 assert.equal(camera.view.width,65);
 assert.ok(camera.view.x<535&&camera.view.x+camera.view.width>535);
 assert.equal(countryCamera(s,s,"unknown"),null);
});
test("Datolinjen velger sammenhengende Stillehavsvisning",()=>{
 const world=[shape("fiji",ring(1,290,3,4)+ring(996,290,4,4))];
 const pacific=[shape("fiji",ring(994,290,3,4)+ring(1000,290,4,4))];
 const camera=countryCamera(world,pacific,"fiji");
 assert.equal(camera.projection,"pacific");
 assert.ok(camera.view.x<1000&&camera.view.x+camera.view.width>1000);
});
test("Store land får plass og fjerne territorier styrer ikke nærvisningen",()=>{
 const world=[shape("russia",ring(700,20,280,100)+ring(0,20,20,20)),
   shape("france",ring(505,120,20,20)+ring(330,230,3,3))];
 const pacific=[shape("russia",ring(800,20,400,100)),shape("france",ring(1005,120,20,20)+ring(830,230,3,3))];
 assert.equal(countryCamera(world,pacific,"russia").projection,"pacific");
 const france=countryCamera(world,pacific,"france");
 assert.equal(france.projection,"world");
 assert.ok(france.view.width<100);
 assert.ok(countryCamera(world,pacific,"russia",.65).view.height<=500);
});
