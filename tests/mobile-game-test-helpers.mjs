export async function mobileGame(page){
  return page.evaluate(()=>matchMedia("(max-width: 760px), (max-height: 500px) and (pointer: coarse)").matches);
}
export async function endGame(page){
  if(await mobileGame(page)){
    await page.getByRole("button",{name:"Pause",exact:true}).click();
    await page.getByRole("button",{name:"Avslutt runden",exact:true}).click();
    await page.getByRole("button",{name:"Ja, avslutt runden"}).click();
  }else await page.getByRole("button",{name:"Avslutt runden",exact:true}).click();
}
export async function restartGame(page){
  if(await mobileGame(page)){
    await page.getByRole("button",{name:"Pause",exact:true}).click();
    await page.getByRole("button",{name:"Start på nytt",exact:true}).click();
  }else await page.getByRole("button",{name:"Start på nytt",exact:true}).click();
}
export async function zoomMap(page,direction="inn"){
  if(await mobileGame(page)){
    const before=await page.locator("#quiz-review-map svg[role=img]").getAttribute("viewBox");
    await page.getByRole("button",{name:"Pause",exact:true}).click();
    await page.getByText("Innstillinger og tilgjengelighet",{exact:true}).click();
    await page.getByRole("button",{name:"Zoom "+direction,exact:true}).click();
    await page.waitForFunction(previous=>document.querySelector("#quiz-review-map svg[role=img]")?.getAttribute("viewBox")!==previous,before);
  }else await page.getByRole("button",{name:"Zoom "+direction+" på kartet"}).click();
}
export async function resetMap(page){
  const name=await mobileGame(page)?/Nullstill kart til/:/Nullstill til/;
  await page.getByRole("button",{name}).click();
}
