import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PATH||"playwright");
const origin=process.env.TEST_ORIGIN||"http://127.0.0.1:3180";
assert.ok(["localhost","127.0.0.1"].includes(new URL(origin).hostname),"Kun lokal testing");
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/chromium",args:["--no-sandbox"]});
try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage();
  for(const variant of ["baseline","standalone","neutral","search"]){
    const url=origin+"/spill/land-for-land/tastaturtest?variant="+variant;
    const response=await page.goto(url);
    assert.equal(response.status(),200);
    assert.match(response.headers()["content-security-policy"],/form-action 'none'/);
    const field=page.locator(".keyboard-test input");
    await field.waitFor();
    assert.equal(await page.locator("input,textarea,select").count(),1);
    assert.equal(await field.getAttribute("autocomplete"),"off");
    assert.equal(await field.getAttribute("autocorrect"),"on");
    assert.equal(await field.getAttribute("spellcheck"),"true");
    assert.equal(await field.evaluate(e=>Boolean(e.form)),variant==="baseline");
    assert.equal(await field.getAttribute("type"),variant==="search"?"search":"text");
    assert.ok(await field.evaluate(e=>e.labels.length===1));
    await page.waitForLoadState("networkidle");
    const storage=()=>page.evaluate(()=>JSON.stringify({local:{...localStorage},session:{...sessionStorage}}));
    const before=await storage(),requests=[];
    const record=request=>requests.push(request.url());
    page.on("request",record);
    await field.fill("kuqait");
    await field.selectText();
    await page.keyboard.insertText("kuwait ");
    assert.equal(await field.inputValue(),"kuwait ");
    await field.press("Enter");
    await page.waitForTimeout(150);
    page.off("request",record);
    assert.deepEqual(requests,[],"Ingen innsending eller nettverkskall ved skriving");
    assert.equal(await storage(),before,"Ingen lagring ved skriving");
    assert.equal(page.url(),url);
  }
  await context.close();
  console.log("Fire tastaturvarianter, erstatning og datavern bestått");
}finally{await browser.close();}
