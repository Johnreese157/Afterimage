'use strict';
// Additional assertions inside the existing save-system gate; no new gate or
// replacement for its historical replay, concurrency and browser checks.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {load,root}=require('./load.cjs');
const baseline=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures/session-identity-v103.json'),'utf8'));

function run({source=false}={}){
 const {LAB,context}=load();
 if(source)vm.runInContext(fs.readFileSync(path.join(root,'src/session.js'),'utf8'),context,{filename:'src/session.js'});
 const into=value=>vm.runInContext('JSON.parse('+JSON.stringify(JSON.stringify(value))+')',context);
 const originalData=LAB.data,originalPolishing=LAB.polishing;
 const clone=value=>JSON.parse(JSON.stringify(value));
 const restore=()=>{LAB.data=originalData;LAB.polishing=originalPolishing;};
 const catalog=mutate=>{
  restore();const cases=clone(originalData.cases),profiles=clone(originalPolishing.profiles);
  mutate(cases,profiles);
  LAB.data=Object.assign({},originalData,{cases:into(cases)});
  LAB.polishing=Object.assign({},originalPolishing,{profiles:into(profiles)});
 };
 const read=value=>LAB.session.import(typeof value==='string'?value:JSON.stringify(value));
 let assertions=0;
 const equal=(a,b,message)=>{assert.equal(a,b,message);assertions++;};
 const rejected=(payload,message)=>{assert.throws(()=>read(payload),error=>error.code==='INCOMPATIBLE_DATA',message);assertions++;};
 const fresh=[],old=[];
 for(const device of ['PC','PLB-2R'])for(const id of Object.keys(baseline.cases)){
  const payload=JSON.parse(LAB.session.export(LAB.session.create(id,'guided',device)));
  equal(payload.schemaVersion,1,'Keep the serialized schema');equal(payload.replayVersion,23,'Keep replay rules');
  assert.match(payload.profile.fingerprint,/^behavior-v1:fnv1a32:[a-f0-9]{8}$/);assertions++;
  assert.match(payload.case.fingerprint,/^behavior-v1:fnv1a32:[a-f0-9]{8}$/);assertions++;
  fresh.push(payload);
  old.push({...clone(payload),profile:baseline.profiles[device],case:baseline.cases[id]});
 }
 // A real shipped raw identity must work before AND after copy edits, for both
 // device variants. No alias is derived from the modified data in this test.
 for(const payload of old)equal(read(payload).initialCaseId,payload.case.id,'Shipped raw identity');
 catalog((cases,profiles)=>{
  for(const c of cases){
   c.title='Revised title / 新标题 / 新しい題名';c.description='Rewritten teaching explanation';
   c.frame.name='Renamed teaching frame';c.lens.note='Reworded description';
   c.lens.surfaceEvidence.description='Revised explanation of the same geometry';
  }
  for(const p of Object.values(profiles)){p.title='Revised device title';p.disclaimer='Reworded disclaimer';p.manualTitle='Reworded source title';}
 });
 for(const payload of [...fresh,...old]){
  const restored=read(payload);
  equal(restored.initialCaseId,payload.case.id,'Copy edits preserve compatibility');
  equal(restored.state.deviceType||'PC',payload.profile.id.includes('plb2r')?'PLB-2R':'PC','Copy edits retain device variant');
  const roundtrip=JSON.parse(LAB.session.export(restored));
  const reference=fresh.find(x=>x.case.id===payload.case.id&&x.profile.id===payload.profile.id);
  equal(roundtrip.case.fingerprint,reference.case.fingerprint,'Legacy import upgrades identity, not replay rules');
  equal(roundtrip.profile.fingerprint,reference.profile.fingerprint,'Device behavioral identity remains stable');
 }
 const sample=fresh[0],legacy=old[0];
 const changes=[
  ['target PD',cases=>{cases[0].truth.monoPD.R+=0.25;}],
  ['physical contour',cases=>{cases[0].frame.contours.R[0].x+=0.1;}],
  ['physical material enum',cases=>{cases[0].lens.material='GLS';}],
  ['edge requirement enum',cases=>{cases[0].frame.edgeRequirement='flat';}],
  ['prescription',cases=>{cases[0].lens.prescription.R.sphere+=0.25;}],
  ['initial settings',cases=>{cases[0].initialSettings.layout='PAS';}],
  ['unknown future case field',cases=>{cases[0].futureBehavior={value:1};}],
  ['physical blocking offset',(_cases,p)=>{p.PC.bfBlocking.up+=0.5;}],
  ['device capability',(_cases,p)=>{p.PC.polishing=true;}],
  ['unknown future profile field',(_cases,p)=>{p.PC.futureBehavior=true;}],
  ['profile revision',(_cases,p)=>{p.PC.revision+='-changed';}]
 ];
 for(const [label,change]of changes){
  catalog(change);
  rejected(sample,'New identity rejects changed '+label);
  rejected(legacy,'Legacy alias rejects changed '+label);
 }
 for(const change of [(_cases,p)=>{p['PLB-2R'].polishing=false;},(_cases,p)=>{p['PLB-2R'].bfBlocking.out+=0.5;}]){
  catalog(change);
  const plbIndex=fresh.findIndex(payload=>payload.profile.id.includes('plb2r'));
  rejected(fresh[plbIndex],'PLB-2R behavioral change is incompatible');
  rejected(old[plbIndex],'PLB-2R legacy alias cannot hide a behavioral change');
 }
 restore();
 for(const field of ['profile','case'])for(const fingerprint of ['fnv1a32:00000000','behavior-v1:fnv1a32:00000000','behavior-v2:fnv1a32:00000000']){
  const payload=clone(sample);payload[field].fingerprint=fingerprint;rejected(payload,'Unknown identity is not a compatibility escape');
 }
 const wrongProfile=clone(sample);wrongProfile.profile.id='unknown-device';rejected(wrongProfile,'Unknown profile ID');
 const wrongCase=clone(sample);wrongCase.case.id='asymmetric-pd';rejected(wrongCase,'Known fingerprint cannot be rebound to another case');
 // User content and the custom workorder format are retained verbatim.
 const spec=clone(LAB.workorders.defaults());spec.title='My own 工单 / 私の練習';
 const custom=JSON.parse(LAB.session.export(LAB.session.createCustom(into(spec),'guided','PLB-2R')));
 equal(read(custom).workorder.title,spec.title,'Preserve user title');
 const modifiedCustom=clone(custom);modifiedCustom.workorder.lens.blankDiameter.R-=1;rejected(modifiedCustom,'Embedded physical input must match its identity');
 const renamedCustom=clone(custom);renamedCustom.workorder.title+=' edited';rejected(renamedCustom,'Do not silently change user-authored workorder content');
 // Keep explicit replay confirmation and all old restoration policies. These
 // are existing immutable fixtures, not records synthesized with the new code.
 const fixtureNames=fs.readdirSync(path.join(__dirname,'fixtures')).filter(name=>/^(v0|rule\d)/.test(name)&&name.endsWith('.json'));
 for(const name of fixtureNames){
  const text=fs.readFileSync(path.join(__dirname,'fixtures',name),'utf8'),payload=JSON.parse(text);
  if(!payload.profile||!payload.case)continue;
  assert.throws(()=>LAB.session.import(text),error=>error.code==='LEGACY_CONFIRMATION_REQUIRED',name+' still requests migration consent');assertions++;
  const recovered=LAB.session.import(text,{allowLegacyReplay:true});
  equal(recovered.initialCaseId,payload.case.id,name+' retains its original case');
  equal(JSON.parse(LAB.session.export(recovered)).replayVersion,23,name+' exports the current replay rules');
 }
 restore();
 return {assertions,legacyFixtures:fixtureNames.length,cases:Object.keys(baseline.cases).length,profiles:Object.keys(baseline.profiles).length};
}
module.exports={run};
if(require.main===module){const result=run({source:process.argv.includes('--source')});console.log('PASS session identity compatibility',JSON.stringify(result));}
