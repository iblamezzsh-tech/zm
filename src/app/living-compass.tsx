"use client";
import {useEffect,useRef} from "react";
const editable='input:not([type]),input[type="text"],input[type="email"],input[type="search"],input[type="password"],input[type="url"],input[type="tel"],input[type="number"],textarea,[contenteditable]:not([contenteditable="false"])';
const actions='a[href],button:not(:disabled),summary,[role="button"]:not([aria-disabled="true"]),select,label[for],input[type="checkbox"],input[type="radio"]';
const native=editable+',input[type="range"],button:disabled,input:disabled,[aria-disabled="true"],iframe,dialog[open]';
export default function LivingCompass(){
 const root=useRef<HTMLDivElement>(null),needle=useRef<SVGGElement>(null);
 useEffect(()=>{
  const el=root.current,art=needle.current;if(!el||!art)return;
  const html=document.documentElement,media=matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)");
  const ac=new AbortController(),opts={signal:ac.signal,passive:true,capture:true};
  let enabled=false,visible=false,raf=0,last=0,px=0,py=0,angle=-35,targetAngle=-35,hasPoint=false;
  function hide(){visible=false;hasPoint=false;delete html.dataset.zmCompass;el!.dataset.pressed="false";if(raf)cancelAnimationFrame(raf);raf=0;last=0}
  function sync(){enabled=media.matches&&!document.hidden;if(!enabled)hide()}
  function turn(now:number){
   raf=0;if(!visible||!enabled)return;
   const dt=last?Math.min(.05,(now-last)/1000):1/60;last=now;
   const delta=((targetAngle-angle+540)%360+360)%360-180;
   angle+=delta*(1-Math.exp(-dt*18));
   if(Math.abs(delta)<.25){angle=targetAngle;last=0}
   // Normalize the unwrapped angle to keep long sessions numerically stable.
   angle=((angle+180)%360+360)%360-180;
   art!.setAttribute("transform","rotate("+angle.toFixed(2)+" 16 16)");
   if(Math.abs(delta)>=.25)raf=requestAnimationFrame(turn);
  }
  function aim(value:number){targetAngle=value;if(!raf)raf=requestAnimationFrame(turn)}
  function move(e:PointerEvent){
   if(!enabled||e.pointerType!=="mouse"){hide();return}
   const node=e.target instanceof Element?e.target:null;
   if(!node||node.closest(native)||document.querySelector("dialog[open]")||e.clientX<0||e.clientY<0||e.clientX>=innerWidth||e.clientY>=innerHeight){hide();return}
   const dx=e.clientX-px,dy=e.clientY-py;px=e.clientX;py=e.clientY;
   el!.style.transform="translate3d("+px+"px,"+py+"px,0)";
   const action=node.closest(actions);el!.dataset.mode=action?"link":"default";
   if(action){const r=action.getBoundingClientRect(),ax=r.left+r.width/2-px,ay=r.top+r.height/2-py;
    if(Math.hypot(ax,ay)>5)aim(Math.atan2(ay,ax)*180/Math.PI+90);
    else if(hasPoint&&Math.hypot(dx,dy)>1.5)aim(Math.atan2(dy,dx)*180/Math.PI+90);
   }else if(hasPoint&&Math.hypot(dx,dy)>1.5)aim(Math.atan2(dy,dx)*180/Math.PI+90);
   if(!visible){visible=true;html.dataset.zmCompass="active";art!.setAttribute("transform","rotate("+angle+" 16 16)")}
   hasPoint=true;
  }
  function down(e:PointerEvent){if(visible&&e.pointerType==="mouse"&&e.button===0)el!.dataset.pressed="true"}
  function up(){el!.dataset.pressed="false"}
  function out(e:PointerEvent){if(e.relatedTarget===null)hide()}
  const observer=new MutationObserver(()=>{if(document.querySelector("dialog[open]"))hide()});
  observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:["open"]});
  window.addEventListener("pointermove",move,opts);window.addEventListener("pointerdown",down,opts);window.addEventListener("pointerup",up,opts);window.addEventListener("pointercancel",up,opts);window.addEventListener("pointerout",out,opts);
  window.addEventListener("blur",hide,opts);document.addEventListener("visibilitychange",sync,opts);media.addEventListener("change",sync,{signal:ac.signal});
  sync();return()=>{hide();observer.disconnect();ac.abort()};
 },[]);
 return <div ref={root} className="zm-compass" aria-hidden="true" data-mode="default" data-pressed="false">
  <svg viewBox="0 0 32 32" fill="none" focusable="false">
   <g className="zm-compass-dial" opacity=".84">
    <circle cx="16" cy="16" r="12.2" stroke="#f7f3e7" strokeWidth="2"/>
    <circle cx="16" cy="16" r="12.2" stroke="#26392c" strokeWidth=".8" strokeDasharray="1.2 3.8"/>
    <path d="M16 2.2v2.2m0 23.2v2.2M2.2 16h2.2m23.2 0h2.2" stroke="#f7f3e7" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M16 2.2v2.2m0 23.2v2.2M2.2 16h2.2m23.2 0h2.2" stroke="#26392c" strokeWidth=".9" strokeLinecap="round"/>
   </g>
   <g ref={needle} transform="rotate(-35 16 16)">
    <path d="M16 3.5 20.1 17 16 15.6 11.9 17Z" fill="#26392c" stroke="#f8f4e8" strokeWidth=".9" strokeLinejoin="round"/>
    <path d="M16 28.5 11.9 15 16 16.4 20.1 15Z" fill="#c6a244" stroke="#f8f4e8" strokeWidth=".9" strokeLinejoin="round"/>
   </g>
   <g className="zm-compass-bore"><circle cx="16" cy="16" r="2.15" fill="#f9f5e9" stroke="#26392c" strokeWidth=".9"/><circle cx="16" cy="16" r=".65" fill="#26392c"/></g>
  </svg>
 </div>;
}
