// @ts-expect-error Three.js ships runtime ESM; this module exposes only the typed render/dispose contract.
import * as T from "three";
import {deskWorldPose} from "./desk-world-pose";
type RGB=[number,number,number];
function art(w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void){const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Canvas unavailable");paint(ctx);const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function noise(ctx:CanvasRenderingContext2D,w:number,h:number,color:RGB,amount=12,grain=false){const d=ctx.createImageData(w,h);let seed=8213;for(let y=0;y<h;y++)for(let x=0;x<w;x++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const n=(seed/4294967296-.5)*amount+(grain?Math.sin(x*1.8+Math.sin(y*.2)*2)*2:0);const i=(y*w+x)*4;for(let j=0;j<3;j++)d.data[i+j]=color[j]+n;d.data[i+3]=255}ctx.putImageData(d,0,0)}
function rounded(w:number,h:number,r:number,depth:number){const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);const g=new T.ExtrudeGeometry(s,{depth:Math.max(.005,depth-.04),bevelEnabled:true,bevelThickness:.02,bevelSize:.02,bevelSegments:3,steps:1,curveSegments:8});g.rotateX(-Math.PI/2);return g}
export type DeskWorldRenderer={draw:(p:number,w:number,h:number,low:boolean,journey?:{ink:boolean})=>void|boolean;dispose:()=>void;projectInk?:()=>{x:number;y:number}[];inkReady?:boolean;prepareMacro?:(w:number,h:number,low:boolean,blank:HTMLCanvasElement,signed:HTMLCanvasElement)=>Promise<{anchors:{x:number;y:number}[];paperColor:string;inkColor:string}>};
export async function createWorld(canvas:HTMLCanvasElement,refresh:()=>void):Promise<DeskWorldRenderer>{
 if(matchMedia("(min-width: 900px)").matches)return (await import("./desk-world-desktop")).createDesktopWorld(canvas,refresh);
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"low-power"});renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.13;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const scene=new T.Scene();scene.background=new T.Color("#665c52");const camera=new T.PerspectiveCamera(44,1,.1,150);
 const ambient=new T.HemisphereLight("#eee9df","#7d6e60",2.4);scene.add(ambient);
 const light=new T.DirectionalLight("#fff1df",2.25);light.position.set(-6,11,4);light.target.position.set(0,0,0);light.castShadow=true;light.shadow.mapSize.set(1536,1536);Object.assign(light.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.5,far:35});light.shadow.normalBias=.025;light.shadow.bias=-.0003;light.shadow.radius=3;scene.add(light,light.target);
 const fill=new T.DirectionalLight("#d8dce0",.5);fill.position.set(5,6,-7);scene.add(fill);
 const textures:any[]=[];const materials:any[]=[];const geometries:any[]=[];let disposed=false;
 const mat=(o:any)=>{const m=new T.MeshStandardMaterial(o);materials.push(m);return m};
 const tex=(t:any)=>{textures.push(t);return t};
 const loader=new T.TextureLoader();
 function load(url:string,on:(t:any)=>void){loader.load(url,(t:any)=>{if(disposed){t.dispose();return}tex(t);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());on(t);refresh()},undefined,()=>{})}
 const wood=mat({color:"#82786f",roughness:.92});load("/desk-assets/wood.webp",t=>{t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.repeat.set(3,3);wood.map=t;wood.color.set("#ffffff");wood.needsUpdate=true});
 const fine=tex(art(512,512,c=>noise(c,512,512,[128,128,128],40,true)));
 wood.bumpMap=fine;wood.bumpScale=.027;
 const metal=mat({color:"#bfc2c1",metalness:.56,roughness:.4,bumpMap:fine,bumpScale:.008});
 const dark=mat({color:"#252827",roughness:.64});
 const leather=mat({color:"#303534",roughness:.86,bumpMap:fine,bumpScale:.035});
 const edges=tex(art(512,256,c=>{noise(c,512,256,[203,190,164],16);c.strokeStyle="#796d5b45";for(let y=2;y<256;y+=3){c.beginPath();c.moveTo(0,y);c.lineTo(512,y);c.stroke()}}));
 const pages=mat({map:edges,roughness:.93});
 function mesh(g:any,m:any,x:number,y:number,z:number,parent:any=scene){geometries.push(g);const a=new T.Mesh(g,m);a.position.set(x,y,z);a.castShadow=true;a.receiveShadow=true;parent.add(a);return a}
 function group(x:number,z:number,angle:number){const g=new T.Group();g.position.set(x,0,z);g.rotation.y=angle;scene.add(g);return g}
 function slab(g:any,w:number,d:number,h:number,y:number,m:any,r=.05){return mesh(rounded(w,d,r,h),m,0,y,0,g)}
 function top(g:any,w:number,d:number,y:number,m:any,x=0,z=0){const a=mesh(new T.PlaneGeometry(w,d),m,x,y,z,g);a.rotation.x=-Math.PI/2;return a}
 const desk=mesh(new T.PlaneGeometry(36,36),wood,0,-.035,0);desk.rotation.x=-Math.PI/2;desk.castShadow=false;
 // Fixed world coordinates derived from the overhead reference.
 const laptop=group(-2.48,-1.60,.115);
 slab(laptop,6.05,3.82,.14,.025,metal,.12);slab(laptop,6.05,3.82,.08,.16,dark,.12);slab(laptop,6.05,3.82,.13,.23,metal,.12);
 const lid=tex(art(1024,640,c=>{noise(c,1024,640,[181,185,184],10);const grad=c.createLinearGradient(0,0,1024,640);grad.addColorStop(0,"#ffffff25");grad.addColorStop(1,"#00000018");c.fillStyle=grad;c.fillRect(0,0,1024,640);c.fillStyle="#7d8482";c.beginPath();c.arc(512,320,61,0,Math.PI*2);c.fill();c.font="italic bold 84px Arial";c.textAlign="center";c.fillStyle="#d7dbd9";c.fillText("hp",512,346);c.textAlign="left";c.fillStyle="#f2efe8";c.beginPath();c.roundRect(725,24,265,103,8);c.fill();c.fillStyle="#213951";c.font="62px Georgia";c.fillText("Penn",781,88);c.font="10px Georgia";c.fillText("UNIVERSITY OF PENNSYLVANIA",780,107);c.fillStyle="#8b3442";c.fillRect(740,39,32,23);c.fillStyle="#233c55";c.beginPath();c.moveTo(740,62);c.lineTo(772,62);c.lineTo(756,99);c.closePath();c.fill();c.fillStyle="#f3f0e9";c.font="19px Georgia";c.fillText("P",749,60)}));
 top(laptop,5.98,3.75,.365,mat({map:lid,metalness:.27,roughness:.46,bumpMap:fine,bumpScale:.005}));
 const planner=group(3.98,1.05,.065);slab(planner,3.08,3.95,.075,.02,leather,.13);slab(planner,2.92,3.8,.32,.11,pages,.07);slab(planner,3.08,3.95,.12,.43,leather,.13);
 const cover=tex(art(512,768,c=>{noise(c,512,768,[48,53,52],34,true);c.strokeStyle="#848780";c.lineWidth=1.5;c.setLineDash([5,5]);c.beginPath();c.roundRect(13,13,486,742,20);c.stroke();c.setLineDash([]);c.fillStyle="#c8c9c3";c.beginPath();c.roundRect(408,686,75,28,4);c.fill();c.fillStyle="#333735";c.font="20px Arial";c.textAlign="center";c.fillText("deli",445,706)}));
 top(planner,3.01,3.87,.56,mat({map:cover,bumpMap:fine,bumpScale:.022,roughness:.88}));
 const strap=new T.Group();strap.position.set(1.02,.57,0);planner.add(strap);slab(strap,1.19,.48,.07,0,leather,.2);const loop=new T.Group();loop.position.set(1.39,.65,0);planner.add(loop);slab(loop,.15,.58,.05,0,dark,.04);
 const paper=group(-.98,2.48,.12);
 const paperCanvas=document.createElement("canvas");paperCanvas.width=1024;paperCanvas.height=768;const pc=paperCanvas.getContext("2d")!;noise(pc,1024,768,[229,218,193],17,true);
 const paperTex=tex(new T.CanvasTexture(paperCanvas));paperTex.colorSpace=T.SRGBColorSpace;paperTex.anisotropy=8;
 const pgeo=new T.PlaneGeometry(4.45,3.25,36,28);pgeo.rotateX(-Math.PI/2);const pos=pgeo.attributes.position;for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i);pos.setY(i,.20*Math.pow(Math.max(0,(x-1.2)/1.025),2)*Math.pow(Math.max(0,(z-.7)/.925),2))}pgeo.computeVertexNormals();
 mesh(pgeo,mat({map:paperTex,bumpMap:fine,bumpScale:.009,roughness:.96,side:T.DoubleSide}),0,.04,0,paper);
 const signature=new Image();signature.onload=()=>{if(disposed)return;pc.drawImage(signature,106,250,812,272);paperTex.needsUpdate=true;refresh()};signature.src="/brand/signature.svg";
 // Black Berol broad marker, not the previous ballpoint.
 const marker=group(-4.4,2.68,-.40);
 const rod=(r1:number,r2:number,len:number,z:number,m:any)=>{const o=mesh(new T.CylinderGeometry(r1,r2,len,32),m,0,.12,z,marker);o.rotation.x=Math.PI/2;return o};
 const markerMat=mat({color:"#161918",roughness:.34});const label=tex(art(512,1024,c=>{c.fillStyle="#161918";c.fillRect(0,0,512,1024);c.save();c.translate(265,512);c.rotate(-Math.PI/2);c.textAlign="center";c.fillStyle="#c9c9c4";c.font="bold 65px Arial";c.fillText("Berol",0,-8);c.font="34px Arial";c.fillText("Colour Broad",0,38);c.restore()}));
 rod(.10,.10,2.22,0,mat({map:label,roughness:.38}));rod(.105,.105,.25,1.23,markerMat);rod(.10,.065,.22,-1.20,markerMat);rod(.055,.025,.16,-1.39,dark);
 // Three books, separate volumes, no duplicate yellow project card.
 const stack=group(3.68,-2.65,-.03);
 const books=[{title:"The Psychology of Money",author:"Morgan Housel",w:2.8,d:1.91,h:.35,color:"#e1d9c6",ink:"#314a3d",id:"housel"},{title:"Origin",author:"Dan Brown",w:2.7,d:1.82,h:.49,color:"#35332e",ink:"#ece3cf",id:"brown"},{title:"Escape from Freedom",author:"Erich Fromm",w:2.62,d:1.77,h:.36,color:"#ded5c3",ink:"#302d27",id:"fromm"}];let y=.015;
 for(const b of books){const g=new T.Group();g.position.y=y;stack.add(g);const binding=mat({color:b.color,roughness:.8});slab(g,b.w,b.d,.045,0,binding,.025);slab(g,b.w-.09,b.d-.08,b.h-.075,.05,pages,.025);slab(g,b.w,b.d,.045,b.h,binding,.025);
 const spine=tex(art(1024,160,c=>{c.fillStyle=b.color;c.fillRect(0,0,1024,160);c.fillStyle=b.ink;c.font="58px Georgia";c.fillText(b.title,36,97);c.font="27px Georgia";c.textAlign="right";c.fillText(b.author,990,144)}));mesh(new T.PlaneGeometry(b.w-.02,b.h),mat({map:spine,roughness:.85}),0,b.h/2+.03,b.d/2+.025,g);
 const front=mat({color:b.color,roughness:.85});const topArt=top(g,b.w-.05,b.d-.05,b.h+.07,front);topArt.rotation.z=Math.PI/2;topArt.scale.set(b.d/b.w,b.w/b.d,1);
 load("/api/desk-cover/"+b.id,t=>{front.map=t;front.color.set("#ffffff");front.needsUpdate=true});y+=b.h+.085}
 const bookmark=mesh(new T.PlaneGeometry(.39,.68),mat({color:"#a99975",roughness:1,side:T.DoubleSide}),.97,y-.13,1.08,stack);bookmark.rotation.x=-Math.PI/2;bookmark.rotation.z=.13;
 let lastW=0,lastH=0,lastLow=false;
 return {draw(p,w,h,low){if(disposed)return;if(w!==lastW||h!==lastH||low!==lastLow){renderer.setPixelRatio(Math.min(devicePixelRatio||1,low?1:1.5,1500/Math.max(w,h)));renderer.setSize(w,h,false);lastW=w;lastH=h;lastLow=low}const pose=deskWorldPose(p,w/h);camera.aspect=w/h;camera.fov=pose.fov;camera.position.set(...pose.eye);camera.up.set(0,0,-1);camera.lookAt(...pose.target);camera.updateProjectionMatrix();renderer.render(scene,camera)},dispose(){disposed=true;signature.onload=null;for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();renderer.dispose();renderer.forceContextLoss()}};
}
