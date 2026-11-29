"use client";
import {useEffect,useRef} from "react";
let vendorPromise:Promise<void>|undefined;
function script(src:string):Promise<void>{
 return new Promise((resolve,reject)=>{
  const el=document.createElement("script");el.src=src;el.async=true;el.onload=()=>resolve();el.onerror=()=>{el.remove();reject(new Error("Cursor library failed: "+src))};document.head.appendChild(el);
 });
}
function vendors(){
 if(!vendorPromise)vendorPromise=Promise.all([script("/cursors/magnetic-noise/paper-core.min.js"),script("/cursors/magnetic-noise/simplex-noise.js")]).then(()=>undefined).catch(e=>{vendorPromise=undefined;throw e});
 return vendorPromise;
}
export default function MagneticNoiseCursor(){
 const canvas=useRef<HTMLCanvasElement>(null),inner=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  let stopped=false,dispose:(()=>void)|undefined;
  const media=matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)");
  let pending=false;
  function init(){
   if(stopped||dispose||pending||!media.matches)return;
   pending=true;
   vendors().then(()=>import("./magnetic-noise-engine.js")).then(({attachMagneticNoise})=>{
    if(!stopped&&media.matches&&canvas.current&&inner.current)dispose=attachMagneticNoise(canvas.current,inner.current);
   }).catch(()=>{delete document.documentElement.dataset.zmNoise}).finally(()=>{pending=false});
  }
  init();media.addEventListener("change",init);
  return()=>{stopped=true;media.removeEventListener("change",init);dispose?.()}
 },[]);
 return <div className="zm-noise-cursor" aria-hidden="true"><div className="circle-cursor circle-cursor--inner" ref={inner}/><canvas className="circle-cursor circle-cursor--outer" ref={canvas}/></div>;
}
