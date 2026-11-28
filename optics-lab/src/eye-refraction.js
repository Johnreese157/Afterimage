/* Paraxial 4x4 reduced-angle transport, independent of the full spot solver. */
(() => {
 'use strict';const O=globalThis.OpticsLab,E=O.eyeModel,cache=new Map();
 const identity=()=>[[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]],mul=(a,b)=>a.map(row=>b[0].map((_,j)=>row.reduce((s,v,k)=>s+v*b[k][j],0)));
 function transfer(d,n){const m=identity();m[0][2]=m[1][3]=d/n;return m;}
 function matrix(e){let m=identity(),z=0;for(const s of e.surfaces){const p=E.surfacePower(s),f=identity();f[2][0]=-p[0];f[2][1]=f[3][0]=-p[1];f[3][1]=-p[2];m=mul(f,mul(transfer(s.zM-z,s.n1),m));z=s.zM;}return m;}
 function inverse(a){const d=a[0]*a[3]-a[1]*a[2];if(Math.abs(d)<1e-14)throw Error('structural:refraction');return [a[3]/d,-a[1]/d,-a[2]/d,a[0]/d];}
 function cardinal(e,m,axis){
  const co=Math.cos(axis),si=Math.sin(axis),rot=[[co,-si,0,0],[si,co,0,0],[0,0,co,-si],[0,0,si,co]],tr=rot[0].map((_,i)=>rot.map(row=>row[i])),v=mul(tr,mul(m,rot));
  // Separate scalar principal planes only exist here when every transport
  // block shares these directions. Obliquely crossed astigmatic components
  // retain their full matrix, rather than a fictitious common principal plane.
  const coupled=[v[0][1],v[1][0],v[0][3],v[1][2],v[2][1],v[3][0],v[2][3],v[3][2]].some(x=>Math.abs(x)>1e-8);
  if(coupled)return null;
  return [0,1].map(i=>{const f=-v[i+2][i];return {axisRad:(axis+i*Math.PI/2)%Math.PI,powerD:f,frontPrincipalM:(1-v[i+2][i+2])/f,backPrincipalM:e.surfaces[3].zM-e.nRetina*(1-v[i][i])/f};});
 }
 function read(s,vertexM=.012){
  const key=JSON.stringify([E.keys.map(k=>s[k]),vertexM]);if(cache.has(key))return cache.get(key);
  const e=E.compile(s,0),m0=matrix(e),m=mul(transfer(e.axialM-e.surfaces[3].zM,e.nRetina),mul(m0,transfer(vertexM,1))),b=inverse([m[0][2],m[0][3],m[1][2],m[1][3]]),a=[m[0][0],m[0][1],m[1][0],m[1][1]];
  const p=[b[0]*a[0]+b[1]*a[2],b[0]*a[1]+b[1]*a[3],b[2]*a[0]+b[3]*a[2],b[2]*a[1]+b[3]*a[3]],xy=(p[1]+p[2])/2,mean=(p[0]+p[3])/2,delta=Math.hypot((p[0]-p[3])/2,xy),sphereD=mean+delta,cylinderD=-2*delta,axisRad=((.5*Math.atan2(2*xy,p[0]-p[3]))%Math.PI+Math.PI)%Math.PI;
  const result=Object.freeze({sphereD,cylinderD,axisRad,axisDefined:Math.abs(cylinderD)>=.01,vertexM,matrix:m0,powerMatrix:[-m0[2][0],-m0[2][1],-m0[3][0],-m0[3][1]],cardinal:cardinal(e,m0,axisRad),reference:'naked-infinity-relaxed',symmetryResidual:Math.abs(p[1]-p[2])});cache.set(key,result);if(cache.size>64)cache.delete(cache.keys().next().value);return result;
 }
 O.eyeRefraction={matrix,transfer,read};
})();
