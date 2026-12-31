export async function setting(page,name){
  const section=page.locator("details#innstillinger");
  await section.or(page.getByRole("button",{name,exact:true})).first().waitFor({state:"attached"});
  if(await section.count()){
    if(!await section.evaluate(el=>el.open))await section.locator("summary").first().click();
    if(["Nullstill spillprofil","Slett eldre rekorder og øvingsdata","Slett eventuell lokal kopi","Slett eventuell geografihistorikk"].includes(name)){
      const data=section.locator(".gp-data-actions");
      if(!await data.evaluate(el=>el.open))await data.locator("summary").click();
    }
  }
  return page.getByRole("switch",{name,exact:true}).or(page.getByRole("button",{name,exact:true}));
}
