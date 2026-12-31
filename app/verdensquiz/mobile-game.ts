"use client";

import {useLayoutEffect,useRef,useSyncExternalStore} from "react";

const mobileQuery="(max-width: 760px), (max-height: 500px) and (pointer: coarse)";
function subscribe(callback:()=>void){
  const media=window.matchMedia(mobileQuery);
  media.addEventListener("change",callback);
  return ()=>media.removeEventListener("change",callback);
}
export function useMobileGame(){
  return useSyncExternalStore(subscribe,()=>window.matchMedia(mobileQuery).matches,()=>false);
}

// Safari can resize or move the visual viewport while leaving the layout
// viewport unchanged. Coalesce events and leave browser pinch zoom alone.
export function useGameViewport(active:boolean){
  const root=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const element=root.current;
    if(!active||!element)return;
    const viewport=window.visualViewport;
    let frame=0,previous="";
    function update(){
      frame=0;
      if(!element)return;
      const scaled=viewport&&Math.abs(viewport.scale-1)>.02;
      const height=scaled?window.innerHeight:viewport?.height??window.innerHeight;
      const top=scaled?0:viewport?.offsetTop??0;
      const key=height+":"+top;
      if(key===previous)return;
      previous=key;
      element.style.setProperty("--geo-viewport-height",height+"px");
      element.style.setProperty("--geo-viewport-top",top+"px");
    }
    function schedule(){if(!frame)frame=requestAnimationFrame(update);}
    update();
    viewport?.addEventListener("resize",schedule);
    viewport?.addEventListener("scroll",schedule);
    window.addEventListener("resize",schedule);
    window.addEventListener("orientationchange",schedule);
    return ()=>{
      if(frame)cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize",schedule);
      viewport?.removeEventListener("scroll",schedule);
      window.removeEventListener("resize",schedule);
      window.removeEventListener("orientationchange",schedule);
      element.style.removeProperty("--geo-viewport-height");
      element.style.removeProperty("--geo-viewport-top");
    };
  },[active]);
  return root;
}
