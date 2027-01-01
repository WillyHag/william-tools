"use client";
import { useCallback, useMemo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { MouseEvent as ReactMouseEvent, PointerEvent, SetStateAction } from "react";
import { countries, isInContinent, type Country } from "../lib/countries";
import {countryCamera,type MapView,type Projection} from "./map-camera";
import {countryDisplayName,type CountryNameDisplay} from "../lib/country-display";
import {compactFrame,resizeFrame,type MobileMapCommand} from "./mobile-map";
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
type Geo={type:string;arcs:unknown;properties?:{name?:string}};
type Topo={arcs:number[][][];transform:{scale:[number,number];translate:[number,number]};objects:{countries:{geometries:Geo[]}}};
type Shape={id:string|null;name:string;d:string};
type MapPointer={x:number;y:number};
type PinchOrigin={distance:number;centerX:number;centerY:number;x:number;y:number;width:number;height:number};
const mapAliases:Record<string,string>={"marshall is":"Marshall Islands","st vin and gren":"Saint Vincent and the Grenadines","dominican rep":"Dominican Republic","antigua and barb":"Antigua and Barbuda","united states of america":"United States","dem rep congo":"Democratic Republic of the Congo","central african rep":"Central African Republic","eq guinea":"Equatorial Guinea","s sudan":"South Sudan","bosnia and herz":"Bosnia and Herzegovina","macedonia":"North Macedonia","solomon is":"Solomon Islands"};
type Point = [number, number];

function ringPath(points: Point[], pacific = false): string {
  // Keep the coastline continuous across ±180°, then clip each visible
  // copy to the map edge. Closing an arbitrary fragment cuts across land.
  if (points.length < 3) return "";
  let previous = points[0][0];
  let min = previous, max = previous;
  const ring = points.map(([lon, lat]): Point => {
    lon += 360 * Math.round((previous - lon) / 360);
    previous = lon;
    min = Math.min(min, lon);
    max = Math.max(max, lon);
    return [lon, lat];
  });

  function clip(input: Point[], edge: number, side: number) {
    const result: Point[] = [];
    let a = input[input.length - 1];
    for (const b of input) {
      const inside = (b[0] - edge) * side >= 0;
      if (inside !== ((a[0] - edge) * side >= 0)) {
        const t = (edge - a[0]) / (b[0] - a[0]);
        result.push([edge, a[1] + t * (b[1] - a[1])]);
      }
      if (inside) result.push(b);
      a = b;
    }
    return result;
  }

  let path = "";
  const center = pacific ? 180 : 0;
  for (let offset = center + 360 * Math.floor((min - center + 180) / 360); offset < max + 180; offset += 360) {
    let part = ring;
    if (min < offset - 180) part = clip(part, offset - 180, 1);
    if (max > offset + 180) part = clip(part, offset + 180, -1);
    if (part.length < 3) continue;
    part.forEach(([lon, lat], index) => {
      const x = (lon - offset + 180) / 360 * 1000 + (pacific ? 500 : 0);
      const y = (90 - lat) / 180 * 500;
      path += (index ? "L" : "M") + x.toFixed(1) + "," + y.toFixed(1);
    });
    path += "Z";
  }
  return path;
}

function pathsFrom(top:Topo, pacific = false):Shape[] {
  const scale=top.transform?.scale??[1,1], translate=top.transform?.translate??[0,0], cache=new Map<number,Array<[number,number]>>();
  const getArc=(ref:number):Array<[number,number]>=>{const rev=ref<0, i=rev?~ref:ref;let pts=cache.get(i);if(!pts){let x=0,y=0;pts=top.arcs[i].map(([dx,dy])=>{x+=dx;y+=dy;return [x*scale[0]+translate[0],y*scale[1]+translate[1]] as [number,number]});cache.set(i,pts)}return rev?[...pts].reverse():pts};
  const lookup=new Map<string,string>();
  countries.forEach(c=>[c.english,c.norwegian,...(c.aliases??[])].forEach(n=>lookup.set(norm(n),c.id)));
  const shapes:Shape[]=top.objects.countries.geometries.flatMap((g)=>{
    const name=g.properties?.name??"Land";if(name==="Antarctica"||name==="Fr. S. Antarctic Lands"||name==="N. Cyprus")return [];
    const key=norm(name), id=lookup.get(key)??lookup.get(norm(mapAliases[key]??""));
    const polys=(g.type==="Polygon"?[g.arcs]:g.arcs) as number[][][];
    const d=polys.flatMap(poly=>poly.map(ring=>{
      const points:Array<[number,number]>=[];ring.forEach((ref,n)=>{const a=getArc(ref);points.push(...(n?a.slice(1):a))});
      return ringPath(points, pacific);
    })).join("");
    return d?[{id:id??null,name,d}]:[];
  });
  // This atlas omits Tuvalu. Use a small point at Funafuti.
  const tuvalu=lookup.get("tuvalu");
  if(tuvalu && !shapes.some(shape=>shape.id===tuvalu)){
    shapes.push({id:tuvalu,name:"Tuvalu",d:"M995.3 273.7a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0 -3.4 0Z"});
  }
  return shapes;
}
const continentViews: Record<string,{x:number;y:number;width:number;height:number}> = {
  World:{x:0,y:0,width:1000,height:500},
  Africa:{x:330,y:135,width:440,height:220},
  Asia:{x:565,y:85,width:420,height:210},
  Europe:{x:420,y:32,width:270,height:135},
  "North America":{x:0,y:10,width:500,height:250},
  "South America":{x:120,y:184,width:460,height:230},
  Oceania:{x:750,y:210,width:400,height:200},
};
const portraitViews:typeof continentViews={
  Europe:{x:425,y:25,width:255,height:155},
  Africa:{x:420,y:128,width:260,height:240},
  "South America":{x:218,y:182,width:230,height:240},
  "North America":{x:30,y:4,width:380,height:286},
  Asia:{x:570,y:80,width:410,height:245},
  Oceania:{x:775,y:205,width:355,height:215}
};
const MIN_MAP_WIDTH=48;
const portraitQuery = "(max-width: 639px) and (orientation: portrait)";
function subscribePortrait(callback: () => void) {
  const media = window.matchMedia(portraitQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
const portraitSnapshot = () => window.matchMedia(portraitQuery).matches;
const serverPortrait = () => false;
const scopeNames:Record<string,{no:string;en:string}>={World:{no:"Verden",en:"World"},Africa:{no:"Afrika",en:"Africa"},Asia:{no:"Asia",en:"Asia"},Europe:{no:"Europa",en:"Europe"},"North America":{no:"Nord-Amerika",en:"North America"},"South America":{no:"Sør-Amerika",en:"South America"},Oceania:{no:"Oseania",en:"Oceania"}};
const masteryColors={
  light:["#d9dfd2","#d7a05e","#9caf75","#52845c","#20563c"],
  dark:["#344440","#b98244","#84945f","#55906b","#b0d299"]
};
export type MapStatus = "loading" | "ready" | "error";
export type CameraRequest={sequence:number;type:"country";id:string}|{sequence:number;type:"previous"}|
  {sequence:number;type:"scope"}|{sequence:number;type:"continent"}|{sequence:number;type:"world"};
export default function WorldMap({status, onStatus, activeCountries,found,language,scope,theme="dark",reveal=false,focusRequest,onCountrySelect,incorrectCountryId,onNavigate,masteryLevels,highlightCountry,hideLegend=false,cameraRequest,onCameraHistoryChange,onCameraRestored,visibleLevels,visibleCountryIds,nameDisplay,compact=false,mobileCommand}:{status:MapStatus;onStatus:(status:MapStatus)=>void;activeCountries:Country[];found:Set<string>;language:"no"|"en";scope:string;focusRequest?:{id:string;sequence:number}|null;reveal?:boolean;theme?:"dark"|"light";onCountrySelect?:(countryId:string|null)=>void;incorrectCountryId?:string|null;onNavigate?:(scope:string,pointer:boolean)=>void;masteryLevels?:ReadonlyMap<string,number>;highlightCountry?:string|null;hideLegend?:boolean;cameraRequest?:CameraRequest|null;onCameraHistoryChange?:(available:boolean)=>void;onCameraRestored?:(id:string|null)=>void;visibleLevels?:ReadonlySet<number>;visibleCountryIds?:ReadonlySet<string>;nameDisplay?:CountryNameDisplay;compact?:boolean;mobileCommand?:{type:MobileMapCommand;sequence:number}|null}) {
  const mapCountryName=(c:Country)=>countryDisplayName(c,nameDisplay??(language==="no"?"no":"en"));
  const [projections,setProjections]=useState<{world:Shape[];pacific:Shape[]}>({world:[],pacific:[]});
  const [projectionOverride,setProjectionOverride]=useState<{scope:string;projection:Projection}|null>(null);
  const projection=projectionOverride?.scope===scope?projectionOverride.projection:scope==="Oceania"?"pacific":"world";
  const shapes=projection==="pacific"?projections.pacific:projections.world;
  const minX=projection==="pacific"?500:0, maxX=minX+1000;
  const [attempt, setAttempt] = useState(0);
  const portrait = useSyncExternalStore(subscribePortrait, portraitSnapshot, serverPortrait);
  const [aspect,setAspect]=useState<number|null>(null);
  const scopeFrame=(portrait && portraitViews[scope]) || continentViews[scope] || continentViews.World;
  const baseView=useMemo(()=>
    compact&&aspect?compactFrame(scopeFrame,aspect,scope==="World",scope==="Oceania"?500:0):scopeFrame
  ,[scopeFrame,scope,compact,aspect]);
  const [viewState,setViewState]=useState(()=>({baseView,view:baseView}));
  const previousScope=useRef(scope);
  const previousAspect=useRef(aspect);
  useLayoutEffect(()=>{
    const sameScope=previousScope.current===scope;
    const resized=previousAspect.current!==null&&aspect!==previousAspect.current;
    previousScope.current=scope;
    previousAspect.current=aspect;
    setViewState(previous=>{
      if(previous.baseView===baseView)return previous;
      return {baseView,view:compact&&sameScope&&resized
        ?resizeFrame(previous.view,baseView,scope==="Oceania"?500:0)
        :baseView};
    });
  },[baseView,compact,scope,aspect]);
  const view=viewState.baseView===baseView?viewState.view:baseView;
  const currentView=useRef(view);
  useLayoutEffect(()=>{currentView.current=view;},[view]);
  const cameraHistory=useRef<Array<{scope:string;projection:Projection;view:MapView;country:string|null}>>([]);
  const cameraCountry=useRef<string|null>(null);
  const lastManualCamera=useRef(0);
  const handledCamera=useRef<number|null>(null);
  const animation=useRef<number|null>(null);
  const animationBase=useRef<typeof baseView|null>(null);
  const stopAnimation=useCallback(()=>{
    if(animation.current!==null) cancelAnimationFrame(animation.current);
    animation.current=null;animationBase.current=null;
  },[]);
  useEffect(()=>{
    if(animationBase.current && animationBase.current!==baseView) stopAnimation();
  },[baseView,stopAnimation]);
  useEffect(()=>()=>stopAnimation(),[stopAnimation]);
  const setView=useCallback((update: SetStateAction<typeof baseView>) => {
    stopAnimation();
    setViewState(previous => ({baseView, view:typeof update==="function"?update(previous.baseView===baseView?previous.view:baseView):update}));
  },[baseView,stopAnimation]);
  const rememberCamera=useCallback((coalesce=false)=>{
    if(!cameraRequest)return;
    const now=performance.now();
    if(coalesce&&now-lastManualCamera.current<350){lastManualCamera.current=now;return;}
    cameraHistory.current=[...cameraHistory.current,{scope,projection,view:currentView.current,country:cameraCountry.current}].slice(-20);
    lastManualCamera.current=coalesce?now:0;onCameraHistoryChange?.(true);
  },[cameraRequest,scope,projection,onCameraHistoryChange]);
  useEffect(()=>{
    if(!cameraRequest||status!=="ready"||handledCamera.current===cameraRequest.sequence)return;
    const scheduled=requestAnimationFrame(()=>{
    handledCamera.current=cameraRequest.sequence;
    lastManualCamera.current=0;
    stopAnimation();
    const history=cameraHistory.current.filter(entry=>entry.scope===scope);
    cameraHistory.current=history;
    if(cameraRequest.type==="scope"){
      cameraHistory.current=[];cameraCountry.current=null;onCameraHistoryChange?.(false);
      setProjectionOverride(null);setViewState({baseView,view:baseView});return;
    }
    let target:{projection:Projection;view:MapView}|null=null;
    if(cameraRequest.type==="previous"){
      const previous=history.pop();
      target=previous??null;
      if(previous){cameraCountry.current=previous.country;onCameraRestored?.(previous.country);}
    }else if(cameraRequest.type==="continent"||cameraRequest.type==="world"){
      target=cameraRequest.type==="world"?{projection:"world",view:continentViews.World}:
        {projection:scope==="Oceania"?"pacific":"world",view:baseView};
      if(target.projection!==projection||Object.keys(view).some(k=>view[k as keyof MapView]!==target!.view[k as keyof MapView])){
        history.push({scope,projection,view,country:cameraCountry.current});cameraHistory.current=history.slice(-20);
      }
    }else if(cameraRequest.type==="country"){
      target=countryCamera(projections.world,projections.pacific,cameraRequest.id,baseView.height/baseView.width);
      if(target && (target.projection!==projection||Object.keys(view).some(k=>view[k as keyof MapView]!==target!.view[k as keyof MapView]))){
        history.push({scope,projection,view,country:cameraCountry.current});cameraHistory.current=history.slice(-20);
      }
      if(target)cameraCountry.current=cameraRequest.id;
    }
    onCameraHistoryChange?.(cameraHistory.current.length>0);
    if(!target)return;
    setProjectionOverride({scope,projection:target.projection});
    const to=target.view,from=view;
    if(target.projection!==projection||window.matchMedia("(prefers-reduced-motion: reduce)").matches){
      setViewState({baseView,view:to});
      if(target.projection!==projection&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
        svgRef.current?.animate([{opacity:.65},{opacity:1}],{duration:180,easing:"ease-out"});
      return;
    }
    const start=performance.now();animationBase.current=baseView;
    function frame(now:number){
      const t=Math.max(0,Math.min(1,(now-start)/180)),ease=1-Math.pow(1-t,3);
      const blend=(a:number,b:number)=>a+(b-a)*ease;
      setViewState({baseView,view:{x:blend(from.x,to.x),y:blend(from.y,to.y),
        width:blend(from.width,to.width),height:blend(from.height,to.height)}});
      if(t<1)animation.current=requestAnimationFrame(frame);
      else {animation.current=null;animationBase.current=null;}
    }
    animation.current=requestAnimationFrame(frame);
    });
    return ()=>cancelAnimationFrame(scheduled);
  },[cameraRequest,status,scope,projections,baseView,view,projection,stopAnimation,onCameraHistoryChange,onCameraRestored]);
  function navigate(next:string,pointer:boolean,start:number) {
    stopAnimation();
    const target=(portrait && portraitViews[next]) || continentViews[next] || continentViews.World;
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const projectionChanges=(scope==="Oceania") !== (next==="Oceania");
    onNavigate?.(next,pointer);
    if(reduced || projectionChanges) {
      setViewState({baseView:target,view:target});
      if(!reduced && projectionChanges) svgRef.current?.animate([{opacity:.65},{opacity:1}],{duration:180,easing:"ease-out"});
      return;
    }
    const from=view;
    animationBase.current=target;
    setViewState({baseView:target,view:from});
    function frame(now:number) {
      const t=Math.max(0,Math.min(1,(now-start)/180)), eased=1-Math.pow(1-t,3);
      const blend=(a:number,b:number)=>a+(b-a)*eased;
      setViewState({baseView:target,view:{x:blend(from.x,target.x),y:blend(from.y,target.y),
        width:blend(from.width,target.width),height:blend(from.height,target.height)}});
      if(t<1) animation.current=requestAnimationFrame(frame);
      else {animation.current=null;animationBase.current=null;}
    }
    animation.current=requestAnimationFrame(frame);
  }
  const scopeLabel=scopeNames[scope]?.[language==="no"?"no":"en"]??scope;
  
  const borderWeight=Math.max(0.045,(portrait?1.6:0.9)*Math.pow(view.width/1000,1.18));
  const dragOrigin=useRef<{pointerX:number;pointerY:number;x:number;y:number;width:number;height:number}|null>(null);
  const pointers=useRef(new Map<number,MapPointer>());
  const pinchOrigin=useRef<PinchOrigin|null>(null);
  const tapCountry=useRef<{pointerId:number;countryId:string|null}|null>(null);
  const lastTap=useRef<{countryId:string|null;at:number;x:number;y:number}|null>(null);
  const gestureMoved=useRef(false);
  useEffect(()=>{
    pointers.current.clear();
    tapCountry.current=null;
    dragOrigin.current=null;
    pinchOrigin.current=null;
  },[baseView]);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      controller.abort();
      onStatus("error");
    }, 15000);
    async function load() {
      try {
        // Pin the reviewed projection input. A partial or substituted file
        // must not create a round with missing or malformed targets.
        const response = await fetch("/atlas/countries-50m.json", {
          signal: controller.signal,
          integrity: "sha384-Aw4s9pX1PTPntIYkZ/qV9IYiF5Gv8eTl6Dd/TT56zfO1Wwd+owFwYUuuXNUMrWkc",
          cache: attempt ? "reload" : "default",
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (controller.signal.aborted) return;
        const paths = pathsFrom(data);
        const mapped = new Set(paths.map(path => path.id));
        if (countries.some(country => !mapped.has(country.id))) throw new Error();
        setProjections({world:paths,pacific:pathsFrom(data,true)});
        onStatus("ready");
      } catch {
        if (!controller.signal.aborted) onStatus("error");
      } finally {
        window.clearTimeout(timeout);
      }
    }
    void load();
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, [attempt, onStatus]);

  const zoomBy=useCallback(function zoomBy(factor:number,focusX?:number,focusY?:number,coalesce=false) {
    const limit=compact?1000:cameraRequest?Math.min(1000,500*baseView.width/baseView.height):baseView.width;
    if(Math.max(MIN_MAP_WIDTH,Math.min(limit,currentView.current.width*factor))!==currentView.current.width)rememberCamera(coalesce);
    setView(current=>{
      const width=Math.max(MIN_MAP_WIDTH,Math.min(limit,current.width*factor));
      const height=Math.min(500,width*baseView.height/baseView.width);
      const pointX=focusX??current.x+current.width/2;
      const pointY=focusY??current.y+current.height/2;
      const x=pointX-((pointX-current.x)/current.width)*width;
      const y=pointY-((pointY-current.y)/current.height)*height;
      return {x:Math.max(minX,Math.min(maxX-width,x)),y:Math.max(0,Math.min(500-height,y)),width,height};
    });
  },[baseView,setView,minX,maxX,cameraRequest,rememberCamera,compact]);
  function beginPan(event:PointerEvent<SVGSVGElement>) {
    if(event.pointerType==="mouse" && event.button!==0)return;
    if(compact)event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pointers.current.size===1){
      const target=event.target as Element;
      tapCountry.current={pointerId:event.pointerId,countryId:target.closest("[data-country-id]")?.getAttribute("data-country-id")??null};
      gestureMoved.current=false;
    } else {
      tapCountry.current=null;
      gestureMoved.current=true;
    }
    if(pointers.current.size>=2){
      if(pointers.current.size===2)rememberCamera();
      const [a,b]=Array.from(pointers.current.values());
      const centerX=(a.x+b.x)/2, centerY=(a.y+b.y)/2;
      pinchOrigin.current={distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),centerX,centerY,x:view.x,y:view.y,width:view.width,height:view.height};
      dragOrigin.current=null;
    } else {
      dragOrigin.current={pointerX:event.clientX,pointerY:event.clientY,x:view.x,y:view.y,width:view.width,height:view.height};
    }
  }
  function movePan(event:PointerEvent<SVGSVGElement>) {
    if(!pointers.current.has(event.pointerId))return;
    pointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
    const rect=event.currentTarget.getBoundingClientRect();
    if(pointers.current.size>=2 && pinchOrigin.current){
      gestureMoved.current=true;
      const [a,b]=Array.from(pointers.current.values());
      const origin=pinchOrigin.current;
      const centerX=(a.x+b.x)/2, centerY=(a.y+b.y)/2;
      const distance=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
      const width=Math.max(MIN_MAP_WIDTH,Math.min(compact?1000:baseView.width,origin.width*origin.distance/distance));
      const height=Math.min(500,width*baseView.height/baseView.width);
      const oldUnit=Math.max(origin.width/rect.width,origin.height/rect.height);
      const newUnit=Math.max(width/rect.width,height/rect.height);
      const focusX=compact?origin.x+((origin.centerX-rect.left- (rect.width-origin.width/oldUnit)/2)*oldUnit)
        :origin.x+(origin.centerX-rect.left)/rect.width*origin.width;
      const focusY=compact?origin.y+((origin.centerY-rect.top- (rect.height-origin.height/oldUnit)/2)*oldUnit)
        :origin.y+(origin.centerY-rect.top)/rect.height*origin.height;
      const x=compact?focusX-(centerX-rect.left-(rect.width-width/newUnit)/2)*newUnit
        :focusX-(centerX-rect.left)/rect.width*width;
      const y=compact?focusY-(centerY-rect.top-(rect.height-height/newUnit)/2)*newUnit
        :focusY-(centerY-rect.top)/rect.height*height;
      setView({x:Math.max(minX,Math.min(maxX-width,x)),y:Math.max(0,Math.min(500-height,y)),width,height});
      return;
    }
    const origin=dragOrigin.current;
    if(!origin)return;
    if(!gestureMoved.current&&Math.hypot(event.clientX-origin.pointerX,event.clientY-origin.pointerY)>8){
      rememberCamera();gestureMoved.current=true;
    }
    if(!gestureMoved.current)return;
    const units=compact?Math.max(origin.width/rect.width,origin.height/rect.height):null;
    const dx=units===null?(event.clientX-origin.pointerX)/rect.width*origin.width:(event.clientX-origin.pointerX)*units;
    const dy=units===null?(event.clientY-origin.pointerY)/rect.height*origin.height:(event.clientY-origin.pointerY)*units;
    setView(current=>({...current,x:Math.max(minX,Math.min(maxX-current.width,origin.x-dx)),y:Math.max(0,Math.min(500-current.height,origin.y-dy))}));
  }
  function endPan(event:PointerEvent<SVGSVGElement>,cancelled=false) {
    if(!cancelled && onCountrySelect && pointers.current.size===1 && tapCountry.current?.pointerId===event.pointerId && !gestureMoved.current){
      const countryId=tapCountry.current.countryId;
      const now=performance.now();
      const previous=lastTap.current;
      lastTap.current={countryId,at:now,x:event.clientX,y:event.clientY};
      if(!previous||Math.hypot(previous.x-event.clientX,previous.y-event.clientY)>6||now-previous.at>350)onCountrySelect(countryId);
    }
    pointers.current.delete(event.pointerId);
    pinchOrigin.current=null;
    const remaining=Array.from(pointers.current.values())[0];
    if(remaining){
      dragOrigin.current={pointerX:remaining.x,pointerY:remaining.y,x:view.x,y:view.y,width:view.width,height:view.height};
    } else {
      dragOrigin.current=null;
    }
    tapCountry.current=null;
  }
  const svgRef=useRef<SVGSVGElement>(null);
  useEffect(()=>{
    const svg=svgRef.current;
    if(!svg)return;
    function wheel(event:WheelEvent){
      if(!event.ctrlKey || !event.cancelable || !svg)return;
      event.preventDefault();
      const rect=svg.getBoundingClientRect();
      const bounds=svg.viewBox.baseVal;
      const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?rect.height:1);
      zoomBy(Math.exp(Math.max(-.28,Math.min(.28,delta*.003))),
        bounds.x+(event.clientX-rect.left)/rect.width*bounds.width,
        bounds.y+(event.clientY-rect.top)/rect.height*bounds.height,true);
    }
    svg.addEventListener("wheel",wheel,{passive:false});
    return ()=>svg.removeEventListener("wheel",wheel);
  },[zoomBy]);
  function doubleClickZoom(event:ReactMouseEvent<SVGSVGElement>) {
    const rect=event.currentTarget.getBoundingClientRect();
    const focusX=view.x+(event.clientX-rect.left)/rect.width*view.width;
    const focusY=view.y+(event.clientY-rect.top)/rect.height*view.height;
    zoomBy(0.65,focusX,focusY);
  }
  const [mapWidth,setMapWidth]=useState(800);
  useEffect(()=>{
    const svg=svgRef.current;
    if(!svg)return;
    const observer=new ResizeObserver(entries=>{
      const {width,height}=entries[0].contentRect;
      if(width)setMapWidth(width);
      if(compact&&width&&height)setAspect(Math.round(width/height*1000)/1000);
    });
    observer.observe(svg);
    return ()=>observer.disconnect();
  },[compact]);
  const handledCommand=useRef(0);
  useEffect(()=>{
    if(!compact||!mobileCommand||handledCommand.current===mobileCommand.sequence)return;
    const frame=requestAnimationFrame(()=>{
      handledCommand.current=mobileCommand.sequence;
      if(mobileCommand.type==="zoom-in"||mobileCommand.type==="zoom-out"){
        zoomBy(mobileCommand.type==="zoom-in"?.8:1.25);
        return;
      }
      setView(current=>{
        const dx=current.width*.25,dy=current.height*.25;
        return {...current,x:Math.max(minX,Math.min(maxX-current.width,current.x+
          (mobileCommand.type==="east"?dx:mobileCommand.type==="west"?-dx:0))),
          y:Math.max(0,Math.min(500-current.height,current.y+
            (mobileCommand.type==="south"?dy:mobileCommand.type==="north"?-dy:0)))};
      });
    });
    return ()=>cancelAnimationFrame(frame);
  },[compact,mobileCommand,zoomBy,setView,minX,maxX]);
  const anchors=useMemo(()=>{
    // Measure the projected polygons, including every island of an archipelago.
    const anchors=new Map<string,{id:string;area:number;x:number;y:number;largest:number}>();
    for(const shape of shapes){
      if(!shape.id)continue;
      for(const ring of shape.d.split("Z")){
        const points=Array.from(ring.matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g),m=>[Number(m[1]),Number(m[2])]);
        if(points.length<3)continue;
        let twiceArea=0,cx=0,cy=0;
        for(let i=0;i<points.length;i++){
          const a=points[i],b=points[(i+1)%points.length],cross=a[0]*b[1]-b[0]*a[1];
          twiceArea+=cross;cx+=(a[0]+b[0])*cross;cy+=(a[1]+b[1])*cross;
        }
        const area=Math.abs(twiceArea)/2;
        if(area<.00001)continue;
        const previous=anchors.get(shape.id);
        const record=previous??{id:shape.id,area:0,x:0,y:0,largest:0};
        record.area+=area;
        if(area>record.largest){record.x=cx/(3*twiceArea);record.y=cy/(3*twiceArea);record.largest=area;}
        anchors.set(shape.id,record);
      }
    }
    // Tuvalu is represented with a point in the source adapter.
    if (!shapes.length) return anchors;
    const tuvalu=countries.find(country=>country.english==="Tuvalu");
    if(tuvalu)anchors.set(tuvalu.id,{id:tuvalu.id,area:0,x:997,y:273.7,largest:0});
    const vatican=countries.find(country=>country.norwegian==="Vatikanstaten");
    if(vatican)anchors.set(vatican.id,{id:vatican.id,area:0,x:(12.4534+180)/360*1000,y:(90-41.9029)/180*500,largest:0});
    return anchors;
  },[shapes]);
  const smallCountries = useMemo(() => [...anchors.values()].filter(anchor => anchor.area < 18), [anchors]);
  useEffect(()=>{
    if(!focusRequest || status!=="ready")return;
    const anchor=smallCountries.find(country=>country.id===focusRequest.id);
    const path=svgRef.current?.querySelector<SVGGraphicsElement>('path[data-country-id="'+focusRequest.id+'"]');
    if(!anchor && !path)return;
    const bounds=path?.getBBox();
    const ratio=baseView.height/baseView.width;
    const width=anchor?Math.min(80,baseView.width):Math.min(1000,Math.max(60,(bounds?.width??0)*1.65,(bounds?.height??0)/ratio*1.65));
    const height=width*ratio;
    const centerX=anchor?.x??((bounds?.x??0)+(bounds?.width??0)/2);
    const centerY=anchor?.y??((bounds?.y??0)+(bounds?.height??0)/2);
    setView({x:Math.max(minX,Math.min(maxX-width,centerX-width/2)),y:Math.max(0,Math.min(500-height,centerY-height/2)),width,height});
  },[focusRequest,status,shapes,smallCountries,baseView,setView,minX,maxX]);
  const reviewCountry=focusRequest?countries.find(country=>country.id===focusRequest.id):null;
  const unit=view.width/mapWidth;
  const markerRadius=4.5*unit;
  const markers: Array<{id:string;x:number;y:number;mx:number;my:number}>=[];
  for(const anchor of smallCountries){
    if(!activeCountries.some(country=>country.id===anchor.id))continue;
    if(anchor.x<view.x||anchor.x>view.x+view.width||anchor.y<view.y||anchor.y>view.y+view.height)continue;
    const inset = markerRadius;
    let mx=anchor.x,my=anchor.y;
    for(let attempt=0;attempt<40;attempt++){
      if(!markers.some(marker=>Math.hypot(marker.mx-mx,marker.my-my)<13*unit))break;
      const angle=attempt*2.39996,distance=(13+attempt*.9)*unit;
      mx=Math.max(view.x+inset,Math.min(view.x+view.width-inset,anchor.x+Math.cos(angle)*distance));
      my=Math.max(view.y+inset,Math.min(view.y+view.height-inset,anchor.y+Math.sin(angle)*distance));
    }
    markers.push({id:anchor.id,x:anchor.x,y:anchor.y,mx,my});
  }
  const active=new Set(activeCountries.map(c=>c.id));
  const matches=(id:string|null)=>!visibleLevels&&!visibleCountryIds||!!id&&active.has(id)&&
    (!visibleLevels||visibleLevels.has(masteryLevels?.get(id)??0))&&(!visibleCountryIds||visibleCountryIds.has(id));
  function resetMap(){
    if(cameraRequest)rememberCamera();
    stopAnimation();setProjectionOverride(null);setViewState({baseView,view:compact?scopeFrame:baseView});
  }
  return <div className={"world-map mt-2 overflow-hidden border border-rule bg-panel sm:mt-5"+(compact?" geo-compact-map":"")}>
    <div className="map-controls">
    {onNavigate && <nav className="geo-quick-nav" aria-label="Kartutsnitt">
      {["World","Europe","Asia","Africa","North America","South America","Oceania"].map(id=>{
        const group=id==="World"?activeCountries:activeCountries.filter(c=>isInContinent(c,id));
        const count=group.filter(c=>found.has(c.id)).length;
        const complete=group.length>0 && count===group.length;
        return <button key={id} type="button" aria-pressed={scope===id} data-complete={complete||undefined}
          onMouseDown={e=>e.preventDefault()} onClick={e=>navigate(id,e.detail>0,e.timeStamp)}>
          <span>{id==="World"?"Verden":scopeNames[id]?.no}</span>
          <small>{count}/{group.length}{complete && <span aria-label="Fullført"> ✓</span>}</small>
        </button>;
      })}
    </nav>}
    <div className="map-toolbar flex items-center justify-between gap-2 flex-wrap border-b border-rule px-2 py-2 text-xs tracking-wide text-muted sm:flex-wrap sm:gap-2 sm:px-3 sm:tracking-[.18em]">
      <span className="hidden sm:inline">{language==="no"?"Verdenskart · "+scopeLabel+" · Ctrl+scroll eller dobbeltklikk for å zoome":"World map · "+scopeLabel+" · Ctrl+scroll or double-click to zoom"}</span>
      <span className="text-xs sm:hidden">{scopeLabel}</span>
      <div className="flex items-center justify-end gap-1.5 sm:w-auto">
        <span className="mr-1 tabular-nums text-xs normal-case tracking-normal text-muted">{Math.round(baseView.width/view.width*100)}%</span>
        <button type="button" onClick={()=>zoomBy(0.8)} disabled={view.width<=MIN_MAP_WIDTH+0.1} aria-label={language==="no"?"Zoom inn på kartet":"Zoom in on map"} className="h-10 w-10 border border-rule text-sm text-ink hover:border-ink hover:text-rust disabled:opacity-35 sm:h-8 sm:w-8">+</button>
        <button type="button" onClick={()=>zoomBy(1.25)} disabled={view.width>=(cameraRequest?Math.min(1000,500*baseView.width/baseView.height):baseView.width)-0.1} aria-label={language==="no"?"Zoom ut på kartet":"Zoom out on map"} className="h-10 w-10 border border-rule text-sm text-ink hover:border-ink hover:text-rust disabled:opacity-35 sm:h-8 sm:w-8">−</button>
        <button type="button" onClick={resetMap} disabled={view.x===baseView.x&&view.y===baseView.y&&view.width===baseView.width&&projection===(scope==="Oceania"?"pacific":"world")} aria-label={language==="no"?"Nullstill til "+scopeLabel:"Reset to "+scopeLabel} title={language==="no"?"Nullstill til "+scopeLabel:"Reset to "+scopeLabel} className="ml-1 min-h-10 sm:min-h-8 border border-rule px-3 text-xs text-muted hover:border-rule hover:text-ink disabled:opacity-35">{language==="no"?"Nullstill":"Reset"}</button>
        <span className="ml-2 hidden text-rust sm:inline">{language==="no"?(status==="ready"?"Kart klart":status==="loading"?"Tegner kartet…":"Kart utilgjengelig"):(status==="ready"?"Map ready":status==="loading"?"Drawing map…":"Map unavailable")}</span>
      </div>
    </div>
    </div>
    {compact&&<button type="button" className="geo-map-reset" onMouseDown={e=>e.preventDefault()} onClick={resetMap}
      aria-label={"Nullstill kart til "+scopeLabel} title={"Nullstill kart til "+scopeLabel}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/>
      </svg>
    </button>}
    <svg viewBox={view.x+" "+view.y+" "+view.width+" "+view.height} role="img" aria-label={language==="no"?"Verdenskart som kan zoomes og flyttes":"World map that can be zoomed and panned"} onPointerDown={beginPan} onPointerMove={movePan} onPointerUp={endPan} onPointerCancel={(event)=>endPan(event,true)} ref={svgRef} onDoubleClick={doubleClickZoom} className="block h-auto w-full select-none touch-none cursor-default">
      <defs><linearGradient id="map-atmosphere" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor={theme==="light"?"#e1ede5":"#142f29"}/><stop offset="100%" stopColor={theme==="light"?"#faf5e7":"#071113"}/></linearGradient><filter id="country-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation={view.width*.0022} result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter><filter id="country-miss-glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation={view.width*.0028} result="blur"/><feFlood floodColor="#ffad99" floodOpacity=".85" result="tint"/><feComposite in="tint" in2="blur" operator="in" result="coloredBlur"/><feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge></filter><pattern id="atlas-grid" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke={theme==="light"?"#52716a":"#a7c1a4"} strokeOpacity={theme==="light"?".12":".06"}/></pattern></defs>
      <rect x={minX} width={maxX-minX} height="500" fill="url(#map-atmosphere)"/><rect x={minX} width={maxX-minX} height="500" fill="url(#atlas-grid)"/><path d={`M${minX} 250H${maxX}M500 0V500`} stroke={theme==="light"?"#71917f":"#b2d48e"} strokeOpacity=".14" strokeDasharray="3 8"/>
      {/* Expand coastal hits only over water. Land interiors always win. */}
      {onCountrySelect && shapes.map((s,i)=>s.id && <path key={i} data-country-id={s.id} d={s.d} fill="none" stroke="transparent" vectorEffect="non-scaling-stroke" strokeWidth="9" strokeLinejoin="round" pointerEvents="stroke" aria-hidden="true"/>)}
      {shapes.map((s,i)=>{const on=s.id!==null&&active.has(s.id),hit=s.id!==null&&found.has(s.id),wrong=s.id!==null&&s.id===incorrectCountryId,c=s.id?countries.find(x=>x.id===s.id):undefined;return <g key={s.name+i}><path data-country-id={s.id??undefined} fill={(s.id!==null&&s.id===highlightCountry)?"#e9a15c":masteryLevels&&s.id?masteryColors[theme][masteryLevels.get(s.id)??0]:wrong?"#ffad99":hit?(theme==="light"?"#286345":"#b2d48e"):on?(theme==="light"?"#b8c6a5":"#2d5046"):(theme==="light"?"#dfdfcf":"#101f22")} stroke={(s.id!==null&&s.id===highlightCountry)?"#b75e36":s.id===focusRequest?.id?"#45b9d2":wrong?"#ffd0c3":on?(theme==="light"?"#5d795e":"#5e8580"):(theme==="light"?"#9db6b1":"#26383a")} strokeWidth={(s.id!==null&&s.id===highlightCountry)||s.id===focusRequest?.id?borderWeight*3:borderWeight} pointerEvents="fill" strokeLinejoin="round" opacity={visibleLevels?(matches(s.id)?1:.2):on?1:.48} filter={wrong?"url(#country-miss-glow)":hit?"url(#country-glow)":undefined} className={"hover:brightness-125 "+(wrong?"animate-[country-miss_.75s_ease-out] transition-colors duration-300":hit?"animate-[country-reveal_.55s_ease-out] transition-colors duration-300":"transition-colors duration-300")} d={s.d}>{(hit || reveal) && c && <title>{mapCountryName(c)}</title>}</path></g>})}
      {markers.map(marker=>{
        const country=countries.find(country=>country.id===marker.id)!;
        const hit=found.has(marker.id),wrong=incorrectCountryId===marker.id;
        const color=marker.id===highlightCountry?"#d57b42":masteryLevels?masteryColors[theme][masteryLevels.get(marker.id)??0]:marker.id===focusRequest?.id?"#45b9d2":wrong?"#f78168":hit?(theme==="light"?"#28754b":"#b2d48e"):(theme==="light"?"#a1491a":"#ffc17a");
        const name=hit||reveal?(mapCountryName(country)):(language==="no"?"Ikke funnet · lite land eller øy":"Not found · small country or island");
        return <g key={marker.id} opacity={matches(marker.id)?1:.22}>
          <path d={"M"+marker.x+","+marker.y+"L"+marker.mx+","+marker.my} stroke={color} strokeWidth={unit} opacity=".7" pointerEvents="none"/>
          <circle data-country-id={marker.id} cx={marker.mx} cy={marker.my} r={markerRadius+2*unit} fill={theme==="light"?"#fffdf6":"#081416"} stroke="none" pointerEvents="all" aria-hidden="true"/>
          <circle data-country-id={marker.id} cx={marker.mx} cy={marker.my} r={markerRadius} fill={hit||wrong||masteryLevels||marker.id===highlightCountry?color:(theme==="light"?"#fffdf6":"#10262b")} stroke={color} strokeWidth={1.6*unit} pointerEvents="all" aria-hidden="true"><title>{name}</title></circle>
        </g>;
      })}
    </svg>
    {reviewCountry && <p role="status" className="border-t border-rule px-3 py-3 text-sm font-semibold" style={{color:theme==="light"?"#126177":"#72d8cf"}}>{language==="no"?"Viser på kartet · ":"Showing on map · "}{language==="no"?reviewCountry.norwegian:reviewCountry.english}</p>}
    {!hideLegend && <div className="map-legend flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-rule px-3 py-2 text-xs">
      <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full border-2" style={{borderColor:theme==="light"?"#a1491a":"#ffc17a"}}/>{language==="no"?"Ring = lite land eller øy du mangler":"Ring = small country or island to find"}</span>
      <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{backgroundColor:theme==="light"?"#28754b":"#b2d48e"}}/>{language==="no"?"Fylt = funnet":"Filled = found"}</span>
    </div>}
    {status === "error" && <div id="map-retry" role="alert" className="border-t border-rule px-3 py-2 text-sm text-rust">
      Kartdata kunne ikke lastes. Prøv igjen eller velg «Skriv land».
      <button id="retry-atlas" className="ml-2 min-h-10 underline" onClick={() => {
        onStatus("loading");
        document.getElementById("map-load-state")?.focus();
        setAttempt(previous => previous + 1);
      }}>Prøv igjen</button>
    </div>}
  </div>;
}
