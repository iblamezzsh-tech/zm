
"use client";
import {useEffect,useRef} from "react";
import {subscribeMotion,requestMotionFrame} from "./motion-clock";
import {getSceneTier} from "./motion-quality-store";
import {clamp} from "./desk-camera";
import type {createDeskRenderer} from "./desk-renderer";
import "./desk-sequence.css";

function DeskStill(){return <svg className="zm-desk-still" viewBox="0 0 1648 928" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><defs><linearGradient id="zm-desk-wood" x2="1" y2="1"><stop stopColor="#82776b"/><stop offset="1" stopColor="#52483e"/></linearGradient><linearGradient id="zm-desk-metal" x2="1" y2="1"><stop stopColor="#dadbd7"/><stop offset="1" stopColor="#939995"/></linearGradient><linearGradient id="zm-desk-paper" x2="1" y2="1"><stop stopColor="#f0e5cd"/><stop offset="1" stopColor="#d6c8af"/></linearGradient><filter id="zm-desk-shadow"><feGaussianBlur stdDeviation="10"/></filter><pattern id="zm-desk-grain" width="240" height="24" patternUnits="userSpaceOnUse"><path d="M0 4Q60 1 120 5T240 4M0 13Q120 8 240 12M0 21H240" fill="none" stroke="#382e24" strokeOpacity=".18"/></pattern></defs><rect width="1648" height="928" fill="url(#zm-desk-wood)"/><rect width="1648" height="928" fill="url(#zm-desk-grain)"/><g transform="rotate(-7 530 250)"><rect x="142" y="30" width="770" height="475" rx="20" fill="#302921" opacity=".65" filter="url(#zm-desk-shadow)"/><rect x="137" y="19" width="770" height="475" rx="20" fill="url(#zm-desk-metal)" stroke="#7b807c" strokeWidth="4"/><circle cx="522" cy="253" r="46" fill="#858b88"/><text x="522" y="270" fill="#d0d2ce" textAnchor="middle" fontSize="50" fontWeight="bold" fontStyle="italic">hp</text><rect x="711" y="35" width="174" height="65" rx="5" fill="#eee9dd"/><text x="727" y="79" fill="#203650" fontSize="39" fontFamily="Georgia">Penn</text></g><g transform="rotate(-3 1320 432)"><rect x="1124" y="174" width="390" height="530" rx="23" fill="#221e1b" opacity=".6" filter="url(#zm-desk-shadow)"/><rect x="1120" y="164" width="390" height="530" rx="23" fill="#303633"/><rect x="1134" y="177" width="362" height="503" rx="15" fill="none" stroke="#636963" strokeDasharray="4 4"/><rect x="1306" y="392" width="208" height="55" rx="26" fill="#353b38" stroke="#646962"/><rect x="1434" y="385" width="19" height="68" rx="4" fill="#292f2c"/><rect x="1449" y="641" width="43" height="15" rx="3" fill="#ccc8bf"/><text x="1471" y="652" textAnchor="middle" fontSize="10" fill="#292e2a">deli</text></g><g transform="rotate(-10 962 630)"><rect x="884" y="560" width="180" height="133" rx="4" fill="#e9b849"/><text x="936" y="592" fill="#26251e" fontSize="19" fontWeight="bold">OverThink</text><text x="1038" y="678" fill="#26251e" fontSize="17" fontWeight="bold">01</text></g><g transform="rotate(-7 716 690)"><rect x="459" y="514" width="520" height="380" fill="#2b211a" opacity=".6" filter="url(#zm-desk-shadow)"/><rect x="450" y="502" width="520" height="380" fill="url(#zm-desk-paper)"/><image href="/brand/signature.svg" x="510" y="610" width="400" height="160"/></g><g transform="translate(249 888) rotate(-69)"><path d="M0 0L28 -8V8Z" fill="#b5b6af"/><rect x="27" y="-10" width="91" height="20" rx="7" fill="#252a28"/><rect x="110" y="-7" width="175" height="14" rx="5" fill="#69706e"/><rect x="282" y="-9" width="32" height="18" rx="6" fill="#222724"/><rect x="307" y="-5" width="18" height="10" rx="3" fill="#222724"/></g></svg>}
export default function DeskSequence(){
 const section=useRef<HTMLElement>(null),stage=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const host=section.current,frame=stage.current,element=canvas.current;if(!host||!frame||!element)return;
  let active=true,near=false,pending=false,failed=false,renderer:ReturnType<typeof createDeskRenderer>|null=null,last="";
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  function draw(){
   if(!active||document.hidden)return;
   const tier=getSceneTier("desk"),motion=!reduced.matches&&tier!=="lite"&&tier!=="reduced"&&!failed;
   if(host!.dataset.deskMotion!==String(motion))host!.dataset.deskMotion=String(motion);
   if(!motion){host!.dataset.deskReady="false";return}
   if(!near)return;
   if(!renderer){if(pending)return;pending=true;import("./desk-renderer").then(({createDeskRenderer})=>{pending=false;if(!active)return;try{renderer=createDeskRenderer(element!,()=>{last="";requestMotionFrame()});last="";requestMotionFrame()}catch{failed=true;requestMotionFrame()}}).catch(()=>{pending=false;failed=true;requestMotionFrame()});return}
   const r=host!.getBoundingClientRect(),h=frame!.clientHeight,w=frame!.clientWidth;
   if(!h||!w||r.top>innerHeight+50||r.bottom< -50)return;
   const travel=Math.max(1,r.height-h),progress=clamp(-r.top/travel),portrait=w/h<.9;
   const key=[progress.toFixed(5),w,h,tier].join(":");if(key===last)return;last=key;
   try{renderer.render(progress,w,h,portrait,tier==="balanced");host!.dataset.deskReady=String(renderer.isSigned());host!.dataset.deskProgress=progress.toFixed(4)}catch{failed=true;requestMotionFrame()}
  }
  const io=new IntersectionObserver(entries=>{near=entries.some(e=>e.isIntersecting);requestMotionFrame()},{rootMargin:"100% 0px"});io.observe(host);
  const resize=new ResizeObserver(()=>{last="";requestMotionFrame()});resize.observe(frame);
  const lost=(e:Event)=>{e.preventDefault();failed=true;requestMotionFrame()};
  element.addEventListener("webglcontextlost",lost);
  reduced.addEventListener("change",requestMotionFrame);
  const unsubscribe=subscribeMotion(draw);draw();
  return()=>{active=false;unsubscribe();io.disconnect();resize.disconnect();reduced.removeEventListener("change",requestMotionFrame);element.removeEventListener("webglcontextlost",lost);renderer?.dispose()};
 },[]);
 return <section ref={section} className="zm-desk-sequence" id="founders-desk" aria-label="The founder’s desk" data-motion-scene="desk" data-ed-scene data-ed-theme="dark" data-desk-motion="false" data-desk-ready="false"><div ref={stage} className="zm-desk-stage"><DeskStill/><canvas ref={canvas} className="zm-desk-canvas" aria-hidden="true"/></div></section>;
}
