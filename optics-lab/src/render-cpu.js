/* Dense-profile fallback: same bilinear gather, without per-sample closures.
   Legacy profiles retain their original implementation in render.js. */
(() => {
 'use strict';const O=globalThis.OpticsLab;
 function* rows(renderer,s,t,f,shade){
   const r=renderer.resource,scale=Math.min(1,(t.preview?240:Math.min(960,renderer.outputSize?.()[0]||960))/r.width),w=Math.round(r.width*scale),h=Math.round(r.height*scale),W=r.width,H=r.height,source=renderer.linear,depth=r.depth,light=renderer.lightPixels,weights=t.weights,values=t.values,N=t.samples;
   const ctx=renderer.canvas.getContext('2d');if(!ctx)return false;const image=ctx.createImageData(w,h),out=image.data;
   for(let y=0;y<h;y++){const py=(y+.5)/scale-.5;for(let x=0;x<w;x++){
     const px=(x+.5)/scale-.5,index=Math.min(H-1,Math.round(py))*W+Math.min(W-1,Math.round(px)),d=depth[index],bin=Math.min(t.bins-1,1/d/5*(t.bins-1)),lo=Math.floor(bin),fraction=bin-lo,base=lo*N*2,next=Math.min(t.bins-1,lo+1)*N*2;
     const addresses=t.grid?O.render.addresses(t,(px+.5)/W,(py+.5)/H,d):null;const invalid=addresses&&t.flux&&addresses.some(([row,w])=>w>1e-5&&t.flux[row]<0);if(invalid){const n=(y*w+x)*4,v=((px+py)%12>=6)?74:51;out.set([v,v,v,255],n);continue;}const blocked=addresses&&t.flux&&addresses.every(([row])=>t.flux[row]===0);let referenceDepth=d,referenceIndex=index;if(addresses&&t.shifts){let sx=0,sy=0,sw=0;for(const [row,k] of addresses){if(t.flux?.[row]===0)continue;sx+=t.shifts[row*2]*k;sy+=t.shifts[row*2+1]*k;sw+=k;}if(sw){sx/=sw;sy/=sw;}const cx=Math.max(0,Math.min(W-1,Math.floor(px+sx*f))),cy=Math.max(0,Math.min(H-1,Math.floor(py+sy*f)));referenceIndex=cy*W+cx;referenceDepth=depth[referenceIndex];}let red=0,green=0,blue=0,total=0;
     for(let j=0;j<N;j++){
       const sampled=addresses?O.render.sample(t,addresses,j):null,a=base+j*2,b=next+j*2,qx=Math.max(0,Math.min(W-1,px+(sampled?sampled[0]:values[a]*(1-fraction)+values[b]*fraction)*f)),qy=Math.max(0,Math.min(H-1,py+(sampled?sampled[1]:values[a+1]*(1-fraction)+values[b+1]*fraction)*f)),ix=Math.floor(qx),iy=Math.floor(qy);
       if(depth[iy*W+ix]<referenceDepth*.97)continue;const weight=sampled?sampled[2]:weights?.[j]??1/N,dx=qx-ix,dy=qy-iy,xx=Math.min(W-1,ix+1),yy=Math.min(H-1,iy+1),aa=(iy*W+ix)*4,bb=(iy*W+xx)*4,cc=(yy*W+ix)*4,dd=(yy*W+xx)*4;
       const wa=(1-dx)*(1-dy)*weight,wb=dx*(1-dy)*weight,wc=(1-dx)*dy*weight,wd=dx*dy*weight;total+=weight;
       red+=source[aa]*wa+source[bb]*wb+source[cc]*wc+source[dd]*wd;
       green+=source[aa+1]*wa+source[bb+1]*wb+source[cc+1]*wc+source[dd+1]*wd;
       blue+=source[aa+2]*wa+source[bb+2]*wb+source[cc+2]*wc+source[dd+2]*wd;
     }
     const target=(y*w+x)*4,origin=referenceIndex*4;
     for(let c=0;c<3;c++){const v=(blocked?0:total?(c===0?red:c===1?green:blue)/total:source[origin+c])+(light?.[index*4+c]||0);out[target+c]=Math.round(Math.max(0,Math.min(1,O.render.srgb(O.light.tone(v*shade.gain*(c===2?shade.blue:1),r.scene.render))))*255);}out[target+3]=255;
   }if(y%4===3)yield;}renderer.canvas.width=w;renderer.canvas.height=h;ctx.putImageData(image,0,0);return true;
 }
 function dense(...args){const it=rows(...args);let r;do{r=it.next();}while(!r.done);return r.value;}
 async function denseAsync(renderer,s,t,f,shade,current){const it=rows(renderer,s,t,f,shade);while(current()){const r=it.next();if(r.done)return r.value;await O.light.yieldTask();}it.return();return false;}
 O.cpu={dense,denseAsync};
})();

