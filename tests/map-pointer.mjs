// Locate a visible map position using the same hit testing as a pointer.
export async function mapPoint(map, id, exclude = false) {
  return map.evaluate((svg, { id, exclude }) => {
    const bounds = svg.getBoundingClientRect();
    const left = Math.max(0, bounds.left), right = Math.min(innerWidth, bounds.right);
    const top = Math.max(0, bounds.top, (document.querySelector(".hud")?.getBoundingClientRect().bottom ?? 0));
    const bottom = Math.min(innerHeight, bounds.bottom);
    if(!exclude){
      const shapes=[...svg.querySelectorAll("[data-country-id]")]
        .filter(e=>e.getAttribute("data-country-id")===id)
        .sort((a,b)=>Number(b.tagName.toLowerCase()==="circle")-Number(a.tagName.toLowerCase()==="circle"));
      for(const shape of shapes){
        const r=shape.getBoundingClientRect();
        const l=Math.max(left,r.left),t=Math.max(top,r.top),rr=Math.min(right,r.right),bb=Math.min(bottom,r.bottom);
        if(rr<=l||bb<=t)continue;
        for(const [fx,fy] of [[.5,.5],...[.15,.3,.5,.7,.85].flatMap(x=>[.15,.3,.5,.7,.85].map(y=>[x,y]))]){
          const x=l+(rr-l)*fx,y=t+(bb-t)*fy;
          const hit=document.elementFromPoint(x,y)?.closest("[data-country-id]")?.getAttribute("data-country-id");
          if(hit===id)return {x,y};
        }
      }
    }
    for (let y = top + 2; y < bottom; y += 3) {
      for (let x = left + 2; x < right; x += 3) {
        const hit = document.elementFromPoint(x, y)?.closest("[data-country-id]")?.getAttribute("data-country-id");
        if (hit && (exclude ? hit !== id : hit === id)) return { x, y };
      }
    }
    return null;
  }, { id, exclude });
}
