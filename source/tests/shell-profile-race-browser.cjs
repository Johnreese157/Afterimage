'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async({evaluate,click,select,check,call,root,acknowledgeFailure})=>{
 const wait=async expression=>{for(let i=0;i<200;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,20));}throw Error('Profile race timeout: '+expression);};
 const confirm=async name=>{await wait('document.getElementById("shell-dialog").open');if(name)await evaluate(`document.getElementById('shell-name').value=${JSON.stringify(name)}`);await click('#shell-confirm');};
 const discard=async()=>{await wait('document.getElementById("shell-dialog").open&&!document.getElementById("shell-discard").hidden');await click('#shell-discard');};
 const settle=()=>new Promise(r=>setTimeout(r,120));
 const create=async name=>{
  const before=await evaluate('LAB.shell.status().operatorId');await click('#archive-content [data-shell="profile-create"]');await confirm(name);await settle();
  if(await evaluate('document.getElementById("shell-dialog").open'))await discard();
  await wait('LAB.shell.status().operatorId!=='+JSON.stringify(before));return evaluate('LAB.shell.status().operatorId');
 };
 // Delay the completion of the actual user mutation, independent of which
 // supporting indexes or reads the adapter includes in its transaction.
 const hold=async target=>evaluate(`(()=>{
  const target=${JSON.stringify(target)},method=target.operation,original=IDBObjectStore.prototype[method];
  window.profileRace={restore:()=>{IDBObjectStore.prototype[method]=original;}};
  IDBObjectStore.prototype[method]=function(...args){
   const result=original.apply(this,args),key=method==='delete'?args[0]:args[1];
   if(this.name!==target.store||this.transaction.mode!=='readwrite'||target.key!==undefined&&key!==target.key)return result;
   profileRace.restore();const tx=this.transaction,complete=tx.oncomplete;
   if(typeof complete!=='function')throw Error('Storage transaction lacks a completion handler');
   tx.oncomplete=e=>{profileRace.held={store:this.name,operation:method,mode:tx.mode,key};profileRace.resume=()=>complete.call(tx,e);};
   return result;
  };
 })()`);
 await evaluate('LAB.application.navigate("saves-page")');await wait('!!document.getElementById("archive-operator")');
 const a=await create('Race owner A'),b=await create('Race owner B');
 await check('Delayed operator creation cannot replace a newer selection or open a stale dirty prompt',async()=>{
  await hold({store:'profiles',operation:'put'});
  await click('#archive-content [data-shell="profile-create"]');await confirm('Delayed new owner');await wait('!!profileRace.resume');
  assert.equal(await evaluate('profileRace.held.store+":"+profileRace.held.operation+":"+profileRace.held.mode'),'profiles:put:readwrite');
  await select('archive-operator',a);await discard();await wait('LAB.shell.status().operatorId==='+JSON.stringify(a));
  const before=await evaluate('LAB.application.capture().payload');await evaluate('profileRace.resume()');await settle();
  assert.equal(await evaluate('LAB.shell.status().operatorId'),a);assert.equal(await evaluate('document.getElementById("shell-dialog").open'),false,'Old creation must not ask to replace the newer practice');assert.equal(await evaluate('LAB.application.capture().payload'),before);
 });
 await check('Delayed operator deletion cannot detach a newer operator and practice',async()=>{
  const empty=await create('Empty deletion test');
  const persisted=()=>evaluate(`(async()=>{const adapter=LAB.storage.browser();await adapter.init();try{const manager=LAB.saves.create(adapter);return {exists:!!await adapter.read('profiles',${JSON.stringify(empty)}),saves:(await manager.slots(${JSON.stringify(empty)})).items.length,backups:(await manager.slots(${JSON.stringify(empty)},'backups')).items.length};}finally{adapter.close();}})()`);
  await click('#archive-content [data-shell="save"]');await wait('!!LAB.shell.status().slotId&&!LAB.shell.status().saveBusy');
  const slot=await evaluate('LAB.shell.status().slotId');
  await evaluate('document.getElementById("archive-profile-options").open=true');
  await click('#archive-content [data-shell="profile-delete"]');await wait('document.getElementById("archive-read-status").textContent.includes("还有存档")');
  assert.equal(await evaluate('document.getElementById("shell-dialog").open'),false);assert.equal((await persisted()).saves,1);
  await click('[data-shell="delete"][data-slot="'+slot+'"]');await confirm();await wait('!document.querySelector(".archive-list [data-slot=\\"'+slot+'\\"]")');
  await click('#archive-content [data-shell="profile-delete"]');await wait('document.getElementById("archive-recovery-options").open');
  assert.match(await evaluate('document.getElementById("archive-read-status").textContent'),/恢复区仍有副本/);assert.deepEqual(await persisted(),{exists:true,saves:0,backups:1});
  await click('[data-shell="recovery-delete"][data-slot="'+slot+'"]');await confirm();await wait('!document.querySelector("[data-shell=recovery-delete][data-slot=\\"'+slot+'\\"]")');
  const beforeDelete=await evaluate('({payload:LAB.application.capture().payload,progress:LAB.shell.playerStatus().progress})');
  assert.equal(await evaluate('LAB.application.status().dirty'),true);
  await click('#archive-content [data-shell="profile-delete"]');await wait('document.getElementById("shell-dialog").open');
  assert.ok((await evaluate('document.getElementById("shell-dialog-text").textContent')).includes('Empty deletion test'));
  assert.match(await evaluate('document.getElementById("shell-dialog-text").textContent'),/未保存.*丢弃/);
  assert.equal(await evaluate('document.getElementById("shell-discard").hidden'),true,'Deletion has one explicit discard confirmation, not a save-then-delete loop');
  for(const language of ['en','ja','zh-CN']){
   await evaluate('LAB.locale.set('+JSON.stringify(language)+')');await settle();
   const text=await evaluate('document.getElementById("shell-dialog-text").textContent');assert.ok(text.includes('Empty deletion test'));
   if(language==='en')assert.doesNotMatch(text,/[\u3400-\u9fff\u3040-\u30ff]/);
   const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,'test-results','operator-delete-'+language+'.png'),Buffer.from(shot.data,'base64'));
  }
  await click('#shell-cancel');await settle();assert.deepEqual(await persisted(),{exists:true,saves:0,backups:0});
  assert.deepEqual(await evaluate('({payload:LAB.application.capture().payload,progress:LAB.shell.playerStatus().progress})'),beforeDelete);
  await evaluate('window.profileDeleteOriginal=IDBObjectStore.prototype.delete;IDBObjectStore.prototype.delete=function(...args){const result=profileDeleteOriginal.apply(this,args);if(this.name==="profiles"){const tx=this.transaction;queueMicrotask(()=>tx.abort());}return result;}');
  try{await click('#archive-content [data-shell="profile-delete"]');await confirm();await wait('document.getElementById("shell-message").textContent.includes("存储事务已取消")');assert.deepEqual(await persisted(),{exists:true,saves:0,backups:0});assert.deepEqual(await evaluate('({payload:LAB.application.capture().payload,progress:LAB.shell.playerStatus().progress})'),beforeDelete);}
  finally{await evaluate('IDBObjectStore.prototype.delete=profileDeleteOriginal;delete window.profileDeleteOriginal');}
  await acknowledgeFailure();assert.deepEqual(await persisted(),{exists:true,saves:0,backups:0});assert.deepEqual(await evaluate('({payload:LAB.application.capture().payload,progress:LAB.shell.playerStatus().progress})'),beforeDelete);
  await click('#archive-content [data-shell="profile-delete"]');await confirm();await wait('document.getElementById("shell-message").textContent.includes("操作员已删除")');
  assert.deepEqual(await persisted(),{exists:false,saves:0,backups:0});assert.equal(await evaluate('LAB.shell.status().operatorId'),null);assert.equal(await evaluate('LAB.application.capture().payload'),beforeDelete.payload);assert.equal(await evaluate('LAB.shell.playerStatus().progress'),null);
  await select('archive-operator',a);await wait('LAB.shell.status().operatorId==='+JSON.stringify(a));
  await hold({store:'profiles',operation:'delete',key:a});
  await click('#archive-content [data-shell="profile-delete"]');await confirm();await wait('!!profileRace.resume');
  assert.deepEqual(await evaluate('profileRace.held'),{store:'profiles',operation:'delete',mode:'readwrite',key:a});
  await select('archive-operator',b);await discard();await wait('LAB.shell.status().operatorId==='+JSON.stringify(b));
  const before=await evaluate('({payload:LAB.application.capture().payload,status:LAB.application.status(),shell:LAB.shell.status()})');
  await evaluate('profileRace.resume()');await settle();
  assert.deepEqual(await evaluate('({payload:LAB.application.capture().payload,status:LAB.application.status(),shell:LAB.shell.status()})'),before);
 });
 await check('Delayed new-practice preference write cannot redirect after the user returns to Local Terminal',async()=>{
  await evaluate('LAB.application.navigate("new-page")');await wait('!!document.getElementById("new-case")');
  assert.equal(await evaluate('LAB.shell.status().operatorId'),b);await hold({store:'meta',operation:'put',key:'last-operator'});
  await click('#new-page [data-shell="new-start"]');await discard();await wait('!!profileRace.resume');
  assert.deepEqual(await evaluate('profileRace.held'),{store:'meta',operation:'put',mode:'readwrite',key:'last-operator'});
  const before=await evaluate('LAB.application.capture().payload');
  await evaluate(`(()=>{const link=[...document.querySelectorAll('[data-page="menu-page"]')].find(e=>e.getClientRects().length&&!e.closest('[hidden]'));if(!link)throw Error('No visible Local Terminal link');link.click();})()`);
  assert.equal(await evaluate('LAB.application.status().page'),'menu-page');
  await evaluate('profileRace.resume()');await settle();
  assert.equal(await evaluate('LAB.application.status().page'),'menu-page');assert.equal(await evaluate('LAB.application.capture().payload'),before);
 });
};
