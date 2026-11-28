'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async({root,call,evaluate,click,select,wait,assert})=>{
 const original=await evaluate('LAB.application.capture().payload');
 assert.equal(await evaluate('LAB.shell.status().admitted'),false);
 for(const hash of ['#main','#experiment-page','#lcd']){
  await evaluate('location.hash='+JSON.stringify(hash));await wait('LAB.application.status().page==="new-page"');
  assert.equal(await evaluate('location.hash'),'#new-page');
 }
 await click('.top-nav [data-workspace-action="open"]');
 assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false,'Tools must use the same entry guard');
 await wait('!!document.getElementById("new-case")');
 assert.equal(await evaluate('document.getElementById("new-operator")'),null);
 const chosen=await evaluate('document.getElementById("new-case").value');
 // Force a real IndexedDB transaction to fail. No candidate may become active.
 await evaluate(`window.initialPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args){if(this.name==='saves')throw new DOMException('Initial quota','QuotaExceededError');return initialPut.apply(this,args);}`);
 await click('#new-page [data-shell="new-start"]');
 await wait('!LAB.shell.status().saveBusy&&!document.getElementById("new-error").hidden');
 assert.equal(await evaluate('LAB.application.capture().payload'),original);
 assert.equal(await evaluate('LAB.shell.status().slotId'),null);
 assert.equal(await evaluate('LAB.shell.status().admitted'),false);
 assert.equal(await evaluate('document.getElementById("new-case").value'),chosen);
 await evaluate('IDBObjectStore.prototype.put=initialPut');
 // Hold actual transaction completion: leaving the page invalidates attachment,
 // even when the write has reached the backend. Returning does not revive it.
 await evaluate(`IDBObjectStore.prototype.put=function(...args){const r=initialPut.apply(this,args);if(this.name==='saves'){IDBObjectStore.prototype.put=initialPut;const tx=this.transaction,done=tx.oncomplete;tx.oncomplete=e=>{window.finishInitial=()=>done.call(tx,e);};}return r;}`);
 await click('#new-page [data-shell="new-start"]');await wait('typeof finishInitial==="function"');
 await evaluate('LAB.application.navigate("menu-page");LAB.application.navigate("new-page");finishInitial()');
 await wait('!LAB.shell.status().saveBusy');
 assert.equal(await evaluate('LAB.shell.status().slotId'),null);assert.equal(await evaluate('LAB.shell.status().admitted'),false);
 assert.equal(await evaluate('LAB.application.capture().payload'),original);
 // Retry creates one distinct slot despite a repeated activation.
 const count=await evaluate(`(async()=>{const a=LAB.storage.browser();await a.init();try{return (await LAB.saves.create(a).slots(LAB.shell.status().operatorId)).items.length;}finally{a.close();}})()`);
 await evaluate(`(()=>{const b=document.querySelector('#new-page [data-shell=new-start]');b.click();b.click();})()`);
 await wait('LAB.application.status().page==="main"&&LAB.shell.status().admitted&&!LAB.shell.status().saveBusy');
 assert.equal(await evaluate('LAB.application.status().dirty'),false);
 const saved=await evaluate(`(async()=>{const a=LAB.storage.browser();await a.init();try{const m=LAB.saves.create(a),s=LAB.shell.status(),slot=await m.read(s.slotId,s.operatorId);return {count:(await m.slots(s.operatorId)).items.length,payload:slot.payload,name:slot.displayName};}finally{a.close();}})()`);
 assert.equal(saved.count,count+1);assert.equal(saved.name,await evaluate('LAB.playerView.text("newSave")'));assert.equal(saved.payload,await evaluate('LAB.application.capture().payload'));
 await require('./onboarding-browser.cjs')({evaluate,click,select});
 // Actual responsive onboarding pages in all supported languages.
 await evaluate('LAB.application.navigate("new-page")');
 for(const language of ['zh-CN','en','ja'])for(const width of [1440,360]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
  await evaluate(`LAB.locale.set(${JSON.stringify(language)});scrollTo(0,0)`);
  await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
  assert.equal(await evaluate(`(()=>{const e=document.querySelector('#new-page [data-shell=new-start]');return e.scrollWidth<=e.clientWidth+1})()`),true);
  const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,'test-results',`onboarding-${language}-${width}.png`),Buffer.from(shot.data,'base64'));
 }
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await evaluate('LAB.locale.set("zh-CN");LAB.application.navigate("main")');
};
module.exports.freshImport=async({evaluate,click,select,wait,assert})=>{
 await evaluate('LAB.application.navigate("saves-page")');
 const owner=await evaluate('LAB.shell.status().operatorId');
 await evaluate(`(()=>{const e=document.getElementById('archive-file'),payload=LAB.session.export(LAB.session.create(LAB.data.cases[1].id,'independent'));window.freshImportPayload=payload;Object.defineProperty(e,'files',{configurable:true,value:[{size:payload.length,text:async()=>payload}]});e.dispatchEvent(new Event('change'));})()`);
 await wait('LAB.application.status().dirty');
 assert.equal(await evaluate('LAB.application.status().page'),'saves-page');
 assert.equal(await evaluate('LAB.shell.status().admitted'),false);
 assert.equal(await evaluate('LAB.application.capture().payload===freshImportPayload'),true);
 await evaluate('LAB.application.navigate("main")');assert.equal(await evaluate('LAB.application.status().page'),'new-page');
 await evaluate('LAB.application.navigate("saves-page")');
 await click('#archive-content [data-shell="profile-create"]');await wait('document.getElementById("shell-dialog").open');
 await evaluate('document.getElementById("shell-name").value="Import switch test"');await click('#shell-confirm');
 await wait('document.getElementById("shell-dialog").open&&!document.getElementById("shell-discard").hidden');
 await click('#shell-cancel');assert.equal(await evaluate('LAB.shell.status().operatorId'),owner);
 assert.equal(await evaluate('LAB.application.capture().payload===freshImportPayload'),true);
 const next=await evaluate('[...document.getElementById("archive-operator").options].find(o=>o.textContent.includes("Import switch test")).value');
 await select('archive-operator',next);await wait('document.getElementById("shell-dialog").open');await click('#shell-discard');
 await wait('LAB.shell.status().operatorId==='+JSON.stringify(next));
 assert.equal(await evaluate('LAB.application.status().caseId===LAB.data.cases[0].id'),true,'Discard really replaces the imported case');
 assert.equal(await evaluate('LAB.application.capture().payload===freshImportPayload'),false);
 assert.equal(await evaluate('LAB.shell.status().admitted'),false);
};
