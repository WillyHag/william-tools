import {brand} from "../config/brand";
import {shareContent,type ShareData} from "./result";

const root="/game-platform/sharing/";
let assets:Promise<HTMLImageElement>|undefined;
function mascot(){
  return assets??=new Promise((resolve,reject)=>{
    const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>{assets=undefined;reject(new Error("Illustrasjonen kunne ikke lastes."));};image.src=root+"mascot.png";
  });
}
let fonts:Promise<unknown>|undefined;
function loadFonts(){
  return fonts??=Promise.all([
    ["NordDisplay","display.woff2","normal","400"],["NordDisplay","display-italic.woff2","italic","400"],
    ["NordSans","sans.woff2","normal","400"],["NordSans","sans-bold.woff2","normal","700"]
  ].map(async ([family,file,style,weight])=>{
    try{const face=new FontFace(family,"url("+root+file+")",{style,weight});await face.load();document.fonts.add(face);}catch{/* System fonts remain available. */}
  }));
}
export async function renderCard(canvas:HTMLCanvasElement,data:ShareData,format:"square"|"story"="square") {
  const [art]=await Promise.all([mascot(),loadFonts()]);
  const c=shareContent(data),context=canvas.getContext("2d");
  if(!context)throw new Error("Nettleseren støtter ikke bildegenerering.");
  const ctx:CanvasRenderingContext2D=context;
  canvas.width=1080;canvas.height=format==="story"?1920:1080;
  const H=canvas.height/1.08,top=format==="story"?175:58,bottom=H-(format==="story"?215:55);
  const ink="#293c30",muted="#50604e",rust="#88432e",line="#b7ad91";
  ctx.scale(1.08,1.08);
  const rect=(x:number,y:number,w:number,h:number,col:string)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h);};
  const rule=(y:number)=>rect(65,y,870,1,line);
  function txt(s:string,x:number,y:number,size:number,kind:"serif"|"italic"|"sans"|"bold",color:string,max:number,align:CanvasTextAlign="left"){
    const font=()=>kind==="serif"?size+"px NordDisplay, Georgia, serif":kind==="italic"?"italic "+size+"px NordDisplay, Georgia, serif":
      (kind==="bold"?"700 ":"400 ")+size+"px NordSans, Arial, sans-serif";
    ctx.font=font();while(ctx.measureText(s).width>max&&size>14){size--;ctx.font=font();}
    ctx.textAlign=align;ctx.textBaseline="alphabetic";ctx.fillStyle=color;ctx.fillText(s,x,y);ctx.textAlign="left";
  }
  rect(0,0,1000,H,"#f5eedc");
  let seed=137;
  for(let i=0;i<2100;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const x=seed/4294967296*1000;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;const y=seed/4294967296*H;
    ctx.globalAlpha=.10;rect(x,y,1.2,1.2,muted);}
  ctx.globalAlpha=1;
  rect(30,top-24,940,1,line);rect(30,bottom+18,940,1,line);
  txt(c.brand,65,top+40,48,"italic",ink,420);txt(c.date,935,top+39,23,"sans",muted,330,"right");rule(top+64);
  const y=top+150;
  txt(c.kicker.toLocaleUpperCase("nb-NO"),65,y,22,"bold",rust,850);
  txt(c.title,65,y+76,64,"serif",ink,860);
  const metricY=y+(format==="story"?320:205);
  txt(c.metric,60,metricY,format==="story"?180:158,"serif",ink,880);
  txt(c.unit,68,metricY+43,28,"sans",muted,820);rule(metricY+75);
  txt(c.detail,65,metricY+120,30,"sans",ink,850);
  const foot=bottom-27;
  ctx.drawImage(art,675,foot-145,250,250*427/640);
  txt(c.tag,65,foot-30,36,"italic",rust,560);
  txt(brand.tagline,65,foot+5,20,"sans",muted,560);
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("PNG kunne ikke opprettes.")),"image/png"));
}
