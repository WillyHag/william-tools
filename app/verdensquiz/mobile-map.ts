import type {MapView} from "./map-camera";

export type MobileMapCommand="zoom-in"|"zoom-out"|"north"|"south"|"east"|"west";
export function compactFrame(frame:MapView,aspect:number,world:boolean,minX=0):MapView{
  const ratio=Math.max(.25,Math.min(4,aspect));
  const width=Math.min(1000,500*ratio,world?1000:Math.max(frame.width,frame.height*ratio));
  const height=width/ratio;
  return {
    x:Math.max(minX,Math.min(minX+1000-width,frame.x+(frame.width-width)/2)),
    y:Math.max(0,Math.min(500-height,frame.y+(frame.height-height)/2)),width,height
  };
}
export function resizeFrame(view:MapView,next:MapView,minX:number):MapView{
  const ratio=next.width/next.height;
  const width=Math.min(1000,500*ratio,Math.max(48,view.height*ratio));
  const height=width/ratio;
  return {x:Math.max(minX,Math.min(minX+1000-width,view.x+view.width/2-width/2)),
    y:Math.max(0,Math.min(500-height,view.y+view.height/2-height/2)),width,height};
}
