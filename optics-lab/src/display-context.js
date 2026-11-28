/* A read-only projection of accepted results and painted frames, never an eye store. */
(() => {
 'use strict'; const O=globalThis.OpticsLab,D=O.domain;
 const frameMatches=(receipt,paint)=>!!receipt&&!!paint&&receipt.resource===paint.resource&&receipt.table===paint.table;
 function derive(x){
  const side=x.side==='B'?'B':'A',pair=x.pair,selected=pair?.[side.toLowerCase()];
  const state=selected?.state||x.state,scene=selected?.scene||x.scene;
  const key=D.key(state),result=pair?x.eyes?.[side]:x.result;
  const identity={stateKey:key,scene,side:pair?side:null,original:!pair&&!!x.original,traceModel:state.traceModel};
  let eyeMatches,sceneMatches,preview=false;
  if(pair){
   const receipt=x.pairReceipt;
   eyeMatches=!!result&&receipt?.pair===pair&&receipt[side]?.result===result&&receipt[side]?.key===key;
   sceneMatches=eyeMatches&&['A','B'].every(s=>frameMatches(receipt[s],x.paints?.[s]));
  }else{
   eyeMatches=!!result&&result.revision===x.revision&&x.eyeReceipt?.result===result&&x.eyeReceipt.key===key;
   sceneMatches=eyeMatches&&x.frame?.key===key&&x.frame.scene===scene&&x.frame.resource===x.resource&&
    x.frame.original===!!x.original&&frameMatches(x.frame,x.paint);
   preview=sceneMatches&&x.frame.preview===true;
  }
  const rejected=!!x.error||!!x.draft;
  const eyeReady=!!eyeMatches&&!rejected,sceneReady=!!sceneMatches&&!preview&&!rejected&&!x.busy;
  const phase=x.draft?'draft':x.error?(x.renderError?'scene-error':'invalid'):sceneReady?'complete':preview?'scene-preview':eyeReady?'eye-ready':'pending';
  return {identity,state,scene,result,comparison:pair||null,comparisonSide:side,original:identity.original,
   corrected:state.corrected,traceModel:state.traceModel,phase,eyeReady,sceneReady,valid:eyeReady&&sceneReady,
   error:x.error||null,change:eyeReady&&!pair&&!identity.original?x.change:null};
 }
 function modelKeys(s){return s.traceModel==='surfaces'?['modelSurfaceScope','modelSurfaceMaterial']:['modelEquivalentScope','modelEquivalentMaterial'];}
 O.displayContext={derive,modelKeys};
})();
