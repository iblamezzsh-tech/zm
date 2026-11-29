export type Point={x:number;y:number};
// Landmarks on the actual source SVG (viewBox 100 28 478 160).
export const INK_ANCHORS:readonly [number,number][]=[[107,176],[399.5,36],[564,128.5]];
export const clamp=(x:number)=>Math.max(0,Math.min(1,x));
export const smooth=(x:number)=>{const t=clamp(x);return t*t*(3-2*t)};
export function interpolateInk(a:Point[],b:Point[],t:number){return a.map((p,i)=>({x:p.x+(b[i].x-p.x)*t,y:p.y+(b[i].y-p.y)*t}))}
export function inkMatrix(points:Point[]){
 const [p,q,r]=INK_ANCHORS.map(([x,y])=>({x:x-100,y:y-28}));
 const [u,v,w]=points;const a=q.x-p.x,b=q.y-p.y,c=r.x-p.x,d=r.y-p.y,det=a*d-b*c;
 const xx=((v.x-u.x)*d-(w.x-u.x)*b)/det,xy=(a*(w.x-u.x)-c*(v.x-u.x))/det;
 const yx=((v.y-u.y)*d-(w.y-u.y)*b)/det,yy=(a*(w.y-u.y)-c*(v.y-u.y))/det;
 return [xx,yx,xy,yy,u.x-xx*p.x-xy*p.y,u.y-yx*p.x-yy*p.y]
}
