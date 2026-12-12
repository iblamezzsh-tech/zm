// @ts-expect-error Three.js ships runtime ESM; this module exposes only the typed render/dispose contract.
import * as T from "three";
// @ts-expect-error Three.js runtime utility, used to batch static meshes.
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
// Yield between expensive one-time asset stages, never during camera motion.
const prepareSlice=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
import {deskDesktopPose as deskWorldPose,deskTransitionPose,deskLaptopPose,laptopLidAngle} from "./desk-world-desktop-pose";
import type {DeskWorldRenderer} from "./desk-world-engine";
import {INK_ANCHORS} from "./desk-signature-registration";
type RGB=[number,number,number];
function art(w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void){const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Canvas unavailable");paint(ctx);const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function noise(ctx:CanvasRenderingContext2D,w:number,h:number,color:RGB,amount=12,grain=false){const d=ctx.createImageData(w,h);let seed=8213;for(let y=0;y<h;y++)for(let x=0;x<w;x++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const n=(seed/4294967296-.5)*amount+(grain?Math.sin(x*1.8+Math.sin(y*.2)*2)*2:0);const i=(y*w+x)*4;for(let j=0;j<3;j++)d.data[i+j]=color[j]+n;d.data[i+3]=255}ctx.putImageData(d,0,0)}
function rounded(w:number,d:number,r:number,h:number,detail=12){
 const b=Math.min(.035,h*.40),s=new T.Shape(),x=-w/2+b,y=-d/2+b,W=w-b*2,D=d-b*2,R=Math.min(r,W/2,D/2);
 s.moveTo(x+R,y);s.lineTo(x+W-R,y);s.quadraticCurveTo(x+W,y,x+W,y+R);s.lineTo(x+W,y+D-R);s.quadraticCurveTo(x+W,y+D,x+W-R,y+D);s.lineTo(x+R,y+D);s.quadraticCurveTo(x,y+D,x,y+D-R);s.lineTo(x,y+R);s.quadraticCurveTo(x,y,x+R,y);
 const g=new T.ExtrudeGeometry(s,{depth:Math.max(.001,h-2*b),bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:detail<12?2:4,steps:1,curveSegments:detail});g.rotateX(-Math.PI/2);g.translate(0,b,0);g.computeVertexNormals();
 const pos=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
 for(let i=0;i<pos.count;i++){if(Math.abs(n.getY(i))>.66)uv.setXY(i,pos.getX(i)/w+.5,.5-pos.getZ(i)/d);else uv.setXY(i,Math.abs(n.getX(i))>.7?pos.getZ(i)/d+.5:pos.getX(i)/w+.5,pos.getY(i)/h)}uv.needsUpdate=true;return g
}
export async function createDesktopWorld(canvas:HTMLCanvasElement,refresh:()=>void):Promise<DeskWorldRenderer>{
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"high-performance"});renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.96;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 const scene=new T.Scene();scene.background=new T.Color("#665c52");const camera=new T.PerspectiveCamera(44,1,.1,150);
 // A static neutral interior with broad, indirect window reflection.
 const room=new T.Scene();room.background=new T.Color("#77756f");
 const roomBox=new T.Mesh(new T.BoxGeometry(30,22,26),new T.MeshBasicMaterial({color:"#8b8880",side:T.BackSide}));roomBox.position.y=4;room.add(roomBox);
 function card(x:number,y:number,z:number,w:number,h:number,rgb:RGB){const a=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(...rgb),toneMapped:false}));a.position.set(x,y,z);a.lookAt(0,0,0);room.add(a)}
 // A single large window, with a soft falloff in the reflection map.
 const daylight=[-5.8,8.8,-7.2] as const;
 const windowMap=art(256,384,c=>{const d=c.createImageData(256,384);const ease=(v:number)=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};for(let y=0;y<384;y++)for(let x=0;x<256;x++){const u=(x/255-.5)*2,v=(y/383-.5)*2;const e=ease((1-Math.abs(u))/.42)*ease((1-Math.abs(v))/.36),i=(y*256+x)*4;d.data[i]=d.data[i+1]=d.data[i+2]=Math.round(255*e);d.data[i+3]=255}c.putImageData(d,0,0)});
 const windowCard=new T.Mesh(new T.PlaneGeometry(5.8,8.5),new T.MeshBasicMaterial({map:windowMap,color:new T.Color(4.7,4.52,4.22),toneMapped:false}));windowCard.position.set(...daylight);windowCard.lookAt(0,0,.5);room.add(windowCard);
 card(6,4,-4,7,5,[.40,.43,.45]);card(0,-3,5,12,8,[.12,.11,.10]);
 await prepareSlice();
 const pmrem=new T.PMREMGenerator(renderer);const environment=pmrem.fromScene(room,.018,.1,60);scene.environment=environment.texture;scene.environmentIntensity=.43;windowMap.dispose();room.traverse((o:any)=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});pmrem.dispose();
 const ambient=new T.HemisphereLight("#eee9df","#514a44",.32);scene.add(ambient);
 // The window's soft penumbra is a world-space projected light, never a screen overlay.
 // The aperture falls obliquely across the tabletop and stays fixed as the camera moves.
 const light=new T.SpotLight("#fff0d8",520,0,.74,.25,2);
 light.position.set(...daylight);light.target.position.set(-.8,0,1.6);
 light.castShadow=true;light.shadow.mapSize.set(2048,2048);
 light.shadow.camera.near=.5;light.shadow.camera.far=35;light.shadow.normalBias=.002;light.shadow.bias=-.000085;light.shadow.radius=4;
 const aperture=art(512,512,c=>{const d=c.createImageData(512,512);const smooth=(v:number)=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};for(let y=0;y<512;y++)for(let x=0;x<512;x++){
  const u=(x/511-.5)*2,v=(y/511-.5)*2,across=u-.28*v-.042;
  const band=smooth((across+.125)/.045)*smooth((.112-across)/.055);
  const broad=smooth((1-Math.abs(v))/.24);
  const gain=.18+.82*band*broad;
  const i=(y*512+x)*4;d.data[i]=d.data[i+1]=d.data[i+2]=Math.round(255*gain);d.data[i+3]=255
 }c.putImageData(d,0,0)});aperture.colorSpace=T.NoColorSpace;light.map=aperture;
 scene.add(light,light.target);
 // Diffuse indirect bounce from that same opening, no second opposing key.
 const bounce=new T.DirectionalLight("#eee7da",.64);bounce.position.set(...daylight);scene.add(bounce);
 const fill=new T.DirectionalLight("#e8e5df",.38);fill.position.set(6,7,4);scene.add(fill);

 const textures:any[]=[aperture];const materials:any[]=[];const geometries:any[]=[];let disposed=false;
 // Use the identical base PBR shader for matte objects; retain Physical for
 // all surfaces that actually need anisotropy/clearcoat/transmission.
 const mat=(o:any)=>{const physical=!!(o.clearcoat||o.anisotropy||o.transmission||o.sheen||o.iridescence);const m=physical?new T.MeshPhysicalMaterial(o):new T.MeshStandardMaterial(o);materials.push(m);return m};
 const tex=(t:any)=>{textures.push(t);return t};
 const loader=new T.TextureLoader();
 const pending:Promise<unknown>[]=[];
 function load(url:string,on:(t:any)=>void,ms=6000){pending.push(new Promise<void>(resolve=>{let done=false;const timer=setTimeout(()=>{done=true;resolve()},ms);loader.load(url,(t:any)=>{if(done||disposed){t.dispose();return}done=true;clearTimeout(timer);tex(t);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(12,renderer.capabilities.getMaxAnisotropy());on(t);resolve()},undefined,()=>{if(!done){done=true;clearTimeout(timer);resolve()}})}))}
 const wood=mat({color:"#766b61",roughness:.83,clearcoat:.02,clearcoatRoughness:.88,envMapIntensity:.27});
 // Native 1870 x 1370 photograph, de-lit and packaged in six adjacent strips.
 // They are reassembled into one continuous mipmapped texture before rendering.
 function imageAsset(url:string){return new Promise<HTMLImageElement>((resolve,reject)=>{const image=new Image();const timer=setTimeout(()=>reject(Error("Material image timed out")),6000);image.onload=()=>{clearTimeout(timer);resolve(image)};image.onerror=()=>{clearTimeout(timer);reject(Error("Material image unavailable"))};image.src=url})}
 pending.push(Promise.all(Array.from({length:6},(_,i)=>imageAsset("/desk-assets/wood-grain-"+i+".webp"))).then(images=>{
  if(disposed)return;const surface=document.createElement("canvas");surface.width=1870;surface.height=1370;const context=surface.getContext("2d");if(!context)throw Error("Wood surface unavailable");
  let y=0;for(const image of images){context.drawImage(image,0,y);y+=image.naturalHeight}if(y!==1370)throw Error("Wood strip size mismatch");
  const t=tex(new T.CanvasTexture(surface));t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.wrapT=T.ClampToEdgeWrapping;t.repeat.set(1.93,1);t.anisotropy=renderer.capabilities.getMaxAnisotropy();t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  wood.map=t;wood.color.set("#ded8d2");wood.needsUpdate=true
 }).catch(()=>new Promise<void>(resolve=>{const image=new Image();image.onload=()=>{if(!disposed){const t=tex(new T.Texture(image));t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;t.anisotropy=renderer.capabilities.getMaxAnisotropy();wood.map=t;wood.color.set("#ffffff");wood.needsUpdate=true}resolve()};image.onerror=()=>resolve();image.src="/desk-assets/wood-material.webp"})));
 await prepareSlice();
 const brush=tex(art(1024,512,c=>{noise(c,1024,512,[128,128,128],8);for(let y=0;y<512;y++){const g=128+Math.round(8*Math.sin(y*2.1)+4*Math.sin(y*.83));c.strokeStyle="rgba("+g+","+g+","+g+",.55)";c.beginPath();c.moveTo(0,y);c.lineTo(1024,y);c.stroke()}}));brush.colorSpace=T.NoColorSpace;
 await prepareSlice();
 const fine=tex(art(1024,1024,c=>{noise(c,1024,1024,[128,128,128],25);c.strokeStyle="#a0a0a033";c.lineWidth=.8;for(let y=7;y<1024;y+=11)for(let x=0;x<1024;x+=19){c.beginPath();c.moveTo(x,y);c.lineTo(x+5,y+2*Math.sin(x+y));c.stroke()}}));fine.colorSpace=T.NoColorSpace;
 await prepareSlice();
 const leatherGrain=tex(art(768,768,c=>{noise(c,768,768,[140,140,140],8);let seed=2389;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};for(let y=-4;y<770;y+=7)for(let x=-4;x<770;x+=7){const X=x+rand()*5,Y=y+rand()*5;c.strokeStyle="rgba(70,70,70,.38)";c.lineWidth=.65;c.beginPath();c.ellipse(X,Y,2.7+rand()*1.4,1.3+rand()*1.6,rand()*3.1,0,Math.PI*1.8);c.stroke();c.strokeStyle="rgba(205,205,205,.22)";c.beginPath();c.ellipse(X-.5,Y-.6,2.4,1.2,rand()*2,0,Math.PI);c.stroke()}}));leatherGrain.colorSpace=T.NoColorSpace;
 const metal=mat({color:"#b7b9b8",metalness:.92,roughness:.315,anisotropy:.27,anisotropyRotation:Math.PI/2,bumpMap:brush,bumpScale:.00065,envMapIntensity:1.10});
 // The broad window reflection is already represented in the room PMREM.
 // Attenuate the duplicate point-source microfacet peak on the laptop lid only.
 // Indirect reflection, diffuse lighting, aperture and paper stay untouched.
 metal.onBeforeCompile=(shader:any)=>{const chunk=T.ShaderChunk.lights_physical_pars_fragment;
  shader.fragmentShader=shader.fragmentShader.replace("#include <lights_physical_pars_fragment>",chunk.replace("reflectedLight.directSpecular += irradiance * BRDF_GGX(","reflectedLight.directSpecular += .26 * irradiance * BRDF_GGX("))
 };
 metal.customProgramCacheKey=()=>"zm-window-metal-soft-peak-v1";
 const metalEdge=mat({color:"#a7a9a8",metalness:.88,roughness:.29,envMapIntensity:1.12});
 const dark=mat({color:"#242725",roughness:.68});
 const leather=mat({color:"#313332",roughness:.68,clearcoat:.055,clearcoatRoughness:.64,bumpMap:leatherGrain,bumpScale:.0025,envMapIntensity:1.04});
 let leatherPhoto:any=null;
 load("/desk-assets/leather-relief-v3.webp",t=>{leatherPhoto=t});
 // A small variation in the roughness of every pebble breaks up the plastic sheen.
 function leatherMaps(source:any,repeatX:number,repeatY:number,base:number,strap=false){
  const W=source.width,H=source.height,buf=document.createElement("canvas");buf.width=W;buf.height=H;const c=buf.getContext("2d",{willReadFrequently:true})!;
  c.drawImage(source,0,0);const raw=c.getImageData(0,0,W,H);
  const make=(kind:string)=>{const t=tex(art(W,H,ctx=>{const out=ctx.createImageData(W,H);for(let i=0;i<raw.data.length;i+=4){const x=(i/4)%W,y=Math.floor(i/4/W),n=(raw.data[i]-128)/112,u=x/(W-1),v=y/(H-1);
   const edge=Math.min(v,1-v),fold=Math.exp(-Math.pow((u-.68)/.06,2)),ridge=Math.exp(-Math.pow((edge-.045)/.03,2));
   const relief=128+n*75+(strap?9*ridge-12*fold:0);
   const rough=175-n*30+(strap?10*fold-10*ridge:0);
   const albedo=base+n*23+(strap?7*ridge-9*fold:0);
   const value=kind==="color"?albedo:kind==="relief"?relief:rough;
   out.data[i]=value+(kind==="color"?2:0);out.data[i+1]=value;out.data[i+2]=value-(kind==="color"?2:0);out.data[i+3]=255
  }ctx.putImageData(out,0,0)}));t.colorSpace=kind==="color"?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=strap?T.ClampToEdgeWrapping:T.RepeatWrapping;t.repeat.set(repeatX,repeatY);t.anisotropy=renderer.capabilities.getMaxAnisotropy();t.minFilter=T.LinearMipmapLinearFilter;return t};
  return {map:make("color"),bumpMap:make("relief"),roughnessMap:make("rough")}
 }
 const edges=tex(art(768,192,c=>{noise(c,768,192,[195,180,153],12);for(let y=2;y<192;y+=3){c.fillStyle="rgba(78,64,51,.20)";c.fillRect(0,y,768,.65)}}));
 const pages=mat({map:edges,roughness:.96,bumpMap:fine,bumpScale:.003,envMapIntensity:.23});

 function mesh(g:any,m:any,x:number,y:number,z:number,parent:any=scene){geometries.push(g);const a=new T.Mesh(g,m);a.position.set(x,y,z);a.castShadow=true;a.receiveShadow=true;parent.add(a);return a}
 function group(x:number,z:number,angle:number){const g=new T.Group();g.position.set(x,0,z);g.rotation.y=angle;scene.add(g);return g}
 function slab(g:any,w:number,d:number,h:number,y:number,m:any,r=.05){return mesh(rounded(w,d,r,h),m,0,y,0,g)}
 function top(g:any,w:number,d:number,y:number,m:any,x=0,z=0){const a=mesh(new T.PlaneGeometry(w,d),m,x,y,z,g);a.rotation.x=-Math.PI/2;return a}
 // Real tabletop thickness and unobtrusive room surfaces outside the close shot.
 const edge=mat({color:"#665c52",roughness:.84});
 const desk=mesh(new T.BoxGeometry(20.8,.42,10.9),edge,0,-.23,.2);desk.castShadow=false;
 const tabletop=top(scene,20.8,10.9,-.018,wood,0,.2);tabletop.castShadow=false;
 const floor=mesh(new T.PlaneGeometry(45,45),mat({color:"#827c73",roughness:.98}),0,-4,0);floor.rotation.x=-Math.PI/2;floor.castShadow=false;
 // Matte plaster, illuminated by the room's broad indirect daylight. The
 // low-frequency bounce is in wall UV space, so it cannot follow the camera.
 const plaster=tex(art(1024,512,c=>{noise(c,1024,512,[218,215,207],5,false)}));plaster.anisotropy=renderer.capabilities.getMaxAnisotropy();
 const wallBounce=tex(art(512,256,c=>{const g=c.createLinearGradient(0,0,512,150);g.addColorStop(0,"#dfd9cc");g.addColorStop(.4,"#bab9b0");g.addColorStop(1,"#666963");c.fillStyle=g;c.fillRect(0,0,512,256)}));
 const wallMat=mat({color:"#d0cdc4",map:plaster,roughness:1,emissive:"#d4d0c6",emissiveMap:wallBounce,emissiveIntensity:.21,envMapIntensity:.18});
 const back=mesh(new T.BoxGeometry(33,15,.12),wallMat,0,3,-6.2);back.castShadow=false;
 // Fixed soft contact occlusion supplements geometry-based directional shadows.
 const contactMap=tex(art(256,256,c=>{const g=c.createRadialGradient(128,128,10,128,128,128);g.addColorStop(0,"rgba(24,20,16,.58)");g.addColorStop(.53,"rgba(24,20,16,.35)");g.addColorStop(.78,"rgba(24,20,16,.12)");g.addColorStop(1,"rgba(24,20,16,0)");c.fillStyle=g;c.fillRect(0,0,256,256)}));
 function contact(g:any,w:number,d:number,opacity:number,x=.08,z=.04){const m=new T.MeshBasicMaterial({map:contactMap,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});materials.push(m);const a=top(g,w,d,.001,m,x,z);a.castShadow=false;a.receiveShadow=false;a.renderOrder=1}
 const laptop=group(-2.48,-1.60,.115);contact(laptop,6.75,4.45,.8);
 slab(laptop,6.05,3.82,.115,.024,metalEdge,.13);slab(laptop,6.025,3.785,.039,.14,metalEdge,.12);
 // Mechanical hinge at the rear edge. At zero rotation the original exterior
 // has precisely its old world transform, including the logo and Penn decal.
 const lidPivot=new T.Group();lidPivot.position.set(0,.179,-1.88);laptop.add(lidPivot);
 const lid=new T.Group();lid.position.set(0,-.179,1.88);lidPivot.add(lid);
 slab(lid,6.05,3.82,.128,.179,metal,.13);
 const deck=new T.Group(),display=new T.Group();laptop.add(deck);lid.add(display);
 // Anodized aluminum: restrained metallic response with a fine directional brush.
 const insideSilver=mat({color:"#b8bcbd",metalness:.70,roughness:.49,anisotropy:.20,anisotropyRotation:Math.PI/2,bumpMap:brush,bumpScale:.00022,envMapIntensity:.85});
 insideSilver.onBeforeCompile=(shader:any)=>{const chunk=T.ShaderChunk.lights_physical_pars_fragment;shader.fragmentShader=shader.fragmentShader.replace("#include <lights_physical_pars_fragment>",chunk.replace("reflectedLight.directSpecular += irradiance * BRDF_GGX(","reflectedLight.directSpecular += .19 * irradiance * BRDF_GGX("))};
 insideSilver.customProgramCacheKey=()=>"zm-anodized-deck-soft-specular";
 const keyboardWell=mat({color:"#181c1e",roughness:.93,envMapIntensity:.15});
 const keyMat=mat({color:"#30353a",roughness:.88,clearcoat:.001,specularIntensity:.32,envMapIntensity:.16});
 // The soft-touch key polymer does not inherit the aluminum's hot reflection.
 keyMat.onBeforeCompile=(shader:any)=>{const chunk=T.ShaderChunk.lights_physical_pars_fragment;shader.fragmentShader=shader.fragmentShader.replace("#include <lights_physical_pars_fragment>",chunk.replace("reflectedLight.directSpecular += irradiance * BRDF_GGX(","reflectedLight.directSpecular += .22 * irradiance * BRDF_GGX("))};
 keyMat.customProgramCacheKey=()=>"zm-soft-touch-polymer";
 const touchMat=mat({color:"#a5a9aa",metalness:.50,roughness:.66,envMapIntensity:.60});
 // Off-state display is not pure black: low reflectance dark glass with a soft
 // world-space reflection. Its bezel remains a separate matte material.
 // The screen artwork is baked once. Only two scalar uniforms change at wake-up;
// no texture uploads, extra canvas, video decode, or new geometry during scroll.
 const screenArtwork=tex(art(1600,900,c=>{
  const bg=c.createLinearGradient(0,0,1600,900);bg.addColorStop(0,"#172c25");bg.addColorStop(.56,"#10251e");bg.addColorStop(1,"#081912");c.fillStyle=bg;c.fillRect(0,0,1600,900);
  const glow=c.createRadialGradient(1195,390,20,1195,390,590);glow.addColorStop(0,"rgba(116,148,92,.23)");glow.addColorStop(1,"rgba(116,148,92,0)");c.fillStyle=glow;c.fillRect(0,0,1600,900);
  c.strokeStyle="rgba(239,231,202,.15)";c.lineWidth=2;c.beginPath();c.moveTo(90,139);c.lineTo(1510,139);c.moveTo(90,768);c.lineTo(1510,768);c.stroke();
  c.textAlign="left";c.fillStyle="#efcf55";c.font="bold 40px Arial";c.fillText("ZM",90,101);
  c.fillStyle="#c3cdb7";c.font="24px Arial";c.fillText(" /  PERSONAL STUDIO",174,101);
  c.textAlign="right";c.fillText("01   /   THE DESK",1510,101);c.textAlign="left";
  c.fillStyle="#efcf55";c.font="24px Arial";c.fillText("THE ART OF BECOMING",94,290);
  c.fillStyle="#f0eee3";c.font="108px Georgia";c.fillText("Ideas take",88,415);c.fillText("shape here.",88,533);
  c.fillStyle="#aebca6";c.font="28px Arial";c.fillText("Curiosity is the starting point.",94,615);
  // A luminous orbital sculpture, drawn in screen coordinates, not a UI overlay.
  c.save();c.translate(1190,456);
  for(let j=0;j<12;j++){c.save();c.rotate(-.65+j*Math.PI/12);c.strokeStyle=j%3===0?"rgba(239,207,85,.74)":"rgba(197,216,163,.31)";c.lineWidth=j%3===0?3:1.6;c.beginPath();c.ellipse(0,0,269,94+12*Math.sin(j*.82),0,0,Math.PI*2);c.stroke();c.restore()}
  c.strokeStyle="rgba(222,230,200,.23)";c.lineWidth=1.5;c.beginPath();c.arc(0,0,283,0,Math.PI*2);c.stroke();
  for(let j=0;j<48;j++){const a=j*Math.PI/24,r=j%4===0?304:294;c.strokeStyle=j%4===0?"rgba(239,207,85,.65)":"rgba(220,230,198,.23)";c.beginPath();c.moveTo(Math.cos(a)*283,Math.sin(a)*283);c.lineTo(Math.cos(a)*r,Math.sin(a)*r);c.stroke()}
  const center=c.createRadialGradient(0,0,0,0,0,76);center.addColorStop(0,"rgba(255,222,107,.85)");center.addColorStop(.12,"rgba(245,206,82,.38)");center.addColorStop(1,"rgba(245,206,82,0)");c.fillStyle=center;c.fillRect(-80,-80,160,160);c.fillStyle="#f5d365";c.beginPath();c.arc(0,0,5,0,Math.PI*2);c.fill();
  for(const [x,y] of [[200,-168],[-257,55],[85,245]]){c.fillStyle="#f4d469";c.beginPath();c.arc(x,y,5.5,0,Math.PI*2);c.fill()}
  c.restore();
  c.fillStyle="#e9e5d5";c.font="bold 28px Arial";c.fillText("ZIYOMUHAMMAD",90,829);c.textAlign="right";c.fillStyle="#bcc7b1";c.font="22px Arial";c.fillText("STUDENT  /  FOUNDER  /  ALWAYS LEARNING",1510,829);
 }));
 screenArtwork.anisotropy=renderer.capabilities.getMaxAnisotropy();screenArtwork.minFilter=T.LinearMipmapLinearFilter;
 const screenPower={value:0},screenReveal={value:0};
 let wakeStarted:number|null=null,wakeTimer:ReturnType<typeof setTimeout>|null=null;
 const glass=mat({color:"#242a2e",metalness:.22,roughness:.25,clearcoat:.76,clearcoatRoughness:.23,envMapIntensity:1.8,emissive:"#ffffff",emissiveMap:screenArtwork,emissiveIntensity:1.15});
 // Low-energy reflected room return, evaluated from the world-space reflection
 // direction. It moves with the physical screen, not with screen coordinates.
 glass.onBeforeCompile=(shader:any)=>{
 shader.uniforms.zmScreenPower=screenPower;shader.uniforms.zmScreenReveal=screenReveal;
 shader.fragmentShader="uniform float zmScreenPower;\nuniform float zmScreenReveal;\n"+shader.fragmentShader;
 shader.fragmentShader=shader.fragmentShader.replace("#include <emissivemap_fragment>",`
 #include <emissivemap_fragment>
 vec2 suv=vEmissiveMapUv;
 vec2 cells=suv*vec2(120.,67.5);
 vec2 id=floor(cells), local=fract(cells)-.5;
 float seed=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453);
 float radius=length((suv-vec2(.74,.49))*vec2(1.,.5625));
 float phase=clamp(zmScreenReveal,0.,1.);
 float arrival=phase*1.15-radius*.62-seed*.25;
 float formed=smoothstep(.04,.23,arrival);
 float dotShape=1.-smoothstep(.12,.33,length(local));
 float scatter=dotShape*smoothstep(-.20,.06,arrival)*(1.-formed);
 float settle=smoothstep(.35,.95,phase);
 float luma=dot(totalEmissiveRadiance,vec3(.2126,.7152,.0722));
 vec3 sparks=vec3(.91,.61,.13)*scatter*(.12+.88*smoothstep(.015,.27,luma));
 totalEmissiveRadiance=zmScreenPower*(totalEmissiveRadiance*mix(formed,1.,settle)+sparks*(1.-settle)+vec3(.012,.023,.013)*(1.-settle));
 `);
 shader.fragmentShader=shader.fragmentShader.replace("#include <opaque_fragment>",`
  vec3 roomRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
  float broadReturn=smoothstep(.15,.92,dot(roomRay,normalize(vec3(-.12,.44,.89))));
  float sideReturn=smoothstep(.06,.24,roomRay.x)*(1.-smoothstep(.44,.68,roomRay.x));
  float heightReturn=smoothstep(-.48,-.18,roomRay.y)*(1.-smoothstep(.20,.53,roomRay.y));
  float fresnel=.30+.70*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
  outgoingLight+=vec3(.029,.033,.036)*broadReturn*fresnel;
  outgoingLight+=vec3(.033,.036,.039)*sideReturn*heightReturn*fresnel;
  #include <opaque_fragment>
 `)};
 glass.customProgramCacheKey=()=>"zm-screen-orbital-wake-v1";
 // Matte black display surround on all four sides; exterior aluminum is unchanged.
 const bezelMat=mat({color:"#08090a",metalness:0,roughness:.92,envMapIntensity:.08});
 const deckSurface=top(deck,5.88,3.65,.181,insideSilver);deckSurface.castShadow=false;
 // No black rectangular keyboard sticker. Individual inset key wells sit in the
 // aluminum deck; the spaces between keys are the same brushed metal.
 const rearTrim=top(deck,5.47,.095,.183,keyboardWell,0,-1.64);rearTrim.castShadow=false;
 // All keycaps share one mesh. Legends are a single high-resolution physical
 // decal; there is no DOM screen or extra animation loop.
 const rows=[
  ["esc","f1","f2","f3","f4","f5","f6","f7","f8","f9","f10","f11","f12","del"],
  ["`","1","2","3","4","5","6","7","8","9","0","-","=","backspace"],
  ["tab","Q","W","E","R","T","Y","U","I","O","P","[","]","\\"],
  ["caps","A","S","D","F","G","H","J","K","L",";","'","enter"],
  ["shift","Z","X","C","V","B","N","M",",",".","/","shift"],
  ["ctrl","fn","⊞","alt","space","alt","ctrl","←","↑","↓","→"]
 ];
 const keys:{label:string;x:number;z:number;w:number;d:number}[]=[];
 for(let r=0;r<rows.length;r++){const row=rows[r];const weight=(label:string)=>label==="space"?5.3:["backspace","enter","shift"].includes(label)?1.8:["caps","tab","ctrl"].includes(label)?1.3:1;
  const units=row.reduce((sum,label)=>sum+weight(label),0),unit=5.40/units;let x=-2.70;
  for(const label of row){const width=unit*weight(label);keys.push({label,x:x+width/2,z:-1.27+r*.314,w:width-.068,d:r===0?.226:.260});x+=width}
 }
 const wells=keys.map(k=>rounded(k.w+.032,k.d+.028,.040,.008,4).translate(k.x,.182,k.z));
 const wellGeo=mergeGeometries(wells,false);for(const g of wells)g.dispose();
 if(!wellGeo)throw Error("Keyboard recess assembly failed");mesh(wellGeo,keyboardWell,0,0,0,deck).castShadow=false;
 const caps=keys.map(k=>rounded(k.w,k.d,.042,.025,4).translate(k.x,.185,k.z));
 const capGeo=mergeGeometries(caps,false);for(const g of caps)g.dispose();
 if(!capGeo)throw Error("Keyboard geometry could not be assembled");mesh(capGeo,keyMat,0,0,0,deck).castShadow=false;
 const labels=tex(art(3072,1100,c=>{c.fillStyle="#e1e4e5";c.textAlign="center";c.textBaseline="middle";for(const k of keys){
  if(k.label==="space")continue;const x=(k.x/5.60+.5)*3072,y=((k.z+.485)/1.95+.5)*1100;
  const shifted:Record<string,string>={"1":"!","2":"@","3":"#","4":"$","5":"%","6":"^","7":"&","8":"*","9":"(","0":")","-":"_","=":"+","[":"{","]":"}",";":":",",":"<",".":">","/":"?"};
  if(shifted[k.label]){c.font="26px Arial";c.fillText(shifted[k.label],x,y-22);c.font="35px Arial";c.fillText(k.label,x,y+17)}
  else{c.font=(k.label.length>2?"27":"39")+"px Arial";c.fillText(k.label,x,y)}
 }}));labels.anisotropy=renderer.capabilities.getMaxAnisotropy();
 const legends=top(deck,5.60,1.95,.211,mat({map:labels,transparent:true,depthWrite:false,roughness:.95}),0,-.485);legends.castShadow=false;
 // Precision milled touchpad seam, not a heavy black drawn outline.
 const touchFrame=mesh(rounded(2.33,1.03,.082,.007,8),keyboardWell,0,.182,1.15,deck);touchFrame.castShadow=false;
 const touch=mesh(rounded(2.30,1.00,.078,.008,8),touchMat,0,.184,1.15,deck);touch.castShadow=false;
 // Small machined speaker perforations and power key sit along the rear strip.
 const detailMap=tex(art(2048,112,c=>{c.fillStyle="#383e41";for(let y=20;y<90;y+=13)for(let x=25;x<1730;x+=14){c.beginPath();c.arc(x+(y%2?4:0),y,2.6,0,Math.PI*2);c.fill()}
 c.strokeStyle="#444b4e";c.lineWidth=4;c.beginPath();c.roundRect(1830,17,185,78,16);c.stroke();c.beginPath();c.arc(1922,57,17,-.9,4.03);c.stroke();c.beginPath();c.moveTo(1922,31);c.lineTo(1922,53);c.stroke()}));detailMap.anisotropy=renderer.capabilities.getMaxAnisotropy();
 const speaker=top(deck,5.42,.20,.1835,mat({map:detailMap,transparent:true,depthWrite:false,roughness:.9}),0,-1.67);speaker.castShadow=false;
 // Underside of the original lid becomes the screen as the hinge rotates.
 const bezel=top(display,5.89,3.68,.176,bezelMat);bezel.rotation.x=Math.PI/2;bezel.castShadow=false;
 const panel=top(display,5.72,3.2175,.172,glass,0,.075);panel.rotation.x=Math.PI/2;panel.castShadow=false;
 // Delicate inset black rubber gasket; exact 16:9 active display proportions.
 const gasket=tex(art(2048,1152,c=>{c.strokeStyle="rgba(5,6,7,.95)";c.lineWidth=2;c.strokeRect(1,1,2046,1150)}));
 const seal=top(display,5.735,3.233,.170,mat({map:gasket,transparent:true,depthWrite:false,roughness:.9}),0,.075);seal.rotation.x=Math.PI/2;seal.castShadow=false;
 // Center the webcam inside the upper bezel, clear of the active display.
 // All three concentric surfaces face inward and travel with the lid hinge.
 const webcamZ=1.762;
 const cameraRing=mesh(new T.CircleGeometry(.046,32),mat({color:"#202326",roughness:.72,metalness:.08,envMapIntensity:.12}),0,.172,webcamZ,display);
 const cameraSocket=mesh(new T.CircleGeometry(.035,32),mat({color:"#050608",roughness:.84,envMapIntensity:.05}),0,.170,webcamZ,display);
 const cameraLens=mesh(new T.CircleGeometry(.022,32),mat({color:"#17252c",roughness:.20,metalness:.15,clearcoat:.65,clearcoatRoughness:.19,envMapIntensity:.7}),0,.168,webcamZ,display);
 for(const part of [cameraRing,cameraSocket,cameraLens]){part.rotation.x=Math.PI/2;part.castShadow=false;part.receiveShadow=false}

 const hingeMat=mat({color:"#92989a",metalness:.83,roughness:.46});
 for(const x of [-1.98,1.98]){const hinge=mesh(new T.CylinderGeometry(.055,.055,.65,20),hingeMat,x,.155,-1.87,deck);hinge.rotation.z=Math.PI/2}
 // Dynamic assemblies must not be baked into the world-space static batches.
 for(const part of [lidPivot,deck])part.traverse((node:any)=>{node.userData.zmArticulated=true});

 // Trace the negative-letter logo silhouette from the overhead reference.
 // Only the silhouette is retained; the original photograph's reflections are not baked in.
 const logo=tex(art(512,512,c=>{c.save();c.scale(512/377,512/349);c.translate(-98,-60);c.fillStyle="#727777";c.beginPath();c.ellipse(286.5,234.5,188.5,174.5,0,0,Math.PI*2);c.fill();c.globalCompositeOperation="destination-out";
  c.fill(new Path2D("M224 59 L264 59 L232 169 L255 166 Q292 159 289 190 L255 316 L218 321 L249 203 L225 205 L187 320 L151 325 Z"));
  c.fill(new Path2D("M331 157 L399 149 Q429 147 425 172 L397 283 Q392 298 375 301 L329 306 L290 411 L254 412 Z M359 174 L329 284 L350 282 Q359 280 362 270 L391 170 Z"),"evenodd");
  c.restore()}));logo.anisotropy=renderer.capabilities.getMaxAnisotropy();
 const chin=top(display,.22,.22,.170,mat({map:logo,transparent:true,depthWrite:false,metalness:.60,roughness:.48}),0,-1.70);chin.rotation.x=Math.PI/2;chin.castShadow=false;
 const hp=top(lid,.76,.76,.309,mat({map:logo,transparent:true,depthWrite:false,metalness:.96,roughness:.21,envMapIntensity:1.45}),0,0);hp.castShadow=false;
 const stickerMat=mat({color:"#f4f1e9",roughness:.92,metalness:0,envMapIntensity:.3});
 const sticker=top(lid,1.68,.60,.3095,stickerMat,1.95,-1.37);sticker.castShadow=false;
 load("/desk-assets/penn-desktop.webp",t=>{stickerMat.map=t;stickerMat.needsUpdate=true});
 lidPivot.traverse((node:any)=>{node.userData.zmArticulated=true});
 const planner=group(3.32,.82,.065);contact(planner,3.65,4.75,.78);
 slab(planner,3.08,3.95,.083,.026,leather,.11);slab(planner,2.84,3.73,.31,.109,pages,.065);slab(planner,3.08,3.95,.105,.419,leather,.11);
 mesh(new T.BoxGeometry(.105,.39,3.80),leather,-1.465,.245,0,planner);
 const cover=tex(art(768,960,c=>{c.setLineDash([4.5,4.5]);c.strokeStyle="#10110f";c.lineWidth=4.2;c.beginPath();c.roundRect(15,15,738,930,23);c.stroke();c.strokeStyle="#b1aa9c";c.lineWidth=3.2;c.beginPath();c.roundRect(14,14,738,930,23);c.stroke()}));
 const stitch=top(planner,3.0,3.87,.526,mat({map:cover,transparent:true,depthWrite:false,roughness:.94}));stitch.castShadow=false;
 const strap=new T.Group();strap.position.set(1.01,.575,-.03);planner.add(strap);const strapMat=mat({color:"#4f4d47",roughness:.83,bumpMap:leatherGrain,bumpScale:.0024,clearcoat:.045,clearcoatRoughness:.69,envMapIntensity:1.04});
 // Local material coordinates separate the grain, folded edge and compressed keeper region.
 // This is leather relief on the existing strap, not added geometry.
 const strapAlbedo=tex(art(1024,320,c=>{const d=c.createImageData(1024,320);let seed=3129;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};for(let y=0;y<320;y++)for(let x=0;x<1024;x++){
  const u=x/1023,v=y/319,edge=Math.min(v,1-v),fold=Math.exp(-Math.pow((u-.80)/.08,2)),crease=Math.exp(-Math.pow((u-.63)/.025,2));
  const value=66+7*Math.exp(-Math.pow((edge-.045)/.027,2))-11*Math.exp(-edge/.018)-8*fold-3*crease+(rand()-.5)*7;
  const i=(y*1024+x)*4;d.data[i]=value+2;d.data[i+1]=value;d.data[i+2]=value-3;d.data[i+3]=255
 }c.putImageData(d,0,0)}));strapAlbedo.anisotropy=renderer.capabilities.getMaxAnisotropy();strapMat.map=strapAlbedo;strapMat.color.set("#ffffff");
 // A contact occlusion mask hugs the strap and keeper, with a short soft edge.
 const strapAO=tex(art(512,240,c=>{const d=c.createImageData(512,240);for(let y=0;y<240;y++)for(let x=0;x<512;x++){const X=(x/511-.5)*1.72,Z=(y/239-.5)*.76;
 const ox=Math.abs(X)-.70,oz=Math.abs(Z)-.23,dist=Math.hypot(Math.max(0,ox),Math.max(0,oz))+Math.min(0,Math.max(ox,oz));
 const keeper=Math.exp(-Math.pow((X-.27)/.115,2)-Math.pow(Z/.28,2));const a=.48*Math.exp(-Math.max(0,dist)/.037)+.19*keeper;const i=(y*512+x)*4;d.data[i]=12;d.data[i+1]=12;d.data[i+2]=10;d.data[i+3]=Math.min(185,Math.round(a*255))
 }c.putImageData(d,0,0)}));
 const strapContact=top(planner,1.72,.76,.5265,mat({map:strapAO,transparent:true,depthWrite:false,roughness:1,envMapIntensity:0}),1.01,-.03);strapContact.castShadow=false;strapContact.receiveShadow=false;
 slab(strap,1.48,.49,.075,0,strapMat,.23);
 const strapStitches=tex(art(512,192,c=>{c.setLineDash([5,4]);c.strokeStyle="#181813";c.lineWidth=4.8;c.beginPath();c.roundRect(13,13,486,166,80);c.stroke();c.strokeStyle="#b1a797";c.lineWidth=2.8;c.beginPath();c.roundRect(12,12,486,166,80);c.stroke()}));top(strap,1.43,.445,.076,mat({map:strapStitches,transparent:true,depthWrite:false,roughness:1})).castShadow=false;
 // The loop has two legs and a raised bridge, rather than a solid black rectangle.
 const keeperMaterial=mat({color:"#41413e",roughness:.82,clearcoat:.045,clearcoatRoughness:.72,envMapIntensity:1.12});
 for(const z of [-.278,.278])mesh(new T.BoxGeometry(.17,.13,.085),keeperMaterial,1.28,.60,z,planner);
 mesh(rounded(.17,.64,.045,.065),keeperMaterial,1.28,.685,0,planner);
 const deli=tex(art(256,96,c=>{c.fillStyle="#b9bab1";c.fillRect(0,0,256,96);c.fillStyle="#30332e";c.font="bold 60px Arial";c.textAlign="center";c.textBaseline="middle";c.fillText("deli",128,48)}));
 mesh(rounded(.51,.19,.045,.025),metalEdge,1.04,.526,1.59,planner);
 top(planner,.48,.165,.552,mat({map:deli,metalness:.30,roughness:.46}),1.04,1.59).castShadow=false;

 const paper=group(-.88,2.31,.12);
 await prepareSlice();
 const paperCanvas=document.createElement("canvas");paperCanvas.width=1536;paperCanvas.height=1080;const pc=paperCanvas.getContext("2d")!;noise(pc,1536,1080,[228,216,194],15,false);
 const paperPulp=art(384,270,c=>noise(c,384,270,[128,128,128],43,false));paperPulp.colorSpace=T.NoColorSpace;
 const pulp=paperPulp.image;pc.save();pc.globalCompositeOperation="soft-light";pc.globalAlpha=.40;pc.imageSmoothingEnabled=true;pc.drawImage(pulp,0,0,1536,1080);pc.restore();paperPulp.dispose();
 // Delit sample from the unmarked reference paper. Quilting uses independent orientations
 // and a feathered overlap, preserving fine photographic fibres with no visible repeat.
 try{
  const sample=await imageAsset("/desk-assets/paper-fiber.webp");
  const quilt=document.createElement("canvas");quilt.width=1536;quilt.height=1080;const qc=quilt.getContext("2d")!;
  qc.fillStyle="#808080";qc.fillRect(0,0,1536,1080);
  let state=17281;const r=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
  const tile=document.createElement("canvas");tile.width=160;tile.height=128;const tc=tile.getContext("2d")!;
  for(let y=-32;y<1120;y+=96)for(let x=-32;x<1580;x+=128){
   tc.clearRect(0,0,160,128);tc.save();tc.translate(80,64);tc.scale(r()<.5?-1:1,r()<.5?-1:1);
   tc.drawImage(sample,Math.floor(r()*(sample.width-160)),Math.floor(r()*(sample.height-128)),160,128,-80,-64,160,128);tc.restore();
   tc.globalCompositeOperation="destination-in";const gx=tc.createLinearGradient(0,0,160,0);gx.addColorStop(0,"transparent");gx.addColorStop(.20,"#fff");gx.addColorStop(.8,"#fff");gx.addColorStop(1,"transparent");tc.fillStyle=gx;tc.fillRect(0,0,160,128);
   const gy=tc.createLinearGradient(0,0,0,128);gy.addColorStop(0,"transparent");gy.addColorStop(.25,"#fff");gy.addColorStop(.75,"#fff");gy.addColorStop(1,"transparent");tc.fillStyle=gy;tc.fillRect(0,0,160,128);tc.globalCompositeOperation="source-over";
   qc.drawImage(tile,x,y)
  }
  pc.save();pc.globalCompositeOperation="soft-light";pc.globalAlpha=.86;pc.drawImage(quilt,0,0);pc.restore()
 }catch{/* The non-repeating procedural fibres remain as a resilient fallback. */}
 // Fine paper fibres and slight material-scale tonal variation; no painted lighting.
 let fibreSeed=72931;const fr=()=>{fibreSeed=(Math.imul(fibreSeed,1664525)+1013904223)>>>0;return fibreSeed/4294967296};for(let i=0;i<24000;i++){const x=fr()*1536,y=fr()*1080;pc.strokeStyle=i%2?"rgba(87,71,49,.070)":"rgba(255,250,234,.15)";pc.lineWidth=.6+fr()*.65;pc.beginPath();pc.moveTo(x,y);pc.lineTo(x+1.4+fr()*4,y+(fr()-.5)*4);pc.stroke()}
 const blank=document.createElement("canvas");blank.width=1536;blank.height=1080;blank.getContext("2d")!.drawImage(paperCanvas,0,0);const blankTex=tex(new T.CanvasTexture(blank));blankTex.colorSpace=T.SRGBColorSpace;blankTex.anisotropy=renderer.capabilities.getMaxAnisotropy();blankTex.minFilter=T.LinearMipmapLinearFilter;
 const paperTex=tex(new T.CanvasTexture(paperCanvas));paperTex.colorSpace=T.SRGBColorSpace;paperTex.anisotropy=renderer.capabilities.getMaxAnisotropy();paperTex.minFilter=T.LinearMipmapLinearFilter;
 const pgeo=new T.PlaneGeometry(4.58,3.28,64,46);pgeo.rotateX(-Math.PI/2);const pos=pgeo.attributes.position;for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i);pos.setY(i,.008+.26*Math.pow(Math.max(0,(x-.35)/1.94),2.2)*Math.pow(Math.max(0,(z+.35)/1.99),1.85))}pgeo.computeVertexNormals();
 // No repeating bump lattice on the sheet: fine random albedo fibres remain.
 const paperRelief=tex(art(1536,1080,c=>{c.drawImage(blank,0,0)}));paperRelief.colorSpace=T.NoColorSpace;paperRelief.anisotropy=renderer.capabilities.getMaxAnisotropy();
 const paperMesh=mesh(pgeo,mat({map:paperTex,bumpMap:paperRelief,bumpScale:.00055,roughness:.96,envMapIntensity:.18,side:T.DoubleSide}),0,.009,0,paper);
 // Contact occlusion under the existing curved sheet; radius grows only under the lifted corner.
 const paperAO=tex(art(768,552,c=>{const im=c.createImageData(768,552);for(let y=0;y<552;y++)for(let x=0;x<768;x++){
  const X=(x/767-.5)*4.95,Z=(y/551-.5)*3.56;
  const ox=Math.abs(X)-2.29,oz=Math.abs(Z)-1.64,dist=Math.hypot(Math.max(0,ox),Math.max(0,oz))+Math.min(0,Math.max(ox,oz));
  const lifted=Math.pow(Math.max(0,Math.min(1,(X-.35)/1.94)),2.2)*Math.pow(Math.max(0,Math.min(1,(Z+.35)/1.99)),1.85);
  const a=.38*Math.exp(-Math.max(0,dist)/(.019+.075*lifted))*(1-.42*lifted);const i=(y*768+x)*4;im.data[i]=27;im.data[i+1]=22;im.data[i+2]=17;im.data[i+3]=Math.round(a*255)
 }c.putImageData(im,0,0)}));const ao=top(paper,4.95,3.56,.001,mat({map:paperAO,transparent:true,depthWrite:false,roughness:1,envMapIntensity:0}));ao.castShadow=false;ao.receiveShadow=false;

 let inkReady=false;const signature=new Image();pending.push(new Promise<void>(resolve=>{const timer=setTimeout(()=>{signature.onload=null;resolve()},5000);signature.onload=()=>{clearTimeout(timer);if(!disposed){const inkCanvas=document.createElement("canvas");inkCanvas.width=1536;inkCanvas.height=1080;const ic=inkCanvas.getContext("2d")!;ic.drawImage(signature,154,300,1228,411);
 const pixels=ic.getImageData(0,0,1536,1080);let seed=9481;for(let i=0;i<pixels.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const n=seed/4294967296;pixels.data[i]=25+n*8;pixels.data[i+1]=22+n*7;pixels.data[i+2]=17+n*6;pixels.data[i+3]=Math.round(pixels.data[i+3]*(.975+n*.025))}ic.putImageData(pixels,0,0);pc.drawImage(inkCanvas,0,0);paperTex.needsUpdate=true;inkReady=true}resolve()};signature.onerror=()=>{clearTimeout(timer);resolve()};signature.src="/brand/signature.svg"}));
 // Black Berol broad marker, not the previous ballpoint.
 const marker=group(-2.92,4.28,-1.28);contact(marker,.44,3.6,.84,.03,.03);
 const rod=(r1:number,r2:number,len:number,z:number,m:any)=>{const o=mesh(new T.CylinderGeometry(r1,r2,len,48),m,0,.109,z,marker);o.rotation.x=Math.PI/2;return o};
 await prepareSlice();
 const markerMat=mat({color:"#111312",roughness:.25,clearcoat:.58,clearcoatRoughness:.18,envMapIntensity:1.38});const label=tex(art(512,1024,c=>{c.fillStyle="#151716";c.fillRect(0,0,512,1024);c.save();c.translate(265,512);c.rotate(-Math.PI/2);c.textAlign="center";c.fillStyle="#c9c9c4";c.font="bold 65px Arial";c.fillText("Berol",0,-8);c.font="34px Arial";c.fillText("Colour Broad",0,38);c.restore()}));
 rod(.10,.10,2.22,0,mat({map:label,roughness:.25,clearcoat:.55,clearcoatRoughness:.19,envMapIntensity:1.38}));rod(.105,.105,.25,1.23,markerMat);rod(.10,.065,.22,-1.20,markerMat);rod(.055,.025,.16,-1.39,dark);
 // Three books, separate volumes, no duplicate yellow project card.
 const stack=group(2.25,-2.58,-.03);contact(stack,3.5,2.6,.77);
 const books=[{title:"The Psychology of Money",author:"Morgan Housel",w:2.8,d:1.91,h:.35,color:"#e1d9c6",ink:"#314a3d",id:"housel"},{title:"Origin",author:"Dan Brown",w:2.7,d:1.82,h:.49,color:"#35332e",ink:"#ece3cf",id:"brown"},{title:"Escape from Freedom",author:"Erich Fromm",w:2.62,d:1.77,h:.36,color:"#ded5c3",ink:"#302d27",id:"fromm"}];let y=.015;
 for(const b of books){const g=new T.Group();g.position.y=y;stack.add(g);const binding=mat({color:b.color,roughness:.8});slab(g,b.w,b.d,.045,0,binding,.025);slab(g,b.w-.09,b.d-.08,b.h-.075,.05,pages,.025);slab(g,b.w,b.d,.045,b.h,binding,.025);
 const spine=tex(art(1024,160,c=>{c.fillStyle=b.color;c.fillRect(0,0,1024,160);c.fillStyle=b.ink;c.font="58px Georgia";c.fillText(b.title,36,97);c.font="27px Georgia";c.textAlign="right";c.fillText(b.author,990,144)}));mesh(new T.PlaneGeometry(b.w-.02,b.h),mat({map:spine,roughness:.85}),0,b.h/2+.03,b.d/2+.025,g);
 const front=mat({color:b.color,roughness:.85});const topArt=top(g,b.w-.05,b.d-.05,b.h+.07,front);topArt.rotation.z=Math.PI/2;topArt.scale.set(b.d/b.w,b.w/b.d,1);
 load("/api/desk-cover/"+b.id,t=>{front.map=t;front.color.set("#ffffff");front.needsUpdate=true});y+=b.h+.085}
 const bookmark=mesh(new T.PlaneGeometry(.39,.68),mat({color:"#a99975",roughness:1,side:T.DoubleSide}),.97,y-.13,1.08,stack);bookmark.rotation.x=-Math.PI/2;bookmark.rotation.z=.13;
 await Promise.all(pending);
 if(leatherPhoto){
  const source=leatherPhoto.image;
  const coverMaps=leatherMaps(source,1.65,4.8,65);
  Object.assign(leather,coverMaps,{roughness:.93,bumpScale:.0058});leather.color.set("#ffffff");leather.needsUpdate=true;
  const strapMaps=leatherMaps(source,1,1,73,true);
  Object.assign(strapMat,strapMaps,{bumpScale:.0045});strapMat.color.set("#ffffff");strapMat.needsUpdate=true;
  const keeperMaps=leatherMaps(source,.25,.7,64);
  Object.assign(keeperMaterial,keeperMaps,{bumpScale:.0036});keeperMaterial.color.set("#ffffff");keeperMaterial.needsUpdate=true
 }
 // Static desk geometry, lighting and exact shadow map stay unchanged.
 scene.updateMatrixWorld(true);
 // Batch only opaque meshes with identical material, shadow flags and vertex attributes.
 // The vertex data, world positions, UVs, normals and shadow resolution are unchanged.
 const batches=new Map<string,any[]>();
 scene.traverse((node:any)=>{if(!node.isMesh||node.userData.zmArticulated||node===paperMesh||Array.isArray(node.material)||node.material.transparent)return;
  const key=[node.material.uuid,node.castShadow,node.receiveShadow,node.renderOrder,Object.keys(node.geometry.attributes).sort().join(",")].join(":");
  const list=batches.get(key)||[];list.push(node);batches.set(key,list)});
 for(const list of batches.values()){if(list.length<2)continue;const copies=list.map(node=>{const geo=node.geometry.index?node.geometry.toNonIndexed():node.geometry.clone();return geo.applyMatrix4(node.matrixWorld)});
  const merged=mergeGeometries(copies,false);for(const g of copies)g.dispose();if(!merged)continue;
  const first=list[0],batch=new T.Mesh(merged,first.material);batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;batch.renderOrder=first.renderOrder;scene.add(batch);geometries.push(merged);for(const node of list)node.removeFromParent()
 }
 scene.updateMatrixWorld(true);scene.traverse((node:any)=>{node.matrixAutoUpdate=false;node.matrixWorldAutoUpdate=false});
 // The articulated branch is updated explicitly, while every other mesh stays static.
 lidPivot.matrixAutoUpdate=true;lidPivot.matrixWorldAutoUpdate=true;lidPivot.traverse((node:any)=>{node.matrixWorldAutoUpdate=true});
 scene.matrixWorldAutoUpdate=false;
 // Upload full-resolution textures and compile the actual shaders before first use.
 for(const texture of textures){renderer.initTexture(texture);await prepareSlice()}
 const warmPose=deskTransitionPose(.65,1.6);camera.position.set(...warmPose.eye);camera.up.set(...warmPose.up);camera.lookAt(...warmPose.target);camera.aspect=1.6;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
 await renderer.compileAsync(scene,camera);
 // Interior shaders are compiled with all parts present, then hidden in the original closed shot.
 deck.visible=false;display.visible=false;
 renderer.shadowMap.needsUpdate=true;
 // One in-flight frame maximum; sample the newest native-scroll coordinate.
 const gl=renderer.getContext() as WebGL2RenderingContext;
 let fence:WebGLSync|null=null;
 const releaseFence=()=>{if(fence){gl.deleteSync(fence);fence=null}};
 function gpuAvailable(){if(!fence)return true;const status=gl.clientWaitSync(fence,0,0);if(status===gl.TIMEOUT_EXPIRED)return false;releaseFence();return true}
 let lastW=0,lastH=0,lastLow=false;
 function projectInk(){camera.updateMatrixWorld(true);return INK_ANCHORS.map(([x,y])=>{const px=(154+(x-100)/478*1228)/1536,pz=(300+(y-28)/160*411)/1080;const lx=(px-.5)*4.58,lz=(pz-.5)*3.28;const ly=.017+.26*Math.pow(Math.max(0,(lx-.35)/1.94),2.2)*Math.pow(Math.max(0,(lz+.35)/1.99),1.85);const v=paper.localToWorld(new T.Vector3(lx,ly,lz)).project(camera);return {x:(v.x+1)*.5*lastW,y:(1-v.y)*.5*lastH}})}
 let lidAngle=0;
 function articulate(p:number){const next=laptopLidAngle(p);if(Math.abs(next-lidAngle)<1e-7)return;lidAngle=next;lidPivot.rotation.x=next;lidPivot.updateMatrixWorld(true);deck.visible=display.visible=Math.abs(next)>.055;renderer.shadowMap.needsUpdate=true;canvas.dataset.lidAngle=String(Math.round(-next*180/Math.PI*100)/100)}
 canvas.dataset.lidAngle="0";
 const clamp01=(n:number)=>Math.max(0,Math.min(1,n));
 const easeScreen=(n:number)=>{const t=clamp01(n);return t*t*(3-2*t)};
 function updateScreen(){
  const degrees=-lidAngle*180/Math.PI;
  if(degrees<14){wakeStarted=null;screenPower.value=0;screenReveal.value=0;
   if(wakeTimer!==null){clearTimeout(wakeTimer);wakeTimer=null}canvas.dataset.screenState="off";return}
  if(wakeStarted===null)wakeStarted=performance.now();
  const elapsed=(performance.now()-wakeStarted)/1800;
  const reveal=matchMedia("(prefers-reduced-motion: reduce)").matches?1:clamp01(elapsed);
  screenPower.value=easeScreen((degrees-14)/23);
  screenReveal.value=reveal;
  canvas.dataset.screenState=reveal>=1?"ready":"waking";
  if(reveal<1&&wakeTimer===null){wakeTimer=setTimeout(()=>{wakeTimer=null;if(!disposed&&!document.hidden)refresh()},33)}
  else if(reveal>=1&&wakeTimer!==null){clearTimeout(wakeTimer);wakeTimer=null}
 }
 function paint(p:number,w:number,h:number,low:boolean,journey?:{ink:boolean}){
  if(w!==lastW||h!==lastH||low!==lastLow){renderer.setPixelRatio(Math.min(devicePixelRatio||1,low?1:1.5,1800/Math.max(w,h)));renderer.setSize(w,h,false);lastW=w;lastH=h;lastLow=low}
  articulate(journey?p:0);updateScreen();
  const pose=journey?(p>1?deskLaptopPose(p,w/h):deskTransitionPose(p,w/h)):{...deskWorldPose(p,w/h),up:[0,1,0] as [number,number,number]};paperMesh.material.map=journey&&!journey.ink?blankTex:paperTex;
  camera.aspect=w/h;camera.fov=pose.fov;camera.position.set(...pose.eye);camera.up.set(...pose.up);camera.lookAt(...pose.target);camera.updateProjectionMatrix();renderer.render(scene,camera)
 }
 async function capture(target:HTMLCanvasElement){target.width=canvas.width;target.height=canvas.height;const ctx=target.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("Macro surface unavailable");
  // Snapshot immediately after render; asynchronous bitmap creation avoids synchronous
  // GPU readback on the main thread whenever the browser supports it.
  if(typeof createImageBitmap==="function"){const bitmap=await createImageBitmap(canvas);ctx.drawImage(bitmap,0,0);bitmap.close()}else ctx.drawImage(canvas,0,0);return ctx
 }
 function rgb(a:Uint8ClampedArray,i=0){return "rgb("+a[i]+","+a[i+1]+","+a[i+2]+")"}
 async function prepareMacro(w:number,h:number,low:boolean,blank:HTMLCanvasElement,signed:HTMLCanvasElement){
  // Both stills come from the same full-resolution 3D camera, light and geometry.
  // Prepare once, before the visible handoff. No readback or render at the cut.
  while(!disposed&&!gpuAvailable())await prepareSlice();if(disposed)throw Error("Desk disposed");
  await prepareSlice();if(disposed)throw Error("Desk disposed");paint(.35,w,h,low,{ink:false});const anchors=projectInk();const blankCtx=await capture(blank);
  const paperColor=rgb(blankCtx.getImageData(Math.floor(blank.width/2),Math.floor(blank.height/2),1,1).data);
  await prepareSlice();if(disposed)throw Error("Desk disposed");paint(.35,w,h,low,{ink:true});const signedCtx=await capture(signed);
  const x=Math.max(0,Math.min(signed.width-24,Math.round(anchors[1].x*signed.width/w)-12)),y=Math.max(0,Math.min(signed.height-24,Math.round(anchors[1].y*signed.height/h)-12));
  const pixels=signedCtx.getImageData(x,y,24,24).data;let darkest=0,best=Infinity;for(let i=0;i<pixels.length;i+=4){const l=pixels[i]*.2126+pixels[i+1]*.7152+pixels[i+2]*.0722;if(l<best){best=l;darkest=i}}
  const inkColor=best<105?rgb(pixels,darkest):"#211c17";
  return {anchors,paperColor,inkColor}
 }
 return {inkReady,projectInk,prepareMacro,draw(p,w,h,low,journey){if(disposed||!gpuAvailable())return false;paint(p,w,h,low,journey);if(typeof gl.fenceSync==="function"){fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()}return true},dispose(){disposed=true;if(wakeTimer!==null)clearTimeout(wakeTimer);releaseFence();signature.onload=null;for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();environment.dispose();renderer.dispose();renderer.forceContextLoss()}};
}
