"use client";
import {useEffect,useRef} from "react";
export default function MagneticNoiseCursor(){
 const canvas=useRef<HTMLCanvasElement>(null),inner=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  let stopped=false,dispose:(()=>void)|undefined;
  const media=matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)");
  let pending=false;
  function init(){
   if(stopped||dispose||pending||!media.matches)return;
   pending=true;
   import("./magnetic-noise-engine.js").then(({attachMagneticNoise})=>{
    if(!stopped&&media.matches&&canvas.current&&inner.current)dispose=attachMagneticNoise(canvas.current,inner.current);
   }).catch(()=>{delete document.documentElement.dataset.zmNoise}).finally(()=>{pending=false});
  }
  init();media.addEventListener("change",init);
  return()=>{stopped=true;media.removeEventListener("change",init);dispose?.()}
 },[]);
 return <div className="zm-noise-cursor" aria-hidden="true"><div className="circle-cursor circle-cursor--inner" ref={inner}/><canvas className="circle-cursor circle-cursor--outer" ref={canvas}/></div>;
}
