export type V3=[number,number,number];
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const mix=(a:V3,b:V3,c:V3,t:number):V3=>a.map((x,i)=>(1-t)*(1-t)*x+2*(1-t)*t*b[i]+t*t*c[i]) as V3;
export function deskWorldPose(progress:number,aspect:number){
 const raw=clamp(progress),q=clamp((raw-.12)/.8),t=q*q*(3-2*q);
 const fit=Math.max(1,1.68/aspect);
 const y=10.4*fit;
 const eye=mix([0,y,.15],[0,y*.75,2.7],[-.9,3.9*Math.max(1,.68/aspect),5.8],t);
 const target=mix([0,0,0],[-.35,0,.85],[-.95,.04,2.2],t);
 return {eye,target,fov:44};
}
