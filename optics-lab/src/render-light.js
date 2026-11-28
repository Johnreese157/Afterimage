/* Finite emitters, integrated in linear radiance before the shared display curve.
   No glare streaks or disease effects. Point spread comes from the same eye trace. */
(() => {
 'use strict';const O=globalThis.OpticsLab,cache=new Map();
 let taskChannel=null;const waiting=[];
 function yieldTask(){
   if(typeof MessageChannel==='undefined')return new Promise(resolve=>setTimeout(resolve,0));
   if(!taskChannel){taskChannel=new MessageChannel();taskChannel.port1.onmessage=()=>waiting.shift()?.();taskChannel.port1.unref?.();taskChannel.port2.unref?.();}
   return new Promise(resolve=>{waiting.push(resolve);taskChannel.port2.postMessage(0);});
 }
 function footprint(light,width,height){const [rx,ry]=light.radius,cx=light.uv[0]*width-.5,cy=light.uv[1]*height-.5,out=[];
   for(let y=Math.floor(cy-ry-1);y<=Math.ceil(cy+ry+1);y++)for(let x=Math.floor(cx-rx-1);x<=Math.ceil(cx+rx+1);x++){if(x<0||y<0||x>=width||y>=height)continue;let area=0;for(let a=0;a<4;a++)for(let b=0;b<4;b++)if(((x+(a+.5)/4-.5-cx)/rx)**2+((y+(b+.5)/4-.5-cy)/ry)**2<=1)area+=1/16;if(area)out.push({x,y,weight:area});}return out;
 }
 function kernel(s,responseD,distanceM,focalPixels,samples=2049){
   const key=O.domain.opticalKey({...s,responseMode:'manual',responseD})+'/'+distanceM+'/'+focalPixels+'/'+samples;
   if(cache.has(key))return cache.get(key);
   let trace;try{trace=O.optics.trace(s,responseD,distanceM,samples,false);}catch(e){if(['surface:blocked','surface:field','surface:intersection','surface:domain'].includes(e.message))return [];throw e;}const cells=new Map();
   for(const p of trace.points){const x=-(p.angularXRad+(trace.imageShiftRad?.[0]||0))*focalPixels,y=(p.angularYRad+(trace.imageShiftRad?.[1]||0))*focalPixels,ix=Math.floor(x),iy=Math.floor(y),dx=x-ix,dy=y-iy;
     for(const [xx,yy,w] of [[ix,iy,(1-dx)*(1-dy)],[ix+1,iy,dx*(1-dy)],[ix,iy+1,(1-dx)*dy],[ix+1,iy+1,dx*dy]])if(w>0){const k=xx+','+yy;cells.set(k,(cells.get(k)||0)+w*p.weight);}}
   const sum=[...cells.values()].reduce((a,b)=>a+b,0);if(!Number.isFinite(sum)||sum<=0)throw Error('light:energy');
   const result=[...cells].map(([key,w])=>{const [x,y]=key.split(',').map(Number);return {x,y,weight:w/sum};});cache.set(key,result);if(cache.size>24)cache.delete(cache.keys().next().value);return result;
 }
 function removeSources(linear,r){for(const light of r.lights||[])for(const p of footprint(light,r.width,r.height)){const i=(p.y*r.width+p.x)*4;for(let c=0;c<3;c++)linear[i+c]*=1-p.weight;}}
 function fieldState(r,s,light){if(s.traceModel!=='surfaces'||r.scene.projection.eyeField==='local')return s;const tangent=Math.tan(r.scene.projection.horizontalFovRad/2);return {...s,fieldXRad:s.fieldXRad-Math.atan((light.uv[0]-.5)*2*tangent),fieldYRad:s.fieldYRad+Math.atan((light.uv[1]-.5)*2*tangent*r.height/r.width)};}
 function integrate(output,width,height,source,psf,rgb,depth=null,distanceM=0){
   for(const p of source)for(const k of psf){const x=p.x+k.x,y=p.y+k.y;if(x<0||y<0||x>=width||y>=height)continue;const index=y*width+x;if(depth&&depth[index]<distanceM*.97)continue;const w=p.weight*k.weight;for(let c=0;c<3;c++)output[index*4+c]+=rgb[c]*w;}
 }
 function render(r,s,result,original=false,samples=2049){
   if(!r.lights?.length)return null;const output=new Float32Array(r.width*r.height*4),f=r.width/(2*Math.tan(r.scene.projection.horizontalFovRad/2));
   for(const light of r.lights){const psf=original?[{x:0,y:0,weight:1}]:kernel(fieldState(r,s,light),result.responseD,light.distanceM,f,samples);integrate(output,r.width,r.height,footprint(light,r.width,r.height),psf,light.rgb,r.depth,light.distanceM);}
   return output;
 }
 async function renderAsync(r,s,result,original,samples,current){
   if(!r.lights?.length)return null;const output=new Float32Array(r.width*r.height*4),f=r.width/(2*Math.tan(r.scene.projection.horizontalFovRad/2));let slice=performance.now();
   for(let i=0;i<r.lights.length;i++){if(!current())return null;const light=r.lights[i],psf=original?[{x:0,y:0,weight:1}]:kernel(fieldState(r,s,light),result.responseD,light.distanceM,f,samples);integrate(output,r.width,r.height,footprint(light,r.width,r.height),psf,light.rgb,r.depth,light.distanceM);if(i<r.lights.length-1&&performance.now()-slice>=8){await yieldTask();slice=performance.now();}}return current()?output:null;
 }
 const tone=(v,profile)=>profile?.tone==='reinhard'?v*profile.exposure/(1+v*profile.exposure):v;
 O.light={footprint,kernel,fieldState,integrate,removeSources,render,renderAsync,yieldTask,tone};
})();
