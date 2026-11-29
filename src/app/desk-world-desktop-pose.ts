export type V3=[number,number,number];
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const mix=(a:V3,b:V3,c:V3,t:number):V3=>a.map((x,i)=>(1-t)*(1-t)*x+2*(1-t)*t*b[i]+t*t*c[i]) as V3;
// Preserve reversible scroll timing; close shot favours the paper and reveals binding depth.
export function deskDesktopPose(progress:number,aspect:number){
 const raw=clamp(progress),q=clamp((raw-.12)/.8),t=q*q*(3-2*q);
 const fit=Math.max(1,1.55/aspect);
 return {eye:mix([0,11.2*fit,.69],[.55,8.3*fit,3.2],[-.30,4.35*fit,7.0],t),target:mix([0,0,.45],[-.2,0,.75],[-.63,.025,1.30],t),fov:43}
}
