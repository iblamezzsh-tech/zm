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
// Display-only sizing. The original Codrops animation is never rewritten.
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
  this.ac=new AbortController();this.initCanvas();this.fitOriginalDisplay();this.scope.view.pause();this.bind();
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

    paper.view.onFrame = event => {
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
    };
  }

 // Wrap the unchanged original animation in one parent transform. No
 // second path, additional noise, replacement Bézier handles or time filter.
 fitOriginalDisplay(){
  const scope=this.scope,originalFrame=scope.view.onFrame;
  const parent=new scope.Group([this.group]);parent.applyMatrix=false;
  const polygon=this.group.children[0];
  polygon.strokeScaling=false;
  let fitX=1,fitY=1;
  scope.view.onFrame=event=>{
   parent.matrix.reset();
   const target=this.buttonTarget?.isConnected?this.buttonTarget:null;
   const box=target?.getBoundingClientRect();
   if(box){
    this.stuckX=Math.round(box.left+box.width/2);this.stuckY=Math.round(box.top+box.height/2);
    // Preserve the original organic circle, with an enclosing oval for
    // rectangular controls. A padded diagonal accounts for the corners.
    fitX=Math.max(1,Math.SQRT2*(box.width+24)/75);
    fitY=Math.max(1,Math.SQRT2*(box.height+24)/75);
   }
   originalFrame(event);
   // Original growth and contraction drive the amount of geometric fit.
   const amount=Math.max(0,Math.min(1,(polygon.bounds.width-30)/45));
   if(!box&&amount===0){fitX=fitY=1}
   if(amount>0&&(fitX!==1||fitY!==1)){
    const center=this.group.position;
    parent.scale(1+(fitX-1)*amount,1+(fitY-1)*amount,center);
   }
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
