'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const {load,root}=require('./load.cjs'),{processPair}=require('./player-progress.cjs');
const lab=load(),{LAB,context,html}=lab,source=process.argv.includes('--source'),sourceInputs={},checks=[];
Object.assign(context,{crypto:crypto.webcrypto,TextEncoder,structuredClone,setTimeout});
if(source)for(const file of ['player-progress.js','storage.js','save-manager.js']){
 const content=fs.readFileSync(path.join(root,'src',file),'utf8');sourceInputs[file]=crypto.createHash('sha256').update(content).digest('hex');vm.runInContext(content,context,{filename:file});
}
const clone=x=>x==null?x:JSON.parse(JSON.stringify(x)),S=LAB.session,P=LAB.playerProgress,stamp='2026-10-27T00:00:00.000Z';
const identity=()=>({id:'attempt-'+crypto.randomUUID(),at:stamp});
const headers=['format','schemaVersion','slotId','operatorId','displayName','mode','createdAt','updatedAt','storageRevision'];
const selectHeader=record=>Object.fromEntries(headers.map(key=>[key,record[key]]));
function memory(){
 const data=Object.fromEntries(['profiles','saves','backups','meta'].map(key=>[key,new Map()])),stats={reads:0,lists:0,metadata:0,writes:0};let failure=false,hold=null;
 return {data,stats,fail(value){failure=value;},hold(fn){hold=fn;},
  async read(collection,key){stats.reads++;return clone(data[collection].get(key)||null);},
  async list(collection){stats.lists++;return clone([...data[collection].values()]);},
  async listMetadata(collection,owner){stats.metadata++;return [...data[collection].values()].filter(x=>x.operatorId===owner).map(selectHeader);},
  async put(collection,key,value){if(failure)throw Error('write failed');data[collection].set(key,clone(value));},
  async writeSlot(value,expected){
   if(hold)await hold();if(failure)throw Error('write failed');
   const old=data.saves.get(value.slotId);
   if(!data.profiles.has(value.operatorId)||(old?.storageRevision??null)!==expected||old&&(old.operatorId!==value.operatorId||old.slotId!==value.slotId))throw LAB.storage.conflict();
   stats.writes++;if(old)data.backups.set(value.slotId,clone(old));data.saves.set(value.slotId,clone(value));
  },
  async deleteSlot(key,expected,owner){const old=data.saves.get(key);if(!old||old.storageRevision!==expected||old.operatorId!==owner)throw LAB.storage.conflict();data.backups.set(key,clone(old));data.saves.delete(key);},
  async deleteRecovery(key,expected,owner){const old=data.backups.get(key);if(!old||old.storageRevision!==expected||old.operatorId!==owner)throw LAB.storage.conflict();data.backups.delete(key);},
  async deleteProfile(key){if([...data.saves.values(),...data.backups.values()].some(x=>x.operatorId===key))throw Error('records remain');data.profiles.delete(key);}
 };
}
// Directory capability double: native permission and IndexedDB transactions are
// covered by browser suites; this checks the production folder adapter itself.
function directory(){
 let clock=0,failClose=false;const stats={bodies:0},missing=()=>Object.assign(Error('missing'),{name:'NotFoundError'});
 function dir(){const files=new Map(),dirs=new Map();return {kind:'directory',files,dirs,queryPermission:async()=>'granted',
  async getDirectoryHandle(name,{create=false}={}){if(!dirs.has(name)){if(!create)throw missing();dirs.set(name,dir());}return dirs.get(name);},
  async getFileHandle(name,{create=false}={}){if(!files.has(name)){if(!create)throw missing();files.set(name,{text:'',stamp:++clock});}return {kind:'file',
   async getFile(){const value=files.get(name);if(!value)throw missing();return {size:Buffer.byteLength(value.text),lastModified:value.stamp,async text(){stats.bodies++;return value.text;}};},
   async createWritable(){let next;return {async write(text){next=text;},async close(){if(failClose&&name.endsWith('.json'))throw Error('close failed');files.set(name,{text:next,stamp:++clock});},async abort(){}};}
  };},async removeEntry(name){files.delete(name);},async *entries(){for(const key of files.keys())yield [key,await this.getFileHandle(key)];}};}
 return {handle:dir(),stats,failClose(value){failClose=value;}};
}
const lockQueues=new Map();context.navigator={locks:{request(name,fn){const prior=lockQueues.get(name)||Promise.resolve(),next=prior.catch(()=>{}).then(fn);lockQueues.set(name,next);return next;}}};
async function check(name,fn){try{await fn();checks.push({name,passed:true});console.log('PASS',name);}catch(error){checks.push({name,passed:false,error:error.stack});console.error('FAIL',name,error.message);}}
function ready(mode='explore'){const c=S.create('first-night',mode,'PLB-2R');return {c,payload:S.export(c),observation:P.observe(c.state,{started:false})};}
function archive(pair){const completed=P.create(P.observe(pair.state,{started:true}),S.export(pair),identity()),next=ready();return P.rotate(completed,next.observation,next.payload,{...identity(),reason:'mode-change'});}
function nearLimit(base){
 const value=clone(base),p=value.progress; p.history=[];
 const original=base.progress.history[0];
 for(let n=0;n<34;n++)p.history.push({...clone(original),attemptId:identity().id,status:'abandoned',result:null});
 let remaining=LAB.saves.maxPlayerBytes-512-Buffer.byteLength(JSON.stringify(value));
 assert.ok(remaining>0);
 for(const record of p.history){const count=Math.min(remaining,1024*1024-record.payload.length-8);record.payload+=' '.repeat(count);remaining-=count;}
 assert.equal(remaining,0);assert.equal(Buffer.byteLength(JSON.stringify(value)),LAB.saves.maxPlayerBytes-512);return value;
}
(async()=>{
 const pair=processPair(S),progress=archive(pair),payload=progress.current.payload;
 const a=memory(),m=LAB.saves.create(a),owner=await m.createProfile('Player'),foreign=await m.createProfile('Other');let current;
 await check('schema 1 roundtrip remains supported and schema 2 upgrade retains its recovery copy',async()=>{
  const old=await m.save({operatorId:owner.operatorId,displayName:'Legacy',payload});assert.equal(m.parse(m.backup(old)).schemaVersion,1);
  current=await m.save({operatorId:owner.operatorId,displayName:'Player',payload,progress,previous:old});assert.equal(current.schemaVersion,2);assert.equal(current.slotId,old.slotId);
  assert.equal(current.progress.history,progress.history,'Validated immutable history is reused without cloning');
  assert.ok(Object.isFrozen(current.progress.history));assert.ok(Object.isFrozen(current.progress.history[0]));
  assert.notEqual(current.progress.current,progress.current,'The mutable current attempt is detached from the caller');
  const backup=await m.read(old.slotId,owner.operatorId,'backups');assert.equal(backup.schemaVersion,1);assert.equal(backup.payload,old.payload);assert.equal(backup.progress,undefined);
 });
 await check('schema 2 roundtrip preserves complete historical sessions, scores and current payload',async()=>{
  const value=m.parse(m.backup(current)),loaded=await m.read(current.slotId,owner.operatorId);
  assert.deepEqual(clone(value.progress),clone(progress));assert.deepEqual(clone(loaded.progress),clone(progress));assert.equal(loaded.payload,loaded.progress.current.payload);
  assert.equal(P.summary(loaded.progress).completed,1);assert.equal(loaded.progress.history[0].payload,S.export(pair));assert.ok(loaded.progress.history[0].result.eyes.length===2);
  assert.deepEqual(clone(await P.restore(value.progress)),clone(progress),'Admission replay preserves a valid archive');
  const legacy=P.create(P.observe(pair.state,{},'modeled-checks-v1'),S.export(pair),identity());
  legacy.scoringVersion='modeled-checks-v1';legacy.current.result.scoringVersion='modeled-checks-v1';
  const oldScore=legacy.current.result.score,old=clone(P.rotate(legacy,ready().observation,ready().payload,identity()));old.scoringVersion='modeled-checks-v1';
  const restored=await P.restore(old);assert.equal(restored.history[0].result.score,oldScore);assert.equal(restored.history[0].result.scoringVersion,'modeled-checks-v1');
  const updated=P.update(restored,ready().observation,ready().payload);assert.equal(updated.scoringVersion,P.scoringVersion);
  const summary=P.summary(updated).byMode.guided;assert.equal(summary.completed,1);assert.equal(summary.legacy,1);assert.equal(summary.score,null);assert.equal(summary.accuracy,null);assert.equal(summary.passed,0);
  const currentUpdated=P.update(await P.restore(legacy),P.observe(pair.state),S.export(pair));assert.equal(currentUpdated.current.result.scoringVersion,P.scoringVersion);
  const before=JSON.stringify(progress);let checks=0;
  assert.equal(await P.restore(progress,{isCurrent:()=>++checks<3}),null,'A request invalidated between replays cannot publish');assert.equal(JSON.stringify(progress),before);
  const translated=clone(progress);translated.history[0].result.eyes[0].checks[0].label='Old wording';
  assert.equal((await P.restore(translated)).history[0].result.eyes[0].checks[0].label,progress.history[0].result.eyes[0].checks[0].label,'Narrative changes do not invalidate original session data');
 });
 await check('inconsistent payload or player identities fail before the existing record is touched',async()=>{
  const before=clone(a.data.saves.get(current.slotId)),count=a.stats.writes,bad=clone(progress);bad.current.payload=S.export(pair);
  await assert.rejects(()=>m.save({operatorId:owner.operatorId,displayName:'Bad',payload,progress:bad,previous:current}));
  const forged=clone(progress);forged.current.caseId='forged';await assert.rejects(()=>m.save({operatorId:owner.operatorId,displayName:'Bad',payload,progress:forged,previous:current}));
  assert.equal(a.stats.writes,count);assert.deepEqual(a.data.saves.get(current.slotId),before);
  for(const embedded of ['{"format":',current.progress.history[0].payload.slice(0,-1)+',"extra":'+ '[{"x":'.repeat(16000)+'0'+'}]'.repeat(16000)+'}',JSON.stringify({...JSON.parse(payload),events:[{type:'START',extra:true}]})]){
   const invalid=clone(current);invalid.progress.history[0].payload=embedded;
   assert.throws(()=>m.parse(JSON.stringify(invalid)),error=>error.name!=='RangeError');
   await assert.rejects(()=>m.save({operatorId:owner.operatorId,displayName:'Bad nested history',payload,progress:invalid.progress,previous:current}));
   assert.equal(a.stats.writes,count);assert.deepEqual(a.data.saves.get(current.slotId),before);
  }
  for(const location of ['history','current']){
   const forged=clone(progress),record=location==='history'?forged.history[0]:clone(forged.history[0]);
   record.payload=S.export(S.create('first-night','guided','PLB-2R'));
   if(location==='current'){forged.current=record;forged.history=[];forged.guide.attemptId=record.attemptId;}
   P.validate(forged); // Structurally valid; only authoritative replay exposes the mismatch.
   await assert.rejects(()=>P.restore(forged),error=>error.code==='PLAYER_PROGRESS_INVALID');
  }
  const forgedScore=clone(progress),r=forgedScore.history[0].result;
  for(const eye of r.eyes)for(const check of eye.checks)check.status='pass';
  r.passed=r.eyes.reduce((n,e)=>n+e.checks.length,0);r.failed=0;r.unknown=0;r.score=100;r.accuracy=100;r.verdict='pass';
  P.validate(forgedScore);await assert.rejects(()=>P.restore(forgedScore),error=>error.code==='PLAYER_PROGRESS_INVALID');
  assert.equal(a.stats.writes,count);assert.deepEqual(a.data.saves.get(current.slotId),before);
 });
 await check('schema 2 cannot silently downgrade by omitting history on save',async()=>{
  await assert.rejects(()=>m.save({operatorId:owner.operatorId,displayName:'Drop history',payload,previous:current}));assert.equal(a.data.saves.get(current.slotId).progress.history.length,1);
 });
 await check('renaming and recovery retain the entire player archive under the same slot identity',async()=>{
  const old=current;current=await m.rename(current,'Renamed');assert.equal(current.slotId,old.slotId);assert.deepEqual(clone(current.progress),clone(old.progress));
  assert.equal((await m.read(current.slotId,owner.operatorId,'backups')).storageRevision,old.storageRevision);
  await m.delete(current);const recovery=await m.read(current.slotId,owner.operatorId,'backups');assert.deepEqual(clone(recovery.progress),clone(current.progress));assert.equal(await a.read('saves',current.slotId),null);
  current=await m.save({operatorId:owner.operatorId,displayName:'Restored copy',payload,progress:recovery.progress});assert.notEqual(current.slotId,recovery.slotId);
 });
 await check('indexed archive lists read headers only and never replay historical sessions',async()=>{
  const original=S.import;let replays=0;S.import=()=>{replays++;throw Error('unexpected replay');};a.stats.reads=0;a.stats.lists=0;
  try{for(let n=0;n<3;n++){const listed=await m.slots(owner.operatorId);assert.equal(listed.items.length,1);assert.equal(listed.items[0].schemaVersion,2);assert.ok(!('progress' in listed.items[0]));assert.ok(!('payload' in listed.items[0]));}
   assert.equal(a.stats.reads,0);assert.equal(a.stats.lists,0);assert.equal(replays,0);await m.read(current.slotId,owner.operatorId);assert.equal(replays,0);
  }finally{S.import=original;}
 });
 await check('concurrent writers publish one complete payload/history pair and reject the stale revision',async()=>{
  const second=LAB.saves.create(a),old=current;
  const results=await Promise.allSettled([m.save({operatorId:owner.operatorId,displayName:'A',payload,progress,previous:old}),second.save({operatorId:owner.operatorId,displayName:'B',payload,progress,previous:old})]);
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.equal(results.find(x=>x.status==='rejected').reason.code,'CONFLICT');current=results.find(x=>x.status==='fulfilled').value;
  const stored=await m.read(current.slotId,owner.operatorId);assert.equal(stored.payload,stored.progress.current.payload);assert.equal((await m.read(current.slotId,owner.operatorId,'backups')).storageRevision,old.storageRevision);
 });
 await check('delayed completion cannot mutate newer caller progress or mix it into the captured write',async()=>{
  const supplied=clone(progress),oldSeen=supplied.history[0].seen;let resume,entered;
  const started=new Promise(resolve=>entered=resolve);a.hold(()=>{entered();return new Promise(resolve=>resume=resolve);});
  const pending=m.save({operatorId:owner.operatorId,displayName:'Captured',payload,progress:supplied,previous:current});await started;
  supplied.history[0].seen=!oldSeen;resume();current=await pending;a.hold(null);
  assert.equal(supplied.history[0].seen,!oldSeen);assert.equal(current.progress.history[0].seen,oldSeen);assert.equal((await m.read(current.slotId,owner.operatorId)).progress.history[0].seen,oldSeen);
 });
 await check('write failure preserves previous current payload and all historical records',async()=>{
  const before=clone(a.data.saves.get(current.slotId)),backup=clone(a.data.backups.get(current.slotId));a.fail(true);
  await assert.rejects(()=>m.save({operatorId:owner.operatorId,displayName:'Failed',payload,progress,previous:current}),/write failed/);a.fail(false);
  assert.deepEqual(a.data.saves.get(current.slotId),before);assert.deepEqual(a.data.backups.get(current.slotId),backup);assert.equal(progress.history.length,1);
 });
 await check('ownership mismatch cannot read or overwrite another player archive',async()=>{
  await assert.rejects(()=>m.read(current.slotId,foreign.operatorId));await assert.rejects(()=>m.save({operatorId:foreign.operatorId,displayName:'Foreign',payload,progress,previous:current}));
  const imported=m.parse(m.backup(current));assert.equal(imported.operatorId,owner.operatorId);assert.equal(a.data.saves.get(current.slotId).operatorId,owner.operatorId);
 });
 await check('folder schema 2 files and warm metadata retain history without session replay',async()=>{
  const disk=directory(),adapter=LAB.storage.folder(disk.handle);await adapter.init();const manager=LAB.saves.create(adapter),p=await manager.createProfile('Folder');
  const large=clone(progress),padding=' '.repeat(800*1024);large.history[0].payload+=padding;
  for(let n=0;n<3;n++)large.history.push({...clone(large.history[0]),attemptId:identity().id});
  const garden={saveVersion:1,storyId:'le9000_garden',contentVersion:'1.0.0',hasVisitedGarden:true,cursor:null,readNodeIds:[],completedTopicIds:['origin'],logs:[],preferences:{typing:true,muted:true,volume:.35}};
  const value=await manager.save({operatorId:p.operatorId,displayName:'Large player',payload,progress:large,garden});assert.ok(Buffer.byteLength(JSON.stringify(value))>2*1024*1024);
  assert.equal((await manager.read(value.slotId,p.operatorId)).progress.history.length,4);const original=S.import;S.import=()=>{throw Error('unexpected replay');};
  try{await manager.slots(p.operatorId);disk.stats.bodies=0;const listed=await manager.slots(p.operatorId);assert.equal(listed.items.length,1);assert.equal(listed.items[0].schemaVersion,2);assert.equal(disk.stats.bodies,0);}finally{S.import=original;}
  disk.failClose(true);await assert.rejects(()=>manager.save({operatorId:p.operatorId,displayName:'Failed',payload,progress:large,previous:value}),/close failed/);disk.failClose(false);assert.equal((await manager.read(value.slotId,p.operatorId)).storageRevision,value.storageRevision);
  const retained=await manager.save({operatorId:p.operatorId,displayName:'Renamed player',payload,progress:large,previous:value});
  assert.deepEqual(clone(retained.garden),garden);assert.deepEqual(clone(manager.parse(manager.backup(retained)).garden),garden);
  assert.deepEqual(clone((await manager.read(value.slotId,p.operatorId,'backups')).garden),garden);
  const listed=await manager.slots(p.operatorId);assert.equal(listed.items.length,1);assert.equal(listed.items[0].invalid,undefined);assert.equal(listed.items[0].garden,undefined);
 });
 await check('32 MiB capacity failure occurs before storage and does not drop retained history',async()=>{
  const near=nearLimit(current),oversized=clone(near);oversized.progress.current.title+='x'.repeat(700);const before=a.stats.writes;
  await assert.rejects(()=>m.save({operatorId:owner.operatorId,displayName:oversized.displayName,payload:oversized.payload,progress:oversized.progress,previous:current}));assert.equal(a.stats.writes,before);assert.equal(oversized.progress.history.length,34);
 });
 await check('every accepted near-limit player backup can be imported again',async()=>{
  const near=nearLimit(current);LAB.saves.envelope(near,owner.operatorId);const text=m.backup(near),roundtrip=m.parse(text);
  assert.equal(roundtrip.progress.history.length,34);assert.equal(roundtrip.payload,near.payload);
 });
 const report={releaseSha256:source?null:crypto.createHash('sha256').update(html).digest('hex'),sourceInputs,passed:checks.filter(x=>x.passed).length,total:13,checks,method:source?'Source model/save/storage with deterministic memory and folder capability adapters; not release or native browser proof':'Bundled model/save/storage with deterministic memory and folder capability adapters; native storage exercised separately'};
 fs.writeFileSync(path.join(root,'test-results/player-storage'+(source?'-source':'')+'.json'),JSON.stringify(report,null,2));if(checks.some(x=>!x.passed))process.exitCode=1;
})().catch(error=>{console.error(error);process.exitCode=1;});
