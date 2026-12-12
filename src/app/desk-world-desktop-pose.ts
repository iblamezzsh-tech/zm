export type V3=[number,number,number];
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const mix=(a:V3,b:V3,c:V3,t:number):V3=>a.map((x,i)=>(1-t)*(1-t)*x+2*(1-t)*t*b[i]+t*t*c[i]) as V3;
// Preserve reversible scroll timing; close shot favours the paper and reveals binding depth.
export function deskDesktopPose(progress:number,aspect:number){
 const raw=clamp(progress),q=clamp((raw-.12)/.8),t=q*q*(3-2*q);
 const fit=Math.max(1,1.55/aspect);
 const eye=mix([0,11.2*fit,.69],[.55,8.3*fit,3.2],[-.30,4.35*fit,7.0],t),target=mix([0,0,.45],[-.2,0,.75],[-.63,.025,1.30],t);
 // Art-direct only the final third of the overhead-to-oblique move.
 const q2=clamp((raw-.53)/.39),a=q2*q2*(3-2*q2);
 const endEye:V3=[-.50,4.70*fit,5.70],endTarget:V3=[.27,.025,1.85];
 const endFov=44-6*clamp((aspect-1.60)/.688);
 return {eye:eye.map((x,i)=>x+(endEye[i]-x)*a) as V3,target:target.map((x,i)=>x+(endTarget[i]-x)*a) as V3,fov:43+(endFov-43)*a}
}


// One scroll score: registered macro -> physical pullback -> distinct oblique descent.
export function deskTransitionPose(progress:number,aspect:number){
 const p=clamp(progress),fov=43,wide=3.6616;
 const center:V3=[-.8923,.017,2.208];
 const widthFraction=Math.min(.80,1.90/aspect);
 const distance=wide/(2*Math.tan(fov*Math.PI/360)*aspect*widthFraction);
 const close:V3=[center[0],center[1]+distance,center[2]];
 const overhead=deskDesktopPose(0,aspect);
 if(p<=.35)return {eye:close,target:center,fov,up:[-Math.sin(.12),0,-Math.cos(.12)] as V3};
 if(p<.65){
  const q=clamp((p-.35)/.30),t=q*q*(3-2*q);
  const eye=mix(close,[-.9,overhead.eye[1]*.68,1.65],overhead.eye,t);
  const target=mix(center,[-.6,0,1.5],overhead.target,t);
  const up:[number,number,number]=[-Math.sin(.12)*(1-t),t,-Math.cos(.12)*(1-t)];
  return {eye,target,fov,up}
 }
 return {...deskDesktopPose((p-.65)/.35,aspect),up:[0,1,0] as V3}
}

// The original sticky travel is preserved in CSS pixels. A separate laptop chapter
// occupies the added travel; existing keyframes retain their original positions.
export const DESK_ORIGINAL_FRACTION=2.55/4;
export const DESK_JOURNEY_END=1/DESK_ORIGINAL_FRACTION;
export function deskJourneyProgress(top:number,travel:number){
 return Math.max(0,Math.min(DESK_JOURNEY_END,-top/Math.max(1,travel*DESK_ORIGINAL_FRACTION)));
}
const smooth=(x:number)=>{const t=clamp(x);return t*t*t*(t*(t*6-15)+10)};
export function laptopChapterProgress(p:number){return clamp((p-1)/(DESK_JOURNEY_END-1))}
export function laptopLidAngle(p:number){return -Math.PI*105/180*smooth((laptopChapterProgress(p)-.16)/.70)}
export function deskLaptopPose(p:number,aspect:number){
 const original=deskTransitionPose(1,aspect);
 const t=laptopChapterProgress(p);
 const blend=smooth(t/.55);
 const finish=smooth((t-.5)/.42);
 const fit=Math.max(1,1.55/aspect);
 const eye:V3=[-3.75,6.6*fit,6.0],target:V3=[-1.95,.80,-.70];
 const endEye:V3=[-4.35,6.25*fit,6.35],endTarget:V3=[-2.15,1.68,-1.33];
 const tween=(a:V3,b:V3,q:number)=>a.map((x,i)=>x+(b[i]-x)*q) as V3;
 return {eye:tween(original.eye,tween(eye,endEye,finish),blend),target:tween(original.target,tween(target,endTarget,finish),blend),up:[0,1,0] as V3,fov:original.fov+(43-original.fov)*blend}
}
