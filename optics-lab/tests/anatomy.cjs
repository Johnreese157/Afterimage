/* Called inside the real browser by eye-view.cjs. Independent polygon and
   anatomical ordering checks; no second copy of the drawing construction. */
'use strict';
module.exports=function verifyAnatomy(O){
 const {domain:D,optics:P,debug}=O,records=[];
 const assert=(ok,message)=>{if(!ok)throw Error(message);};
 const close=(a,b)=>Math.abs(a-b)<1e-10;
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const onEdge=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],n=dx*dx+dy*dy;
   const t=n?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/n)):0;
   return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)<1e-9;};
 const boundary=(p,poly)=>poly.some((a,i)=>onEdge(p,a,poly[(i+1)%poly.length]));
 const inside=(p,poly)=>{if(boundary(p,poly))return true;let yes=false;
   for(let i=0,j=poly.length-1;i<poly.length;j=i++){
     const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;
   }return yes;};
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const simple=poly=>{for(let i=0;i<poly.length;i++)for(let j=i+2;j<poly.length;j++){
   if(i===0&&j===poly.length-1)continue;
   const a=poly[i],b=poly[(i+1)%poly.length],c=poly[j],d=poly[(j+1)%poly.length];
   if(cross(a,b,c)*cross(a,b,d)<-1e-24&&cross(c,d,a)*cross(c,d,b)<-1e-24)return false;
 }return true;};
 const cases=[];
 for(const p of D.presets)for(const responseD of [0,5,10])for(const pupilM of [.002,.005])cases.push({id:p.id,patch:{...p.patch,responseMode:'manual',responseD,pupilM}});
 for(const axialM of [.021,.024,.029])for(const responseD of [0,5,10])for(const pupilM of [.002,.005])cases.push({id:'axial-'+axialM,patch:{authority:'geometry',axialM,responseMode:'manual',responseD,pupilM}});
 for(const corrected of [false,true])for(const sphereD of [-10,8])for(const responseD of [0,10])cases.push({id:'near-'+corrected+'-'+sphereD,patch:{targetMode:'nearTarget',nearDistanceM:.05,pupilM:.005,corrected,sphereD,cylinderD:-6,responseMode:'manual',responseD}});
 for(const entry of cases){
   const s=D.make(entry.patch),r=P.solve(s),unchanged=JSON.stringify(r),g=debug.eyeGeometry(r),tag=entry.id+'/'+s.responseD+'/'+s.pupilM;
   assert(JSON.stringify(r)===unchanged,'Mutated solver result '+tag);
   for(const [name,index] of [['corneaFront',0],['corneaBack',1],['lensFront',2],['lensBack',3]]){
     assert(g[name].some(([z,y])=>close(y,0)&&close(z,r.eye.surfaces[index].zM)),'Vertex '+name+tag);
     for(const [z,y] of g[name].filter(p=>Math.abs(p[1])<=g.centralRadius)){
       const f=r.eye.surfaces[index];assert(close(z,f.zM+P.sag(f.rM,f.q,0,y)),'Optical surface changed '+tag);
     }
   }
   for(const name of ['lensFront','lensBack']){
     assert(distance(g[name][0],[g.equator[0],-g.equator[1]])<1e-10,'Lower equator '+tag);
     assert(distance(g[name].at(-1),g.equator)<1e-10,'Upper equator '+tag);
     const a=g[name].at(-2),b=g[name].at(-1);assert(Math.abs(b[1]-a[1])<Math.abs(b[0]-a[0])*.2,'Lens rim tangent '+tag);
   }
   assert(distance(g.outerArc[0],g.corneaFront.at(-1))<1e-10,'Outer limbus '+tag);
   assert(distance(g.innerArc[0],g.corneaBack.at(-1))<1e-10,'Inner limbus '+tag);
   assert(g.retina.some(([z,y])=>close(z,r.eye.axialM)&&close(y,0)),'Retinal pole '+tag);
   assert(close(Math.max(...g.corneaFront.map(p=>p[1]))*2,.011),'Corneal diameter');
   assert(close(g.equator[1]*2,.0098),'Lens diameter');
   const names=['cornea','lens','vitreous','aqueous','ciliaryTop','ciliaryBottom'];
   for(const name of names){
     assert(g[name].every(p=>p.every(Number.isFinite)),'Non-finite '+name+tag);
     assert(simple(g[name]),'Self-intersection '+name+tag);
     for(const p of g[name])assert(inside(p,g.globe),'Outside globe '+name+' '+p+' '+tag);
   }
   let probes=0;
   // A staggered independent grid catches compartment overlap, not just joins.
   for(let z=.00037;z<r.eye.axialM;z+=.0008)for(let y=-.01073;y<.011;y+=.0008){
     const p=[z,y],owners=names.filter(n=>inside(p,g[n])&&!boundary(p,g[n]));
     assert(owners.length<=1,'Overlapping compartments '+owners+' at '+p+' '+tag);probes++;
   }
   const sf=r.eye.surfaces;
   for(const y of [0,.001,.002,.003]){
     const front=sf[2].zM+P.sag(sf[2].rM,sf[2].q,0,y),back=sf[3].zM+P.sag(sf[3].rM,sf[3].q,0,y);
     assert(!inside([(front+back)/2,y],g.vitreous),'Vitreous inside lens '+tag);
     assert(inside([back+.0002,y],g.vitreous),'Missing posterior vitreous '+tag);
   }
   for(const p of [...g.irisTop,...g.irisBottom])assert(inside(p,g.aqueous),'Iris outside anterior fluid '+p+' '+tag);
   for(const [a,b] of g.zonules){assert(boundary(a,g.ciliaryTop)||boundary(a,g.ciliaryBottom),'Zonule misses ciliary body '+tag);assert(boundary(b,g.lens),'Zonule misses lens '+tag);}
   let maxRayRadius=0;
   for(const ray of r.rays)for(const p of ray){if(p[2]>=sf[2].zM&&p[2]<=sf[3].zM)maxRayRadius=Math.max(maxRayRadius,Math.hypot(p[0],p[1]));}
   assert(maxRayRadius<g.centralRadius,'Ray leaves exact lens region '+tag);
   records.push({id:tag,axialMm:r.eye.axialM*1000,probes,maxRayRadiusMm:maxRayRadius*1000});
 }
 return {cases:records.length,records};
};
