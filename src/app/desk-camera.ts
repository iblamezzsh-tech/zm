
export type V3=[number,number,number];
export const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const mix=(a:V3,b:V3,t:number):V3=>a.map((x,i)=>x+(b[i]-x)*t) as V3;
export const sub=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const cross=(a:V3,b:V3):V3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const unit=(v:V3):V3=>{const l=Math.hypot(...v)||1;return [v[0]/l,v[1]/l,v[2]/l]};
const bezier=(a:V3,b:V3,c:V3,p:number)=>mix(mix(a,b,p),mix(b,c,p),p);
export function deskCamera(progress:number,aspect:number,portrait:boolean){
 const raw=clamp(progress);
 // A short establishing hold, then a reversible physical dolly and tilt.
 const q=clamp((raw-.14)/.86),p=q*q*(3-2*q);
 const tan=Math.tan(43*Math.PI/360);
 const fit=Math.max(1,1.77/aspect);
 const height=7.65/(2*tan)*fit;
 const start:V3=[0,height,.06];
 const control:V3=[-.12,height*.91,1.5];
 const end:V3=[-.45,height*(portrait?.78:.72),portrait?3.1:3.7];
 const adjusted=bezier(start,control,end,p);
 const target=bezier([0,0,0],[-.22,0,.7],[-.64,0,1.65],p);
 const forward=unit(sub(target,adjusted)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
 return {eye:adjusted,forward,right,up,tan,target};
}
