import assert from "node:assert/strict";
import {signatureHandoff} from "../src/app/signature-handoff.ts";
for(const [w,h] of [[1440,900],[1366,768],[1920,1080],[900,500]]){
 const a={x:w/2,y:h*.48,width:Math.min(w*.63,840),height:Math.min(w*.63,840)*160/478};
 const b={x:w*.1,y:h*.82,width:Math.min(w*.11,180),height:Math.min(w*.11,180)*160/478};
 const first=signatureHandoff(a,b,0),last=signatureHandoff(a,b,1);
 for(const k of ["x","y","width","height"]){assert.ok(Math.abs(first[k]-a[k])<1e-7);assert.ok(Math.abs(last[k]-b[k])<1e-7)}
 let prior=first.width;
 for(let i=0;i<=100;i++){const p=i/100,q=signatureHandoff(a,b,p);assert.ok(q.width<=prior+1e-8);assert.ok(Number.isFinite(q.x)&&Number.isFinite(q.y));assert.deepEqual(q,signatureHandoff(a,b,p));prior=q.width}
}
console.log("Signature handoff: endpoints, monotonic scale and deterministic reversal verified at four viewport sizes.");
