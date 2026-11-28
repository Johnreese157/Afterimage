'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const clone=x=>JSON.parse(JSON.stringify(x));
const fixture=()=>JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/rule22-calibration-history.json'),'utf8'));
function trials(LAB){
 const S=LAB.session;
 for(const item of fixture().payloads){
  const original=item.payload;assert.equal(JSON.parse(original).replayVersion,22);
  assert.throws(()=>S.import(original),e=>e.code==='LEGACY_CONFIRMATION_REQUIRED');
  let c=S.import(original,{allowLegacyReplay:true}),run=c.state.runs[0],valid=item.variant.name==='control';
  assert.equal(c.state.maintenance.measurements.length,valid?1:0,item.variant.name);
  for(const kind of ['groovePosition','wheelHeight','GROOVE']){
   assert.equal(!!LAB.maintenance.trial(run,kind),valid,kind+': '+item.variant.name);
   const before=c.state.maintenance.measurements.length;
   c=S.dispatch(c,{type:'MAINT_MEASURE',kind,runId:run.runId,value:0});
   if(!valid)assert.equal(c.state.maintenance.measurements.length,before,'Engine rejects direct requests too');
  }
  assert.equal(!!LAB.secondaryCalibration.trialProblem(run,'wheelHeight'),!valid);
  if(valid){
   for(const mutate of [r=>r.result.geometry.coverage.boundaryUncertain=true,r=>{r.result.geometry.oldLensPoints=[{x:0,y:0}];r.result.geometry.fcCoverage={covered:false};},r=>r.result.machining.residual={supported:false,affectedSections:1}]){
    const unavailable=clone(run);mutate(unavailable);assert.equal(LAB.maintenance.trial(unavailable,'wheelHeight'),null);
   }
  }
  assert.deepEqual(clone(S.import(S.export(c)).state),clone(c.state));assert.equal(item.payload,original);
 }
}
async function history(LAB){
 const P=LAB.playerProgress,S=LAB.session,original=fixture().progress,before=JSON.stringify(original);
 await assert.rejects(()=>P.restore(original),e=>e.code==='PLAYER_PROGRESS_INVALID');
 const restored=await P.restore(original,{migrateCalibration:true});
 assert.equal(JSON.stringify(original),before);assert.equal(restored.history.length,original.history.length);
 for(const [i,record] of [restored.current,...restored.history].entries()){
  const old=[original.current,...original.history][i];assert.equal(record.attemptId,old.attemptId);assert.equal(record.status,old.status);
  const expected=clone(old.result);
  // Keep the original historical save untouched. Only the explicitly reviewed
  // explanatory copy changes; every number, verdict and evidence key is compared.
  for(const edit of require('./fixtures/assessment-copy-v23.json')){
   const [recordId,...keys]=edit.path.split('.');if(recordId!=='record'+i)continue;
   const leaf=keys.pop();let target=expected;for(const key of keys)target=target[key];
   assert.equal(target[leaf],edit.before);target[leaf]=edit.after;
  }
  assert.deepEqual(clone(record.result),expected,'Assessed outcomes are unchanged apart from reviewed explanatory copy');
  const c=S.import(record.payload);assert.equal(JSON.parse(record.payload).replayVersion,23);
  assert.equal(c.migration.fromReplay,22);
 }
 assert.equal(S.import(restored.history[0].payload).state.maintenance.measurements.length,0);
 assert.deepEqual(clone(await P.restore(restored)),clone(restored));
 let calls=0;assert.equal(await P.restore(original,{migrateCalibration:true,isCurrent:()=>++calls<3}),null);
 const older=clone(original);for(const r of [older.current,...older.history]){const payload=JSON.parse(r.payload);payload.replayVersion=21;r.payload=JSON.stringify(payload);}
 await assert.rejects(()=>P.restore(older,{migrateCalibration:true}),e=>e.code==='PLAYER_PROGRESS_INVALID');
 assert.equal(JSON.stringify(original),before);
}
module.exports={trials,history};
