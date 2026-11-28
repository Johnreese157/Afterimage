'use strict';
const assert=require('node:assert/strict');
const {processPair}=require('./player-progress.cjs');
module.exports=async args=>{
 const {evaluate,call,select,skipBoot}=args,h=require('./workspace-layout-helpers.cjs')(args);
 const wait=async expression=>{for(let n=0;n<400;n++){try{if(await evaluate(expression))return;}catch(e){if(!/context|navigat/i.test(e.message))throw e;}await h.sleep(30);}throw Error('Learning timeout: '+expression+' '+await evaluate('document.getElementById("shell-message").textContent'));};
 const check=async(name,fn)=>{await fn();h.checks.push(name);console.log('PASS',name);};
 const player=()=>evaluate('LAB.shell.playerStatus()'),capture=()=>evaluate('LAB.application.capture().payload');
 const open=async tab=>{await h.close();await h.pointer('#learning-open');if(tab)await h.pointer('#learning-dialog [data-learn-action="tab"][data-learn-value="'+tab+'"]');};
 const close=()=>h.pointer('#learning-dialog [data-learn-action="close"]');
 const search=async q=>evaluate('(()=>{const n=document.getElementById("learning-query");n.value='+JSON.stringify(q)+';n.dispatchEvent(new Event("input",{bubbles:true}));})()');
 const disk=()=>evaluate('(async()=>{const a=LAB.storage.browser();await a.init();try{const s=LAB.shell.status();return await LAB.saves.create(a).read(s.slotId,s.operatorId);}finally{a.close();}})()');
 await check('Search opens existing lessons, tools and demonstrations without changing the active work order',async()=>{
  const before=await capture();await open();await search('PD');await h.pointer('#learning-dialog [data-learn-value="topic:pd"]');assert.equal(await evaluate('document.getElementById("topic-select").value'),'pd');assert.equal(await capture(),before);
  await h.pointer('#help-content [data-experiment="pd"]');
  await wait('LAB.application.status().page==="experiment-page"');
  assert.equal(await evaluate('document.querySelectorAll("dialog[open]").length'),0);
  assert.equal(await evaluate('document.getElementById("diagram-topic").value'),'pd');
  await evaluate('(()=>{const n=document.getElementById("diagram-value");n.value="70";n.dispatchEvent(new Event("input",{bubbles:true}));})()');
  await evaluate('LAB.application.navigate("main");LAB.application.guideDestination("manual","height")');
  await h.pointer('#help-content [data-experiment="height"]');
  assert.equal(await evaluate('document.getElementById("diagram-topic").value'),'height');
  await h.pointer('[data-action="diagram-undo"]');
  assert.equal(await evaluate('document.getElementById("diagram-topic").value'),'pd');
  assert.equal(await evaluate('document.getElementById("diagram-value").value'),'70');
  for(const id of ['pd','height','blocking','coverage','section','groove']){
   const topic=id==='section'?'sections':id;
   await evaluate('LAB.application.navigate("main");LAB.application.guideDestination("manual",'+JSON.stringify(topic)+')');
   await h.pointer('#help-content [data-experiment="'+id+'"]');
   assert.equal(await evaluate('document.getElementById("diagram-topic").value'),['section','groove'].includes(id)?'section':id==='coverage'?'pd':id);
   assert.equal(await evaluate('document.getElementById("diagram-purpose").textContent.includes(LAB.learning.tr(LAB.learning.experiment('+JSON.stringify(id)+').question))'),true);
   assert.equal(await capture(),before,'Experiment links must not alter the device session');
  }
  for(const lang of ['zh-CN','en','ja']){
   await evaluate('LAB.locale.set('+JSON.stringify(lang)+')');await h.viewport(360,900);
   assert.equal(await evaluate('document.getElementById("diagram-purpose").textContent.includes(LAB.learning.tr(LAB.learning.experiment("groove").question))'),true);
   assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'));
   if(lang==='en')assert.doesNotMatch(await evaluate('document.getElementById("diagram-purpose").textContent'),/[\u3400-\u9fff\u3040-\u30ff]/);
   await h.shot('experiment-context-'+lang+'-360.png');
  }
  await h.viewport(1440,1000);await evaluate('LAB.locale.set("zh-CN");LAB.application.navigate("main")');
  await open();await search('故障');await h.pointer('#learning-dialog [data-learn-value="tool:faults"]');assert.equal(await evaluate('document.getElementById("workspace-layer").dataset.panel'),'faults');assert.equal(await capture(),before);
  await open();await search('mono-pd');
  // ID search is a maintenance convenience; the user-facing title also works.
  await search('PD');await h.pointer('#learning-dialog [data-learn-value="demo:mono-pd"]');assert.equal(await evaluate('LAB.application.status().demo'),true);await evaluate('LAB.application.guideDemoExit()');assert.equal(await capture(),before);
 });
 await check('Settlement revision and skill history reuse an isolated exercise and preserve earned results',async()=>{
  await evaluate('(()=>{const c=('+processPair.toString()+')(LAB.session,"guided",{material:"HPL"});LAB.application.prepare(LAB.session.export(c)).commit(false);})()');
  await wait('document.getElementById("player-settlement").open&&!LAB.shell.status().saveBusy');
  const before=await capture(),result=JSON.stringify((await player()).progress.current.result);
  await h.pointer('#player-settlement [data-player-action="revision"][data-skill="material"]');await wait('document.getElementById("learning-dialog").open&&!LAB.shell.status().saveBusy');
  await h.pointer('#learning-dialog [data-learn-action="practice"]');assert.equal(await evaluate('LAB.application.guideDemoContext().status'),'practice');await evaluate('LAB.application.guideDemoExit()');assert.equal(await capture(),before);assert.equal(JSON.stringify((await player()).progress.current.result),result);
  await evaluate('LAB.shell.playerOverview()');assert.ok(await evaluate('document.querySelectorAll("#player-overview .learning-skill-grid article").length>0'));await h.pointer('#player-overview [data-player-action="close-overview"]');
  await evaluate('LAB.application.navigate("new-page")');await select('new-case','asymmetric-pd');await h.pointer('#new-page [data-shell="new-start"]');
  await wait('LAB.application.status().page==="main"&&!LAB.shell.status().saveBusy');
  await evaluate('(()=>{const c=('+processPair.toString()+')(LAB.session,"guided",{caseId:"asymmetric-pd",material:"HPL"});LAB.application.prepare(LAB.session.export(c)).commit(false);})()');
  await wait('document.getElementById("player-settlement").open&&!LAB.shell.status().saveBusy');
  const reviewPayload=await capture(),reviewResult=JSON.stringify((await player()).progress.current.result);
  await h.pointer('#player-settlement [data-experiment="pd"]');
  assert.equal(await evaluate('LAB.application.status().page'),'experiment-page');
  assert.equal(await evaluate('document.getElementById("player-settlement").open'),false);
  assert.equal(await evaluate('document.getElementById("diagram-topic").value'),'pd');
  assert.equal(await capture(),reviewPayload);assert.equal(JSON.stringify((await player()).progress.current.result),reviewResult);
 });
 await check('Experiment notes use the real record action and survive successful storage and reload',async()=>{
  await evaluate('LAB.application.navigate("experiment-page")');if(!await evaluate('document.querySelector("[data-action=diagram-save]").closest("details").open'))await h.pointer('details:has([data-action="diagram-save"])>summary');
  await h.pointer('[data-action="diagram-save"]');assert.equal((await player()).progress.notebook.records.length,1);assert.equal((await player()).dirty,true);
  await open('notebook');assert.ok(await evaluate('document.querySelectorAll("#learning-dialog .learning-table tbody tr").length>0'));await h.pointer('#learning-dialog [data-learn-action="save"]');await wait('!LAB.shell.status().saveBusy&&!LAB.shell.playerStatus().dirty');assert.equal((await disk()).progress.notebook.records.length,1);await close();
  const origin=await evaluate('performance.timeOrigin');await call('Page.reload');await wait('performance.timeOrigin!=='+origin+'&&globalThis.LAB?.shell?.status().ready');await skipBoot();await wait('!document.getElementById("menu-continue").disabled');await h.pointer('#section-simulations');await h.pointer('#menu-continue');await wait('LAB.shell.status().admitted');assert.equal((await player()).progress.notebook.records.length,1);await evaluate('LAB.application.navigate("experiment-page")');assert.equal(await evaluate('document.querySelectorAll("#diagram-record-a option").length'),1);
 });
 await check('Failed note writes retain dirty data and a retry stores it; confirmed deletion is explicit',async()=>{
  if(!await evaluate('document.querySelector("[data-action=diagram-save]").closest("details").open'))await h.pointer('details:has([data-action="diagram-save"])>summary');await h.pointer('[data-action="diagram-save"]');assert.equal((await player()).progress.notebook.records.length,2);
  await evaluate('window.learningPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args){if(this.name==="saves")throw new DOMException("Test quota","QuotaExceededError");return learningPut.apply(this,args);}');
  try{await open('notebook');await h.pointer('#learning-dialog [data-learn-action="save"]');await wait('!LAB.shell.status().saveBusy');assert.equal((await player()).dirty,true);assert.equal((await disk()).progress.notebook.records.length,1);}finally{await evaluate('IDBObjectStore.prototype.put=learningPut');}
  await h.pointer('#learning-dialog [data-learn-action="save"]');await wait('!LAB.shell.status().saveBusy&&!LAB.shell.playerStatus().dirty');assert.equal((await disk()).progress.notebook.records.length,2);
  await h.pointer('#learning-dialog [data-learn-action="delete"][data-learn-value="1"]');await h.pointer('#learning-dialog [data-learn-action="delete-cancel"]');assert.equal((await player()).progress.notebook.records.length,2);
  await h.pointer('#learning-dialog [data-learn-action="delete"][data-learn-value="1"]');await h.pointer('#learning-dialog [data-learn-action="delete-confirm"]');assert.equal((await player()).progress.notebook.records.length,1);assert.equal((await player()).dirty,true);await h.pointer('#learning-dialog [data-learn-action="save"]');await wait('!LAB.shell.playerStatus().dirty');await close();
 });
 await check('Three languages and all themes keep learning overlays readable at desktop and narrow widths',async()=>{
  for(const lang of ['zh-CN','en','ja']){
   await evaluate('LAB.locale.set('+JSON.stringify(lang)+')');await open();await search('PD');
   assert.equal(await evaluate('document.getElementById("diagram-records").textContent'),await evaluate('LAB.learning.text("notebookNote")'));
   for(const theme of ['black','warm','graphite']){
    await evaluate('document.documentElement.dataset.theme='+JSON.stringify(theme));
    for(const width of [1440,360]){await h.viewport(width,900);assert.equal(await evaluate('(()=>{const d=document.getElementById("learning-dialog");return d.scrollWidth<=d.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1})()'),true);}
   }
   if(lang==='en')assert.doesNotMatch(await evaluate('document.getElementById("learning-dialog").innerText'),/[\u3400-\u9fff\u3040-\u30ff]/);
   for(const tab of ['route','inspection','notebook']){await h.pointer('#learning-dialog [data-learn-value="'+tab+'"][data-learn-action="tab"]');if(lang==='en')assert.doesNotMatch(await evaluate('document.getElementById("learning-dialog").innerText'),/[\u3400-\u9fff\u3040-\u30ff]/);assert.equal(await evaluate('(()=>{const d=document.getElementById("learning-dialog");return d.scrollWidth<=d.clientWidth+1})()'),true);}
   assert.equal(await evaluate('Array.from(document.querySelectorAll("#learning-dialog .learning-table td")).every(td=>{const r=document.createRange();r.selectNodeContents(td);return r.getClientRects().length===1;})'),true,'Notebook numbers must stay on one line');
   await h.shot('learning-tools-'+lang+'-360.png');await close();
  }
  await h.viewport(1440,1000);await evaluate('LAB.locale.set("zh-CN")');await open('route');await h.shot('learning-tools-route.png');await close();
 });
 await check('Inspection choices provide feedback while leaving device and scoring untouched',async()=>{
  const before=await capture(),result=JSON.stringify((await player()).progress.current.result);await open('inspection');
  for(const id of ['inspection','oversize','undersize','groove']){await select('learning-scenario',id);await h.pointer('#learning-dialog [data-learn-action="decide"]');assert.ok(await evaluate('document.querySelector(".learning-feedback").textContent.length>20'));await h.pointer('#learning-dialog [data-learn-action="again"]');assert.equal(await evaluate('document.querySelector(".learning-feedback").textContent'),'');}
  assert.equal(await capture(),before);assert.equal(JSON.stringify((await player()).progress.current.result),result);await close();
 });
 await check('Independent practice hides current route advice while leaving generic lessons available',async()=>{
  await evaluate('LAB.application.navigate("new-page")');await select('new-mode','independent');await h.pointer('#new-page [data-shell="new-start"]');await wait('LAB.application.status().page==="main"&&!LAB.shell.status().saveBusy');
  await open('route');assert.equal(await evaluate('document.querySelectorAll("#learning-dialog .learning-route li").length'),0);assert.ok(await evaluate('document.getElementById("learning-dialog").innerText.includes(LAB.learning.text("hidden"))'));await h.pointer('#learning-dialog [data-learn-value="search"][data-learn-action="tab"]');await search('PD');assert.ok(await evaluate('document.querySelectorAll("#learning-results article").length>0'));await close();
  const hiddenBefore=await capture();assert.equal(await evaluate('LAB.application.openExperiment("pd")'),false);assert.equal(await capture(),hiddenBefore);
  await evaluate('LAB.application.guideDestination("manual","pd")');assert.equal(await evaluate('document.querySelectorAll("#help-content [data-experiment]").length'),0);
  assert.equal((await player()).progress.notebook.records.length,1);
  const original=(await player()).slotId;
  const empty=await evaluate('(async()=>{const a=LAB.storage.browser();await a.init();try{const p=LAB.playerProgress.setNotebook(LAB.shell.playerStatus().progress,{version:1,records:[]});return await LAB.saves.create(a).save({operatorId:LAB.shell.status().operatorId,displayName:"Empty notebook",payload:p.current.payload,progress:p});}finally{a.close();}})()');
  const load=async id=>{await evaluate('LAB.application.navigate("saves-page")');await wait('!!document.querySelector(\'[data-shell="load"][data-slot="'+id+'"]\')&&!document.querySelector(\'[data-shell="load"][data-slot="'+id+'"]\').disabled');await h.pointer('[data-shell="load"][data-slot="'+id+'"]');await wait('LAB.shell.status().slotId==='+JSON.stringify(id)+'&&LAB.application.status().page==="main"');};
  await load(empty.slotId);assert.equal((await player()).progress.notebook.records.length,0);assert.equal(await evaluate('document.querySelectorAll("#diagram-record-a option").length'),0);
  await load(original);assert.equal((await player()).progress.notebook.records.length,1);assert.equal(await evaluate('document.querySelectorAll("#diagram-record-a option").length'),1);
 });
 h.report('learning-tools-browser');
};
