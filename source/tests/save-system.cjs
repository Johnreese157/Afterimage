'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {load,root}=require('./load.cjs'),{LAB,context}=load();context.crypto=crypto.webcrypto;context.setTimeout=setTimeout;
// Targeted development check without claiming that an older release contains
// the edited adapters. Normal release verification still tests the full bundle.
const sourceCheck=process.argv.includes('--source'),sourceInputs={};
if(sourceCheck)for(const file of ['storage.js','save-manager.js']){
 const text=fs.readFileSync(path.join(root,'src',file),'utf8');sourceInputs[file]=crypto.createHash('sha256').update(text).digest('hex');require('node:vm').runInContext(text,context,{filename:file});
}
// Same-origin lock contract double shared by all folder adapter instances.
const lockQueues=new Map();
context.navigator={locks:{request(name,fn){const prior=lockQueues.get(name)||Promise.resolve(),next=prior.catch(()=>{}).then(fn);lockQueues.set(name,next);return next;}}};
const checks=[],check=async(name,fn)=>{try{await fn();checks.push({name,passed:true});console.log('PASS',name);}catch(e){checks.push({name,passed:false,error:e.stack});console.error('FAIL',name,e.message);}};
function memory(){
 const data=Object.fromEntries(['profiles','saves','backups','meta'].map(k=>[k,new Map()]));let failure=false;
 return {data,fail(value){failure=value;},read:async(c,k)=>data[c].get(k)||null,list:async c=>[...data[c].values()],put:async(c,k,v)=>{if(failure)throw Error('write failed');data[c].set(k,v);},
  async writeSlot(v,expected){if(failure)throw Error('write failed');const old=data.saves.get(v.slotId);if((old?.storageRevision??null)!==expected)throw LAB.storage.conflict();if(old)data.backups.set(v.slotId,old);data.saves.set(v.slotId,v);},
  async deleteSlot(k,revision){const old=data.saves.get(k);if(old.storageRevision!==revision)throw LAB.storage.conflict();data.backups.set(k,old);data.saves.delete(k);},
  async deleteRecovery(k,revision,operatorId){if(failure)throw Error('delete failed');const old=data.backups.get(k);if(!old||old.slotId!==k||old.storageRevision!==revision||old.operatorId!==operatorId)throw LAB.storage.conflict();data.backups.delete(k);},
  async updateProfile(value,expected){if(JSON.stringify(data.profiles.get(value.operatorId))!==JSON.stringify(expected))throw LAB.storage.conflict();data.profiles.set(value.operatorId,value);},
  async deleteProfile(id){if([...data.saves.values(),...data.backups.values()].some(x=>x.operatorId===id))throw Error('operator still has records');data.profiles.delete(id);}
 };
}
// File System Access contract double: exercises path, permissions, close failure,
// backup ordering and index-free enumeration, not native OS folder authorization.
function directory(){
 let permission='granted',failClose=false,failRemove=false;const files=new Map(),dirs=new Map();
 function dir(){const localFiles=new Map(),localDirs=new Map();return {kind:'directory',queryPermission:async()=>permission,requestPermission:async()=>{throw Error('Unexpected automatic permission request');},
  async getDirectoryHandle(name,{create=false}={}){if(!localDirs.has(name)){if(!create)throw Object.assign(Error('missing'),{name:'NotFoundError'});localDirs.set(name,dir());}return localDirs.get(name);},
  async getFileHandle(name,{create=false}={}){if(!localFiles.has(name)){if(!create)throw Object.assign(Error('missing'),{name:'NotFoundError'});localFiles.set(name,'');}return {kind:'file',getFile:async()=>({size:Buffer.byteLength(localFiles.get(name)),text:async()=>localFiles.get(name)}),createWritable:async()=>{let next;return {write:async text=>{next=text;},close:async()=>{if(failClose&&name.endsWith('.json'))throw Error('close failed');localFiles.set(name,next);},abort:async()=>{}};}};},
  async removeEntry(name){if(failRemove&&name.endsWith('.json'))throw Error('remove failed');localFiles.delete(name);},async *entries(){for(const key of localFiles.keys())yield [key,await this.getFileHandle(key)];},files:localFiles,dirs:localDirs};}
 const handle=dir();return {handle,permission:value=>{permission=value;},failClose:value=>{failClose=value;},failRemove:value=>{failRemove=value;}};
}
(async()=>{
 let metadataEvidence;let adapter=memory(),manager=LAB.saves.create(adapter),a,b,slot;const payload=LAB.session.export(LAB.session.create('first-night','guided'));
 await check('Duplicate operator names have independent stable identities',async()=>{a=await manager.createProfile('Same');b=await manager.createProfile('Same');assert.notEqual(a.operatorId,b.operatorId);assert.equal((await manager.profiles()).items.length,2);});
 await check('Save embeds only authoritative practice JSON and storage metadata',async()=>{slot=await manager.save({operatorId:a.operatorId,displayName:'Practice',payload});assert.equal(slot.payload,payload);assert.equal(LAB.session.import(slot.payload).state.caseId,'first-night');assert.equal(slot.format,'AFTERIMAGE-SAVE');assert.equal(slot.schemaVersion,1);assert.equal(slot.state,undefined);});
 await check('Ownership mismatch cannot read or overwrite another operator Slot',async()=>{await assert.rejects(()=>manager.read(slot.slotId,b.operatorId),/不属于/);await assert.rejects(()=>manager.save({operatorId:b.operatorId,displayName:'x',payload,previous:slot}),/不属于/);assert.equal(adapter.data.saves.get(slot.slotId),slot);});
 await check('Display-name edits retain IDs and associated practices',async()=>{const p=await manager.renameProfile(a.operatorId,'New');assert.equal(p.operatorId,a.operatorId);const renamed=await manager.rename(slot,'New Slot');assert.equal(renamed.slotId,slot.slotId);assert.equal(renamed.payload,payload);slot=renamed;});
 await check('Stale revisions reject overwrites and failed writes retain prior content',async()=>{const old=slot;slot=await manager.save({operatorId:a.operatorId,displayName:'v2',payload,previous:slot});await assert.rejects(()=>manager.save({operatorId:a.operatorId,displayName:'stale',payload,previous:old}),/其他页面/);adapter.fail(true);await assert.rejects(()=>manager.save({operatorId:a.operatorId,displayName:'fail',payload,previous:slot}),/write failed/);adapter.fail(false);assert.equal(adapter.data.saves.get(slot.slotId),slot);});
 await check('Deleting a Slot keeps the last record as a recoverable copy',async()=>{await manager.delete(slot);assert.equal(await adapter.read('saves',slot.slotId),null);assert.equal((await manager.read(slot.slotId,a.operatorId,'backups')).payload,payload);});
 await check('Bad envelopes, future versions and reports cannot become practice saves',async()=>{for(const text of ['{}','{"format":"LE9000-REPORT"}',JSON.stringify({...slot,schemaVersion:2}),JSON.stringify({...slot,slotId:'../../escape'})])assert.throws(()=>manager.parse(text));for(const input of ['{}',JSON.stringify({format:'LE9000-REPORT'}),JSON.stringify({...JSON.parse(payload),replayVersion:999})])await assert.rejects(()=>manager.save({operatorId:a.operatorId,displayName:'bad',payload:input}));require('./session-identity.cjs').run({source:sourceCheck});});
 await check('Legacy replay still requires explicit migration; original payload remains untouched',async()=>{const text=fs.readFileSync(path.join(root,'tests/fixtures/v070-rule9-pd.json'),'utf8');assert.throws(()=>LAB.session.import(text),e=>e.code==='LEGACY_CONFIRMATION_REQUIRED');const migrated=LAB.session.import(text,{allowLegacyReplay:true});assert.ok(migrated.migration);const saved=await manager.save({operatorId:a.operatorId,displayName:'copy',payload:LAB.session.export(migrated)});assert.equal(JSON.parse(saved.payload).replayVersion,LAB.session.replayVersion);assert.equal(JSON.parse(text).replayVersion,9);});
 await check('One damaged record does not hide other operators or Slots',async()=>{adapter.data.saves.set('bad',{format:'broken'});const s=await manager.slots(a.operatorId);assert.equal(s.items.length,1);assert.equal(s.warnings.length,1);assert.equal((await manager.slots(b.operatorId)).items.length,0);});
 await check('Names stay text and bounded; filesystem IDs are validated',async()=>{assert.equal(LAB.saves.name(' <img onerror=x> '),'<img onerror=x>');assert.throws(()=>LAB.saves.name(' '));assert.throws(()=>LAB.saves.name('a'.repeat(61)));assert.equal(LAB.saves.validId('../slot'),false);assert.equal(LAB.saves.validId(slot.slotId),true);});
 await check('Folder initialization never prompts and denied access cannot report READY',async()=>{const d=directory();d.permission('prompt');const f=LAB.storage.folder(d.handle);await assert.rejects(()=>f.init(),/重新授权/);assert.equal(f.status,'AUTH REQUIRED');});
 await check('Folder writes, backup-before-overwrite and stream-close failures are explicit',async()=>{const d=directory(),f=LAB.storage.folder(d.handle);await f.init();const m=LAB.saves.create(f),p=await m.createProfile('Folder'),v=await m.save({operatorId:p.operatorId,displayName:'v1',payload});const v2=await m.save({operatorId:p.operatorId,displayName:'v2',payload,previous:v});assert.equal((await m.read(v.slotId,p.operatorId,'backups')).displayName,'v1');d.failClose(true);await assert.rejects(()=>m.save({operatorId:p.operatorId,displayName:'fail',payload,previous:v2}),/close failed/);assert.equal((await m.read(v.slotId,p.operatorId)).displayName,'v2');d.failClose(false);d.permission('denied');await assert.rejects(()=>f.read('saves',v.slotId),/授权已失效/);assert.equal(f.status,'AUTH REQUIRED');});
 await check('Folder enumeration recovers records without an index and isolates corrupt files',async()=>{const d=directory(),f=LAB.storage.folder(d.handle);await f.init();const m=LAB.saves.create(f),p=await m.createProfile('Folder');await m.save({operatorId:p.operatorId,displayName:'good',payload});const dir=d.handle.dirs.get('Save Data').dirs.get('saves');dir.files.set('slot-'+crypto.randomUUID()+'.json','{broken');const all=await m.slots(p.operatorId);assert.equal(all.items.length,1);assert.equal(all.warnings.length,1);await assert.rejects(()=>f.put('saves','../evil',{}),/无效存储路径/);metadataEvidence=await require('./storage-metadata.cjs')({LAB,payload});});
 await check('Permanent recovery deletion removes only the chosen copy and releases the empty operator dependency',async()=>{
  await require('./storage-recovery.cjs')(LAB,directory);
  for(const a of [memory(),LAB.storage.folder(directory().handle)]){
   if(a.init)await a.init();const m=LAB.saves.create(a),p=await m.createProfile('Recovery owner'),other=await m.createProfile('Other owner');
   const v1=await m.save({operatorId:p.operatorId,displayName:'Retained practice',payload}),v2=await m.save({operatorId:p.operatorId,displayName:'Updated practice',payload,previous:v1});
   const independent=await m.save({operatorId:other.operatorId,displayName:'Other recovery',payload});await m.delete(independent);
   await m.deleteRecovery(await m.read(v1.slotId,p.operatorId,'backups'));
   assert.equal(await a.read('backups',v1.slotId),null);assert.equal((await m.read(v2.slotId,p.operatorId)).storageRevision,v2.storageRevision);assert.equal((await m.read(independent.slotId,other.operatorId,'backups')).storageRevision,independent.storageRevision);
   await assert.rejects(()=>m.deleteProfile(p.operatorId));await m.delete(v2);await assert.rejects(()=>m.deleteProfile(p.operatorId));
   await m.deleteRecovery(await m.read(v2.slotId,p.operatorId,'backups'));await m.deleteProfile(p.operatorId);assert.equal(await a.read('profiles',p.operatorId),null);assert.ok(await a.read('profiles',other.operatorId));
  }
 });
 await check('Stale or foreign recovery deletion cannot remove a newer backup',async()=>{
  for(const a of [memory(),LAB.storage.folder(directory().handle)]){
   if(a.init)await a.init();const m=LAB.saves.create(a),p=await m.createProfile('Owner'),other=await m.createProfile('Other');
   const v1=await m.save({operatorId:p.operatorId,displayName:'v1',payload}),v2=await m.save({operatorId:p.operatorId,displayName:'v2',payload,previous:v1});
   const stale=await m.read(v1.slotId,p.operatorId,'backups');await m.save({operatorId:p.operatorId,displayName:'v3',payload,previous:v2});
   await assert.rejects(()=>m.deleteRecovery(stale),e=>e.code==='CONFLICT');
   const newer=await m.read(v1.slotId,p.operatorId,'backups');await assert.rejects(()=>m.deleteRecovery({...newer,operatorId:other.operatorId}),e=>e.code==='CONFLICT');
   assert.equal((await m.read(v1.slotId,p.operatorId,'backups')).storageRevision,v2.storageRevision);
   await m.deleteRecovery(newer);await assert.rejects(()=>m.deleteRecovery(newer),e=>e.code==='CONFLICT');
  }
 });
 await check('Recovery removal failure preserves the actual folder record and remains retryable',async()=>{
  const d=directory(),a=LAB.storage.folder(d.handle);await a.init();const m=LAB.saves.create(a),p=await m.createProfile('Folder');
  const v=await m.save({operatorId:p.operatorId,displayName:'Do not lose',payload});await m.delete(v);
  const before=await m.read(v.slotId,p.operatorId,'backups');d.failRemove(true);await assert.rejects(()=>m.deleteRecovery(before),/remove failed/);
  assert.equal(JSON.stringify(await m.read(v.slotId,p.operatorId,'backups')),JSON.stringify(before));await assert.rejects(()=>m.deleteProfile(p.operatorId));
  d.failRemove(false);await m.deleteRecovery(before);assert.equal(d.handle.dirs.get('Save Data').dirs.get('backups').files.has(v.slotId+'.json'),false);await m.deleteProfile(p.operatorId);
 });
 await check('Delayed profile rename cannot resurrect an operator deleted by another request',async()=>{
  for(const a of [memory(),LAB.storage.folder(directory().handle)]){
   if(a.init)await a.init();const m=LAB.saves.create(a),p=await m.createProfile('Original'),read=a.read;let resume;
   a.read=async(...args)=>{const value=await read(...args);await new Promise(r=>resume=r);return value;};
   const pending=m.renameProfile(p.operatorId,'Late');while(!resume)await new Promise(r=>setImmediate(r));await a.deleteProfile(p.operatorId);resume();
   await assert.rejects(()=>pending,e=>e.code==='CONFLICT');a.read=read;assert.equal(await a.read('profiles',p.operatorId),null);
  }
 });
 await check('Delayed profile rename cannot overwrite a newer name',async()=>{
  for(const a of [memory(),LAB.storage.folder(directory().handle)]){
   if(a.init)await a.init();const m=LAB.saves.create(a),p=await m.createProfile('Original'),read=a.read;let resume;
   a.read=async(...args)=>{const value=await read(...args);await new Promise(r=>resume=r);return value;};
   const pending=m.renameProfile(p.operatorId,'Stale');while(!resume)await new Promise(r=>setImmediate(r));a.read=read;await m.renameProfile(p.operatorId,'Winner');resume();
   await assert.rejects(()=>pending,e=>e.code==='CONFLICT');assert.equal((await a.read('profiles',p.operatorId)).displayName,'Winner');
  }
 });
 await check('Folder backend cannot become READY without usable cross-context write locks',async()=>{
  const navigator=context.navigator;try{
   for(const unavailable of [{},{locks:{request:async()=>{throw Error('Web Locks denied');}}}]){
    context.navigator=unavailable;const d=directory(),f=LAB.storage.folder(d.handle);await assert.rejects(()=>f.init(),/Web Locks/);assert.equal(f.status,'UNAVAILABLE');assert.equal(d.handle.dirs.size,0);
   }
  }finally{context.navigator=navigator;}
 });
 await check('Active calibration reserves cancellation capacity so the last accepted practice still restores',async()=>{
  const S=LAB.session;let c=S.create('first-night');
  for(const e of [{type:'TC_INSTALL',fixture:'F45'},{type:'TC_ENTER'},{type:'TC_RUN'}])c=S.dispatch(c,e);
  while(c.events.length<S.limits.events-1)c=S.dispatch(c,{type:'START'});
  assert.equal(c.state.tracerCalibration.status,'running');
  const before=S.export(c);assert.throws(()=>S.dispatch(c,{type:'START'}),e=>e.code==='EVENT_LIMIT');assert.equal(S.export(c),before);
  const recovered=S.import(before);assert.equal(recovered.state.tracerCalibration.status,'ready');assert.equal(recovered.resumedPaused,true);assert.equal(recovered.events.length,S.limits.events);
 });
 await check('Polishing-wheel recovery reserves both STOP and inertia completion, including an already coasting save',async()=>{
  const S=LAB.session;
  for(const coasting of [false,true]){
   let c=S.create('first-night','guided','PLB-2R');
   c=S.dispatch(c,{type:'MENU'});for(let i=0;c.state.menuCursor!=='DRESSING'&&i<12;i++)c=S.dispatch(c,{type:'CURSOR'});c=S.dispatch(c,{type:'SELECT'});
   for(const e of [{type:'DRESS_SELECT',wheel:'POLISH',tool:'WA4000'},{type:'DRESS_SOAK'},{type:'START'}])c=S.dispatch(c,e);
   assert.equal(c.state.maintenance.dressing.running,true);if(coasting)c=S.dispatch(c,{type:'STOP'});
   const reserve=coasting?1:2;while(c.events.length<S.limits.events-reserve)c=S.dispatch(c,{type:'CURSOR'});
   const before=S.export(c);assert.throws(()=>S.dispatch(c,{type:'CURSOR'}),e=>e.code==='EVENT_LIMIT');assert.equal(S.export(c),before);
   const recovered=S.import(before);assert.equal(recovered.state.maintenance.dressing.running,false);assert.equal(recovered.state.maintenance.dressing.coasting,0);assert.equal(recovered.resumedPaused,true);assert.equal(recovered.events.length,S.limits.events);
  }
 });
 await check('Rules 19 through 21 require confirmed assessment recomputation while original practice files remain unchanged',async()=>{
  await require('./calibration-evidence-cases.cjs').history(LAB);
  const S=LAB.session;
  for(const replayVersion of [19,20,21]){const raw=JSON.parse(S.export(S.create('first-night')));raw.replayVersion=replayVersion;const text=JSON.stringify(raw);assert.throws(()=>S.import(text),e=>e.code==='LEGACY_CONFIRMATION_REQUIRED');const restored=S.import(text,{allowLegacyReplay:true});assert.equal(restored.state.deviceType,undefined);assert.equal(restored.migration.fromReplay,replayVersion);assert.equal(restored.migration.toReplay,S.replayVersion);assert.equal(JSON.stringify(raw),text);}
  let c=S.create('first-night','guided','PLB-2R');for(const e of [{type:'TC_INSTALL',fixture:'F45'},{type:'TC_ENTER'},{type:'TC_RUN'},{type:'TC_FINISH'}])c=S.dispatch(c,e);
  for(const replayVersion of [20,21]){
   const raw=JSON.parse(S.export(c));raw.replayVersion=replayVersion;const original=JSON.stringify(raw);
   assert.throws(()=>S.import(original),e=>e.code==='LEGACY_CONFIRMATION_REQUIRED'&&e.message.includes(String(S.replayVersion)));
   const restored=S.import(original,{allowLegacyReplay:true});assert.equal(restored.state.deviceType,'PLB-2R');assert.equal(restored.migration.fromReplay,replayVersion);assert.equal(restored.migration.toReplay,S.replayVersion);
   assert.equal(JSON.stringify(raw),original);assert.equal(S.import(S.export(restored)).migration.fromReplay,replayVersion);
  }
 });
 const file=path.join(root,'release/FE-100-LAB-v1.0.0.html');fs.writeFileSync(path.join(root,sourceCheck?'test-results/save-system-source.json':'test-results/save-system.json'),JSON.stringify({releaseSha256:sourceCheck?null:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),sourceInputs,metadataEvidence,passed:checks.filter(c=>c.passed).length,total:checks.length,checks,method:sourceCheck?'Source storage/save-manager with existing bundle core and deterministic adapter doubles; not a release verification':'Actual save manager with deterministic adapter doubles; not native folder-picker proof'},null,2));if(checks.some(c=>!c.passed))process.exitCode=1;
})();
