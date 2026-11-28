'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');

// Deterministic directory capability double, not a native folder grant. File
// stamps change on each write, and body transfers are counted independently.
function directory(){
 let permission='granted',clock=1;const stats={files:0,bodies:0,bytes:0};
 const missing=()=>Object.assign(Error('missing'),{name:'NotFoundError'});
 function create(){const files=new Map(),dirs=new Map();return {kind:'directory',files,dirs,
  queryPermission:async()=>permission,requestPermission:async()=>{throw Error('No implicit authorization');},
  set(name,text){files.set(name,{text,stamp:clock++});},
  async getDirectoryHandle(name,{create:allow=false}={}){if(!dirs.has(name)){if(!allow)throw missing();dirs.set(name,create());}return dirs.get(name);},
  async getFileHandle(name,{create:allow=false}={}){if(!files.has(name)){if(!allow)throw missing();this.set(name,'');}const owner=this;return {kind:'file',
   async getFile(){stats.files++;const entry=files.get(name);if(!entry)throw missing();return {size:Buffer.byteLength(entry.text),lastModified:entry.stamp,text:async()=>{stats.bodies++;stats.bytes+=Buffer.byteLength(entry.text);return entry.text;}};},
   async createWritable(){let next;return {write:async text=>{next=text;},close:async()=>owner.set(name,next),abort:async()=>{}};}
  };},
  async removeEntry(name){files.delete(name);},async *entries(){for(const name of files.keys())yield [name,await this.getFileHandle(name)];}
 };}
 return {handle:create(),stats,reset(){for(const key of Object.keys(stats))stats[key]=0;},permission(value){permission=value;}};
}

module.exports=async function({LAB,payload}){
 const disk=directory(),adapter=LAB.storage.folder(disk.handle);await adapter.init();const manager=LAB.saves.create(adapter);
 const owner=await manager.createProfile('Metadata owner'),other=await manager.createProfile('Other owner');
 const seed=await manager.save({operatorId:owner.operatorId,displayName:'seed',payload});
 const folder=disk.handle.dirs.get('Save Data').dirs.get('saves');folder.files.clear();
 const body='large practice body '.repeat(4096),records=[];
 for(let i=0;i<1200;i++){
  const value={...seed,slotId:'slot-'+crypto.randomUUID(),operatorId:i<1000?owner.operatorId:other.operatorId,displayName:'Practice '+String(i).padStart(4,'0'),updatedAt:new Date(Date.UTC(2025,0,1,0,0,i)).toISOString(),payload:body};
  records.push(value);folder.set(value.slotId+'.json',JSON.stringify(value));
 }
 const originalImport=LAB.session.import;let replays=0;LAB.session.import=()=>{replays++;throw Error('Listing must not replay');};
 let proof;
 try{
  disk.reset();const first=await manager.slots(owner.operatorId),cold={...disk.stats};
  assert.equal(first.items.length,1000);assert.equal(first.warnings.length,0);assert.equal(cold.bodies,1200);
  assert.ok(first.items.every(value=>!('payload' in value)&&value.operatorId===owner.operatorId));
  assert.equal(first.items[0].displayName,'Practice 0999');
  disk.reset();const second=await manager.slots(owner.operatorId),warm={...disk.stats};
  assert.equal(second.items.length,1000);assert.equal(warm.bodies,0);assert.equal(warm.bytes,0);assert.equal(warm.files,1200);assert.equal(replays,0);
  const changed={...records[0],displayName:'Externally changed',storageRevision:'revision-'+crypto.randomUUID()};folder.set(changed.slotId+'.json',JSON.stringify(changed));
  disk.reset();const updated=await manager.slots(owner.operatorId);assert.equal(disk.stats.bodies,1);assert.equal(updated.items.find(x=>x.slotId===changed.slotId).displayName,changed.displayName);
  await assert.rejects(()=>manager.rename(first.items.find(x=>x.slotId===changed.slotId),'Stale'),error=>error.code==='CONFLICT');
  assert.equal(JSON.parse(folder.files.get(changed.slotId+'.json').text).displayName,changed.displayName);
  // A structurally valid envelope with an invalid session remains inspectable,
  // exportable and deletable. Only loading the session should reject its body.
  const damaged=updated.items.find(x=>x.slotId===records[1].slotId);assert.equal((await manager.read(damaged.slotId,owner.operatorId)).payload,body);
  await manager.delete(damaged);assert.equal(folder.files.has(damaged.slotId+'.json'),false);
  const recovery=(await manager.slots(owner.operatorId,'backups')).items;assert.equal(recovery.length,1);await manager.deleteRecovery(recovery[0]);
  folder.set('slot-'+crypto.randomUUID()+'.json','{broken');
  const malformed=await manager.slots(owner.operatorId);assert.equal(malformed.items.length,999);assert.equal(malformed.warnings.length,1);
  const foreign=records[1000];await assert.rejects(()=>manager.read(foreign.slotId,owner.operatorId),/不属于/);
  // Separate adapters use the shared Web Lock; a stale metadata action cannot
  // rename the newer revision or restore a deleted file.
  const otherAdapter=LAB.storage.folder(disk.handle);await otherAdapter.init();const secondManager=LAB.saves.create(otherAdapter),selected=malformed.items[0];
  const competing=await Promise.allSettled([manager.rename(selected,'Winner A'),secondManager.rename(selected,'Winner B')]);
  assert.equal(competing.filter(x=>x.status==='fulfilled').length,1);assert.equal(competing.find(x=>x.status==='rejected').reason.code,'CONFLICT');
  // External tools may preserve size and modification time. Display caches are
  // advisory: deletion must force-read actual ownership, never trust that hint.
  const dependencyDisk=directory(),dependencyAdapter=LAB.storage.folder(dependencyDisk.handle);await dependencyAdapter.init();const dependencyManager=LAB.saves.create(dependencyAdapter);
  const ownerA=await dependencyManager.createProfile('A'),ownerB=await dependencyManager.createProfile('B'),dependency={...seed,operatorId:ownerA.operatorId};
  await dependencyAdapter.put('saves',dependency.slotId,dependency);await dependencyManager.slots(ownerA.operatorId);
  const entry=dependencyDisk.handle.dirs.get('Save Data').dirs.get('saves').files.get(dependency.slotId+'.json'),oldSize=entry.text.length;
  entry.text=JSON.stringify({...dependency,operatorId:ownerB.operatorId,storageRevision:'revision-'+crypto.randomUUID()});assert.equal(entry.text.length,oldSize);
  await assert.rejects(()=>dependencyManager.deleteProfile(ownerB.operatorId),/不能删除/);assert.ok(await dependencyAdapter.read('profiles',ownerB.operatorId));
  // Ownership may change after the manager precheck. The final locked deletion
  // must check owner as well as slot/revision, even if an external editor kept it.
  await dependencyAdapter.put('saves',dependency.slotId,dependency);const realRead=dependencyAdapter.read;
  dependencyAdapter.read=async(collection,key)=>{const value=await realRead(collection,key);if(collection==='saves'&&key===dependency.slotId){const currentEntry=dependencyDisk.handle.dirs.get('Save Data').dirs.get('saves').files.get(key+'.json');currentEntry.text=JSON.stringify({...value,operatorId:ownerB.operatorId});}return value;};
  await assert.rejects(()=>dependencyManager.delete(dependency),error=>error.code==='CONFLICT');dependencyAdapter.read=realRead;
  assert.equal((await dependencyAdapter.read('saves',dependency.slotId)).operatorId,ownerB.operatorId);
  disk.permission('denied');await assert.rejects(()=>manager.slots(owner.operatorId),/授权/);assert.equal(adapter.status,'AUTH REQUIRED');
  proof={records:1200,ownerRecords:1000,cold,warm,metadataBytes:Buffer.byteLength(JSON.stringify(second.items)),sessionReplays:replays,scope:'Directory capability double; first scan reads legacy envelopes, unchanged scans enumerate file stamps only; no native folder-picker claim'};
 }finally{LAB.session.import=originalImport;}
 return proof;
};
