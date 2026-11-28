'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');

async function indexScenario(){
 const check=(condition,message)=>{if(!condition)throw Error(message);};
 const id=prefix=>prefix+'-'+crypto.randomUUID(),name='afterimage-index-test-'+crypto.randomUUID(),operatorId=id('operator'),foreign=id('operator'),now=new Date().toISOString();
 const payload=LAB.application.capture().payload+' '.repeat(8192),ids=[];
 const old=await new Promise((resolve,reject)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>{for(const store of ['profiles','saves','backups','meta'])r.result.createObjectStore(store);};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 const record=i=>({format:'AFTERIMAGE-SAVE',schemaVersion:1,slotId:id('slot'),operatorId:i<900?operatorId:foreign,displayName:'Indexed '+i,mode:'training',createdAt:now,updatedAt:new Date(Date.UTC(2025,0,1,0,0,i)).toISOString(),storageRevision:id('revision'),payload});
 let template;
 await new Promise((resolve,reject)=>{const tx=old.transaction(['profiles','saves','backups'],'readwrite');
  for(const owner of [operatorId,foreign])tx.objectStore('profiles').put({operatorId:owner,displayName:'Owner',createdAt:now,lastActiveAt:now},owner);
  for(let i=0;i<1200;i++){const value=record(i);ids.push(value.slotId);tx.objectStore('saves').put(value,value.slotId);if(i===0){template=value;tx.objectStore('backups').put(value,value.slotId);}}
  tx.objectStore('saves').put({format:'broken'},id('slot'));tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
 });old.close();
 const adapter=LAB.storage.browser(name);await adapter.init();const manager=LAB.saves.create(adapter);
 const original={get:IDBObjectStore.prototype.get,getAll:IDBObjectStore.prototype.getAll,openCursor:IDBObjectStore.prototype.openCursor,indexGetAll:IDBIndex.prototype.getAll,indexCursor:IDBIndex.prototype.openCursor,sessionImport:LAB.session.import};
 const counts={payloadRequests:0,metadataRequests:0,sessionReplays:0};let proof;
 for(const method of ['get','getAll','openCursor'])IDBObjectStore.prototype[method]=function(...args){if(['saves','backups'].includes(this.name))counts.payloadRequests++;return original[method].apply(this,args);};
 IDBIndex.prototype.getAll=function(...args){if(this.objectStore.name.endsWith('-index'))counts.metadataRequests++;return original.indexGetAll.apply(this,args);};
 IDBIndex.prototype.openCursor=function(...args){if(this.objectStore.name.endsWith('-index'))counts.metadataRequests++;return original.indexCursor.apply(this,args);};
 LAB.session.import=function(...args){counts.sessionReplays++;return original.sessionImport.apply(this,args);};
 try{
  const listed=await manager.slots(operatorId);
  check(listed.items.length===900,'Owner-scoped migrated records');check(listed.warnings.length===1,'Malformed legacy record remains reported');
  check(listed.items.every(x=>x.operatorId===operatorId&&!('payload' in x)),'Metadata never includes a practice payload');
  check(counts.payloadRequests===0&&counts.sessionReplays===0,'Inventory must not read or replay payloads');check(counts.metadataRequests===2,'Two indexed requests independent of library size');
  const migratedTo=await new Promise((resolve,reject)=>{const r=indexedDB.open(name);r.onsuccess=()=>{const version=r.result.version;r.result.close();resolve(version);};r.onerror=()=>reject(r.error);});check(migratedTo===3,'Current database version includes quarantine');
  proof={records:1200,ownerRecords:900,metadataBytes:new TextEncoder().encode(JSON.stringify(listed.items)).length,legacyPayloadBytes:new TextEncoder().encode(payload).length*1200,...counts,migratedFrom:1,migratedTo};
  check(proof.metadataBytes<900*600,'Metadata transfer is bounded per record');
  check((await manager.slots(foreign)).items.length===300,'Owner index excludes other records');
  check((await manager.slots(operatorId,'backups')).items.length===1,'Existing recovery archive migrated');
  const chosen=listed.items.find(x=>x.slotId===template.slotId),renamed=await manager.rename(chosen,'After migration');
  check(renamed.payload===payload,'Rename lazily reads and retains the authoritative body');
  let wrongOwner=false;try{await adapter.deleteSlot(renamed.slotId,renamed.storageRevision,foreign);}catch(error){wrongOwner=error.code==='CONFLICT';}check(wrongOwner,'Atomic deletion rejects a foreign owner despite an exact revision');
  let stale=false;try{await manager.delete(chosen);}catch(error){stale=error.code==='CONFLICT';}check(stale,'Stale header cannot delete a newer revision');
  const current=(await manager.slots(operatorId)).items.find(x=>x.slotId===chosen.slotId);check(current.displayName==='After migration','Mutation atomically updates the index');
  await manager.delete(current);check(!(await manager.slots(operatorId)).items.some(x=>x.slotId===chosen.slotId),'Deletion removes the metadata atomically');
  const savedBackup=(await manager.slots(operatorId,'backups')).items.find(x=>x.slotId===chosen.slotId);check(savedBackup.storageRevision===renamed.storageRevision,'Delete backup preserves its exact revision');await manager.deleteRecovery(savedBackup);
  check((await manager.slots(operatorId,'backups')).items.length===0,'Recovery deletion removes its index');
  const broken={...template,slotId:id('slot'),storageRevision:id('revision'),payload:'not JSON'};await adapter.put('saves',broken.slotId,broken);
  const brokenHeader=(await manager.slots(operatorId)).items.find(x=>x.slotId===broken.slotId);check(!!brokenHeader,'Damaged practice retains a visible card');
  let bad=false;try{LAB.session.import((await manager.read(broken.slotId,operatorId)).payload);}catch(_){bad=true;}check(bad,'Load remains authoritative');await manager.delete(brokenHeader);
  const before=counts.payloadRequests;let blocked=false;try{await manager.deleteProfile(operatorId);}catch(_){blocked=true;}check(blocked,'Owner with archives cannot be deleted');check(counts.payloadRequests===before,'Owner dependency uses index counts, not full payloads');
 }finally{
  for(const method of ['get','getAll','openCursor'])IDBObjectStore.prototype[method]=original[method];IDBIndex.prototype.getAll=original.indexGetAll;IDBIndex.prototype.openCursor=original.indexCursor;LAB.session.import=original.sessionImport;adapter.close();
  await new Promise((resolve,reject)=>{const r=indexedDB.deleteDatabase(name);r.onsuccess=resolve;r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Test database still open'));});
 }
 return proof;
}

async function pagination({evaluate,wait,click,call,root}){
 const before=await evaluate('LAB.application.capture().payload'),owner=await evaluate('LAB.shell.status().operatorId');
 const originalView=await evaluate('({width:innerWidth,height:innerHeight,language:LAB.locale.get()})'),visualEvidence=[];
 const settle=()=>evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
 const shot=async(kind,language,width)=>{
  const group=kind==='saved'?'archive-pages':'archive-recovery-pages';
  await evaluate(`document.getElementById(${JSON.stringify(group)}).scrollIntoView({block:'center',behavior:'instant'})`);await settle();
  const geometry=await evaluate(`(()=>{const group=document.getElementById(${JSON.stringify(group)});return {horizontalOverflow:document.documentElement.scrollWidth>innerWidth+1,buttons:[...group.querySelectorAll('button')].map(button=>{const r=button.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {label:button.getAttribute('aria-label'),width:r.width,height:r.height,inside:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,uncovered:button.contains(document.elementFromPoint(x,y)),disabled:button.disabled};}),cardOverflow:[...document.querySelectorAll('#archive-list .archive-slot')].some(card=>card.scrollWidth>card.clientWidth+1)};})()`);
  assert.equal(geometry.horizontalOverflow,false,kind+' '+language+' '+width+' document overflow');assert.equal(geometry.cardOverflow,false,kind+' '+language+' '+width+' card overflow');
  assert.equal(geometry.buttons.length,2);assert.ok(geometry.buttons.every(button=>button.inside&&button.uncovered&&button.height>=44&&button.width>0),'Pagination buttons must be visible and unobscured: '+JSON.stringify(geometry));
  const filename='shell-archive-pagination-'+kind+'-'+language+'-'+width+'.png',image=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  fs.writeFileSync(path.join(root,'test-results',filename),Buffer.from(image.data,'base64'));visualEvidence.push({kind,language,width,filename,...geometry});
 };
 const ids=await evaluate(`(async()=>{const adapter=LAB.storage.browser();await adapter.init();window.pageAuditAdapter=adapter;window.pageAuditImport=LAB.session.import;window.pageAuditReplays=0;LAB.session.import=(...args)=>{window.pageAuditReplays++;return window.pageAuditImport(...args);};const ids=[],payload=LAB.application.capture().payload,now=new Date().toISOString();for(let i=0;i<50;i++){const record={format:'AFTERIMAGE-SAVE',schemaVersion:1,slotId:'slot-'+crypto.randomUUID(),operatorId:${JSON.stringify(owner)},displayName:'Bulk '+String(i).padStart(4,'0'),mode:'training',createdAt:now,updatedAt:new Date(Date.now()+1000+i).toISOString(),storageRevision:'revision-'+crypto.randomUUID(),payload};ids.push(record.slotId);await adapter.put('saves',record.slotId,record);await adapter.put('backups',record.slotId,record);}LAB.shell.routeChanged('saves-page');return ids;})()`);
 try{
  await wait('document.getElementById("archive-count").textContent==="60"&&!document.getElementById("menu-continue").disabled');
  assert.equal(await evaluate('document.querySelectorAll("#archive-list .archive-slot").length'),24);
  assert.equal(await evaluate('document.querySelectorAll("#archive-recovery-list .archive-slot").length'),24);
  const first=await evaluate('[...document.querySelectorAll("#archive-list .archive-slot")].map(e=>e.dataset.slotCard)');
  await click('[data-shell="archive-next"]');const second=await evaluate('[...document.querySelectorAll("#archive-list .archive-slot")].map(e=>e.dataset.slotCard)');assert.equal(second.length,24);assert.equal(first.some(id=>second.includes(id)),false);
  await click('[data-shell="archive-next"]');assert.equal(await evaluate('document.querySelectorAll("#archive-list .archive-slot").length'),12);
  await evaluate('document.getElementById("archive-search").value="Bulk 0049";document.getElementById("archive-search").dispatchEvent(new Event("input",{bubbles:true}));');
  assert.equal(await evaluate('document.querySelectorAll("#archive-list .archive-slot").length'),1);assert.equal(await evaluate('document.querySelector("#archive-list h2").textContent'),'Bulk 0049');
  await evaluate('document.getElementById("archive-recovery-options").open=true');await click('[data-shell="recovery-next"]');assert.equal(await evaluate('document.querySelectorAll("#archive-recovery-list .archive-slot").length'),24);
  await evaluate('document.getElementById("archive-search").value="";document.getElementById("archive-search").dispatchEvent(new Event("input",{bubbles:true}));document.getElementById("archive-recovery-options").open=false;');
  const labels={'zh-CN':['上一页','下一页'],en:['Previous Page','Next Page'],ja:['前のページ','次のページ']};
  for(const language of ['zh-CN','en','ja'])for(const width of [1440,360]){
   await call('Emulation.setDeviceMetricsOverride',{width,height:width===360?800:1000,deviceScaleFactor:1,mobile:false});await evaluate('LAB.locale.set('+JSON.stringify(language)+')');
   await wait('document.querySelector(\'[data-shell="archive-next"]\').getAttribute("aria-label")==='+JSON.stringify(labels[language][1]));await settle();
   const actual=await evaluate('["archive-previous","archive-next","recovery-previous","recovery-next"].map(action=>document.querySelector("[data-shell="+action+"]").getAttribute("aria-label"))');assert.deepEqual(actual,[...labels[language],...labels[language]],language+' localized pagination labels');
   assert.equal(await evaluate('document.querySelectorAll("#archive-list .archive-slot").length'),24);await shot('saved',language,width);
   if(language==='en'){await evaluate('document.getElementById("archive-recovery-options").open=true');await shot('recovery',language,width);await evaluate('document.getElementById("archive-recovery-options").open=false');}
  }
  assert.equal(await evaluate('window.pageAuditReplays'),0);assert.equal(await evaluate('LAB.application.capture().payload'),before);
  return {cardsPerPage:24,visibleSavedCardsMax:24,visibleRecoveryCardsMax:24,totalRecords:60,sessionReplays:0,visualEvidence};
 }finally{
  await call('Emulation.setDeviceMetricsOverride',{width:originalView.width,height:originalView.height,deviceScaleFactor:1,mobile:false});await evaluate('LAB.locale.set('+JSON.stringify(originalView.language)+')');
  await evaluate(`(async()=>{LAB.session.import=window.pageAuditImport;for(const id of ${JSON.stringify(ids)}){await pageAuditAdapter.remove('saves',id);await pageAuditAdapter.remove('backups',id);}pageAuditAdapter.close();document.getElementById('archive-search').value='';document.getElementById('archive-search').dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('archive-recovery-options').open=false;LAB.shell.routeChanged('saves-page');})()`);
  await wait('document.getElementById("archive-count").textContent==="10"&&!document.getElementById("menu-continue").disabled');
 }
}

module.exports={indexScenario,run:evaluate=>evaluate('('+indexScenario.toString()+')()'),pagination};
