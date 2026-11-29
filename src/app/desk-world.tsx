"use client";
import {useEffect,useRef} from "react";
import {getSceneTier} from "./motion-quality-store";
import {subscribeMotion,requestMotionFrame} from "./motion-clock";
import "./desk-world.css";
export default function DeskWorld(){
 const host=useRef<HTMLElement>(null),stage=useRef<HTMLDivElement>(null),surface=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const s=host.current,f=stage.current,c=surface.current;if(!s||!f||!c)return;
  let alive=true,near=false,loading=false,failed=false,last="",world:Awaited<ReturnType<typeof import("./desk-world-engine").createWorld>>|null=null;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)");
  function draw(){
   if(!alive||document.hidden||!near)return;
   const tier=getSceneTier("desk"),lite=reduced.matches||tier==="lite"||tier==="reduced";
   if(!world&&!loading&&!failed){
    loading=true;import("./desk-world-engine").then(m=>m.createWorld(c!,()=>{last="";requestMotionFrame()})).then(w=>{loading=false;if(!alive){w.dispose();return}world=w;requestMotionFrame()}).catch(()=>{loading=false;failed=true;s!.dataset.status="fallback";requestMotionFrame()});return;
   }
   if(!world||failed)return;
   const r=s!.getBoundingClientRect(),width=f!.clientWidth,height=f!.clientHeight;
   if(!width||!height||r.bottom<0||r.top>innerHeight)return;
   const p=lite?0:Math.max(0,Math.min(1,-r.top/Math.max(1,s!.offsetHeight-height)));
   const key=[p.toFixed(5),width,height,tier].join(":");if(last===key)return;last=key;
   try{world.draw(p,width,height,lite||tier==="balanced");s!.dataset.status="ready";s!.dataset.progress=p.toFixed(4)}catch{failed=true;s!.dataset.status="fallback"}
  }
  const io=new IntersectionObserver(e=>{near=e.some(v=>v.isIntersecting);requestMotionFrame()},{rootMargin:"70% 0px"});io.observe(s);
  const ro=new ResizeObserver(()=>{last="";requestMotionFrame()});ro.observe(f);
  const lost=(e:Event)=>{e.preventDefault();failed=true;s.dataset.status="fallback"};c.addEventListener("webglcontextlost",lost);
  const unsub=subscribeMotion(draw);reduced.addEventListener("change",requestMotionFrame);
  return()=>{alive=false;io.disconnect();ro.disconnect();unsub();reduced.removeEventListener("change",requestMotionFrame);c.removeEventListener("webglcontextlost",lost);world?.dispose()}
 },[]);
 return <section ref={host} className="zm-desk-world" id="founders-desk" aria-label="Founder's desk: a personal workspace" data-motion-scene="desk" data-ed-scene data-ed-theme="dark" data-status="loading"><div ref={stage} className="zm-desk-world-stage"><div className="zm-desk-world-fallback"><span>THE FOUNDER’S DESK</span><p>Ideas take shape here.</p><a href="/projects">Projects</a><a href="/off-the-record">Reading & interests</a></div><canvas ref={surface} aria-hidden="true"/></div></section>
}
