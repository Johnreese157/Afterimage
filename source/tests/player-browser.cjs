'use strict';
// Shared browser.cjs owns the isolated profile, offline origin and downloads.
// Real pointer controls cover one full paired order. Additional completed cases
// are produced by legal session events and imported through the application API;
// no machine state, result or rendered DOM is fabricated.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {processPair,processCustomPair}=require('./player-progress.cjs');
module.exports=async args=>{
 const {root,file,call,evaluate,click,select,version,errors,requests,skipBoot}=args;
 const h=require('./workspace-layout-helpers.cjs')(args),checks=[],screenshots=[];
 const wait=async(expression,timeout=12000,navigating=false)=>{const start=Date.now();while(Date.now()-start<timeout){try{if(await evaluate(expression))return;}catch(error){if(!navigating||!/Inspected target navigated or closed|Execution context was destroyed|Cannot find context/i.test(error.message))throw error;}await h.sleep(30);}throw Error('Player timeout: '+expression+'; '+JSON.stringify(await evaluate('({message:document.getElementById("shell-message")?.textContent,shell:LAB.shell.status(),app:LAB.application.status(),dialog:document.getElementById("shell-dialog")?.open,dialogText:document.getElementById("shell-dialog")?.textContent})')));};
 const check=async(name,fn)=>{await fn();checks.push(name);console.log('PASS',name);};
 const player=()=>evaluate('LAB.shell.playerStatus()');
 const state=()=>evaluate('window.playerBrowserState||LAB.session.import(LAB.application.capture().payload).state');
 const action=name=>click('[data-action="'+name+'"]');
 const nativeAction=name=>h.pointer('[data-action="'+name+'"]');
 const station=name=>h.pointer('.workspace-stations [data-value="'+name+'"]');
 const paction=(name,dialog='player-settlement')=>h.pointer('#'+dialog+' [data-player-action="'+name+'"]');
 async function dismiss(waitForSave=true){
  for(const id of ['player-settlement','player-overview'])if(await evaluate('!!document.getElementById('+JSON.stringify(id)+')?.open'))await paction(id==='player-overview'?'close-overview':'close-settlement',id);
  await h.close();if(waitForSave)await wait('!LAB.shell.playerStatus().saving');
 }
 async function overview(){await dismiss();await evaluate('LAB.shell.playerOverview()');await wait('document.getElementById("player-overview").open');}
 async function save(){await overview();await paction('save','player-overview');if(await evaluate('document.getElementById("shell-dialog").open'))await click('#shell-confirm');await wait('!LAB.shell.playerStatus().saving&&!LAB.shell.playerStatus().dirty');await dismiss();}
 async function newPractice(caseId,mode){
  await dismiss();await evaluate('LAB.application.navigate("new-page")');await wait('!!document.getElementById("new-case")');
  await select('new-case',caseId);await select('new-mode',mode);await click('#new-page [data-shell="new-start"]');
  if(await evaluate('document.getElementById("shell-dialog").open'))await click('#shell-confirm');
  await wait('LAB.application.status().page==="main"&&!LAB.shell.status().saveBusy&&LAB.application.status().caseId==='+JSON.stringify(caseId)+'&&LAB.application.status().mode==='+JSON.stringify(mode));
 }
 async function stored(slotId,owner){return evaluate(`(async()=>{const a=LAB.storage.browser();await a.init();try{return await LAB.saves.create(a).read(${JSON.stringify(slotId)},${JSON.stringify(owner)});}finally{a.close();}})()`);}
 async function reloadMenu(){const origin=await evaluate('performance.timeOrigin');await call('Page.reload');await wait('performance.timeOrigin!=='+origin+'&&!!globalThis.LAB?.shell?.status().ready',12000,true);await skipBoot();await wait('LAB.application.status().page==="menu-page"');}
 async function slots(owner){return evaluate(`(async()=>{const a=LAB.storage.browser();await a.init();try{return (await LAB.saves.create(a).slots(${JSON.stringify(owner)})).items;}finally{a.close();}})()`);}
 // This fixture executes the same finite public session events as the existing
 // deterministic device tests. It does not touch the active controller until
 // export/import validation and the application's stale-request check succeed.
 async function completeFixture(){return evaluate(`(()=>{const info=LAB.application.status(),active=LAB.session.import(LAB.application.capture().payload);if(active.state.runs.length)throw Error('Completed fixture requires a new attempt');const c=(${processPair.toString()})(LAB.session,info.mode,{caseId:info.caseId,deviceType:active.state.deviceType});const payload=LAB.session.export(c);LAB.application.prepare(payload).commit(false);return payload;})()`);}
 async function shot(name){await h.shot(name);screenshots.push(name);}
 const first=await player(),slot=first.slotId,owner=await evaluate('LAB.shell.status().operatorId');
 let initialResult,customSnapshot,legacy;
 await check('First admission creates a persistent player save without inventing a started attempt',async()=>{
  assert.ok(slot&&owner);assert.equal(first.progress.current.status,'ready');assert.equal(first.summary.total,0);
  const disk=await stored(slot,owner);assert.equal(disk.schemaVersion,2);assert.deepEqual(disk.progress.history,[]);assert.equal(disk.payload,disk.progress.current.payload);
  await evaluate('LAB.application.navigate("menu-page")');await h.pointer('#menu-settings');await wait('document.getElementById("settings-dialog").open&&!AfterimagePreferences.status().busy');
  await h.pointer('[data-settings-tab=saves]');await h.pointer('#settings-dialog [data-shell="player-overview"]');assert.equal(await evaluate('document.getElementById("player-overview").open'),true);assert.equal(await evaluate('document.getElementById("settings-dialog").open'),false);
  assert.ok(await evaluate('document.getElementById("player-overview").textContent.includes("Browser operator")'));await paction('continue','player-overview');
 });
 await check('Actual visible controls complete R then L and automatically show one saved settlement',async()=>{
  await evaluate('window.playerBrowserState=null;window.playerBrowserDispatch=LAB.session.dispatch;LAB.session.dispatch=(controller,event)=>{const next=playerBrowserDispatch(controller,event);window.playerBrowserState=next.state;return next;};');
  await h.viewport(1440,1000);await station('trace');await nativeAction('trace-install');await nativeAction('trace-finish');
  await h.pointer('[data-action="trace"][data-side="BOTH"]');await nativeAction('trace-finish');await station('edge');await nativeAction('load');
  for(const eye of ['R','L']){
   if(eye==='L'){
    for(const key of ['cover','clamp','mount','eye','screen','screen'])await nativeAction(key);
    for(let i=0;i<30&&(await state()).paramCursor!=='MIRROR';i++)await nativeAction('down');
    assert.equal((await state()).paramCursor,'MIRROR');await nativeAction('plus');await nativeAction('screen');await nativeAction('load');
   }
   await station('block');await nativeAction('block');await station('edge');
   for(const key of ['mount','clamp','cover','start'])await nativeAction(key);
   assert.equal((await state()).phase,'running');
   await h.pointer('.workspace-reader-tabs [data-value="observation"]');await nativeAction('finish');
   assert.equal((await state()).phase,'complete');
   if(eye==='R'){assert.equal(await evaluate('document.getElementById("player-settlement").open'),false);assert.equal((await player()).progress.current.status,'active');}
  }
  await wait('document.getElementById("player-settlement").open&&!LAB.shell.playerStatus().saving&&!LAB.shell.playerStatus().dirty');
  const p=await player();assert.equal(p.progress.current.status,'completed');assert.equal(p.summary.completed,1);assert.equal(p.slotId,slot);
  assert.equal(p.progress.current.result.eyes.length,2);assert.ok(Number.isFinite(p.progress.current.result.score));initialResult=JSON.stringify(p.progress.current.result);
  assert.equal(await evaluate('document.querySelectorAll("#player-settlement .player-eye").length'),2);
  assert.deepEqual((await stored(slot,owner)).progress.current.result,p.progress.current.result);
 });
 await check('New work orders reuse the slot and retain frozen previous outcomes',async()=>{
  const before=await player();await newPractice('asymmetric-pd','guided');const next=await player();
  assert.equal(next.slotId,slot);assert.equal(next.progress.history.length,1);assert.equal(next.progress.history[0].attemptId,before.progress.current.attemptId);
  assert.equal(JSON.stringify(next.progress.history[0].result),initialResult);assert.equal(next.progress.current.caseId,'asymmetric-pd');assert.equal((await slots(owner)).length,1);
  await completeFixture();await wait('document.getElementById("player-settlement").open&&!LAB.shell.playerStatus().saving&&!LAB.shell.playerStatus().dirty');
  assert.equal((await player()).summary.byMode.guided.completed,2);assert.equal((await player()).slotId,slot);
 });
 await check('Independent two-eye completion withholds answers until explicit review submission',async()=>{
  await newPractice('first-night','independent');await completeFixture();
  await wait('document.getElementById("player-settlement").open&&!!document.querySelector("#player-settlement [data-player-action=submit-review]")');
  let p=await player();assert.equal(p.observation.readyForReview,true);assert.equal(p.progress.current.result,null);
  assert.equal(await evaluate('document.querySelectorAll("#player-settlement .player-score,#player-settlement .player-checks").length'),0);
  await paction('close-settlement');await overview();assert.equal(await evaluate('!!document.querySelector("#player-overview [data-player-action=submit-review]")'),true);assert.equal((await player()).progress.current.result,null);
  await paction('submit-review','player-overview');await wait('document.getElementById("player-settlement").open&&LAB.shell.playerStatus().progress.current.status==="completed"&&!LAB.shell.playerStatus().saving&&!LAB.shell.playerStatus().dirty');
  p=await player();assert.equal(p.summary.byMode.independent.completed,1);assert.equal(p.summary.byMode.guided.completed,2);assert.ok(Number.isFinite(p.progress.current.result.score));
  assert.equal(p.slotId,slot);assert.equal(p.progress.current.result.eyes.length,2);
 });
 await check('Exploration retains result reasons but no grades or practice timing',async()=>{
  await newPractice('first-night','explore');await completeFixture();await wait('document.getElementById("player-settlement").open&&!LAB.shell.playerStatus().saving&&!LAB.shell.playerStatus().dirty');
  const p=await player();assert.equal(p.progress.current.result.score,null);assert.equal(p.progress.current.result.accuracy,null);assert.equal(p.summary.byMode.explore.score,null);assert.equal(p.summary.byMode.explore.accuracy,null);
  assert.ok(p.progress.current.result.eyes.every(eye=>eye.checks.length&&eye.review.available));assert.equal(await evaluate('document.querySelectorAll("#player-settlement .player-score").length'),0);
  for(const record of [...p.progress.history,p.progress.current])assert.ok(Object.keys(record).every(key=>!/elapsed|duration|timeLimit|deadline|speedScore/i.test(key)),'No attempt timing fields');
  assert.doesNotMatch(await evaluate('document.getElementById("player-settlement").innerText'),/倒计时|用时|限时|countdown|time limit|time taken|制限時間|所要時間/i);
 });
 await check('Custom work-order history keeps the authored snapshot after later edits',async()=>{
  await dismiss();await action('custom-job');await wait('document.getElementById("job-dialog").open');
  customSnapshot=await evaluate('(()=>{const s=LAB.workorders.defaults();s.title="Player custom snapshot A <b>literal title</b>";s.placement.monoPD.R=29;return s;})()');
  await evaluate('document.getElementById("job-json").value='+JSON.stringify(JSON.stringify(customSnapshot)));await action('load-job-json');await action('apply-job');
  if(await evaluate('document.getElementById("shell-dialog").open'))await click('#shell-confirm');
  await wait('!document.getElementById("job-dialog").open&&LAB.shell.playerStatus().progress.current.custom');
  await action('plus');await overview();assert.equal(await evaluate('!!document.querySelector("#player-current-title + * b,#player-overview .player-current h4 b")'),false);assert.ok(await evaluate('document.querySelector("#player-overview .player-current h4").textContent.includes("<b>literal title</b>")'));await dismiss();await save();const firstCustom=await player();assert.equal(firstCustom.slotId,slot);
  const savedCustom=JSON.parse(firstCustom.progress.current.payload).workorder;assert.equal(savedCustom.title,customSnapshot.title);assert.equal(savedCustom.placement.monoPD.R,29);assert.deepEqual(savedCustom.lens,customSnapshot.lens);
  await action('custom-job');await wait('document.getElementById("job-dialog").open');
  const edited=structuredClone(customSnapshot);edited.title='Player custom snapshot B';edited.placement.monoPD.R=33;
  await evaluate('document.getElementById("job-json").value='+JSON.stringify(JSON.stringify(edited)));await action('load-job-json');await action('apply-job');
  if(await evaluate('document.getElementById("shell-dialog").open'))await click('#shell-confirm');
  await wait('!document.getElementById("job-dialog").open&&LAB.shell.playerStatus().progress.current.title==="Player custom snapshot B"');
  const old=(await player()).progress.history.find(x=>x.attemptId===firstCustom.progress.current.attemptId);assert.ok(old);assert.equal(old.status,'abandoned');
  assert.deepEqual(JSON.parse(old.payload).workorder,savedCustom,'The full validated custom snapshot remains unchanged, including inherited frame defaults');assert.equal((await player()).progress.current.title,edited.title);assert.equal(JSON.parse((await player()).progress.current.payload).workorder.placement.monoPD.R,33);await save();
 });
 await check('Refresh restores the same active attempt and history without duplicating records',async()=>{
  const before=await player(),payload=await evaluate('LAB.application.capture().payload');
  const diskBefore=await stored(slot,owner);
  await evaluate('window.originalPlayerValidate=LAB.playerProgress.validate;LAB.playerProgress.validate=(...args)=>{try{return originalPlayerValidate(...args);}catch(error){window.playerRejectedCode=error.code;throw error;}}');
  try{
   for(const inner of ['{"format":',payload.slice(0,-1)+',"extra":'+'[{"x":'.repeat(16000)+'0'+'}]'.repeat(16000)+'}',JSON.stringify({...JSON.parse(payload),events:[{type:'START',extra:true}]})]){
    const bad=structuredClone(diskBefore);assert.ok(bad.progress.history.length);bad.progress.history[0].payload=inner;
    await evaluate(`(()=>{window.playerRejectedCode=null;const text=${JSON.stringify(JSON.stringify(bad))},input=document.getElementById('archive-file');Object.defineProperty(input,'files',{configurable:true,value:[{size:new TextEncoder().encode(text).length,text:async()=>text}]});input.dispatchEvent(new Event('change'));})()`);
    await wait('window.playerRejectedCode==="PLAYER_PROGRESS_INVALID"');
    assert.equal(await evaluate('LAB.application.capture().payload'),payload);assert.deepEqual((await player()).progress,before.progress);assert.deepEqual(await stored(slot,owner),diskBefore);
   }
  }finally{await evaluate('LAB.playerProgress.validate=originalPlayerValidate;delete window.originalPlayerValidate;delete window.playerRejectedCode');}
  // Valid JSON and valid same-case sessions can still contradict archived results.
  const mismatched=structuredClone(diskBefore),record=mismatched.progress.history.find(x=>x.status==='completed');
  assert.ok(record);const empty=JSON.parse(record.payload);empty.events=[];record.payload=JSON.stringify(empty);
  await evaluate('window.originalPlayerRestore=LAB.playerProgress.restore;LAB.playerProgress.restore=async(...args)=>{try{return await originalPlayerRestore(...args);}catch(error){window.playerRestoreRejected=error.code;throw error;}}');
  const importArchive=async value=>evaluate(`(()=>{window.playerRestoreRejected=null;const text=${JSON.stringify(JSON.stringify(value))},input=document.getElementById('archive-file');Object.defineProperty(input,'files',{configurable:true,value:[{size:new TextEncoder().encode(text).length,text:async()=>text}]});input.dispatchEvent(new Event('change'));})()`);
  const writeArchive=async value=>evaluate(`(async()=>{const a=LAB.storage.browser();await a.init();try{await a.put('saves',${JSON.stringify(slot)},${JSON.stringify(value)});}finally{a.close();}})()`);
  try{
   await importArchive(mismatched);await wait('window.playerRestoreRejected==="PLAYER_PROGRESS_INVALID"');
   assert.equal(await evaluate('LAB.application.capture().payload'),payload);assert.deepEqual((await player()).progress,before.progress);assert.deepEqual(await stored(slot,owner),diskBefore);
   await writeArchive(mismatched);await evaluate('LAB.application.navigate("saves-page");window.playerRestoreRejected=null');
   await wait('!!document.querySelector("[data-shell=load][data-slot='+slot+']")&&!document.querySelector("[data-shell=load][data-slot='+slot+']").disabled');
   await click('[data-shell="load"][data-slot="'+slot+'"]');await wait('window.playerRestoreRejected==="PLAYER_PROGRESS_INVALID"&&!LAB.shell.status().loading');
   assert.equal(await evaluate('LAB.application.capture().payload'),payload);assert.deepEqual((await player()).progress,before.progress);
  }finally{await writeArchive(diskBefore);await evaluate('LAB.playerProgress.restore=originalPlayerRestore;delete window.playerRestoreRejected;LAB.application.navigate("main")');}
  // Cancellation while validation is yielding must leave the live controller alone.
  await evaluate('window.releasePlayerRestore=null;window.playerRestoreDone=false;LAB.playerProgress.restore=async(...args)=>{await new Promise(resolve=>window.releasePlayerRestore=resolve);try{return await originalPlayerRestore(...args);}finally{window.playerRestoreDone=true;}}');
  try{
   await importArchive(diskBefore);await wait('!!window.releasePlayerRestore');
   await evaluate('LAB.application.invalidate();window.releasePlayerRestore()');await wait('window.playerRestoreDone');
   assert.equal(await evaluate('LAB.application.capture().payload'),payload);assert.deepEqual((await player()).progress,before.progress);assert.deepEqual(await stored(slot,owner),diskBefore);
  }finally{await evaluate('LAB.playerProgress.restore=originalPlayerRestore;delete window.originalPlayerRestore;delete window.releasePlayerRestore');}
  await reloadMenu();await wait('!document.getElementById("menu-continue").disabled');
  await h.pointer('#section-simulations');await h.pointer('#menu-continue');await wait('LAB.application.status().page==="main"&&LAB.shell.status().admitted');
  const after=await player();assert.equal(after.slotId,slot);assert.deepEqual(after.progress,before.progress);assert.equal(await evaluate('LAB.application.capture().payload'),payload);
  await overview();const summary=await player();await paction('close-overview','player-overview');assert.deepEqual((await player()).summary,summary.summary);
  // A running session is deliberately normalized to a stopped session on load.
  // The changed replay must remain dirty until its canonical form is committed.
  await newPractice('first-night','guided');await click('[data-action="trace"][data-side="BOTH"]');
  for(const key of ['load','block','mount','clamp','cover','start'])await action(key);
  assert.equal(await evaluate('LAB.application.status().phase'),'running');await overview();await paction('save','player-overview');await wait('!LAB.shell.playerStatus().saving');await dismiss();
  const runningDisk=await stored(slot,owner),runningHistory=(await player()).progress.history.map(record=>record.attemptId);
  await reloadMenu();await wait('!document.getElementById("menu-continue").disabled');await h.pointer('#section-simulations');await h.pointer('#menu-continue');await wait('LAB.application.status().page==="main"&&LAB.shell.status().admitted');
  const restored=await player(),canonical=await evaluate('LAB.application.capture().payload');assert.equal(await evaluate('LAB.application.status().phase'),'stopped');assert.notEqual(canonical,runningDisk.payload);assert.equal(restored.progress.current.payload,canonical);assert.equal(restored.dirty,true);assert.deepEqual(restored.progress.history.map(record=>record.attemptId),runningHistory);assert.equal((await stored(slot,owner)).storageRevision,runningDisk.storageRevision);await save();
 });
 await check('Failed automatic result save preserves dirty results and explicit retry commits them',async()=>{
  await newPractice('first-night','guided');const old=await stored(slot,owner);
  await evaluate('window.playerOriginalPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...a){if(this.name==="saves")throw new DOMException("Player quota test","QuotaExceededError");return playerOriginalPut.apply(this,a);};');
  try{
   await completeFixture();await wait('document.getElementById("player-settlement").open&&!LAB.shell.playerStatus().saving');
   const failed=await player();assert.equal(failed.progress.current.status,'completed');assert.equal(failed.dirty,true);assert.equal((await stored(slot,owner)).storageRevision,old.storageRevision);
   assert.ok(await evaluate('!!document.querySelector("#player-settlement [data-player-action=save]")'));
  }finally{await evaluate('IDBObjectStore.prototype.put=window.playerOriginalPut');}
  await paction('save');await wait('!LAB.shell.playerStatus().saving&&!LAB.shell.playerStatus().dirty');
  assert.deepEqual((await stored(slot,owner)).progress.current.result,(await player()).progress.current.result);
  assert.equal(await evaluate('document.querySelectorAll("#player-settlement .player-notice,#player-settlement [data-player-action=save]").length'),0,'A successful retry clears the failed-save warning and retry control');
 });
 await check('A delayed successful write cannot overwrite newer payload or mark newer changes saved',async()=>{
  await dismiss();await action('plus');
  await evaluate(`window.playerRealTransaction=IDBDatabase.prototype.transaction;window.playerReleaseWrite=null;IDBDatabase.prototype.transaction=function(...args){const tx=playerRealTransaction.apply(this,args);if(args[1]!=='readwrite'||!Array.isArray(args[0])||!args[0].includes('saves'))return tx;return new Proxy(tx,{get(t,k){const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;},set(t,k,v){Reflect.set(t,k,k==='oncomplete'?e=>{window.playerReleaseWrite=()=>v(e);}:v,t);return true;}});};`);
  try{
   await overview();await paction('save','player-overview');await wait('!!window.playerReleaseWrite&&LAB.shell.playerStatus().saving');await dismiss(false);await action('plus');
   const newer=await evaluate('LAB.application.capture().payload'),attempt=(await player()).progress.current.attemptId;
   await evaluate('window.playerReleaseWrite()');await wait('!LAB.shell.playerStatus().saving');
   assert.equal(await evaluate('LAB.application.capture().payload'),newer);assert.equal((await player()).progress.current.attemptId,attempt);assert.equal((await player()).dirty,true);
  }finally{await evaluate('IDBDatabase.prototype.transaction=window.playerRealTransaction;window.playerReleaseWrite?.()');}
  await save();assert.equal((await stored(slot,owner)).payload,await evaluate('LAB.application.capture().payload'));
 });
 await check('Legacy practice loads as a retained source and becomes a new player archive on save',async()=>{
  await dismiss();legacy=await evaluate(`(async()=>{const a=LAB.storage.browser();await a.init();try{return await LAB.saves.create(a).save({operatorId:LAB.shell.status().operatorId,displayName:'Legacy player audit',payload:LAB.session.export(LAB.session.create('first-night','guided','PLB-2R'))});}finally{a.close();}})()`);
  assert.equal(legacy.schemaVersion,1);await evaluate('LAB.application.navigate("saves-page")');await wait('!!document.querySelector("[data-shell=load][data-slot='+legacy.slotId+']")');
  await click('[data-shell="load"][data-slot="'+legacy.slotId+'"]');await wait('LAB.application.status().page==="main"&&LAB.shell.playerStatus().progress.current.origin==="legacy"');
  const imported=await player();assert.deepEqual(imported.progress.history,[]);assert.equal(imported.slotId,null);assert.equal(imported.progress.current.status,'ready');
  await save();const migrated=await player();assert.ok(migrated.slotId&&migrated.slotId!==legacy.slotId);assert.deepEqual(await stored(legacy.slotId,owner),legacy);assert.equal((await stored(migrated.slotId,owner)).schemaVersion,2);
  // A first-time user may import an existing player file before choosing an
  // operator. Creating that identity must not silently replace imported history.
  const sourceArchive=await stored(slot,owner);
  await evaluate('(async()=>{const a=LAB.storage.browser();await a.init();try{await a.put("meta","last-operator",null);}finally{a.close();}})()');
  await reloadMenu();assert.equal(await evaluate('LAB.shell.status().operatorId'),null);await evaluate('LAB.application.navigate("saves-page")');await wait('!!document.getElementById("archive-file")');
  await evaluate(`(()=>{const text=${JSON.stringify(JSON.stringify(sourceArchive))},input=document.getElementById('archive-file');Object.defineProperty(input,'files',{configurable:true,value:[{size:new TextEncoder().encode(text).length,text:async()=>text}]});input.dispatchEvent(new Event('change'));})()`);
  await wait('!!LAB.shell.playerStatus().progress&&LAB.shell.playerStatus().progress.current.attemptId==='+JSON.stringify(sourceArchive.progress.current.attemptId));
  assert.deepEqual((await player()).progress.history,sourceArchive.progress.history);assert.equal(await evaluate('LAB.shell.status().operatorId'),null);
  await click('#archive-content [data-shell="profile-create"]');await wait('document.getElementById("shell-dialog").open');await evaluate('document.getElementById("shell-name").value="Imported player owner"');await click('#shell-confirm');await wait('!!LAB.shell.status().operatorId');
  const adopted=await player();assert.deepEqual(adopted.progress.history,sourceArchive.progress.history);assert.equal(adopted.progress.current.attemptId,sourceArchive.progress.current.attemptId);await click('#archive-content [data-shell="save"]');await wait('!LAB.shell.status().saveBusy&&!LAB.shell.playerStatus().dirty&&LAB.shell.status().admitted');assert.deepEqual(await stored(slot,owner),sourceArchive,'Import adoption never overwrites the original owner archive');
  // Return through the actual inventory to the rich original player history.
  await evaluate('LAB.application.navigate("saves-page")');await wait('!!document.getElementById("archive-operator")');await select('archive-operator',owner);await wait('LAB.shell.status().operatorId==='+JSON.stringify(owner)+'&&!!document.querySelector("[data-shell=load][data-slot='+slot+']")&&!document.querySelector("[data-shell=load][data-slot='+slot+']").disabled');await click('[data-shell="load"][data-slot="'+slot+'"]');
  await wait('document.getElementById("shell-dialog").open||LAB.application.status().page==="main"');if(await evaluate('document.getElementById("shell-dialog").open'))await click('#shell-discard');
  await wait('LAB.shell.status().slotId==='+JSON.stringify(slot)+'&&LAB.application.status().page==="main"');
 });
 await check('History filters and result viewing are read-only and preserve the active attempt',async()=>{
  await overview();const before=await player(),payload=await evaluate('LAB.application.capture().payload');
  await select('player-history-mode','independent');assert.equal(await evaluate('document.querySelectorAll("#player-overview .player-history-card").length'),1);
  const old=before.progress.history.find(x=>x.mode==='independent'&&x.status==='completed');assert.ok(old);
  await h.pointer('#player-overview [data-player-action="view-history"][data-attempt="'+old.attemptId+'"]');assert.equal(await evaluate('document.getElementById("player-settlement").open'),true);
  assert.equal(await evaluate('LAB.application.capture().payload'),payload);assert.deepEqual((await player()).progress,before.progress);await dismiss();
  await overview();await select('player-history-mode','');
  const firstRecord=before.progress.history[0],events=JSON.parse(firstRecord.payload).events.filter(event=>!['TICK','SECTION_TICK','TRACE_TICK','DRESS_TICK','DRESSING_TICK','TC_TICK'].includes(event.type));assert.ok(events.length>30,'Native paired journey supplies multiple operation pages');
  await h.pointer('#player-overview [data-player-action="view-history"][data-attempt="'+firstRecord.attemptId+'"]');await h.pointer('#player-settlement .player-operation-history > summary');
  assert.equal(await evaluate('document.querySelectorAll("#player-settlement .player-operation").length'),30);
  assert.doesNotMatch(await evaluate('document.querySelector("#player-settlement .player-operation-history").innerText'),/TRACE_TICK|SECTION_TICK|DRESS_TICK|TC_TICK|holdMs|elapsed|duration/i);
  await paction('operations-next');assert.equal(await evaluate('document.querySelector("#player-settlement .player-operation-number").textContent'),'31');
  assert.equal(await evaluate('LAB.application.capture().payload'),payload);assert.deepEqual((await player()).progress,before.progress);await dismiss();await overview();
  const completedBefore=(await player()).summary.completed,historyBefore=structuredClone(firstRecord);
  await h.pointer('#player-overview [data-player-action="resume-history"][data-attempt="'+firstRecord.attemptId+'"]');
  await wait('LAB.application.status().page==="main"&&LAB.shell.playerStatus().progress.current.attemptId!=='+JSON.stringify(before.progress.current.attemptId)+'&&!LAB.shell.playerStatus().saving&&!LAB.shell.playerStatus().dirty');
  const restarted=await player();assert.equal(restarted.progress.current.status,'ready');assert.equal(restarted.progress.current.result,null);assert.equal(restarted.summary.completed,completedBefore,'Reopening a completed record starts fresh and cannot duplicate a scored outcome');assert.deepEqual(restarted.progress.history.find(record=>record.attemptId===firstRecord.attemptId),historyBefore);assert.equal(await evaluate('document.getElementById("player-settlement").open'),false);
  await overview();
 });
 await check('Overview and settlement fit three languages, three themes and 360/1440 widths offline',async()=>{
  const layout=[];
  for(const language of ['zh-CN','en','ja'])for(const theme of ['warm','graphite','black'])for(const width of [360,1440]){
   await dismiss();await evaluate('LAB.locale.set('+JSON.stringify(language)+')');await click('[data-theme-choice="'+theme+'"]');await h.viewport(width,1000);await overview();
   const measurement=await evaluate(`(()=>{const d=document.getElementById('player-overview'),r=d.getBoundingClientRect(),visible=[...d.querySelectorAll('button,input,select')].filter(e=>e.checkVisibility());return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:innerWidth,height:innerHeight,pageOverflow:document.documentElement.scrollWidth-innerWidth,dialogOverflow:d.scrollWidth-d.clientWidth,controlsInside:visible.every(e=>{const b=e.getBoundingClientRect();return b.left>=r.left-1&&b.right<=r.right+1;}),heading:d.querySelector('h2').textContent};})()`);
   assert.ok(measurement.left>=-1&&measurement.right<=width+1&&measurement.top>=-1&&measurement.bottom<=1001&&measurement.pageOverflow<=1&&measurement.dialogOverflow<=1&&measurement.controlsInside,JSON.stringify({language,theme,width,...measurement}));
   assert.equal(measurement.heading,await evaluate('LAB.playerView.text("overviewTitle")'));
   assert.equal(await evaluate('document.querySelector(".player-current h4").textContent'),await evaluate('(()=>{const c=LAB.shell.playerStatus().progress.current;return c.custom?c.title:LAB.locale.workorderTitle(c.title,c.caseId)})()'),'Player overview uses the same named work order');
   if(language==='en')assert.doesNotMatch(await evaluate('document.querySelector("#player-overview .player-mode-grid").textContent'),/[\u3400-\u9fff\u3040-\u30ff]/);
   const shotName='player-overview-'+language+'-'+theme+'-'+width+'.png';await shot(shotName);layout.push({language,theme,width,...measurement});
  }
  // Results use the same dialog geometry but can have much longer descriptions.
  await h.viewport(360,1000);await evaluate('LAB.locale.set("en")');await overview();
  const attempt=(await player()).progress.history.find(x=>x.status==='completed').attemptId;await h.pointer('#player-overview [data-player-action="view-history"][data-attempt="'+attempt+'"]');
  assert.doesNotMatch(await evaluate('[...document.querySelectorAll("#player-settlement .player-checks")].map(node=>node.textContent).join(" ")'),/[\u3400-\u9fff\u3040-\u30ff]/,'English modeled-check names and explanations must be localized');
  assert.equal(await evaluate('document.getElementById("player-settlement").scrollWidth<=document.getElementById("player-settlement").clientWidth+1'),true);await shot('player-settlement-en-360.png');
  await h.viewport(1440,1000);await shot('player-settlement-en-1440.png');await dismiss();
  // Import real session-backed audit cases; inspect the new checks and old-score notice.
  const auditArchive=await stored(slot,owner);
  const auditRecords=await evaluate(`(()=>{
   const P=LAB.playerProgress,S=LAB.session,spec=structuredClone(LAB.workorders.defaults()),rectangle=[{x:-25,y:-18},{x:25,y:-18},{x:25,y:18},{x:-25,y:18}];
   spec.frame={type:'MTL',dbl:18,contours:{R:rectangle,L:rectangle},assembly:{kind:'bevel-slot',slotDepth:.1,slotHalfWidth:.1,axialCenter:0,tolerance:.01}};
   const make=spec=>{const c=(${processCustomPair.toString()})(LAB,spec);return P.create(P.observe(c.state),S.export(c)).current;};
   const assembly=make(spec);delete spec.frame.assembly;spec.lens.material='GLS';const glass=make(spec);
   const c=(${processPair.toString()})(S),old=P.create(P.observe(c.state,{},'modeled-checks-v1'),S.export(c)).current;old.result.scoringVersion='modeled-checks-v1';
   return [assembly,glass,old];
  })()`);
  auditArchive.progress.history.push(...auditRecords);
  await evaluate(`(()=>{const text=${JSON.stringify(JSON.stringify(auditArchive))},input=document.getElementById('archive-file');Object.defineProperty(input,'files',{configurable:true,value:[{size:new TextEncoder().encode(text).length,text:async()=>text}]});input.dispatchEvent(new Event('change'));})()`);
  await wait('LAB.shell.playerStatus().progress?.history.some(x=>x.attemptId==='+JSON.stringify(auditRecords[0].attemptId)+')');
  for(const language of ['zh-CN','en','ja']){
   await h.viewport(360,1000);await evaluate('LAB.locale.set('+JSON.stringify(language)+')');await overview();await select('player-history-mode','');
   assert.ok(await evaluate('document.getElementById("player-overview").textContent.includes(LAB.playerView.text("legacyScoreNote"))'));
   // History is paged. Search by the exact custom title to keep these new records reachable.
   for(const [index,record] of auditRecords.entries()){
    await overview();await select('player-history-mode','');
    await evaluate('document.getElementById("player-history-query").value='+JSON.stringify(record.title)+';document.getElementById("player-history-query").dispatchEvent(new Event("input",{bubbles:true}))');
    while(!await evaluate('!!document.querySelector("#player-overview [data-player-action=view-history][data-attempt='+record.attemptId+']")'))await paction('next','player-overview');
    await h.pointer('#player-overview [data-player-action="view-history"][data-attempt="'+record.attemptId+'"]');
    assert.equal(await evaluate('document.getElementById("player-settlement").scrollWidth<=document.getElementById("player-settlement").clientWidth+1'),true);
    if(language==='en')assert.doesNotMatch(await evaluate('document.querySelector("#player-settlement .player-checks").textContent'),/[\u3400-\u9fff\u3040-\u30ff]/);
    if(index===2)assert.ok(await evaluate('document.getElementById("player-settlement").textContent.includes(LAB.playerView.text("legacyScoreNote"))'));
    await shot('player-audit-'+index+'-'+language+'-360.png');await dismiss();
   }
  }
  assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(url=>/^https?:/.test(url)),[]);
  fs.writeFileSync(path.join(root,'test-results/player-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,checks:[...checks,'Overview and settlement fit three languages, three themes and 360/1440 widths offline'],passed:12,total:12,layout,screenshots,errors,scope:'Offline isolated file origin. One full paired order uses native pointer controls; further fixtures replay validated session events. Persistence is actual IndexedDB, including failed/delayed writes. No learner-effectiveness or real hardware certification.'},null,2));
 });
};
