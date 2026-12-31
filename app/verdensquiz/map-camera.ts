export type MapView={x:number;y:number;width:number;height:number};
type Shape={id:string|null;d:string};
type Bounds={left:number;top:number;right:number;bottom:number;area:number};
export type Projection="world"|"pacific";

// Atlas paths contain projected M/L polygon rings. Prefer the main landmass
// when distant dependencies would make the country impossible to inspect.
function ringsFor(shapes:Shape[],id:string):Bounds[]{
  return shapes.filter(s=>s.id===id).flatMap(s=>s.d.split("Z").flatMap(ring=>{
    const points=Array.from(ring.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g),m=>[Number(m[1]),Number(m[2])]);
    if(points.length<3)return [];
    let area=0;
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];area+=a[0]*b[1]-b[0]*a[1];
    }
    return [{left:Math.min(...points.map(p=>p[0])),right:Math.max(...points.map(p=>p[0])),
      top:Math.min(...points.map(p=>p[1])),bottom:Math.max(...points.map(p=>p[1])),area:Math.abs(area)/2}];
  }));
}
function union(rings:Bounds[]):Bounds{
  return {left:Math.min(...rings.map(r=>r.left)),right:Math.max(...rings.map(r=>r.right)),
    top:Math.min(...rings.map(r=>r.top)),bottom:Math.max(...rings.map(r=>r.bottom)),area:0};
}
function extent(shapes:Shape[],id:string):Bounds|null{
  const rings=ringsFor(shapes,id).sort((a,b)=>b.area-a.area);
  if(id==="tuvalu"&&!rings.length&&shapes.some(s=>s.id===id))
    return {left:997,right:997,top:273.7,bottom:273.7,area:0};
  if(!rings.length)return null;
  const main=rings[0];
  if(["russia","fiji","kiribati"].includes(id))return union(rings);
  const margin=Math.max(20,Math.min(100,(main.right-main.left)*.6));
  return union(rings.filter(r=>r.right>=main.left-margin&&r.left<=main.right+margin&&
    r.bottom>=main.top-margin&&r.top<=main.bottom+margin));
}
export function countryCamera(world:Shape[],pacific:Shape[],id:string,ratio=.5):{projection:Projection;view:MapView}|null{
  const w=extent(world,id),p=extent(pacific,id);
  if(!w&&!p)return null;
  const size=(b:Bounds)=>Math.max(b.right-b.left,(b.bottom-b.top)/ratio);
  const projection:Projection=!w||(p&&size(p)<size(w)*.8)?"pacific":"world";
  const b=(projection==="pacific"?p:w)!;
  // Remote islands need a wider view to retain nearby geographical context.
  const minimum=id==="kiribati"?220:
    ["fiji","tuvalu","nauru","marshall-islands","federated-states-of-micronesia","palau","samoa","tonga"].includes(id)?140:65;
  const width=Math.min(1000,500/ratio,Math.max(minimum,size(b)*1.65));
  const height=width*ratio, minX=projection==="pacific"?500:0;
  return {projection,view:{x:Math.max(minX,Math.min(minX+1000-width,(b.left+b.right-width)/2)),
    y:Math.max(0,Math.min(500-height,(b.top+b.bottom-height)/2)),width,height}};
}
