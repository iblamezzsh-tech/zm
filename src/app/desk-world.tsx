"use client";
import {useEffect,useRef} from "react";
import {getSceneTier} from "./motion-quality-store";
import {subscribeMotion,requestMotionFrame} from "./motion-clock";
import {INK_ANCHORS,clamp,smooth,interpolateInk,inkMatrix} from "./desk-signature-registration";
import "./desk-world.css";
export default function DeskWorld(){
 const host=useRef<HTMLElement>(null),stage=useRef<HTMLDivElement>(null),surface=useRef<HTMLCanvasElement>(null),overlay=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const s=host.current,f=stage.current,c=surface.current,bridge=overlay.current;if(!s||!f||!c||!bridge)return;
  const track=s.closest<HTMLElement>(".zm-portrait-desk-track"),flow=s.closest<HTMLElement>(".editorial-flow"),hero=track?.querySelector<HTMLElement>("#film-present"),source=hero?.querySelector<SVGSVGElement>(".ed-opening-signature svg");
  const desktop=matchMedia("(min-width:900px) and (min-height:500px) and (pointer:fine)"),reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let alive=true,near=false,loading=false,failed=false,last="",lastFrame="",world:Awaited<ReturnType<typeof import("./desk-world-engine").createWorld>>|null=null;
  function fallback(){reset();if(track)track.dataset.deskBridge="fallback";requestMotionFrame()}
  function reset(){track?.removeAttribute("data-desk-bridge");track?.style.removeProperty("--paper-bed");bridge!.removeAttribute("data-active")}
  function draw(){
   if(!alive||document.hidden||!near)return;
   const unified=!!(desktop.matches&&!reduced.matches&&flow?.dataset.edCinema==="true"&&track&&track.dataset.deskBridge!=="fallback"&&source);
   const tier=getSceneTier("desk"),lite=reduced.matches||tier==="lite"||tier==="reduced";
   if(!world&&!loading&&!failed){loading=true;import("./desk-world-engine").then(m=>m.createWorld(c!,()=>{last="";requestMotionFrame()})).then(w=>{loading=false;if(!alive){w.dispose();return}world=w;requestMotionFrame()}).catch(()=>{loading=false;failed=true;s!.dataset.status="fallback";fallback()});return}
   if(!world||failed)return;
   const r=s!.getBoundingClientRect(),width=f!.clientWidth,height=f!.clientHeight;
   if(!width||!height||r.bottom<0||r.top>innerHeight)return;
   const valid=unified&&!!world.projectInk&&world.inkReady===true;
   if(unified&&!valid){fallback()}
   const p=valid?clamp(-track!.getBoundingClientRect().top/Math.max(1,track!.offsetHeight-height)):lite?1:clamp(-r.top/Math.max(1,s!.offsetHeight-height));
   const key=[p.toFixed(6),width,height,tier,valid].join(":");if(last===key)return;last=key;
   try{
    const frame=[valid?Math.max(.35,p).toFixed(6):p.toFixed(6),p>=.35,width,height,tier,valid].join(":");
    if(frame!==lastFrame){world.draw(p,width,height,lite||tier==="balanced",valid?{ink:p>=.35}:undefined);lastFrame=frame}
    s!.dataset.status="ready";s!.dataset.progress=p.toFixed(6);
    if(!valid){reset();if(unified)track!.dataset.deskBridge="fallback";return}
    // Single overlay has the exact original ink; the paper map is blank until ownership transfers.
    const bed=smooth((p-.145)/.055);track!.style.setProperty("--paper-bed",String(bed));
    if(p<.20){track!.dataset.deskBridge="portrait";bridge!.removeAttribute("data-active");return}
    if(p>=.35){track!.dataset.deskBridge="desk";bridge!.removeAttribute("data-active");return}
    const matrix=source!.getScreenCTM();if(!matrix){reset();return}
    const bounds=f!.getBoundingClientRect();
    const start=INK_ANCHORS.map(([x,y])=>{const a=new DOMPoint(x,y).matrixTransform(matrix);return {x:a.x-bounds.left,y:a.y-bounds.top}});
    const end=world.projectInk!();
    const t=smooth((p-.20)/.075),points=interpolateInk(start,end,t);
    bridge!.style.transform="matrix("+inkMatrix(points).join(",")+")";
    const ink=smooth((p-.205)/.125);
    bridge!.style.color="color-mix(in srgb,"+getComputedStyle(source!).color+" "+((1-ink)*100)+"%,#080706)";
    bridge!.dataset.active="true";
    track!.dataset.deskBridge=p<.275?"register":"paper";
   }catch{failed=true;s!.dataset.status="fallback";fallback()}
  }
  const io=new IntersectionObserver(e=>{near=e.some(v=>v.isIntersecting);requestMotionFrame()},{rootMargin:"120% 0px"});io.observe(track??s);
  const ro=new ResizeObserver(()=>{last="";requestMotionFrame()});ro.observe(f);
  const lost=(e:Event)=>{e.preventDefault();failed=true;s.dataset.status="fallback";fallback()};c.addEventListener("webglcontextlost",lost);
  const unsub=subscribeMotion(draw);reduced.addEventListener("change",requestMotionFrame);desktop.addEventListener("change",requestMotionFrame);
  return()=>{alive=false;reset();io.disconnect();ro.disconnect();unsub();reduced.removeEventListener("change",requestMotionFrame);desktop.removeEventListener("change",requestMotionFrame);c.removeEventListener("webglcontextlost",lost);world?.dispose()}
 },[]);
 return <section ref={host} className="zm-desk-world" id="founders-desk" aria-label="Founder's desk: a personal workspace" data-motion-scene="desk" data-ed-scene data-ed-theme="dark" data-status="loading"><div ref={stage} className="zm-desk-world-stage"><div className="zm-desk-world-fallback"><span>THE FOUNDER’S DESK</span><p>Ideas take shape here.</p><a href="/projects">Projects</a><a href="/off-the-record">Reading & interests</a></div><canvas ref={surface} aria-hidden="true"/><div ref={overlay} className="zm-desk-ink-bridge" aria-hidden="true"><svg viewBox="100 28 478 160" width="478" height="160">{["z","dot","m","tail"].map(id=><use key={id} href={"/brand/signature.svg#"+id} fill="currentColor"/>)}</svg></div></div></section>
}
