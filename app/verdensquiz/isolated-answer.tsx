"use client";
import {useLayoutEffect,useRef,useState,type ReactNode,type RefObject} from "react";
import {createPortal} from "react-dom";
const documentHtml=`<!doctype html><html lang="nb"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
input{width:100%;height:44px;min-height:44px;border:1px solid var(--rule);border-radius:6px;background:var(--panel);color:var(--ink);font:16px/1.5 var(--noto-sans,system-ui);padding:8px 44px 8px 10px}
input:focus{outline:2px solid #395e73;outline-offset:-2px;border-color:var(--ink)}
input::-webkit-search-cancel-button{display:none}
</style></head><body></body></html>`;
export function IsolatedAnswer({children,inputRef}:{children:ReactNode;inputRef:RefObject<HTMLInputElement|null>}){
  const frame=useRef<HTMLIFrameElement>(null);
  const [body,setBody]=useState<HTMLElement|null>(null);
  useLayoutEffect(()=>{
    if(!body||!frame.current)return;
    const styles=getComputedStyle(frame.current);
    for(const key of ["--rule","--panel","--ink","--noto-sans"])
      body.ownerDocument.documentElement.style.setProperty(key,styles.getPropertyValue(key));
    inputRef.current?.focus({preventScroll:true});
  },[body,inputRef]);
  return <>
    <iframe ref={frame} title="Geografispillets svarfelt" className="geo-isolated-answer"
      srcDoc={documentHtml} onLoad={()=>setBody(frame.current?.contentDocument?.body??null)}/>
    {body&&createPortal(children,body)}
  </>;
}
