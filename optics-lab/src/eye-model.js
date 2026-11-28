/* Pure structural eye compiler. SI, +z propagation. Shared analytic biconics
   for tracing and display; no dependency on Store, optics.solve or the UI. */
(() => {
 'use strict';const O=globalThis.OpticsLab,M=O.surfaceMath,cache=new Map(),validCache=new Map();
 const spec=O.data['structural-eye'],keys=Object.keys(spec.fields),active=s=>s.eyeModel==='structural-v2';
 const defaults=()=>Object.fromEntries(Object.entries(spec.fields).map(([k,v])=>[k,v[0]]));
 function sag(sf,x,y){
  const co=Math.cos(sf.axisRad||0),si=Math.sin(sf.axisRad||0),u=co*x+si*y,v=-si*x+co*y,cx=1/(sf.rxM||sf.rM),cy=1/(sf.ryM||sf.rM),k=1+sf.q;
  const d=1-k*(cx*cx*u*u+cy*cy*v*v);if(d<=1e-12)return null;
  const root=Math.sqrt(d),den=1+root,num=cx*u*u+cy*v*v,z=num/den;
  const du=2*cx*u/den+num*k*cx*cx*u/(root*den*den),dv=2*cy*v/den+num*k*cy*cy*v/(root*den*den);
  return {z,dx:co*du-si*dv,dy:si*du+co*dv};
 }
 function intersect(p,v,sf){
  if(Math.abs(v[2])<1e-10)return {error:'structural:parallel'};
  let t=(sf.zM-p[2])/v[2],h,g,residual;
  for(let i=0;i<24;i++){
   h=M.add(p,M.mul(v,t));g=sag(sf,h[0],h[1]);if(!g)return {error:'structural:domain'};
   residual=h[2]-sf.zM-g.z;if(Math.abs(residual)<1e-12)break;
   const df=v[2]-g.dx*v[0]-g.dy*v[1];if(Math.abs(df)<1e-10)return {error:'structural:tangent'};t-=residual/df;
  }
  if(!g||Math.abs(residual)>1e-9||t<=1e-10)return {error:'structural:intersection'};
  if(Math.hypot(h[0],h[1])>sf.apertureM+1e-12)return {error:'structural:aperture'};
  return {point:h,normal:M.unit([-g.dx,-g.dy,1]),residual:Math.abs(residual)};
 }
 const canonical=s=>keys.map(k=>s[k]);
 function raw(s,A){
  const l=Math.log1p(A),ds=[s.structCorneaThicknessM,s.structChamberM-.00005*l,s.structLensThicknessM+.0001*l];
  const ns=[1,O.data.models.indices[1],O.data.models.indices[2],s.structLensIndex+.00009*(10*A+A*A),O.data.models.indices[4]],names=['CorneaFront','CorneaBack','LensFront','LensBack'];let z=0;
  const surfaces=names.map((name,i)=>{const delta=i===2?-.00175*l:i===3?.0002294*l:0,rxM=s['struct'+name+'XM']+delta,ryM=s['struct'+name+'YM']+delta,q=s['struct'+name+'Q']-(i===2?.34*l:i===3?.125*l:0),sf={id:['corneaFront','corneaBack','lensFront','lensBack'][i],zM:z,rxM,ryM,rM:rxM,q,axisRad:s[i<2?'structCorneaAxisRad':'structLensAxisRad'],n1:ns[i],n2:ns[i+1],apertureM:i<2?.0055:.004,kind:'biconic'};if(i<3)z+=ds[i];return sf;});
  return {surfaces,axialM:s.structAxialM,nRetina:ns[4],aperturePlaneM:0,accommodationD:A,modelId:spec.id,modelVersion:spec.version};
 }
 function check(e){
  for(const sf of e.surfaces){if(!Number.isFinite(sf.rxM)||!Number.isFinite(sf.ryM)||Math.sign(sf.rxM)!==Math.sign(sf.ryM)||Math.min(Math.abs(sf.rxM),Math.abs(sf.ryM))<.002)throw Error('structural:radius');
   // Discriminant minimum over the circular aperture is attained on a principal axis.
   if(1-Math.max(0,1+sf.q)*Math.max(1/sf.rxM**2,1/sf.ryM**2)*sf.apertureM**2<=1e-10)throw Error('structural:domain');
  }
  // Certify separation over the entire circular aperture. A same-sign biconic
  // lies between its two principal sags at each radius. Interval subdivision
  // bounds each whole annulus, including independently rotated surfaces.
  const radial=(sf,r,c)=>c*r*r/(1+Math.sqrt(1-(1+sf.q)*c*c*r*r));
  const bounds=(sf,lo,hi)=>{const c=[1/sf.rxM,1/sf.ryM],v=c.flatMap(x=>[radial(sf,lo,x),radial(sf,hi,x)]);return [sf.zM+Math.min(...v),sf.zM+Math.max(...v)];};
  const separated=(a,b,lo,hi,depth=0)=>{const aa=bounds(a,lo,hi),bb=bounds(b,lo,hi);if(bb[0]-aa[1]>.00002)return true;if(depth===16)return false;const mid=(lo+hi)/2;return separated(a,b,lo,mid,depth+1)&&separated(a,b,mid,hi,depth+1);};
  for(let i=0;i<3;i++){
   const a=e.surfaces[i],b=e.surfaces[i+1],radius=Math.min(a.apertureM,b.apertureM);
   if(b.zM<=a.zM)throw Error('structural:overlap');
   if(!separated(a,b,0,radius))throw Error('structural:overlap');
  }
  if(e.axialM<=e.surfaces[3].zM+.005)throw Error('structural:overlap');
  return e;
 }
 function compile(s,A=0){
  if(!Number.isFinite(A)||A<0||A>10)throw Error('range:responseD');
  const key=JSON.stringify([canonical(s),A]);if(cache.has(key))return cache.get(key);
  const e=check(raw(s,A));for(const sf of e.surfaces)Object.freeze(sf);Object.freeze(e.surfaces);Object.freeze(e);
  cache.set(key,e);if(cache.size>64)cache.delete(cache.keys().next().value);return e;
 }
 function limit(s){
  const key=JSON.stringify(canonical(s));if(validCache.has(key))return validCache.get(key);
  compile(s,0);let hi=10,lo=0;
  for(let a=.25;a<=10;a+=.25){try{compile(s,a);lo=a;}catch{hi=a;break;}}
  if(lo<10)for(let i=0;i<18;i++){const mid=(lo+hi)/2;try{compile(s,mid);lo=mid;}catch{hi=mid;}}
  validCache.set(key,lo);if(validCache.size>32)validCache.delete(validCache.keys().next().value);return lo;
 }
 function surfacePower(sf){const co=Math.cos(sf.axisRad||0),si=Math.sin(sf.axisRad||0),x=(sf.n2-sf.n1)/(sf.rxM||sf.rM),y=(sf.n2-sf.n1)/(sf.ryM||sf.rM);return [x*co*co+y*si*si,(x-y)*si*co,x*si*si+y*co*co];}
 function mesh(sf,rings=40,sectors=128){const vertices=[],indices=[];for(let j=0;j<=rings;j++)for(let i=0;i<=sectors;i++){const r=sf.apertureM*j/rings,a=i/sectors*Math.PI*2,x=r*Math.cos(a),y=r*Math.sin(a),f=sag(sf,x,y);if(!f)throw Error('structural:domain');vertices.push([x,y,sf.zM+f.z]);if(j&&i){const q=j*(sectors+1)+i;indices.push(q,q-1,q-sectors-1,q-1,q-sectors-2,q-sectors-1);}}return {vertices,indices};}
 O.eyeModel={active,keys,defaults,compile,limit,sag,intersect,surfacePower,mesh};
})();
