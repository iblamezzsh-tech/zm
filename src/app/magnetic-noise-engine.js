/**
 * Original Demo 4: Stefan Kaltenegger for Codrops (2019).
 * Source: https://github.com/skaltenegger/customcursor/blob/master/website/src/js/demo4.js
 * Upstream source blob: ecb2b786729438abd53f95ad04d39ee6105a74ba
 * Original copyright: Copyright 2019, Codrops. MIT notice in demo4.js;
 * repository resource-use terms allow integration into personal/commercial sites.
 * https://github.com/skaltenegger/customcursor#license
 * Changes: ZM color, isolated PaperScope, delegated global hover targets,
 * React lifecycle, viewport resize, accessibility and native cursor fallback.
 */
const paper = window.paper;
const SimplexNoise = window.SimplexNoise;
import {gsap} from "gsap";
const Util={lerp:(a,b,n)=>(1-n)*a+n*b,map:(v,imin,imax,omin,omax)=>(v-imin)*(omax-omin)/(imax-imin)+omin};
const NATIVE='input:not([type]),input[type=text],input[type=email],input[type=search],input[type=password],input[type=url],input[type=tel],input[type=number],input[type=range],textarea,[contenteditable]:not([contenteditable=false]),button:disabled,input:disabled,[aria-disabled=true],iframe,dialog[open]';
const ACTION='a[href],button:not(:disabled),summary,[role=button]:not([aria-disabled=true]),select,label[for],input[type=checkbox],input[type=radio]';
// Fit the original eight-point path around a real button, retaining its
// Simplex Noise samples. Tangent handles trace a rounded rectangle rather
// than a stretched ellipse (which would cut across the button corners).
export function buttonContour(width,height,radius,padding=8){
 const x=Math.max(15,width/2+padding),y=Math.max(15,height/2+padding);
 const r=Math.max(3,Math.min(radius+padding,x-.01,y-.01)),k=r*.5522847498;
 const a=(2*x-2*r)/3,b=(2*y-2*r)/3;
 return [
  [-x+r,-y,-k,0,a,0],[x-r,-y,-a,0,k,0],
  [x,-y+r,0,-k,0,b],[x,y-r,0,-b,0,k],
  [x-r,y,k,0,-a,0],[-x+r,y,a,0,-k,0],
  [-x,y-r,0,k,0,-b],[-x,-y+r,0,b,0,-k]
 ];
}
function contourOrder(rest){
 const sample=buttonContour(32,32,8,0);
 let best=-Infinity,order=[];
 for(const dir of [1,-1])for(let start=0;start<8;start++){
  const indices=rest.map((_,i)=>(start+dir*i+16)%8);
  let score=0;for(let i=0;i<8;i++){const p=rest[i],q=sample[indices[i]];score+=(p[0]*q[0]+p[1]*q[1])/(Math.hypot(p[0],p[1])*Math.hypot(q[0],q[1]))}
  if(score>best){best=score;order=indices.map(index=>({index,reverse:dir===-1}))}
 }
 return order;
}
function isButtonSurface(node){
 if(!node)return false;
 if(node.matches('button,[role="button"],summary,.minimal-connect,.minimal-menu-trigger,.minimal-identity,input[type=checkbox],input[type=radio],select'))return true;
 const style=getComputedStyle(node);
 return parseFloat(style.borderTopWidth)>0||parseFloat(style.borderTopLeftRadius)>0||style.display==="inline-flex"||style.display==="flex";
}

class MagneticNoise {
 constructor(canvas,inner){
  this.canvas=canvas;this.innerCursor=inner;this.scope=new paper.PaperScope();
  this.clientX=this.clientY=-100;this.lastX=this.lastY=0;
  this.stuckX=this.stuckY=0;this.outerCursorSpeed=1;this.isStuck=false;this.fillOuterCursor=false;this.showCursor=false;
  this.media=matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)");
  this.ac=new AbortController();this.initCanvas();this.scope.view.pause();this.bind();
 }
  initCanvas() {
    const paper = this.scope;
    const canvas = this.canvas;
    const shapeBounds = {
      width: 75,
      height: 75
    };
    paper.setup(canvas);

    const strokeColor = "rgba(174, 137, 51, 0.5)";
    const strokeWidth = 1;
    const segments = 8;
    const radius = 15;
    const noiseScale = 150; // speed
    const noiseRange = 4; // range of distortion
    let isNoisy = false;

    const polygon = new paper.Path.RegularPolygon(
      new paper.Point(0, 0),
      segments,
      radius
    );
    polygon.strokeColor = strokeColor;
    polygon.strokeWidth = strokeWidth;
    polygon.smooth();

    this.group = new paper.Group([polygon]);
    this.group.applyMatrix = false;

    const noiseObjects = polygon.segments.map(() => new SimplexNoise());
    let bigCoordinates = [];
    // The original polygon remains the sole animation source. The fitted
    // outline is a second Paper.js path, projected from its actual motion.
    const readSegment=s=>[s.point.x,s.point.y,s.handleIn.x,s.handleIn.y,s.handleOut.x,s.handleOut.y];
    const writeSegment=(segment,v)=>{segment.point.set(v[0],v[1]);segment.handleIn.set(v[2],v[3]);segment.handleOut.set(v[4],v[5])};
    const rest=polygon.segments.map(readSegment),restWidth=polygon.bounds.width;
    const order=contourOrder(rest);
    const fitted=polygon.clone();fitted.remove();
    const fittedGroup=new paper.Group([fitted]);fittedGroup.applyMatrix=false;fittedGroup.visible=false;
    let canonicalBase=null,lastContour=null,lastBox=null;
    const magnitude=(v,j)=>Math.hypot(v[j],v[j+1]);
    function projectButton(event){
      const target=this.buttonTarget?.isConnected?this.buttonTarget:null;
      const box=target?.getBoundingClientRect();
      if(box&&box.width>0&&box.height>0){
        const r=parseFloat(getComputedStyle(target).borderTopLeftRadius)||0;
        lastContour=buttonContour(box.width,box.height,r);lastBox=box;
      }
      if(!lastContour||!lastBox){polygon.visible=true;fittedGroup.visible=false;return}
      const base=canonicalBase||polygon.segments.map(readSegment);
      const diameter=canonicalBase?shapeBounds.width:Math.max(restWidth,Math.min(shapeBounds.width,polygon.bounds.width));
      const progress=Math.max(0,Math.min(1,(diameter-restWidth)/(shapeBounds.width-restWidth)));
      if(!box&&progress<=.001){lastContour=null;lastBox=null;polygon.visible=true;fittedGroup.visible=false;return}
      polygon.visible=false;fittedGroup.visible=true;
      // Same actual original noise trajectory, projected into the real
      // button dimensions. The 8px gap stays clear: max point offset is
      // 7px even on a very wide button. Scale tangent deltas with their
      // corresponding edge length to keep the long sides alive.
      const pointGain=Math.min(1.75,Math.max(1,(Math.max(lastBox.width,lastBox.height)+16)/shapeBounds.width));
      fitted.segments.forEach((segment,i)=>{
        const {index,reverse}=order[i],q=lastContour[index];
        const target=[q[0],q[1],reverse?q[4]:q[2],reverse?q[5]:q[3],reverse?q[2]:q[4],reverse?q[3]:q[5]];
        const current=readSegment(polygon.segments[i]);
        const geometry=rest[i].map((n,j)=>Util.lerp(n,target[j],progress));
        if(canonicalBase){
          const d=current.map((n,j)=>n-base[i][j]);
          const inGain=Math.min(3.2,Math.max(pointGain,magnitude(target,2)/Math.max(1,magnitude(base[i],2))));
          const outGain=Math.min(3.2,Math.max(pointGain,magnitude(target,4)/Math.max(1,magnitude(base[i],4))));
          const gains=[pointGain,pointGain,inGain,inGain,outGain,outGain];
          writeSegment(segment,geometry.map((n,j)=>n+d[j]*gains[j]));
        }else writeSegment(segment,geometry);
      });
      // Use the original group translation, without a second easing.
      fittedGroup.matrix.tx=this.lastX;fittedGroup.matrix.ty=this.lastY;
      fitted.strokeColor=strokeColor;fitted.fillColor="transparent";
    }

    paper.view.onFrame = event => {
      const control=this.buttonTarget?.isConnected?this.buttonTarget:null;
      const box=control?.getBoundingClientRect();
      if(box){this.stuckX=box.left+box.width/2;this.stuckY=box.top+box.height/2}
      if (!this.isStuck) {
        // move circle around normally
        this.lastX = Util.lerp(this.lastX, this.clientX, this.outerCursorSpeed);
        this.lastY = Util.lerp(this.lastY, this.clientY, this.outerCursorSpeed);
        this.group.position = new paper.Point(this.lastX, this.lastY);
      } else if (this.isStuck) {
        // fixed position on a nav item
        this.lastX = Util.lerp(this.lastX, this.stuckX, this.outerCursorSpeed);
        this.lastY = Util.lerp(this.lastY, this.stuckY, this.outerCursorSpeed);
        this.group.position = new paper.Point(this.lastX, this.lastY);
      }

      if (this.isStuck && polygon.bounds.width < shapeBounds.width) {
        // scale up the shape
        polygon.scale(1.08);
      } else if (!this.isStuck && polygon.bounds.width > 30) {
        // remove noise
        if (isNoisy) {
          polygon.segments.forEach((segment, i) => {
            segment.point.set(bigCoordinates[i][0], bigCoordinates[i][1]);
          });
          isNoisy = false;
          bigCoordinates = [];
          canonicalBase=null;
        }

        // scale down the shape
        const scaleDown = 0.92;
        polygon.scale(scaleDown);
      }

      // while stuck and when big, do perlin noise
      if (this.isStuck && polygon.bounds.width >= shapeBounds.width) {
        isNoisy = true;

        // first get coordinates of large circle
        if (bigCoordinates.length === 0) {
          canonicalBase=polygon.segments.map(readSegment);
          polygon.segments.forEach((segment, i) => {
            bigCoordinates[i] = [segment.point.x, segment.point.y];
          });
        }

        // calculate noise value for each point at that frame
        polygon.segments.forEach((segment, i) => {
          const noiseX = noiseObjects[i].noise2D(event.count / noiseScale, 0);
          const noiseY = noiseObjects[i].noise2D(event.count / noiseScale, 1);

          const distortionX = Util.map(noiseX, -1, 1, -noiseRange, noiseRange);
          const distortionY = Util.map(noiseY, -1, 1, -noiseRange, noiseRange);

          const newX = bigCoordinates[i][0] + distortionX;
          const newY = bigCoordinates[i][1] + distortionY;

          segment.point.set(newX, newY);
        });
      }

      // hover state for main nav items
      if (this.fillOuterCursor && polygon.fillColor !== strokeColor) {
        polygon.fillColor = strokeColor;
        polygon.strokeColor = "transparent";
      } else if (!this.fillOuterCursor && polygon.fillColor !== "transparent") {
        polygon.strokeColor = "rgba(174, 137, 51, 0.5)";
        polygon.fillColor = "transparent";
      }

      polygon.smooth();
      projectButton.call(this,event);
    };
  }

 bind(){
  const opts={signal:this.ac.signal,capture:true,passive:true};
  const move=e=>{if(e.pointerType!=="mouse"||!this.media.matches||document.hidden){this.hide();return}this.clientX=e.clientX;this.clientY=e.clientY;this.update(e.target instanceof Element?e.target:null)};
  const recheck=()=>{if(this.showCursor)this.update(document.elementFromPoint(this.clientX,this.clientY))};
  window.addEventListener("pointermove",move,opts);
  window.addEventListener("pointerout",e=>{if(e.relatedTarget===null)this.hide()},opts);
  window.addEventListener("pointercancel",()=>this.hide(),opts);
  window.addEventListener("blur",()=>this.hide(),opts);
  window.addEventListener("contextmenu",()=>this.hide(),opts);
  window.addEventListener("scroll",recheck,opts);
  window.addEventListener("resize",()=>{this.scope.view.viewSize=new this.scope.Size(innerWidth,innerHeight);recheck()},opts);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)this.hide()},opts);
  this.media.addEventListener("change",()=>this.hide(),{signal:this.ac.signal});
  this.observer=new MutationObserver(recheck);
  this.observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:["open"]});
 }
 update(node){
  if(!node||node.closest(NATIVE)||document.querySelector("dialog[open]")||this.clientX<0||this.clientY<0||this.clientX>=innerWidth||this.clientY>=innerHeight){this.hide();return}
  const action=node.closest(ACTION);
  // Original magnetic noisy-circle behavior for links and buttons throughout
  // the site, with the original fast filled-hover state on external/utility links.
  this.buttonTarget=isButtonSurface(action)?action:null;
  const filled=!this.buttonTarget&&!!action?.matches('a[href^="http://"],a[href^="https://"],a[href^="mailto:"]');
  this.isStuck=!!action&&!filled;
  if(this.isStuck){const b=action.getBoundingClientRect();this.stuckX=Math.round(b.left+b.width/2);this.stuckY=Math.round(b.top+b.height/2)}
  if(filled!==this.fillOuterCursor){
   this.outerCursorSpeed=filled?.8:.2;
   this.fillOuterCursor=filled;
   gsap.to(this.innerCursor, 0.2, { opacity: filled ? 0 : 1 });
  }
  gsap.set(this.innerCursor,{x:this.clientX,y:this.clientY});
  if(!this.showCursor){this.lastX=this.clientX;this.lastY=this.clientY;this.group.position=new this.scope.Point(this.lastX,this.lastY);this.outerCursorSpeed=1;clearTimeout(this.unveilTimer);this.unveilTimer=setTimeout(()=>{this.outerCursorSpeed=this.fillOuterCursor?.8:.2},100);this.showCursor=true;document.documentElement.dataset.zmNoise="active";this.scope.view.play()}
 }
 hide(){
  if(!this.showCursor)return;
  clearTimeout(this.unveilTimer);this.buttonTarget=null;this.showCursor=false;this.isStuck=false;this.fillOuterCursor=false;this.outerCursorSpeed=1;
  delete document.documentElement.dataset.zmNoise;gsap.killTweensOf(this.innerCursor);gsap.set(this.innerCursor,{opacity:1});
  this.scope.view.pause();
 }
 dispose(){this.hide();this.ac.abort();this.observer?.disconnect();this.scope.view.onFrame=null;this.scope.project.remove();this.scope.remove()}
}
export function attachMagneticNoise(canvas,inner){const cursor=new MagneticNoise(canvas,inner);return ()=>cursor.dispose()}
