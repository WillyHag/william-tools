"use client";
import {PublicBeta} from "../config/public-beta";
import {useContext,useEffect,useRef,useState} from "react";
import {publicChallengeUrl,shareContent,shareText,type ShareData} from "./result";

export function Modal({children,onClose,label}:{children:React.ReactNode;onClose:()=>void;label:string}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const el=ref.current,previous=document.activeElement as HTMLElement|null;
    if(el&&!el.open)el.showModal();
    return ()=>{if(el?.open)el.close();previous?.focus({preventScroll:true});};
  },[]);
  return <dialog ref={ref} className="gp-dialog" aria-label={label} onCancel={e=>{e.preventDefault();onClose();}}>
    {children}
  </dialog>;
}
async function copyText(text:string) {
  if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return;}
  const el=document.createElement("textarea");el.value=text;el.style.position="fixed";el.style.opacity="0";
  document.body.append(el);el.select();const ok=document.execCommand("copy");el.remove();
  if(!ok)throw new Error("Kopiering er utilgjengelig.");
}
export function SharePanel({data,onClose,previewOnly=false}:{data:ShareData;onClose:()=>void;previewOnly?:boolean}) {
  const challenge=publicChallengeUrl(data.kind,useContext(PublicBeta)&&!previewOnly);
  const [format,setFormat]=useState<"square"|"story">("square");
  const [file,setFile]=useState<{blob:Blob;url:string}|null>(null),[message,setMessage]=useState("");
  const [native,setNative]=useState(false);
  const key=JSON.stringify(data);
  useEffect(()=>{
    let active=true,url="";
    const canvas=document.createElement("canvas");
    import("./card-renderer").then(m=>m.renderCard(canvas,JSON.parse(key) as ShareData,format)).then(blob=>{
      if(!active)return;
      url=URL.createObjectURL(blob);setFile({blob,url});
      const imageFile=new File([blob],"dagens-resultat.png",{type:"image/png"});
      setNative(!previewOnly&&typeof navigator.canShare==="function"&&navigator.canShare({files:[imageFile]}));
    }).catch(()=>{if(active)setMessage("Kunne ikke lage bildet. Prøv å åpne deling på nytt.");});
    return ()=>{active=false;if(url)URL.revokeObjectURL(url);};
  },[key,format,previewOnly]);
  async function share(){
    if(!file)return;
    try{await navigator.share({files:[new File([file.blob],"dagens-resultat.png",{type:"image/png"})]});setMessage("Delingsdialogen er lukket.");}
    catch(e){if(!(e instanceof Error&&e.name==="AbortError"))setMessage("Deling er utilgjengelig. Du kan lagre bildet.");}
  }
  return <div className="gp-share-panel">
    <div className="gp-dialog-heading"><div><p className="gp-eyebrow">Nordisk redaksjonell</p><h2>Del resultat</h2></div>
      <button className="gp-secondary" onClick={onClose}>Lukk</button></div>
    <div className="gp-share-preview" aria-busy={!file}>
      {file? <PreviewImage url={file.url} title={shareContent(data).title}/> : <p>Genererer bilde …</p>}
    </div>
    <label className="gp-share-format">Format <select value={format} onChange={e=>{setFile(null);setMessage("");setFormat(e.target.value as "square"|"story");}}>
      <option value="square">Kvadrat · 1080 × 1080</option><option value="story">Høydeformat · 1080 × 1920</option>
    </select></label>
    <div className="gp-actions">
      {native&&<button className="gp-button" onClick={()=>void share()}>Del bilde</button>}
      {file&&<a className="gp-secondary" href={file.url} download="dagens-resultat.png">Lagre bilde</a>}
      <button className="gp-secondary" onClick={()=>void copyText(shareText(data)).then(()=>setMessage("Resultatet er kopiert.")).catch(()=>setMessage("Kopiering er utilgjengelig."))}>Kopier resultat</button>
      {challenge&&<button className="gp-secondary" onClick={()=>void copyText(challenge).then(()=>setMessage("Lenken er kopiert.")).catch(()=>setMessage("Kopiering er utilgjengelig."))}>Kopier utfordringslenke</button>}
    </div>
    <p className="gp-note">Bildet lages på enheten.{!challenge&&" Utfordringslenker er tilgjengelige når spillflaten er offentlig."}</p>
    {message&&<p role="status" className="gp-note">{message}</p>}
  </div>;
}
export function ShareResult({data,previewOnly=false}:{data:ShareData;previewOnly?:boolean}) {
  const [open,setOpen]=useState(false);
  return <>
    <button type="button" className="gp-secondary" onClick={()=>setOpen(true)}>Del resultat</button>
    {open&&<Modal label="Del resultat" onClose={()=>setOpen(false)}><SharePanel data={data} previewOnly={previewOnly} onClose={()=>setOpen(false)}/></Modal>}
  </>;
}

function PreviewImage({url,title}:{url:string;title:string}){
  // eslint-disable-next-line @next/next/no-img-element -- Client-generated PNG object URL.
  return <img src={url} alt={"Resultatkort · "+title}/>;
}
