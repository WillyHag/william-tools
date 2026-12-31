/* eslint-disable @typescript-eslint/no-require-imports -- Standalone CommonJS test utility. */
/* Local Chromium regression and screenshot capture. No external submissions. */
const {spawn}=require("node:child_process");
const fs=require("node:fs"),path=require("node:path"),os=require("node:os"),assert=require("node:assert/strict");
require("./game-platform-loader.cjs");
const {countries}=require("../app/lib/countries.ts");
const origin=process.env.TEST_ORIGIN||"http://127.0.0.1:3180";
if(!["127.0.0.1","localhost"].includes(new URL(origin).hostname))throw Error("Kun lokal testing.");
const output=process.env.CAPTURE_DIR;
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"polymath-daily-"));
const proc=spawn(process.env.CHROMIUM_PATH||process.env.CHROME_PATH||"/usr/bin/chromium",["--headless","--no-sandbox","--disable-dev-shm-usage",
  "--remote-debugging-port=0","--user-data-dir="+dir,"about:blank"],{stdio:"ignore"});
const sleep=n=>new Promise(r=>setTimeout(r,n));
function solve(values,target){
  function rec(ts,moves){
    if(ts.length===1)return ts[0].v===target?moves:null;
    for(const a of ts)for(const b of ts){if(a.i===b.i)continue;
      for(const op of ["+","−","×","÷"]){if(op==="÷"&&(!b.v||a.v%b.v))continue;
        const v=op==="+"?a.v+b.v:op==="−"?a.v-b.v:op==="×"?a.v*b.v:a.v/b.v;
        const out=rec([...ts.filter(t=>t.i!==a.i&&t.i!==b.i),{i:a.i,v}],[...moves,{a:a.i,b:b.i,op}]);if(out)return out;
      }
    }return null;
  }
  return rec(values.map((v,i)=>({v,i})),[]);
}
(async()=>{
  let port;
  for(let i=0;i<100;i++){try{port=fs.readFileSync(path.join(dir,"DevToolsActivePort"),"utf8").split("\n")[0];break;}catch{await sleep(100);}}
  if(!port)throw Error("Chromium startet ikke");
  const target=await (await fetch("http://127.0.0.1:"+port+"/json/new?about:blank",{method:"PUT"})).json();
  const ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
  let seq=0;const pending=new Map(),errors=[];
  const cmd=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});
  ws.onmessage=e=>{
    const m=JSON.parse(e.data);
    if(m.id){const p=pending.get(m.id);pending.delete(m.id);if(m.error)p.reject(m.error);else p.resolve(m.result);}
    else if(m.method==="Runtime.exceptionThrown"){errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);console.error("Nettleserfeil",errors.at(-1));}
    else if(m.method==="Log.entryAdded"&&m.params.entry.level==="error")console.error("Nettleserlogg",m.params.entry.text);
    else if(m.method==="Fetch.requestPaused"){
      void cmd("Fetch.fulfillRequest",{requestId:m.params.requestId,responseCode:200,
        responseHeaders:[{name:"Content-Type",value:"application/json"}],
        body:Buffer.from(JSON.stringify({eligible:true,attemptToken:"synthetic",entries:[]})).toString("base64")});
    }
  };
  const ev=async expression=>{
    const r=await cmd("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true,userGesture:true});
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
    return r.result.value;
  };
  const wait=async expr=>{for(let i=0;i<200;i++){try{if(await ev(expr))return;}catch{}await sleep(100);}console.error("Side ved feil",await ev("location.href"),(await ev("document.body.innerText")).slice(0,3500));throw Error("Ventet på "+expr);};
  const click=async selector=>{await wait("!!document.querySelector("+JSON.stringify(selector)+")");
    await ev("document.querySelector("+JSON.stringify(selector)+").click();true");await sleep(140);};
  const byText=async (tag,text)=>{
    const expr="Array.from(document.querySelectorAll("+JSON.stringify(tag)+")).find(e=>e.textContent.trim().includes("+JSON.stringify(text)+"))";
    await wait("!!("+expr+")");await ev("("+expr+").click();true");await sleep(150);
  };
  const viewport=async (width,height,mobile=false)=>cmd("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile});
  const open=async route=>{await cmd("Page.navigate",{url:origin+route});await wait("location.href==="+JSON.stringify(origin+route)+" && document.readyState==='complete' && !!document.querySelector('.gp-content h1')");};
  const shot=async name=>{
    if(!output)return;
    await sleep(250);
    fs.mkdirSync(path.join(output,"screenshots"),{recursive:true});
    await ev("document.querySelector('nextjs-portal')?.style.setProperty('display','none');true");
    const r=await cmd("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
    fs.writeFileSync(path.join(output,"screenshots",name+".png"),Buffer.from(r.data,"base64"));
  };
  const shotAt=async(name,selector)=>{
    if(!output)return;
    const y=await ev("Math.max(0,Math.floor(document.querySelector("+JSON.stringify(selector)+").getBoundingClientRect().top+window.scrollY-24))");
    const width=await ev("innerWidth");
    const r=await cmd("Page.captureScreenshot",{format:"png",captureBeyondViewport:true,clip:{x:0,y,width,height:800,scale:1}});
    fs.writeFileSync(path.join(output,"screenshots",name+".png"),Buffer.from(r.data,"base64"));
  };
  await cmd("Page.enable");await cmd("Runtime.enable");await cmd("Log.enable");
  await cmd("Fetch.enable",{patterns:[{urlPattern:"*/api/leaderboard*",requestStage:"Request"}]});
  if(!process.env.DEMO_ONLY){
  await viewport(1280,800);await open("/spill");await wait("document.body.innerText.includes('0 av 2 fullført')");
  await shot("01-ny-spiller");
  for(const [w,h] of [[320,740],[390,844],[768,1024],[1280,800],[1440,900]]){
    await viewport(w,h,w<600);await sleep(200);
    assert.ok(await ev("document.documentElement.scrollWidth<=innerWidth"),"Horisontal rulling ved "+w);
    if(w===390)await shot("02-mobil");
  }
  await viewport(1280,800);await click('[aria-label="Bytt til mørk modus"]');await shot("03-mork-modus");
  await click('[aria-label="Bytt til lys modus"]');
  await byText("a","Start dagens Numerix");await wait("!!Array.from(document.querySelectorAll('button')).find(e=>e.textContent.includes('Start oppgaven'))");
  await byText("button","Start oppgaven");await wait("document.querySelectorAll('.gp-tile').length===4");
  const values=await ev("Array.from(document.querySelectorAll('.gp-tile')).map(e=>Number(e.textContent))");
  const targetNumber=await ev("Number(document.querySelector('.gp-target strong').textContent)");
  const moves=solve(values,targetNumber);assert.ok(moves);
  const ops={"+":"Pluss","−":"Minus","×":"Gange","÷":"Dele"};
  for(const m of moves){await click('[data-tile="'+m.a+'"]');await click('[aria-label="'+ops[m.op]+'"]');await click('[data-tile="'+m.b+'"]');}
  await wait("!!document.querySelector('.gp-win')");
  if(await ev("!!document.querySelector('dialog[open]')"))await byText("button","Fortsett"); // Only present if a milestone opened.
  await byText("a","Til I dag");await wait("document.body.innerText.includes('1 av 2 fullført')");await shot("04-delvis-dag");
  await byText("a","Start dagens Land for land");await wait("!!Array.from(document.querySelectorAll('button')).find(e=>e.textContent.includes('Start quizzen'))");
  await byText("button","Start quizzen");await wait("!!document.querySelector(':is(#quiz-answer,#game-entry)')");
  const day=await ev("new Date().toISOString().slice(0,10)");
  const score=s=>{let hash=2166136261;for(const c of s)hash=Math.imul(hash^c.charCodeAt(0),16777619);return hash>>>0;};
  const continents=["Africa","Asia","Europe","North America","South America","Oceania"];
  const selected=continents.flatMap(c=>countries.filter(x=>x.continent===c).sort((a,b)=>score(day+a.id)-score(day+b.id)).slice(0,5));
  for(const c of selected.slice(0,8)){
    await ev("(()=>{const e=document.querySelector(':is(#quiz-answer,#game-entry)');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,"+
      JSON.stringify(c.english)+");e.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
    await sleep(130);
    await ev("document.querySelector(':is(#quiz-answer,#game-entry)')?.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));true");await sleep(100);
  }
  await byText("button","Avslutt runden");await wait("!!document.querySelector('dialog[open]')");
  await shot("05-fullforingsfeiring");
  await byText("button","Fortsett");
  await byText("nav a","I dag");await wait("document.body.innerText.includes('2 av 2 fullført')");await shot("06-fullfort-dag");
  await byText("nav a","Min profil");await wait("document.body.innerText.includes('Beste dagsrekke')");
  await ev("document.querySelector('.gp-streak-stats')?.scrollIntoView({block:'start',behavior:'instant'});true");await shotAt("07-profil",".gp-streak-stats");
  await byText(".gp-profile-tabs a","Utvikling over tid");await wait("!!document.querySelector('.gp-calendar-grid')");
  await ev("document.querySelector('.gp-calendar')?.scrollIntoView({block:'start',behavior:'instant'});true");await shotAt("08-kalender",".gp-calendar");
  await click("#innstillinger summary");
  await click('[aria-label="Lagre fremdrift på denne enheten"]');
  await wait(`document.querySelector('[aria-label="Lagre dagskalender på enheten"]') && !document.querySelector('[aria-label="Lagre dagskalender på enheten"]').disabled`);
  await click('[aria-label="Lagre dagskalender på enheten"]');
  await wait(`document.querySelector('[aria-label="Slå av og slett lagret dagskalender"]')?.getAttribute("aria-checked")==="true"`);
  await byText("nav a","I dag");await wait("document.body.innerText.includes('2 av 2 fullført')");
  const previousOrigin=await ev("performance.timeOrigin");
  await cmd("Page.reload");
  await wait("performance.timeOrigin!=="+previousOrigin+" && document.readyState==='complete' && !!document.querySelector('.gp-today') && document.body.innerText.includes('2 av 2 fullført')");
  await shot("11-tilbakevendende");
  // A second real tab replays the same challenge against the shared, locked ledger.
  const before=await ev("JSON.parse(localStorage.getItem('polymath:progression:v2')).xp");
  const secondTarget=await (await fetch("http://127.0.0.1:"+port+"/json/new?"+encodeURIComponent(origin+"/spill/numerix?modus=dagens"),{method:"PUT"})).json();
  const second=new WebSocket(secondTarget.webSocketDebuggerUrl);await new Promise(r=>second.onopen=r);
  let seq2=0;const pending2=new Map();
  second.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending2.get(m.id);pending2.delete(m.id);if(m.error)p.reject(m.error);else p.resolve(m.result);}};
  const cmd2=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq2;pending2.set(id,{resolve,reject});second.send(JSON.stringify({id,method,params}));});
  const ev2=async expression=>{const r=await cmd2("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true,userGesture:true});
    if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;};
  const wait2=async expression=>{for(let i=0;i<200;i++){try{if(await ev2(expression))return;}catch{}await sleep(100);}throw Error("Fane 2: "+expression);};
  const click2=async selector=>{await wait2("!!document.querySelector("+JSON.stringify(selector)+")");
    await ev2("document.querySelector("+JSON.stringify(selector)+").click();true");await sleep(150);};
  await wait2("!!document.querySelector('.gp-start-panel button')");
  await click2(".gp-start-panel button");await wait2("document.querySelectorAll('.gp-tile').length===4");
  const v2=await ev2("Array.from(document.querySelectorAll('.gp-tile')).map(e=>Number(e.textContent))");
  const t2=await ev2("Number(document.querySelector('.gp-target strong').textContent)");
  for(const m of solve(v2,t2)){await click2('[data-tile="'+m.a+'"]');await click2('[aria-label="'+ops[m.op]+'"]');await click2('[data-tile="'+m.b+'"]');}
  await wait2("!!document.querySelector('.gp-win')");
  const after=await ev2("JSON.parse(localStorage.getItem('polymath:progression:v2')).xp");
  assert.deepEqual(after,before);
  second.close();await cmd("Target.closeTarget",{targetId:secondTarget.id});await cmd("Page.bringToFront");
  }
  await cmd("Page.bringToFront");
  await open("/spill/daglig-demo?scenario=seven");await wait("!!document.querySelector('[data-demo-ready=true]')");
  await ev("document.querySelector('.gp-streak-stats')?.scrollIntoView({block:'start',behavior:'instant'});true");await shotAt("09-sju-dager",".gp-streak-stats");
  await byText("button","Vis fullføringsfeiring");await wait("!!document.querySelector('dialog[open]')");
  await byText("dialog[open] button","Del resultat");await wait("!!document.querySelector('.gp-share-preview img')");
  await shot("10-delingskort");
  async function savePng(name){
    const encoded=await ev("(async()=>{const b=await (await fetch(document.querySelector('.gp-share-preview img').src)).blob();return await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result.split(',')[1]);f.readAsDataURL(b)})})()");
    const bytes=Buffer.from(encoded,"base64");assert.equal(bytes.toString("hex",0,8),"89504e470d0a1a0a");
    assert.equal(bytes.readUInt32BE(16),1080);
    assert.equal(bytes.readUInt32BE(20),name.endsWith("hoyde")?1920:1080);
    if(output){fs.mkdirSync(path.join(output,"examples"),{recursive:true});fs.writeFileSync(path.join(output,"examples",name+".png"),bytes);}
  }
  await savePng("begge-spill");
  await ev("document.querySelector('.gp-share-format select').value='story';document.querySelector('.gp-share-format select').dispatchEvent(new Event('change',{bubbles:true}));true");
  await wait("!!document.querySelector('.gp-share-preview img')");await sleep(600);await savePng("begge-spill-hoyde");
  await byText("dialog[open] button","Lukk");
  await byText("dialog[open] button","Fortsett");await wait("!document.querySelector('dialog[open]')");
  const names=["numerix","land-for-land","begge","rekord","rekke","prestasjon","nivaa"];
  for(let i=0;i<names.length;i++){
    await click("section.gp-panel .gp-actions > div:nth-child("+(i+1)+") button");
    await wait("!!document.querySelector('.gp-share-preview img')");
    await savePng(names[i]);await byText("button","Lukk");await wait("!document.querySelector('dialog[open]')");
  }
  assert.deepEqual(errors,[]);console.log("Daglige spillreiser, skjermbredder, tema og PNG-eksport bestått.");
  ws.close();
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{
  // Chromium can still write its profile while its child processes shut down.
  if(proc.exitCode===null&&proc.signalCode===null){
    await new Promise(resolve=>{
      const timeout=setTimeout(()=>{proc.kill("SIGKILL");resolve();},3000);
      proc.once("exit",()=>{clearTimeout(timeout);resolve();});
      proc.kill();
    });
  }
  await fs.promises.rm(dir,{recursive:true,force:true,maxRetries:10,retryDelay:200})
    .catch(error=>console.warn("Kunne ikke rydde midlertidig Chromium-profil:",error.message));
});
