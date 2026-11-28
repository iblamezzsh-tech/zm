"use client";
import {useEffect,useRef} from "react";
const EDIT='input:not([type]),input[type="text"],input[type="email"],input[type="search"],input[type="password"],input[type="url"],input[type="tel"],input[type="number"],textarea,[contenteditable]:not([contenteditable="false"])';
const ACTION='a[href],button:not(:disabled),summary,[role="button"]:not([aria-disabled="true"]),select,label[for],input[type="checkbox"],input[type="radio"]';
const NATIVE=EDIT+',input[type="range"],button:disabled,input:disabled,[aria-disabled="true"],iframe,dialog[open]';
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
type Sample={x:number;y:number;t:number};
type Ripple={x:number;y:number;t:number};
const life=145;
export default function GoldenNibCursor(){
 const root=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null),pen=useRef<SVGGElement>(null),body=useRef<SVGGElement>(null);
 useEffect(()=>{
  const el=root.current,cv=canvas.current,nib=pen.current,art=body.current;
  if(!el||!cv||!nib||!art)return;
  const ctx=cv.getContext("2d");if(!ctx)return;
  const html=document.documentElement,media=matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)");
  const ac=new AbortController(),opts={signal:ac.signal,passive:true,capture:true};
  let enabled=false,visible=false,hover=false,pressed=false,raf=0,last=0,px=0,py=0,angle=0,goalAngle=0,scale=1,w=0,h=0,dpr=1;
  const points:Sample[]=[],ripples:Ripple[]=[];
  function resize(){w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,1.5,Math.sqrt(2400000/Math.max(1,w*h)));cv!.width=Math.round(w*dpr);cv!.height=Math.round(h*dpr);cv!.style.width=w+"px";cv!.style.height=h+"px";ctx!.setTransform(dpr,0,0,dpr,0,0)}
  function clear(){ctx!.clearRect(0,0,w,h)}
  function hide(){visible=false;pressed=false;hover=false;delete html.dataset.zmNib;if(raf)cancelAnimationFrame(raf);raf=0;last=0;points.length=0;ripples.length=0;clear()}
  function sync(){enabled=media.matches&&!document.hidden;if(!enabled)hide()}
  function wake(){if(visible&&!raf)raf=requestAnimationFrame(tick)}
  function tick(now:number){
   raf=0;if(!visible||!enabled)return;
   const dt=last?clamp((now-last)/1000,1/240,1/30):1/60;last=now;
   angle+=(goalAngle-angle)*(1-Math.exp(-dt*18));
   const goalScale=pressed?.87:hover?1.10:1;
   scale+=(goalScale-scale)*(1-Math.exp(-dt*23));
   art!.setAttribute("transform","rotate("+angle.toFixed(2)+") scale("+scale.toFixed(3)+")");
   while(points.length&&now-points[0].t>life)points.shift();
   while(ripples.length&&now-ripples[0].t>330)ripples.shift();
   clear();
   // Limit the physical trail to 39px, even for a fast mouse. Render it
   // as a tapering stroke rather than detached particles or a long ribbon.
   let distance=0;const segments:{a:Sample;b:Sample;length:number}[]=[];
   for(let i=points.length-1;i>0;i--){
    const b=points[i],a=points[i-1],length=Math.hypot(b.x-a.x,b.y-a.y);
    if(length<.1)continue;
    const remaining=39-distance;if(remaining<=0)break;
    const ratio=Math.min(1,remaining/length),start=ratio<1?{x:b.x+(a.x-b.x)*ratio,y:b.y+(a.y-b.y)*ratio,t:a.t}:a;
    segments.push({a:start,b,length:distance});distance+=length;
   }
   for(let i=segments.length-1;i>=0;i--){
    const s=segments[i],age=clamp((now-s.b.t)/life,0,1),fade=(1-age)*(1-clamp(s.length/39,0,1));
    ctx!.beginPath();ctx!.moveTo(s.a.x,s.a.y);ctx!.lineTo(s.b.x,s.b.y);ctx!.lineCap="round";ctx!.lineWidth=.45+1.35*fade;
    ctx!.strokeStyle="rgba(177,137,40,"+(.72*fade).toFixed(3)+")";ctx!.stroke();
   }
   for(const ring of ripples){
    const t=clamp((now-ring.t)/330,0,1),ease=1-Math.pow(1-t,3);
    ctx!.beginPath();ctx!.arc(ring.x,ring.y,2+12*ease,0,Math.PI*2);ctx!.lineWidth=.85;
    ctx!.strokeStyle="rgba(191,148,43,"+(.62*(1-t)).toFixed(3)+")";ctx!.stroke();
   }
   if(points.length||ripples.length||Math.abs(goalAngle-angle)>.08||Math.abs(goalScale-scale)>.004)wake();else{last=0;angle=goalAngle;scale=goalScale;art!.setAttribute("transform","rotate("+angle+") scale("+scale+")")}
  }
  function target(node:Element|null){
   if(!node||node.closest(NATIVE)||document.querySelector("dialog[open]"))return false;
   hover=!!node.closest(ACTION);return true;
  }
  function move(e:PointerEvent){
   if(!enabled||e.pointerType!=="mouse"||e.clientX<0||e.clientY<0||e.clientX>=innerWidth||e.clientY>=innerHeight){hide();return}
   if(!target(e.target instanceof Element?e.target:null)){hide();return}
   const now=performance.now(),dx=e.clientX-px,dy=e.clientY-py;
   px=e.clientX;py=e.clientY;nib!.setAttribute("transform","translate("+px+" "+py+")");
   if(!visible){visible=true;angle=goalAngle=0;scale=1;html.dataset.zmNib="active";points.push({x:px,y:py,t:now})}
   else if(Math.hypot(dx,dy)>.8){
    // Tilt the nib a few degrees as the stroke changes direction; keep it
    // pointing to its precise hotspot rather than spinning like an icon.
    goalAngle=clamp(dx*.8-dy*.32,-13,13);
    const lastPoint=points[points.length-1];if(lastPoint&&now-lastPoint.t>life)points.length=0;
    if(!points.length)points.push({x:px-dx,y:py-dy,t:now});
    points.push({x:px,y:py,t:now});while(points.length>24)points.shift();
   }
   pressed=(e.buttons&1)!==0;wake()
  }
  function recheck(){if(!visible)return;if(!target(document.elementFromPoint(px,py))){hide();return}wake()}
  function down(e:PointerEvent){if(visible&&e.pointerType==="mouse"&&e.button===0){pressed=true;ripples.push({x:px,y:py,t:performance.now()});while(ripples.length>3)ripples.shift();wake()}}
  function up(){pressed=false;wake()}
  function out(e:PointerEvent){if(e.relatedTarget===null)hide()}
  const observer=new MutationObserver(()=>{if(document.querySelector("dialog[open]"))hide();else recheck()});
  observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:["open"]});
  window.addEventListener("pointermove",move,opts);window.addEventListener("pointerdown",down,opts);window.addEventListener("pointerup",up,opts);window.addEventListener("pointercancel",hide,opts);window.addEventListener("pointerout",out,opts);window.addEventListener("blur",hide,opts);window.addEventListener("contextmenu",hide,opts);window.addEventListener("scroll",recheck,opts);window.addEventListener("resize",()=>{resize();recheck()},{signal:ac.signal,passive:true});
  document.addEventListener("visibilitychange",sync,opts);media.addEventListener("change",sync,{signal:ac.signal});
  resize();sync();return()=>{hide();observer.disconnect();ac.abort()}
 },[]);
 return <div ref={root} className="zm-nib-layer" aria-hidden="true">
  <canvas ref={canvas} style={{position:"absolute",inset:0}}/>
  <svg style={{position:"absolute",inset:0}} focusable="false">
   <g ref={pen} transform="translate(-100 -100)">
    <g ref={body}>
     <path d="M0 0 Q1 11 7.6 17.4 L14.7 23.3 20.5 17.4 14.9 10.4 Q9 2.8 0 0Z" fill="#f7f0dd" stroke="#f7f0dd" strokeWidth="2.1" strokeLinejoin="round"/>
     <path d="M0 0 Q1 11 7.6 17.4 L14.7 23.3 20.5 17.4 14.9 10.4 Q9 2.8 0 0Z" fill="#243629" stroke="#243629" strokeWidth=".55" strokeLinejoin="round"/>
     <path d="M0 0 10.2 10.9M7.6 17.4 14.9 10.4" stroke="#c6a34e" strokeWidth=".85" strokeLinecap="round"/>
     <circle cx="10.2" cy="10.9" r="1.55" fill="#d9b95c"/>
     <path d="M9 18.6 15.2 12.4 20.5 17.4 14.7 23.3Z" fill="#c6a34e"/>
     <path d="m11.3 19.4 5.4-5.4" stroke="#f4df9c" strokeWidth=".65"/>
    </g>
   </g>
  </svg>
 </div>;
}
