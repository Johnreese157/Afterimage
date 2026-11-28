/* Read-only adapter. Metres in the solver; millimetres in the display.
   X = optical z, Y = optical y, Z = -optical x: right-handed, isotropic. */
(() => {
 'use strict';const O=globalThis.OpticsLab;
 const world=p=>[p[2]*1000,p[1]*1000,-p[0]*1000];
 const model=p=>[-p[2]/1000,p[1]/1000,p[0]/1000];
 function section(r,angle=Math.PI/2){
  if(!r?.eye||!r.rays?.length)throw Error('eye-view:result');
  const geometry=O.eyeGeometry(r,angle),opticalSections=r.eye.surfaces.map((sf,i)=>{const extent=i<2?.0055:.004;return Array.from({length:257},(_,j)=>{const y=(j/256*2-1)*extent;return [sf.zM+O.optics.surfaceSag(sf,Math.cos(angle)*y,Math.sin(angle)*y),y];});});
  const closedLens=(profile,index)=>[...profile.filter(p=>p[1]<-.004),...opticalSections[index],...profile.filter(p=>p[1]>.004)];
  // Include the exact illustrative anterior margin in both surfaces. Filtering
  // old wall samples alone shortened the retina and left a visible gap at its
  // ciliary junction. Shared vertices also avoid coincident-mesh flicker.
  const g=geometry,polarAngle=p=>Math.atan2(p[1]/g.inner.b,(p[0]-g.inner.centre)/g.inner.a);
  const wallInnerProfile=[...g.innerArc.filter(p=>Math.abs(Math.abs(polarAngle(p))-g.oraAngle)>1e-10),g.ora,[g.ora[0],-g.ora[1]]].sort((a,b)=>polarAngle(b)-polarAngle(a));
  const retinalProfile=wallInnerProfile.filter(p=>Math.abs(polarAngle(p))<=g.oraAngle+1e-10);
  const profiles={cornea:[...opticalSections[0],...opticalSections[1].slice().reverse()],lens:[...closedLens(geometry.lensFront,2),...closedLens(geometry.lensBack,3).reverse()]};
  return {geometry,opticalSections,profiles,wallInnerProfile,retinalProfile};
 }
 const sectionsCache=new WeakMap();
 function tissueProfile(s,name){const g=s.geometry;return ({sclera:[...g.outerArc,...s.wallInnerProfile.slice().reverse()],cornea:s.profiles.cornea,crystalline:s.profiles.lens,retina:s.retinalProfile,iris:g.irisTop,ciliary:g.ciliaryTop,aqueous:g.aqueous,vitreous:g.vitreous})[name];}
 // Sample each azimuth independently. Revolving one section would erase
 // the biconic curvature difference. Coordinates stay in metres here.
 function tissue(r,name,closed=false,segments=128,profileTransform=p=>p){
  let cached=sectionsCache.get(r);if(!cached){cached=new Map();sectionsCache.set(r,cached);}
  if(!cached.has(segments))cached.set(segments,Array.from({length:segments+1},(_,j)=>section(r,Math.PI/2+j/segments*2*Math.PI)));
  const profiles=cached.get(segments).map(s=>{const p=profileTransform(tissueProfile(s,name).filter(p=>p[1]>=-1e-10));return closed?[...p,p[0]]:p;}),vertices=[],indices=[];
  for(let i=0;i<profiles[0].length;i++)for(let j=0;j<=segments;j++){const [z,radius]=profiles[j][i],a=Math.PI/2+j/segments*2*Math.PI;vertices.push([radius*Math.cos(a),radius*Math.sin(a),z]);}
  for(let i=0;i<profiles[0].length-1;i++)for(let j=0;j<segments;j++){const a=i*(segments+1)+j,b=a+segments+1;indices.push(a,b,a+1,b,b+1,a+1);}
  return {vertices,indices};
 }
 function fromResult(r){
  const parts=section(r);return {result:r,...parts,axialMM:r.eye.axialM*1000,
   rays:r.rays.map(ray=>ray.map(world)),spots:r.points.map(p=>{const t=(r.eye.axialM-p.origin[2])/p.direction[2];return world([p.origin[0]+t*p.direction[0],p.origin[1]+t*p.direction[1],r.eye.axialM]);}),
   bestMM:r.bestPlaneM*1000,focalMM:O.optics.spotDirections(r).planesM.map(z=>Number.isFinite(z)?z*1000:null),
   astigmatic:O.optics.spotDirections(r).defined,
   spectacle:r.spectacle?O.spectacle.mesh(r.spectacle):null,
   provenance:{cornea:'computed-central-surfaces',crystalline:'computed-central-surfaces-with-schematic-closure',iris:'schematic-not-a-stop',retina:'schematic-shell',retinalPlane:'calculated-tangent-plane',correction:r.spectacle?'computed-front-and-back-surfaces':'equivalent-power-sheet'}};
 }
 O.eyeViewData={world,model,section,tissue,tissueProfile,fromResult};
})();
