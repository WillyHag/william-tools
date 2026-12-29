"use client";
import { useEffect, type KeyboardEvent, type RefObject } from "react";

export function useDialogFocus(ref: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const dialog=ref.current;
    const previous=document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog?.showModal();
    return () => {
      if(dialog?.open) dialog.close();
      if(previous?.isConnected) previous.focus();
    };
  }, [ref]);
}
export function trapDialogTab(event: KeyboardEvent<HTMLDialogElement>) {
  if(event.key!=="Tab") return;
  const dialog=event.currentTarget;
  const controls=Array.from(dialog.querySelectorAll<HTMLElement>(
    'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
  )).filter(el=>el.getClientRects().length>0);
  const first=controls[0],last=controls[controls.length-1];
  if(!first){event.preventDefault();dialog.focus();return;}
  if(event.shiftKey && (document.activeElement===first || document.activeElement===dialog)){
    event.preventDefault();last.focus();
  } else if(!event.shiftKey && (document.activeElement===last || document.activeElement===dialog)){
    event.preventDefault();first.focus();
  }
}
