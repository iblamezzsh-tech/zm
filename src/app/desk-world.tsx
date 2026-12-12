"use client";
import {deskJourneyProgress,DESK_ORIGINAL_FRACTION,laptopChapterProgress} from "./desk-world-desktop-pose";
import {useEffect,useRef} from "react";
import {getSceneTier} from "./motion-quality-store";
import {subscribeMotion,requestMotionFrame} from "./motion-clock";
import {INK_ANCHORS,clamp,smooth,interpolateInk,inkMatrix} from "./desk-signature-registration";
import "./desk-world.css";
export default function DeskWorld(){
 const host=useRef<HTMLElement>(null),stage=useRef<HTMLDivElement>(null),surface=useRef<HTMLCanvasElement>(null),overlay=useRef<HTMLDivElement>(null),blankMacro=useRef<HTMLCanvasElement>(null),signedMacro=useRef<HTMLCanvasElement>(null),inkLayer=useRef<HTMLCanvasElement>(null),goldLayer=useRef<HTMLCanvasElement>(null),warmLayer=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const s=host.current,f=stage.current,c=surface.current,bridge=overlay.current,blank=blankMacro.current,signed=signedMacro.current,ink=inkLayer.current,gold=goldLayer.current,warm=warmLayer.current;if(!s||!f||!c||!bridge||!blank||!signed||!ink||!gold||!warm)return;
  const track=s.closest<HTMLElement>(".zm-portrait-desk-track"),flow=s.closest<HTMLElement>(".editorial-flow"),hero=track?.querySelector<HTMLElement>("#film-present"),source=hero?.querySelector<SVGSVGElement>(".ed-opening-signature svg");
  const desktop=matchMedia("(min-width:900px) and (min-height:500px) and (pointer:fine)"),reduced=matchMedia("(prefers-reduced-motion: reduce)");
  let alive=true,near=false,loading=false,failed=false,last="",lastFrame="",registration:{key:string;start:{x:number;y:number}[];end:{x:number;y:number}[];color:string}|null=null,world:Awaited<ReturnType<typeof import("./desk-world-engine").createWorld>>|null=null;
  // Bake the exact SVG at a resolution above the largest displayed signature.
  async function prepareInk(color:string){const image=new Image();image.src="/brand/signature.svg";await image.decode();if(!alive)return;for(const [layer,tone] of [[warm!,"#d8ac00"],[gold!,"#ffda24"],[ink!,color]] as const){layer.width=1912;layer.height=640;const ctx=layer.getContext("2d");if(!ctx)throw Error("Ink canvas unavailable");ctx.drawImage(image,0,0,layer.width,layer.height);ctx.globalCompositeOperation="source-in";ctx.fillStyle=tone;ctx.fillRect(0,0,layer.width,layer.height);ctx.globalCompositeOperation="source-over"}}
  // Native view timeline uses actual sticky travel rather than a time-based tween.
  const native=CSS.supports("animation-timeline: view()")&&CSS.supports("animation-range: contain 20% contain 35%");
  function configureNative(width:number,height:number,anchors:{x:number;y:number}[]){
   if(!native||!track||!source)return;
   const startW=Math.max(105,Math.min(width*.175,260)),endW=Math.min(width*.63,height*1.10,840),startH=startW*160/478;

   const angle=-7*Math.PI/180,k=endW/478,cos=Math.cos(angle),sin=Math.sin(angle);
   const points=INK_ANCHORS.map(([x,y])=>{const xx=(x-339)*k,yy=(y-108)*k;return {x:width/2+xx*cos-yy*sin,y:height*.48+xx*sin+yy*cos}});
   const startPoints=INK_ANCHORS.map(([x,y])=>({x:width*.967-startW+(x-100)*startW/478,y:height*.88-startH+(y-28)*startW/478}));
   bridge!.style.setProperty("--native-ink-edge","matrix("+inkMatrix(startPoints).join(",")+")");
   bridge!.style.setProperty("--native-ink-from","matrix("+inkMatrix(points).join(",")+")");
   bridge!.style.setProperty("--native-ink-to","matrix("+inkMatrix(anchors).join(",")+")");
   track.dataset.nativeInk="true"
  }
  let macro:{key:string;anchors:{x:number;y:number}[];paperColor:string;inkColor:string}|null=null,macroLoading=false,queued=false;
  function macroPhase(value:string){if(s!.dataset.macro!==value)s!.dataset.macro=value}
  function phase(value:string){if(track&&track.dataset.deskBridge!==value)track.dataset.deskBridge=value}
  function fallback(){reset();if(track)track.dataset.deskBridge="fallback";requestMotionFrame()}
  function reset(){registration=null;track?.removeAttribute("data-native-ink");blank!.style.opacity="0";bridge!.style.opacity="0";ink!.style.opacity="0";macroPhase("off");track?.style.removeProperty("--macro-paper-color");s!.style.removeProperty("--macro-texture");track?.removeAttribute("data-desk-bridge");track?.style.removeProperty("--paper-bed");bridge!.removeAttribute("data-active")}
  function draw(){
   if(!alive||document.hidden||!near)return;
   const unified=!!(desktop.matches&&!reduced.matches&&flow?.dataset.edCinema==="true"&&track&&track.dataset.deskBridge!=="fallback"&&source);
   const tier=getSceneTier("desk"),lite=reduced.matches||tier==="lite"||tier==="reduced";
   if(!world&&!loading&&!failed){loading=true;import("./desk-world-engine").then(m=>m.createWorld(c!,()=>{last="";lastFrame="";registration=null;requestMotionFrame()})).then(w=>{loading=false;if(!alive){w.dispose();return}world=w;requestMotionFrame()}).catch(()=>{loading=false;failed=true;s!.dataset.status="fallback";fallback()});return}
   if(!world||failed)return;
   const r=s!.getBoundingClientRect(),width=f!.clientWidth,height=f!.clientHeight;
   if(!width||!height||r.bottom<0||r.top>innerHeight)return;
   const valid=unified&&!!world.prepareMacro&&world.inkReady===true;
   if(unified&&!valid){fallback()}
   const low=lite||tier==="balanced",p=valid?deskJourneyProgress(track!.getBoundingClientRect().top,track!.offsetHeight-height):lite?1:clamp(-r.top/Math.max(1,s!.offsetHeight-height));
   const sizeKey=width+":"+height+":"+low;
   if(valid&&macro?.key!==sizeKey){
    if(!macroLoading){macroLoading=true;world.prepareMacro!(width,height,low,blank!,signed!).then(async data=>{await prepareInk(data.inkColor);if(alive)configureNative(width,height,data.anchors);macroLoading=false;if(!alive)return;macro={key:sizeKey,...data};last="";lastFrame="";registration=null;track!.style.setProperty("--macro-paper-color",data.paperColor);s!.dataset.macroReady="true";requestMotionFrame()}).catch(()=>{macroLoading=false;if(alive){failed=true;s!.dataset.status="fallback";fallback()}})}
    return
   }
   const key=[p.toFixed(6),width,height,tier,valid].join(":");if(last===key)return;
   try{
    if(!valid){
     if(world.draw(p,width,height,low)===false){requestMotionFrame();return}
     last=key;s!.dataset.status="ready";s!.dataset.progress=p.toFixed(6);reset();if(unified)phase("fallback");return
    }
    // A single stationary, pre-rendered surface carries the whole match cut.
    // GPU work resumes only after the ink has transferred to the actual paper.
    const nativeActive=track!.dataset.nativeInk==="true";
    if(!nativeActive){const bed=smooth((p-.145)/.055).toFixed(4);if(track!.style.getPropertyValue("--paper-bed")!==bed)track!.style.setProperty("--paper-bed",bed);const texture=smooth((p-.20)/.14).toFixed(4);if(blank!.style.opacity!==texture)blank!.style.opacity=texture;}
    if(p<.20){phase("portrait");macroPhase("off");if(!nativeActive)bridge!.style.opacity="0";bridge!.removeAttribute("data-active");registration=null;lastFrame=""}
    else if(p<.35){
     if(!nativeActive){if(!registration||registration.key!==sizeKey){
      const matrix=source!.getScreenCTM();if(!matrix)return;
      const bounds=f!.getBoundingClientRect();
      registration={key:sizeKey,start:INK_ANCHORS.map(([x,y])=>{const a=new DOMPoint(x,y).matrixTransform(matrix);return {x:a.x-bounds.left,y:a.y-bounds.top}}),end:macro!.anchors,color:getComputedStyle(source!).color};bridge!.style.color=registration.color;ink!.style.color=macro!.inkColor
     }
     const t=smooth((p-.20)/.15),points=interpolateInk(registration.start,registration.end,t);
     bridge!.style.transform="matrix("+inkMatrix(points).join(",")+")";
     // Fixed-color SVGs share the exact same silhouette and matrix. Only opacity is composited.
     const inkMix=smooth((p-.20)/.15);ink!.style.opacity=inkMix.toFixed(4);bridge!.style.opacity="1";}
     if(bridge!.dataset.active!=="true")bridge!.dataset.active="true";
     macroPhase("blank");phase("register");lastFrame=""
    }else if(p<=.35+1/Math.max(1,(track!.offsetHeight-height)*DESK_ORIGINAL_FRACTION)){
     // Swap two identical camera frames; only the ink changes ownership.
     macroPhase("signed");phase("desk");bridge!.style.opacity="0";bridge!.removeAttribute("data-active");lastFrame=""
    }else{
     const cameraP=p>1?p:p<.65?p:p>=.972?1:p<=.692?.65:p;
     const frame=[cameraP.toFixed(6),width,height,tier].join(":");
     if(frame!==lastFrame){
      if(s!.dataset.macro!=="live"){macroPhase("signed");phase("desk");bridge!.style.opacity="0";bridge!.removeAttribute("data-active")}
      const submitted=world.draw(cameraP,width,height,low,{ink:true});if(submitted===false){requestMotionFrame();return}
      lastFrame=frame
     }
     macroPhase("live");phase("desk");bridge!.style.opacity="0";bridge!.removeAttribute("data-active")
    }
    last=key;if(s!.dataset.status!=="ready")s!.dataset.status="ready";s!.dataset.progress=p.toFixed(6);s!.dataset.laptopProgress=laptopChapterProgress(p).toFixed(6);
   }catch{failed=true;s!.dataset.status="fallback";fallback()}
  }
  const io=new IntersectionObserver(e=>{near=e.some(v=>v.isIntersecting);requestMotionFrame()},{rootMargin:"120% 0px"});io.observe(track??s);
  const ro=new ResizeObserver(()=>{last="";lastFrame="";registration=null;requestMotionFrame()});ro.observe(f);
  const lost=(e:Event)=>{e.preventDefault();failed=true;s.dataset.status="fallback";fallback()};c.addEventListener("webglcontextlost",lost);
  const unsub=subscribeMotion(()=>{if(!queued){queued=true;queueMicrotask(()=>{queued=false;draw()})}});reduced.addEventListener("change",requestMotionFrame);desktop.addEventListener("change",requestMotionFrame);
  return()=>{alive=false;reset();io.disconnect();ro.disconnect();unsub();reduced.removeEventListener("change",requestMotionFrame);desktop.removeEventListener("change",requestMotionFrame);c.removeEventListener("webglcontextlost",lost);world?.dispose()}
 },[]);
 return <section ref={host} className="zm-desk-world" id="founders-desk" aria-label="Founder's desk: a personal workspace" data-motion-scene="desk" data-ed-scene data-ed-theme="dark" data-status="loading"><div ref={stage} className="zm-desk-world-stage"><div className="zm-desk-world-fallback"><span>THE FOUNDER’S DESK</span><p>Ideas take shape here.</p><a href="/projects">Projects</a><a href="/off-the-record">Reading & interests</a></div><canvas ref={surface} className="zm-desk-live" aria-hidden="true"/><canvas ref={blankMacro} className="zm-macro-frame zm-macro-blank" aria-hidden="true"/><canvas ref={signedMacro} className="zm-macro-frame zm-macro-signed" aria-hidden="true"/><div ref={overlay} className="zm-desk-ink-bridge" aria-hidden="true"><canvas ref={warmLayer} className="zm-desk-ink-warm"/><canvas ref={goldLayer} className="zm-desk-ink-gold"/><canvas ref={inkLayer} className="zm-desk-ink-tone"/></div></div></section>
}
