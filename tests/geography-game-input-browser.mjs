import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const engines=require(process.env.PLAYWRIGHT_PATH||"playwright");
const engine=process.env.BROWSER_ENGINE||"chromium";
const browser=await engines[engine].launch(engine==="chromium"
  ?{executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",args:["--no-sandbox"]}:{});
const origin=process.env.TEST_ORIGIN||"http://127.0.0.1:3180";
assert.ok(["localhost","127.0.0.1"].includes(new URL(origin).hostname),"Kun lokal testing");
try {
  for(const path of ["/spill/land-for-land","/verdensquiz"]) {
    for(const mobile of [true,false]) {
      const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},
        isMobile:mobile,hasTouch:mobile,reducedMotion:"reduce"});
      await context.route("**/api/leaderboard**",r=>r.fulfill({json:{entries:[]}}));
      const page=await context.newPage(),errors=[];
      page.on("pageerror",e=>errors.push(e.message));
      await page.goto(origin+path);
      await page.getByRole("button",{name:/Start quizzen/}).click();
      const input=page.locator(mobile?"#game-entry":"#quiz-answer");
      await input.waitFor();
      assert.equal(await input.getAttribute("type"),mobile?"text":"search");
      assert.equal(await input.getAttribute("autocomplete"),"off");
      assert.equal(await input.getAttribute("autocorrect"),mobile?"on":"off");
      assert.equal(await input.getAttribute("spellcheck"),String(mobile));
      assert.equal(await input.evaluate(e=>Boolean(e.form)),!mobile);
      if(mobile) {
        assert.equal(await input.getAttribute("name"),null);
        assert.equal(await input.getAttribute("lang"),"nb");
        assert.equal(await input.getAttribute("inputmode"),"text");
        assert.equal(await page.getByLabel("Svar i geografispillet").count(),1);
        assert.ok(await input.evaluate(e=>e===document.activeElement));
      }
      const count=()=>page.locator(".hud strong").first().innerText();
      for(const [i,name] of ["UK","Ukraine","Niger","Nigeria","Guinea","Guinea-Bissau"].entries()) {
        await input.fill(name);
        if(!mobile) await input.press("Enter");
        await page.waitForFunction(n=>Number(document.querySelector(".hud strong").textContent)===n,i+1);
      }
      await input.fill("Niger");
      await input.press("Enter");
      assert.equal(Number(await count()),6,"Duplikat gir ingen ekstra poeng");
      await page.getByRole("button",{name:"Pause",exact:true}).click();
      await page.getByRole("button",{name:"Fortsett runden"}).click();
      await input.waitFor();
      if(mobile) {
        await input.fill("kuqait");
        await input.selectText();
        await input.evaluate(e=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(e,"Kuwait ");e.dispatchEvent(new Event("input",{bubbles:true}));});
        await page.waitForFunction(()=>Number(document.querySelector(".hud strong").textContent)===7);
      }
      assert.deepEqual(errors,[]);
      await context.close();
      console.log(engine,path,mobile?"mobil":"desktop","bestått");
    }
  }
  const context=await browser.newContext();
  const response=await context.request.get(origin+"/spill/land-for-land/tastaturtest");
  assert.equal(response.status(),404,"Diagnostikkruten er fjernet");
  await context.close();
} finally { await browser.close(); }
