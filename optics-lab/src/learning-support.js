/* Learning reads accepted results. It neither owns nor solves an eye. */
(() => {
 'use strict';
 const O=globalThis.OpticsLab,D=O.domain,H=O.lensLearning;
 class History {
  constructor(limit=20,bytes=96*1024*1024){this.limit=limit;this.budget=bytes;this.past=[];this.future=[];this.group=null;}
  usage(){const seen=new Set();let bytes=0;const scene=s=>{if(!s||seen.has(s))return;seen.add(s);bytes+=2*((s.asset?.data?.length||0)+(s.depth?.image?.length||0));};const visit=c=>{if(!c||seen.has(c))return;seen.add(c);const r=c.resource;if(r&&!seen.has(r)){seen.add(r);bytes+=(r.pixels?.data?.byteLength||0)+(r.depth?.byteLength||0);}scene(c.scene);Object.values(c.snapshots||{}).forEach(s=>scene(s.scene));if(c.lesson?.base)visit(c.lesson.base);};[...this.past,...this.future].forEach(visit);return bytes;}
  trim(){while(this.past.length+this.future.length>this.limit||this.usage()>this.budget){if(this.past.length)this.past.shift();else if(this.future.length)this.future.shift();else break;}}
  record(before,group=null){if(!group||this.group!==group){this.past.push(before);this.future=[];this.trim();}this.group=group;}
  undo(now){if(!this.past.length)return null;this.group=null;const next=this.past.pop();this.future.push(now);this.trim();return next;}
  redo(now){if(!this.future.length)return null;this.group=null;const next=this.future.pop();this.past.push(now);this.trim();return next;}
  clear(){this.past=[];this.future=[];this.group=null;}
 }
 const near=D.make({traceModel:'equivalent',eyeSphereD:-4,capacityMode:'manual',capacityD:0,responseMode:'relaxed',infinity:false,distanceM:5});
 const response=D.make({traceModel:'equivalent',capacityMode:'manual',capacityD:4,responseMode:'relaxed',infinity:false,distanceM:.4});
 const pupil=D.make({traceModel:'equivalent',eyeSphereD:1,eyeCylinderD:-2,pupilM:.002});
 const custom={
  near:[near,D.make({...near,distanceM:.25}),near],
  response:[response,D.make({...response,responseMode:'auto'}),D.make({...response,responseMode:'manual',responseD:0})],
  pupil:[pupil,D.make({...pupil,pupilM:.005}),pupil]
 };
 const ids=['near','response','pupil','axis','addition','vertex',...O.structuralExperiments.ids];
 function states(id){if(O.structuralExperiments.ids.includes(id))return O.structuralExperiments.states(id);if(custom[id])return custom[id].map(D.clone);if(Object.hasOwn(H.steps,id))return Array.from({length:H.steps[id]},(_,i)=>H.exercise(id,i));throw Error('learning:task');}
 function step(id,index){const list=states(id);if(!Number.isInteger(index)||!list[index])throw Error('learning:step');const before=list[Math.max(0,index-1)],target=list[index];return {target,before,count:list.length,keys:Object.keys(D.defaults).filter(k=>target[k]!==before[k]),sceneId:O.structuralExperiments.ids.includes(id)?O.structuralExperiments.scene(id,index):'astigmatism',copy:'learn-'+id+'-'+index};}
 function matches(a,b){return Object.keys(D.defaults).every(k=>typeof b[k]==='number'?Math.abs(a[k]-b[k])<1e-8:a[k]===b[k]);}
 function context(c){
  if(c.phase==='scene-error')return 'learnRenderError';
  if(c.error)return 'learnError';
  if(c.phase==='scene-preview')return 'learnPreview';
  if(c.phase==='eye-ready')return 'learnEyeReady';
  if(!c.valid)return 'learnPending';
  if(c.comparison)return 'learnComparing';
  if(c.original)return 'learnOriginal';
  if(!c.state.corrected)return Math.abs(O.optics.eyePrescription(c.state).cylinderD)>.01?'learnUnaidedCylinder':'learnUnaided';
  if(c.state.design==='single'&&c.state.addD)return 'learnSingleAdd';
  if(c.result.limited)return 'learnLimited';
  return 'learnCorrected';
 }
 function summary(c){
  if(!c.valid||c.original||c.comparison)return null;
  return {schema:1,stateKey:D.key(c.state),sceneId:c.scene.id,traceModel:c.state.traceModel,
   rmsM:c.result.rmsM,retinalErrorM:c.result.bestPlaneM-c.result.eye.axialM,
   responseD:c.result.responseD,capacityD:c.result.capacityD,
   distanceM:O.optics.fixation(c.state).infinity?null:O.optics.fixation(c.state).distanceM,
   corrected:c.state.corrected};
 }
 function canMagnify(pair){return !!pair&&pair.a.state.targetMode===pair.b.state.targetMode&&JSON.stringify(pair.a.scene.asset)===JSON.stringify(pair.b.scene.asset)&&JSON.stringify(pair.a.projection)===JSON.stringify(pair.b.projection);}
 O.learning={History,ids,states,step,matches,context,summary,canMagnify};
})();
