'use strict';
module.exports=async(args,language='en')=>{
 const assert=require('node:assert/strict'),{evaluate,call,skipBoot}=args,h=require('./workspace-layout-helpers.cjs')(args);
 const wait=async e=>{for(let i=0;i<160;i++){if(await evaluate(e))return;await h.sleep(30);}throw Error(language+' Iris timeout: '+e);};
 // Exercise only the shipped translation.
 await evaluate(`LAB.locale.set(${JSON.stringify(language)});LAB.application.garden.load(LAB.garden.opening(${JSON.stringify(language)}));LAB.application.navigate('garden-page')`);
 const current=()=>evaluate('LAB.application.garden.snapshot().chapters.le9000_garden_iris');
 const device=await h.capture();
 for(let i=0;i<4;i++)await h.pointer('#garden-text');
 assert.equal(await evaluate('document.getElementById("garden-speaker").textContent'),language==='ja'?'イリス':'Iris');
 const legacyBefore=await evaluate('LAB.application.garden.snapshot().chapters.le9000_garden');const saved=await current();await h.pointer('#garden-save');await wait('!LAB.shell.status().saveBusy&&!LAB.shell.dirty()');
 await evaluate('window.irisReload=true');await call('Page.reload');
 await wait('!window.irisReload&&!!globalThis.LAB?.shell?.status().ready');await skipBoot();await wait('LAB.application.status().page==="menu-page"');
 await h.pointer('#section-simulations');await h.pointer('#menu-continue');await wait('LAB.shell.status().admitted');await evaluate('LAB.application.navigate("garden-page")');
 assert.equal(await evaluate('LAB.garden.opening("en").character'),'iris');assert.deepEqual(await current(),saved);
 assert.equal(await evaluate('LAB.application.garden.status().drawer'),'','A restored save resumes immediately');
 await evaluate('LAB.application.navigate("menu-page");LAB.application.navigate("garden-page")');
 assert.equal(await evaluate('LAB.application.garden.status().drawer'),'resume');
 assert.match(await evaluate('document.getElementById("garden-drawer-body").textContent'),language==='ja'?/既読の場面を読み返す/:/Revisit a passage you have read/);
 if(language==='en')assert.doesNotMatch(await evaluate('document.getElementById("garden-drawer-body").textContent'),/[\u3400-\u9fff\u3040-\u30ff]/);
 await h.pointer('#garden-drawer-body button:first-child');
 await evaluate('LAB.locale.set("zh-CN")');assert.deepEqual(await current(),saved);
 for(const locale of ['en','ja','zh-CN']){await evaluate('LAB.locale.set('+JSON.stringify(locale)+')');assert.deepEqual(await current(),saved);}
 await evaluate('LAB.locale.set('+JSON.stringify(language)+')');
 await h.pointer('#garden-back');
 assert.equal(await evaluate('document.getElementById("garden-page").dataset.node'),'EXIT');
 for(let i=0;i<4;i++){const line=await evaluate('document.getElementById("garden-text").textContent');assert.equal(line,await evaluate('LAB.garden.opening(LAB.locale.get()).nodes.find(n=>n.id==="EXIT").lines['+i+'].text'));if(language==='en')assert.doesNotMatch(line,/[\u3400-\u9fff\u3040-\u30ff]/);await h.pointer('#garden-text');}
 assert.equal(await evaluate('LAB.application.status().page'),'menu-page');assert.deepEqual(await current(),saved);
 await h.pointer('#section-garden');
 if(await evaluate('LAB.application.garden.status().drawer==="resume"'))await h.pointer('#garden-drawer-body button:first-child');
 // Revisit only the already-read passage; no branch may change underneath it.
 await h.pointer('#garden-topics');await h.pointer('[data-topic="ENTRY_FIRST"]');
 for(let i=0;i<10&&!await evaluate('!!document.getElementById("garden-notice").textContent');i++)await h.pointer('#garden-text');
 assert.match(await evaluate('document.getElementById("garden-notice").textContent'),language==='ja'?/ここまで|読み終え|読んだ/:/^You have reached/);assert.deepEqual(await current(),saved);
 await h.pointer('#garden-return-story');await h.shot('garden-iris-'+language+'-resumed.png');
 let visits=0,gestures=0;
 for(;gestures<900;gestures++){
  const state=await current();if(state.flow.finished)break;
  if(await evaluate('LAB.application.status().page==="menu-page"')){visits++;await h.pointer('#section-garden');continue;}
  const choice=await evaluate('[...document.querySelectorAll("#garden-choices button")].find(b=>b.checkVisibility())?.dataset.choice||null');
  await h.pointer(choice?'#garden-choices [data-choice="'+choice+'"]':'#garden-text');
 }
 assert.ok(gestures<900);assert.equal(visits,3);assert.equal(await evaluate('LAB.application.status().page'),'menu-page');assert.equal((await current()).flow.finished,true);
 assert.deepEqual(await evaluate('LAB.application.garden.snapshot().chapters.le9000_garden'),legacyBefore,'Current Iris translations never overwrite the legacy chapter');
 assert.equal(await h.capture(),device);
 console.log('IRIS-'+language.toUpperCase()+'-BROWSER',JSON.stringify({realSaveReload:true,manualFarewell:true,sharedChineseCursor:true,sharedTrilingualCursor:true,legacyPreserved:true,completedVisits:4,gestures}));
};
