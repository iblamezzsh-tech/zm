"use client";
import {useEffect,useRef} from "react";
import {clamp,spring,inkPath,type Spring} from "./liquid-cursor-physics";
const edit='input:not([type]),input[type="text"],input[type="email"],input[type="search"],input[type="password"],input[type="url"],input[type="tel"],input[type="number"],textarea,[contenteditable]:not([contenteditable="false"])';
const action='a[href],button:not(:disabled),summary,[role="button"]:not([aria-disabled="true"]),select,label[for],input[type="checkbox"],input[type="radio"]';
const native=edit+',input[type="range"],button:disabled,input:disabled,[aria-disabled="true"],iframe,dialog[open]';
const state=(value:number):Spring=>({value,velocity:0});
export default function LiquidMorphCursor(){
 const root=useRef<HTMLDivElement>(null),surface=useRef<SVGPathElement>(null);
 useEffect(()=>{
  const el=root.current,shape=surface.current;if(!el||!shape)return;
  const html=document.documentElement,media=matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)");
  const ac=new AbortController(),opts={signal:ac.signal,passive:true,capture:true};
  const r=state(7),vx=state(0),vy=state(0),mx=state(0),my=state(0);
  let enabled=false,visible=false,pressed=false,hover=false,raf=0,last=0,px=0,py=0,lastMove=0,tx=0,ty=0,gx=0,gy=0;
  function reset(){for(const [s,v] of [[r,7],[vx,0],[vy,0],[mx,0],[my,0]] as [Spring,number][]){s.value=v;s.velocity=0}}
  function hide(){visible=false;pressed=false;hover=false;delete html.dataset.zmLiquid;if(raf)cancelAnimationFrame(raf);raf=0;last=0;lastMove=0;tx=ty=gx=gy=0;reset()}
  function sync(){enabled=media.matches&&!document.hidden;if(!enabled)hide()}
  function wake(){if(visible&&!raf)raf=requestAnimationFrame(tick)}
  function draw(){shape!.setAttribute("d",inkPath(r.value,vx.value,vy.value,mx.value,my.value))}
  function tick(now:number){
   raf=0;if(!visible||!enabled)return;
   const dt=last?clamp((now-last)/1000,1/240,1/30):1/60;last=now;
   // Velocity relaxes naturally when the mouse stops.
   const decay=Math.exp(-dt*14);tx*=decay;ty*=decay;
   const goal=pressed?5.7:hover?10.5:7;
   spring(r,goal,dt,23,.80);spring(vx,tx,dt,27,.88);spring(vy,ty,dt,27,.88);spring(mx,gx,dt,22,.9);spring(my,gy,dt,22,.9);draw();
   const active=Math.abs(tx)+Math.abs(ty)>.015||Math.abs(vx.value)+Math.abs(vy.value)>.025||Math.abs(r.value-goal)>.025||Math.abs(mx.value-gx)+Math.abs(my.value-gy)>.025||[r,vx,vy,mx,my].some(s=>Math.abs(s.velocity)>.15);
   if(active)wake();else{last=0;tx=ty=0;vx.value=vy.value=0;draw()}
  }
  function target(node:Element|null){
   if(!node||node.closest(native)||document.querySelector("dialog[open]"))return false;
   const button=node.closest(action);hover=!!button;gx=gy=0;
   if(button){const b=button.getBoundingClientRect(),dx=b.left+b.width/2-px,dy=b.top+b.height/2-py,d=Math.hypot(dx,dy);if(d>1){const m=Math.min(3.1,d*.12);gx=dx/d*m;gy=dy/d*m}}
   return true;
  }
  function move(e:PointerEvent){
   if(!enabled||e.pointerType!=="mouse"||e.clientX<0||e.clientY<0||e.clientX>=innerWidth||e.clientY>=innerHeight){hide();return}
   const now=performance.now(),dx=e.clientX-px,dy=e.clientY-py,dt=lastMove?clamp((now-lastMove)/1000,.006,.08):.016;
   px=e.clientX;py=e.clientY;
   if(!target(e.target instanceof Element?e.target:null)){hide();return}
   if(visible&&lastMove){const speed=Math.hypot(dx,dy);if(speed>.25){const k=Math.min(1.08,speed/dt/1200);tx=dx/speed*k;ty=dy/speed*k}}
   lastMove=now;
   // Never lerp the root: the tiny gold pin is exactly the hardware hotspot.
   el!.style.transform="translate3d("+px+"px,"+py+"px,0)";
   if(!visible){visible=true;reset();draw();html.dataset.zmLiquid="active"}
   pressed=(e.buttons&1)!==0;wake()
  }
  function recheck(){if(!visible)return;if(!target(document.elementFromPoint(px,py))){hide();return}wake()}
  function down(e:PointerEvent){if(visible&&e.pointerType==="mouse"&&e.button===0){pressed=true;wake()}}
  function up(){if(visible){pressed=false;wake()}}
  function out(e:PointerEvent){if(e.relatedTarget===null)hide()}
  const observer=new MutationObserver(()=>{if(document.querySelector("dialog[open]"))hide();else recheck()});
  observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:["open"]});
  window.addEventListener("pointermove",move,opts);window.addEventListener("pointerdown",down,opts);window.addEventListener("pointerup",up,opts);window.addEventListener("pointercancel",hide,opts);window.addEventListener("pointerout",out,opts);window.addEventListener("blur",hide,opts);window.addEventListener("contextmenu",hide,opts);window.addEventListener("scroll",recheck,opts);window.addEventListener("resize",recheck,opts);
  document.addEventListener("visibilitychange",sync,opts);media.addEventListener("change",sync,{signal:ac.signal});
  sync();return()=>{hide();observer.disconnect();ac.abort()}
 },[]);
 return <div ref={root} className="zm-liquid-cursor" aria-hidden="true">
  <svg viewBox="0 0 64 64" focusable="false">
   <path ref={surface} className="zm-liquid-surface" d={inkPath(7,0,0,0,0)}/>
   <circle className="zm-liquid-glint" cx="32" cy="32" r="1.65"/>
  </svg>
 </div>;
}
