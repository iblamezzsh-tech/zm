export type SignaturePose={x:number;y:number;width:number;height:number};
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
// No elapsed-time state: reverse and fast scroll yield the identical pose.
export function signatureHandoff(source:SignaturePose,destination:SignaturePose,progress:number){
 const p=clamp(progress),mix=p*p*(3-2*p);
 // The opening is physically released by native sticky scroll. Start from
 // its pinned centre, then steer towards the real moving destination.
 return {x:lerp(source.x,destination.x,mix),y:lerp(source.y,destination.y,mix),
  width:lerp(source.width,destination.width,mix),height:lerp(source.height,destination.height,mix),mix};
}
