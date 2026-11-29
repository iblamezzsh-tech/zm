"use client";
import {useEffect,useRef} from "react";
import type paper from "paper";
import type SimplexNoise from "simplex-noise";
/**
 * Adapted from Stefan Kaltenegger's Magnetic Noisy Circle / Demo 4.
 * Copyright 2019 Codrops. Original demo.js licensed under MIT.
 * https://github.com/skaltenegger/customcursor/blob/master/website/src/js/demo4.js
 * https://tympanus.net/codrops/2019/01/31/custom-cursor-effects/
 * Original eight-segment Paper.js polygon, interpolation, scaling and
 * independent SimplexNoise coordinates. Integration changes: React cleanup,
 * delegated site-wide hovers, native accessibility, ZM colors.
 */
const NATIVE='input:not([type]),input[type="text"],input[type="email"],input[type="search"],input[type="password"],input[type="url"],input[type="tel"],input[type="number"],textarea,[contenteditable]:not([contenteditable="false"]),input[type="range"],button:disabled,input:disabled,[aria-disabled="true"],iframe,dialog[open]';
const ACTION='a[href],button:not(:disabled),summary,[role="button"]:not([aria-disabled="true"]),select,label[for],input[type="checkbox"],input[type="radio"]';
type CursorLibraries={paper:typeof paper;SimplexNoise:typeof SimplexNoise};
let libraryPromise:Promise<CursorLibraries>|undefined;
function loadScript(src:string){return new Promise<void>((resolve,reject)=>{const tag=document.createElement("script");tag.src=src;tag.async=true;tag.onload=()=>resolve();tag.onerror=()=>{tag.remove();reject(new Error("Unable to load "+src))};document.head.appendChild(tag)})}
function libraries(){
 const w=window as unknown as Partial<CursorLibraries>;
 if(w.paper&&w.SimplexNoise)return Promise.resolve(w as CursorLibraries);
 if(!libraryPromise)libraryPromise=Promise.all([w.paper?Promise.resolve():loadScript("/cursors/magnetic/paper-core.min.js"),w.SimplexNoise?Promise.resolve():loadScript("/cursors/magnetic/simplex-noise.js")]).then(()=>{if(!w.paper||!w.SimplexNoise)throw new Error("Cursor dependencies unavailable");return w as CursorLibraries}).catch(e=>{libraryPromise=undefined;throw e});
 return libraryPromise;
}
export default function MagneticNoiseCursor(){
 const canvas=useRef<HTMLCanvasElement>(null),dot=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const cv=canvas.current,inner=dot.current;if(!cv||!inner)return;
  const html=document.documentElement,media=matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)");
  let disposed=false,cleanup:(()=>void)|undefined;
  if(!media.matches)return;
  void libraries().then(({paper,SimplexNoise})=>{
   if(disposed)return;
   const scope=new paper.PaperScope();scope.setup(cv);
   const polygon=new scope.Path.RegularPolygon(new scope.Point(0,0),8,15);
   const strokeColor=new scope.Color("#b18c35");strokeColor.alpha=.80;
   polygon.strokeColor=strokeColor;polygon.strokeWidth=1;polygon.smooth();
   const group=new scope.Group([polygon]);group.applyMatrix=false;
   const noiseObjects=polygon.segments.map(()=>new SimplexNoise());
   let bigCoordinates:number[][]=[],isNoisy=false,isStuck=false,fillOuterCursor=false;
   let clientX=-100,clientY=-100,lastX=-100,lastY=-100,stuckX=0,stuckY=0,visible=false,outerCursorSpeed=.2;
   const shapeBounds={width:75,height:75},noiseScale=150,noiseRange=4;
   const lerp=(a:number,b:number,n:number)=>(1-n)*a+n*b;
   const map=(v:number,a:number,b:number,c:number,d:number)=>((v-a)*(d-c))/(b-a)+c;
   const ac=new AbortController(),opts={signal:ac.signal,passive:true,capture:true};
   function resize(){scope.view.viewSize=new scope.Size(innerWidth,innerHeight)}
   function resetShape(){
    if(isNoisy){polygon.segments.forEach((segment,i)=>segment.point.set(bigCoordinates[i][0],bigCoordinates[i][1]));isNoisy=false;bigCoordinates=[]}
    if(polygon.bounds.width>0)polygon.scale(30/polygon.bounds.width);
    polygon.smooth()
   }
   function hide(){visible=false;isStuck=false;fillOuterCursor=false;delete html.dataset.zmMagnetic;scope.view.pause();resetShape()}
   function target(node:Element|null){
    if(!node||node.closest(NATIVE)||document.querySelector("dialog[open]"))return false;
    const link=node.closest(ACTION);
    isStuck=!!link;fillOuterCursor=false;outerCursorSpeed=.2;
    if(link){const r=link.getBoundingClientRect();stuckX=Math.round(r.left+r.width/2);stuckY=Math.round(r.top+r.height/2);
     // The original demo's secondary filled hover for broad navigation
     // links avoids snapping to the center of a large entire project card.
     if(r.width>180||r.height>120){isStuck=false;fillOuterCursor=true;outerCursorSpeed=.8}
    }
    return true
   }
   scope.view.onFrame=(event:{count:number})=>{
    if(!visible)return;
    lastX=lerp(lastX,isStuck?stuckX:clientX,outerCursorSpeed);
    lastY=lerp(lastY,isStuck?stuckY:clientY,outerCursorSpeed);
    group.position=new scope.Point(lastX,lastY);
    if(isStuck&&polygon.bounds.width<shapeBounds.width&&!isNoisy){polygon.scale(1.08)}
    else if(!isStuck&&polygon.bounds.width>30){
     if(isNoisy){polygon.segments.forEach((segment,i)=>segment.point.set(bigCoordinates[i][0],bigCoordinates[i][1]));isNoisy=false;bigCoordinates=[]}
     polygon.scale(.92)
    }
    if(isStuck&&(polygon.bounds.width>=shapeBounds.width||isNoisy)){
     isNoisy=true;
     if(bigCoordinates.length===0)polygon.segments.forEach(segment=>{bigCoordinates.push([segment.point.x,segment.point.y])});
     polygon.segments.forEach((segment,i)=>{
      const noiseX=noiseObjects[i].noise2D(event.count/noiseScale,0),noiseY=noiseObjects[i].noise2D(event.count/noiseScale,1);
      const distortionX=map(noiseX,-1,1,-noiseRange,noiseRange),distortionY=map(noiseY,-1,1,-noiseRange,noiseRange);
      segment.point.set(bigCoordinates[i][0]+distortionX,bigCoordinates[i][1]+distortionY)
     })
    }
    if(fillOuterCursor){const fill=strokeColor.clone();fill.alpha=.20;polygon.fillColor=fill;polygon.strokeColor=strokeColor}
    else{polygon.fillColor=null;polygon.strokeColor=strokeColor}
    polygon.smooth();
   };
   function move(e:PointerEvent){
    if(!media.matches||document.hidden||e.pointerType!=="mouse"||e.clientX<0||e.clientY<0||e.clientX>=innerWidth||e.clientY>=innerHeight||!target(e.target instanceof Element?e.target:null)){hide();return}
    clientX=e.clientX;clientY=e.clientY;
    inner!.style.transform="translate3d("+clientX+"px,"+clientY+"px,0)";
    if(!visible){lastX=clientX;lastY=clientY;group.position=new scope.Point(lastX,lastY);visible=true;html.dataset.zmMagnetic="active";scope.view.play()}
   }
   function recheck(){if(visible&&!target(document.elementFromPoint(clientX,clientY)))hide()}
   function out(e:PointerEvent){if(e.relatedTarget===null)hide()}
   function sync(){if(!media.matches||document.hidden)hide()}
   const observer=new MutationObserver(()=>{if(document.querySelector("dialog[open]"))hide();else recheck()});
   observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:["open"]});
   window.addEventListener("pointermove",move,opts);window.addEventListener("pointerout",out,opts);window.addEventListener("pointercancel",hide,opts);window.addEventListener("blur",hide,opts);window.addEventListener("contextmenu",hide,opts);window.addEventListener("scroll",recheck,opts);window.addEventListener("resize",()=>{resize();recheck()},opts);document.addEventListener("visibilitychange",sync,opts);media.addEventListener("change",sync,{signal:ac.signal});
   resize();scope.view.pause();
   cleanup=()=>{hide();observer.disconnect();ac.abort();scope.project.remove()}
  }).catch(()=>{delete html.dataset.zmMagnetic});
  return()=>{disposed=true;cleanup?.();delete html.dataset.zmMagnetic};
 },[]);
 return <div className="zm-magnetic-layer" aria-hidden="true"><canvas ref={canvas} className="zm-magnetic-canvas"/><div ref={dot} className="zm-magnetic-dot"/></div>
}
