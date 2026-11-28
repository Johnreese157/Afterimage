'use strict';
const assert=require('node:assert/strict');
module.exports=async args=>{
 const {evaluate,click,select,call,skipBoot}=args,h=require('./workspace-layout-helpers.cjs')(args);
 const wait=async expression=>{for(let i=0;i<400;i++){if(await evaluate(expression))return;await h.sleep(30);}throw Error('Guide timeout: '+expression+' '+await evaluate('document.getElementById("shell-message").textContent'));};
 const check=async(name,fn)=>{await fn();h.checks.push(name);console.log('PASS',name);};
 const player=()=>evaluate('LAB.shell.playerStatus()'),capture=()=>evaluate('LAB.application.capture().payload');
 const guide=async action=>{
  if(['locate','manual','acknowledge','watch','try-demo','demo-return'].includes(action)&&await evaluate('document.getElementById("step-guide-card").hidden'))await h.pointer('.step-guide [data-guide-action="fold"]');
  await h.pointer('.step-guide [data-guide-action="'+action+'"]');
 };
 const action=name=>click('[data-action="'+name+'"]');
 const step=()=>evaluate('document.querySelector(".step-guide").dataset.step');
 const disk=()=>evaluate('(async()=>{const a=LAB.storage.browser();await a.init();try{const s=LAB.shell.status();return await LAB.saves.create(a).read(s.slotId,s.operatorId);}finally{a.close();}})()');
 const save=async()=>{await evaluate('LAB.shell.playerOverview()');await wait('document.getElementById("player-overview").open');await h.pointer('#player-overview [data-player-action="save"]');await wait('!LAB.shell.status().saveBusy&&!LAB.shell.playerStatus().dirty');await h.pointer('#player-overview [data-player-action="close-overview"]');};
 await check('A freshly stored player save opens one faceless, accessible invitation',async()=>{
  await wait('document.getElementById("step-guide-invitation").open');
  assert.equal((await disk()).progress.guide.choice,'pending');assert.ok((await player()).slotId);
  assert.equal(await evaluate('document.activeElement.id'),'step-guide-name');
  assert.equal((await disk()).progress.playerName,'');
  assert.equal(await evaluate('document.querySelector("#step-guide-invitation .afterimage-dialog-heading strong").textContent'),'伊莉丝');
  assert.equal(await evaluate('document.querySelectorAll("#step-guide-invitation img, .step-guide img").length'),0);
  await h.shot('player-name.png');
  const unnamedSlot=(await player()).slotId,origin=await evaluate('performance.timeOrigin');
  await call('Page.reload');await wait('performance.timeOrigin!=='+origin+'&&!!globalThis.LAB?.shell?.status().ready');await skipBoot();
  await wait('LAB.application.status().page==="menu-page"&&!document.getElementById("menu-continue").disabled');await h.pointer('#section-simulations');await h.pointer('#menu-continue');
  await wait('document.getElementById("step-guide-invitation").open');assert.equal((await player()).slotId,unnamedSlot);assert.equal((await player()).progress.playerName,'');
  await h.pointer('#step-guide-invitation [data-guide-action="name-later"]');
  assert.equal(await evaluate('LAB.application.status().page'),'menu-page');
  await evaluate('LAB.application.navigate("main")');await wait('document.getElementById("step-guide-invitation").open');
  for(const language of ['en','ja','zh-CN']){
   await evaluate('LAB.locale.set('+JSON.stringify(language)+')');await h.viewport(360,900);
   assert.equal(await evaluate('document.querySelector("#step-guide-invitation .afterimage-dialog-heading strong").textContent'),({'en':'Iris','ja':'イリス','zh-CN':'伊莉丝'})[language]);
   assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth&&document.getElementById("step-guide-invitation").scrollWidth<=document.getElementById("step-guide-invitation").clientWidth+1'),true);
   await h.shot('player-name-'+language+'-360.png');
  }
  await h.viewport(1440,1000);
  await evaluate('document.getElementById("step-guide-name").value="   "');await h.pointer('#step-guide-invitation [data-guide-action="name"]');
  assert.equal((await disk()).progress.playerName,'');
  await evaluate('document.getElementById("step-guide-name").value="mika <R>";window.namePut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...a){if(this.name==="saves")throw new DOMException("Name quota test","QuotaExceededError");return namePut.apply(this,a);};');
  try{await h.pointer('#step-guide-invitation [data-guide-action="name"]');await wait('!LAB.shell.status().saveBusy');assert.equal((await disk()).progress.playerName,'');assert.equal((await player()).progress.playerName,'');assert.equal(await evaluate('document.getElementById("step-guide-name").value'),'mika <R>');}
  finally{await evaluate('IDBObjectStore.prototype.put=namePut');}
  await h.pointer('#step-guide-invitation [data-guide-action="name"]');await wait('!LAB.shell.status().saveBusy&&LAB.shell.playerStatus().progress.playerName==="mika <R>"&&document.getElementById("step-guide-invitation").open');
  assert.equal((await disk()).progress.playerName,'mika <R>');assert.equal((await disk()).displayName,'mika <R>');
  const beforeOverview=await capture();
  for(const language of ['en','ja','zh-CN']){
   await evaluate('LAB.locale.set('+JSON.stringify(language)+')');assert.ok((await evaluate('document.querySelector("#step-guide-invitation>p").textContent')).includes('mika <R>'));assert.equal(await evaluate('document.querySelectorAll("#step-guide-invitation r").length'),0);
   assert.equal(await evaluate('document.querySelector(".step-guide-overview").hidden'),false);
   const overview=await evaluate('Array.from(document.querySelectorAll(".step-guide-overview li"),e=>e.textContent)');assert.equal(overview.length,6);assert.ok(overview.every(text=>text.length>20));if(language==='en')assert.doesNotMatch(overview.join(' '),/[\u3400-\u9fff\u3040-\u30ff]/);
   await evaluate('document.getElementById("step-guide-invitation").scrollTop=0');await h.shot('player-greeting-'+language+'.png');
   await h.viewport(360,900);assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth&&document.getElementById("step-guide-invitation").scrollWidth<=document.getElementById("step-guide-invitation").clientWidth+1'),true);
   await evaluate('document.getElementById("step-guide-invitation").scrollTop=0');await h.shot('player-overview-intro-'+language+'-360.png');
   await evaluate('document.querySelector("#step-guide-invitation [data-guide-action=off]").scrollIntoView({block:"end"})');
   assert.equal(await evaluate('(()=>{const r=document.querySelector("#step-guide-invitation [data-guide-action=off]").getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;})()'),true);await h.viewport(1440,1000);
  }
  assert.equal(await capture(),beforeOverview);assert.equal((await player()).progress.guide.choice,'pending');
  assert.equal(await evaluate('document.activeElement.dataset.guideAction'),'off');
  await h.shot('step-guide-invitation.png');
 });
 await check('Failed preference writes remain dirty and can be saved through the existing player dialog',async()=>{
  const before=await capture(),old=await disk();
  await evaluate('window.guidePut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...a){if(this.name==="saves")throw new DOMException("Guide quota test","QuotaExceededError");return guidePut.apply(this,a);};');
  try{
   await h.pointer('#step-guide-invitation [data-guide-action="enable"]');await wait('!LAB.shell.status().saveBusy');
   assert.equal((await player()).progress.guide.choice,'on');assert.equal((await player()).dirty,true);assert.equal((await disk()).storageRevision,old.storageRevision);assert.equal(await capture(),before);
  }finally{await evaluate('IDBObjectStore.prototype.put=guidePut');}
  await wait('document.getElementById("workspace-layer").open');
  assert.equal(await evaluate('document.querySelector(".step-guide").parentElement.id'),'workspace-layer');await h.close();
  await save();assert.equal((await disk()).progress.guide.choice,'on');
 });
 await check('Reading, actual tracing, DATA SET and blocking advance separate steps without automatic operations',async()=>{
  assert.equal(await step(),'order');const before=await capture();await guide('locate');
  assert.equal(await evaluate('document.getElementById("workspace-layer").dataset.panel'),'order');
  for(const language of ['zh-CN','en','ja']){await evaluate('LAB.locale.set('+JSON.stringify(language)+')');await h.shot('guide-order-'+language+'.png');}
  await evaluate('LAB.locale.set("zh-CN")');
  await guide('acknowledge');await wait('!document.getElementById("workspace-layer").open');assert.equal(await capture(),before);assert.equal(await step(),'trace');
  await guide('locate');assert.equal(await evaluate('document.querySelector("#main").dataset.station'),'trace');
  assert.equal(await evaluate('document.querySelector(".step-guide").dataset.cue'),'trace-setup');
  await guide('acknowledge');assert.equal(await capture(),before);assert.equal(await evaluate('document.querySelector(".step-guide").dataset.cue'),'trace-install');
  await h.pointer('[data-action="trace-install"]');await action('trace-finish');
  assert.equal(await evaluate('document.querySelector(".step-guide").dataset.cue'),'trace-run');
  await select('trace-source','DUMMY');assert.equal(await evaluate('document.querySelector(".step-guide").dataset.cue'),'trace-remove');
  await select('trace-source','FRAME');assert.equal(await evaluate('document.querySelector(".step-guide").dataset.cue'),'trace-run');
  await click('[data-action="trace"][data-side="BOTH"]');assert.equal(await step(),'load');
  await guide('locate');assert.equal(await evaluate('document.activeElement.dataset.action'),'load');await h.pointer('[data-action="load"]');assert.equal(await step(),'block');
  assert.equal(await evaluate('document.querySelector(".step-guide").dataset.cue'),'layout-check');
  await action('down');await action('down');
  assert.equal(await evaluate('LAB.application.guideContext().panelReference.topic'),'height');
  const ctx=await evaluate('LAB.application.guideContext()');assert.equal(ctx.panelReference.demo,'height-reference');
  await action('mount');assert.equal(await step(),'block');assert.ok((await evaluate('document.querySelector(".step-guide-feedback").textContent')).length>10);
  const loaded=await capture();await guide('acknowledge');assert.equal(await evaluate('document.querySelector(".step-guide").dataset.cue'),'mark-check');
  await guide('acknowledge');assert.equal(await capture(),loaded);assert.equal(await evaluate('document.querySelector(".step-guide").dataset.cue'),'block-commit');
  await evaluate('document.getElementById("block-dx").value="0.1";document.getElementById("block-dx").dispatchEvent(new Event("change",{bubbles:true}))');
  assert.equal(await evaluate('document.querySelector(".step-guide").dataset.cue'),'mark-check');
  await evaluate('document.getElementById("block-dx").value="0";document.getElementById("block-dx").dispatchEvent(new Event("change",{bubbles:true}))');
  await guide('locate');await h.pointer('[data-action="block"]');assert.equal(await step(),'mount');
 });
 await check('The guide narrates existing manual and direct demos, restoring the original practice',async()=>{
  const before=await capture(),pref=(await player()).progress.guide;
  await guide('manual');assert.equal(await evaluate('document.getElementById("topic-select").value'),'halfeye');
  await select('topic-select','tracing');await click('#help-content [data-action="demo-start"]');await action('demo-pause');
  assert.equal(await evaluate('document.querySelector(".step-guide").hidden'),false);assert.equal(await step(),'demo');
  assert.equal(await evaluate('document.querySelector(".step-guide").parentElement.id'),'demo-controls');
  assert.equal(await evaluate('getComputedStyle(document.getElementById("demo-description")).display'),'none');
  for(const language of ['zh-CN','en','ja']){await evaluate('LAB.locale.set('+JSON.stringify(language)+')');if(language==='en')assert.doesNotMatch(await evaluate('document.querySelector(".step-guide-demo-detail").textContent'),/[\u3400-\u9fff\u3040-\u30ff]/);await h.shot('guide-demo-'+language+'.png');}
  await h.viewport(360,900);assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true);await h.shot('guide-demo-360.png');await h.viewport(1440,1000);
  const first=await evaluate('document.querySelector(".step-guide-demo-detail").textContent');await action('demo-next');assert.notEqual(await evaluate('document.querySelector(".step-guide-demo-detail").textContent'),first);
  await guide('demo-return');assert.equal(await capture(),before);assert.deepEqual((await player()).progress.guide,pref);assert.equal(await step(),'mount');
  // A manually pinned page survives actual controls changing the next step.
  assert.equal(await evaluate('document.getElementById("topic-select").value'),'tracing');
  for(const mode of ['watch','try-demo']){
   await guide(mode);if(mode==='watch')await action('demo-pause');assert.equal(await step(),'demo');
   await guide('toggle');assert.equal(await evaluate('getComputedStyle(document.getElementById("demo-description")).display'),'block');
   await guide('toggle');await guide('demo-return');assert.equal(await capture(),before);assert.deepEqual((await player()).progress.guide,pref);
  }
  await evaluate('LAB.locale.set("zh-CN")');
  await guide('manual');const pinned=await evaluate('document.getElementById("topic-select").value');
  await action('mount');assert.equal(await evaluate('document.getElementById("topic-select").value'),pinned);
  await action('mount');assert.equal(await step(),'mount');
  await guide('locate');
 });
 await check('Real machine events cover mount, clamp, cover, stop and completed-eye review',async()=>{
  for(const [name,expected]of [['mount','clamp'],['clamp','cover'],['cover','start'],['start','processing'],['stop','stopped'],['start','processing'],['finish','review']]){
   await action(name);assert.equal(await step(),expected,name);
  }
  assert.equal(await evaluate('document.getElementById("player-settlement").open'),false);
  await guide('locate');assert.equal(await evaluate('document.getElementById("main").dataset.station'),'inspect');
  await h.pointer('[data-action="submit-review"]');assert.equal(await step(),'other');
  for(const name of ['cover','clamp','mount','eye','screen','screen'])await action(name);
  for(let i=0;i<30&&!await evaluate('LAB.session.import(LAB.application.capture().payload).state.paramCursor==="MIRROR"');i++)await action('down');
  assert.equal(await evaluate('LAB.session.import(LAB.application.capture().payload).state.paramCursor'),'MIRROR');
  await action('plus');await action('screen');await action('load');
  for(const name of ['block','mount','clamp','cover','start','finish'])await action(name);
  await wait('document.getElementById("player-settlement").open&&!LAB.shell.status().saveBusy');
  assert.equal((await player()).progress.current.result.eyes.length,2);assert.equal((await player()).summary.completed,1);
  await h.pointer('#player-settlement [data-player-action="close-settlement"]');await save();
 });
 await check('Reload restores the choice and current step without repeating the first-save invitation',async()=>{
  const pref=(await player()).progress.guide,oldTime=await evaluate('performance.timeOrigin');
  await call('Page.reload');await wait('performance.timeOrigin!=='+oldTime+'&&!!globalThis.LAB?.shell?.status().ready');await skipBoot();
  await wait('LAB.application.status().page==="menu-page"&&!document.getElementById("menu-continue").disabled');
  await h.pointer('#section-simulations');await h.pointer('#menu-continue');await wait('LAB.application.status().page==="main"');
  assert.equal(await evaluate('document.getElementById("step-guide-invitation").open'),false);assert.deepEqual((await player()).progress.guide,pref);assert.equal((await player()).progress.playerName,'mika <R>');
  await guide('toggle');assert.equal((await player()).progress.guide.choice,'off');assert.equal(await evaluate('document.getElementById("step-guide-card").hidden'),true);
  assert.equal(await evaluate('!!document.querySelector(".workspace-reader-tabs [data-value=manual]")'),true);await guide('toggle');
 });
 await check('Mode changes reuse the save, reset reading only and keep independent guidance answer-free',async()=>{
  const slot=(await player()).slotId;
  for(const mode of ['independent','explore']){
   await evaluate('LAB.application.navigate("new-page")');await wait('!!document.getElementById("new-mode")');await select('new-mode',mode);await click('#new-page [data-shell="new-start"]');
   if(await evaluate('document.getElementById("shell-dialog").open'))await click('#shell-confirm');
   await wait('LAB.application.status().page==="main"&&!LAB.shell.status().saveBusy');
   assert.equal((await player()).slotId,slot);assert.equal((await player()).progress.playerName,'mika <R>');assert.equal((await player()).progress.guide.choice,'on');assert.equal((await player()).progress.guide.orderRead,false);assert.equal(await step(),'order');
   assert.equal(await evaluate('document.getElementById("step-guide-invitation").open'),false);
   const ctx=await evaluate('LAB.application.guideContext()');assert.equal(ctx.mode,mode);assert.equal(ctx.truth,undefined);assert.equal(ctx.result,undefined);assert.equal(ctx.targets,undefined);
   if(mode==='explore')assert.equal((await player()).summary.byMode.explore.score,null);
  }
 });
 await check('Three languages and themes fit; deleting the sole operator permits fresh player entry',async()=>{
  await h.close();
  for(const [language,theme,width,height=1000]of [['zh-CN','black',1440],['en','warm',1366,768],['en','warm',1440],['ja','graphite',1440],['en','warm',360],['ja','graphite',360]]){
   await evaluate('LAB.locale.set('+JSON.stringify(language)+')');await click('[data-theme-choice="'+theme+'"]');
   if(await evaluate('document.getElementById("settings-dialog").open'))await evaluate('document.getElementById("settings-dialog").close()');
   await h.viewport(width,height);await h.sleep(250);await evaluate('document.querySelector(".step-guide").scrollIntoView({block:"center"})');
   assert.equal(await evaluate('document.querySelector(".step-guide-card").scrollWidth<=document.querySelector(".step-guide-card").clientWidth+1'),true);
   assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true);
   if(width>=1000)assert.equal(await evaluate('(()=>{const f=document.querySelector(".workspace-observation-foot"),r=f.getBoundingClientRect(),p=f.closest(".workspace-left-page").getBoundingClientRect();return r.bottom<=p.bottom+1;})()'),true,'Guide does not push the preview footer outside its page');
   assert.equal(await evaluate('document.querySelector(".step-guide-top>strong").textContent'),({'en':'Iris','ja':'イリス','zh-CN':'伊莉丝'})[language]);
   if(language==='en')assert.doesNotMatch(await evaluate('document.querySelector(".step-guide").textContent'),/[\u3400-\u9fff\u3040-\u30ff]/);
   await h.shot('step-guide-'+language+'-'+width+'.png');
  }
  await h.viewport(1440,1000);
  // The second cycle deletes an owner created in this very page lifetime,
  // exercising the cached automatic owner as well as persisted legacy owners.
  for(let cycle=0;cycle<2;cycle++){
  await evaluate('LAB.locale.set("zh-CN");LAB.application.navigate("saves-page")');
  const oldOwner=await evaluate('LAB.shell.status().operatorId'),oldSlot=(await player()).slotId;
  await wait('!!document.querySelector("[data-shell=delete]:not(:disabled)")');
  await click('[data-shell="delete"][data-slot="'+oldSlot+'"]');await wait('document.getElementById("shell-dialog").open');await click('#shell-confirm');
  await wait('!document.querySelector(".archive-list [data-slot=\\"'+oldSlot+'\\"]")');
  await evaluate('document.getElementById("archive-recovery-options").open=true');
  await click('[data-shell="recovery-delete"][data-slot="'+oldSlot+'"]');await wait('document.getElementById("shell-dialog").open');await click('#shell-confirm');
  await wait('!document.querySelector("[data-shell=recovery-delete][data-slot=\\"'+oldSlot+'\\"]")');
  await evaluate('document.getElementById("archive-profile-options").open=true');await click('[data-shell="profile-delete"]');await wait('document.getElementById("shell-dialog").open');await click('#shell-confirm');
  await wait('document.getElementById("shell-message").textContent.includes("操作员已删除")');
  assert.equal(await evaluate('LAB.shell.status().operatorId'),null);assert.equal((await player()).progress,null);
  await evaluate('LAB.application.navigate("new-page")');await wait('!!document.querySelector("#new-page [data-shell=new-start]:not(:disabled)")');
  await click('#new-page [data-shell="new-start"]');await wait('document.getElementById("shell-dialog").open||(LAB.shell.status().admitted&&!LAB.shell.status().saveBusy)');
  if(await evaluate('document.getElementById("shell-dialog").open')){assert.equal(await evaluate('document.getElementById("shell-discard").hidden'),false);await click('#shell-discard');}
  await wait('LAB.shell.status().admitted&&!LAB.shell.status().saveBusy&&LAB.application.status().page==="main"');
  assert.notEqual(await evaluate('LAB.shell.status().operatorId'),oldOwner,'A deleted automatic owner must not be reused from the entry cache');
  assert.notEqual((await player()).slotId,oldSlot);assert.equal((await player()).progress.playerName,'');assert.equal((await disk()).progress.playerName,'');
  if(cycle===0)await require('./onboarding-browser.cjs')({evaluate,click,select});
  }
 });
 h.report('step-guide-browser');
};
