/* Controlled examples use the same state and solver as ordinary exploration. */
(() => {
 'use strict';const O=globalThis.OpticsLab,D=O.domain,E=O.eyeRefraction,cache=new Map();
 const ids=Array.from({length:13},(_,i)=>'structure-'+String(i+1).padStart(2,'0'));
 const base=patch=>D.make({eyeModel:'structural-v2',traceModel:'surfaces',responseMode:'relaxed',capacityMode:'manual',capacityD:6,...patch});
 function match(component,target,seed=base(),mean=false){
  const bounds={axial:[.021,.029],cornea:[.0073,.0082],lens:[1.40,1.44]}[component];
  const candidate=v=>D.make({...seed,...(component==='axial'?{structAxialM:v}:component==='cornea'?{structCorneaFrontXM:v,structCorneaFrontYM:v}:{structLensIndex:v})});
  const value=s=>{const r=E.read(s);return r.sphereD+(mean?r.cylinderD/2:0);};
  let [lo,hi]=bounds,fl=value(candidate(lo))-target,fh=value(candidate(hi))-target;if(fl*fh>0)throw Error('structural:refraction');
  for(let i=0;i<45;i++){const mid=(lo+hi)/2,fm=value(candidate(mid))-target;if(fl*fm<=0){hi=mid;fh=fm;}else{lo=mid;fl=fm;}}
  return candidate((lo+hi)/2);
 }
 function states(id){
  if(cache.has(id))return D.clone(cache.get(id));if(!ids.includes(id))throw Error('learning:task');
  const b=base(),my=match('axial',-3),ast=match('axial',0,base({structCorneaFrontXM:.0074,structCorneaFrontYM:.00804}),true),far=s=>D.make({...s,...O.optics.correctionFromEye(s)});let list;
  const change=(s,p)=>D.make({...s,...p});
  switch(id){
   case 'structure-01':list=[b,change(b,{pupilM:.005})];break;
   case 'structure-02':list=[b,change(b,{structAxialM:b.structAxialM+.001})];break;
   case 'structure-03':list=[b,change(b,{structCorneaFrontXM:.0074,structCorneaFrontYM:.0074})];break;
   case 'structure-04':list=[b,change(b,{structLensIndex:1.43})];break;
   case 'structure-05':list=['axial','cornea','lens'].map(k=>match(k,-2));break;
   case 'structure-06':list=[ast,change(b,{structLensFrontXM:.009,structLensFrontYM:.011}),change(ast,{structLensFrontXM:.009,structLensFrontYM:.011,structLensAxisRad:Math.PI/4})];break;
   case 'structure-07':{const s=change(b,{infinity:false,distanceM:.4,responseMode:'auto',capacityD:4});list=[s,change(s,{capacityD:.5})];break;}
   case 'structure-08':{const s=change(my,{infinity:false,distanceM:.3,responseMode:'auto',capacityD:.25}),f=far(s);list=[s,f,change(f,{addD:2.5})];break;}
   case 'structure-09':{const s=change(ast,{infinity:false,distanceM:.33,responseMode:'auto',capacityD:.5}),f=far(s);list=[s,change(f,{axisRad:O.optics.axis(f.axisRad+Math.PI/6)}),f,change(f,{addD:2.5})];break;}
   case 'structure-10':{const s=change(match('axial',2),{responseMode:'auto',capacityD:6});list=[s,change(s,{capacityD:.5}),change(s,{infinity:false,distanceM:.4,capacityD:.5}),change(s,{infinity:false,distanceM:.4})];break;}
   case 'structure-11':{const s=change(ast,{structAxialM:.027,targetMode:'nearTarget',infinity:false,responseMode:'auto',capacityD:.25});list=[.2,.1,.05].map(nearDistanceM=>change(s,{nearDistanceM}));break;}
   case 'structure-12':{const s=change(ast,{pupilM:.002});list=[s,change(s,{pupilM:.005}),change(s,{pupilM:.005}),s];break;}
   case 'structure-13':{const s=far(my);list=[s,change(s,{vertexM:.02}),change(s,{wearXM:.002}),change(s,{tiltYRad:Math.PI/30})];break;}
  }
  cache.set(id,list);return D.clone(list);
 }
 const scene=(id,index)=>id==='structure-12'&&index>=2?'nightRoad':'astigmatism';
 function validateResult(id,index,r){
  const expected=states(id)[index];if(!expected||!r||D.key(r.input)!==D.key(expected)||!Number.isFinite(r.rmsM)||!r.points?.length)return false;
  if(id==='structure-05'&&Math.abs(E.read(r.input).sphereD+2)>.05)return false;
  return true;
 }
 O.structuralExperiments={ids,states,scene,match,validateResult};
})();
