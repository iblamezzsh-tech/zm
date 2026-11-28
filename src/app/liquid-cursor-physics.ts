// Motion is computed in CSS pixels, independently of display refresh rate.
// All shape values are bounded; no lagging duplicate cursor or long trail.
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
export type Spring={value:number;velocity:number};
export function spring(s:Spring,goal:number,dt:number,frequency=19,damping=.86){
 const h=Math.min(dt,1/30),count=Math.max(1,Math.ceil(h/(1/120))),step=h/count;
 for(let i=0;i<count;i++){s.velocity+=((goal-s.value)*frequency*frequency-2*damping*frequency*s.velocity)*step;s.value+=s.velocity*step}
 if(Math.abs(s.value-goal)<.015&&Math.abs(s.velocity)<.15){s.value=goal;s.velocity=0}
}
export function inkPath(radius:number,vx:number,vy:number,mx:number,my:number){
 const r=clamp(radius,4.6,12.5),speed=Math.hypot(vx,vy);
 const stretch=clamp(speed,0,1.1),a=speed>.001?Math.atan2(vy,vx):0;
 const ux=Math.cos(a),uy=Math.sin(a),points:{x:number;y:number}[]=[];
 // The rear of the droplet extends slightly farther than its leading edge.
 // Its outline remains a single rounded silhouette, even at high velocity.
 for(let i=0;i<12;i++){
  const t=i*Math.PI/6,c=Math.cos(t),s=Math.sin(t);
  const longitudinal=r*c*(1+stretch*(c<0?.66:.34));
  const lateral=r*s*(1-stretch*.24);
  points.push({x:32+mx+longitudinal*ux-lateral*uy,y:32+my+longitudinal*uy+lateral*ux});
 }
 const num=(x:number)=>x.toFixed(2);
 let path="M"+num(points[0].x)+" "+num(points[0].y);
 for(let i=0;i<12;i++){
  const p=points[i],q=points[(i+1)%12],prev=points[(i+11)%12],next=points[(i+2)%12];
  path+="C"+num(p.x+(q.x-prev.x)/6)+" "+num(p.y+(q.y-prev.y)/6)+" "+num(q.x-(next.x-p.x)/6)+" "+num(q.y-(next.y-p.y)/6)+" "+num(q.x)+" "+num(q.y);
 }
 return path+"Z";
}
