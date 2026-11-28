'use strict';
const assert=require('node:assert/strict');
module.exports=async args=>{
 const {evaluate,call,click,select,skipBoot}=args,h=require('./workspace-layout-helpers.cjs')(args);
 const retired=require('./fixtures/retired-garden-save.json');
 const check=async(name,fn)=>{await fn();h.checks.push(name);console.log('PASS',name);};
 const wait=expression=>require('./browser-handshake.cjs').waitForDocumentReady({probe:()=>evaluate(expression),description:expression,timeoutMs:6000,intervalMs:30});
 const snapshot=()=>evaluate('LAB.application.garden.snapshot().chapters.le9000_garden_iris');
 const bank=()=>evaluate('LAB.application.garden.snapshot()');
 const fresh=async()=>{await evaluate('LAB.application.garden.load(LAB.garden.opening(LAB.locale.get()));LAB.application.navigate("garden-page")');await h.settle();};
 const advance=()=>h.pointer('#garden-text');
 const stored=()=>evaluate('(async()=>{const a=LAB.storage.browser();await a.init();return a.read("saves",LAB.shell.status().slotId);})()');
 const reload=async()=>{await evaluate('window.retirementReload=true');await call('Page.reload');await wait('!window.retirementReload&&!!globalThis.LAB?.shell?.status().ready');await skipBoot();await wait('LAB.application.status().page==="menu-page"');};
 await check('03 opens an offline full-screen chapter with original embedded images and no archive creation',async()=>{
   assert.equal(await evaluate('LAB.application.status().page'),'menu-page');
   await require('./iris-garden-browser.cjs')(args);
   assert.deepEqual(await evaluate('(()=>{const a=document.getElementById("section-optical"),expected=new URL("optics-lab/dist/OPTICS-LAB.html",location.href);expected.searchParams.set("home",location.pathname.split("/").pop());return [a.textContent.trim().slice(0,2),a.href===expected.href,a.target,a.rel,a.previousElementSibling.textContent.trim().slice(0,2),a.nextElementSibling.textContent.trim().slice(0,2),[...document.querySelectorAll("#section-entries>button")].map(e=>e.id)];})()'),['02',true,'_self','noopener noreferrer','01','03',['menu-settings','menu-credits','menu-exit']]);
   assert.deepEqual(await evaluate('(()=>{const e=document.getElementById("menu-settings");return [e.textContent.trim().slice(0,2),e.dataset.action,e.closest("#section-entries")!==null];})()'),['04','settings',true]);
   assert.ok(require('node:fs').existsSync(require('node:path').join(__dirname,'../release/optics-lab/dist/OPTICS-LAB.html')));
   const beforeTargets=(await call('Target.getTargets')).targetInfos.map(t=>t.targetId);
   const navigation=await call('Page.getNavigationHistory');
   // Use a real click; this now replaces the current document, not the tab.
   await evaluate('document.getElementById("section-optical").scrollIntoView({block:"center"})');
   const p=await evaluate('(()=>{const r=document.getElementById("section-optical").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');
   await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...p});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...p});await h.sleep(150);
   await wait('location.pathname.endsWith("/optics-lab/dist/OPTICS-LAB.html")&&!!globalThis.OpticsLab?.debug?.result');
   assert.equal((await call('Target.getTargets')).targetInfos.some(t=>t.type==='page'&&!beforeTargets.includes(t.targetId)),false,'06 does not create a tab');
   assert.equal(await evaluate('typeof globalThis.LAB'),'undefined','The independent application has no device controller');
   await call('Page.navigateToHistoryEntry',{entryId:navigation.entries[navigation.currentIndex].id});
   await wait('!!globalThis.LAB?.shell?.status().ready');if(await evaluate('LAB.application.status().page==="boot-page"'))await skipBoot();await wait('LAB.application.status().page==="menu-page"');
   assert.equal(await evaluate('LAB.application.status().page'),'menu-page');
   assert.equal(await evaluate('document.querySelector("#section-garden").dataset.page'),'garden-page');
   assert.equal(await evaluate('document.querySelector("#section-garden small").textContent'),'伊莉丝·林登的温室');
   const fs=require('node:fs'),text=fs.readFileSync(args.file,'utf8');
   assert.doesNotMatch(text,/paulette|ポーレット|波莱特|sner2510c|sner2411c|legacy-zh/i);
   assert.deepEqual(await evaluate('Object.keys(LAB.garden.assets()).sort()'),['CG01','CG02','CG03','CG04','CG05','CG06','CG07','greenhouse']);
 });
 await check('Whole lines appear immediately and pointer, drag, wheel and touch gestures retain their boundaries',async()=>{
   await evaluate('LAB.locale.set("en")');await fresh();
   assert.equal((await snapshot()).logs.length,1);
   assert.equal(await evaluate('document.getElementById("garden-text").textContent'),await evaluate('LAB.garden.opening("en").nodes[0].lines[0].text'));
   // Real pointer presses, including multi-click counts, must not be swallowed.
   const mouse=(type,x=80,y=180,extra={})=>call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1,...extra});
   const press=async(x,y,count=1)=>{await mouse('mousePressed',x,y,{clickCount:count});await mouse('mouseReleased',x,y,{clickCount:count});};
   await fresh();await press(80,180);await h.sleep(60);await press(80,180,2);
   assert.equal((await snapshot()).cursor.lineIndex,2,'Two quick background presses advance two lines');
   const actor=await evaluate('(()=>{const r=document.getElementById("garden-actor-center").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+100}})()');
   await press(actor.x,actor.y);assert.equal((await snapshot()).cursor.lineIndex,3,'The character is also an advance surface');
   await mouse('mousePressed');await mouse('mouseMoved',120,180,{buttons:1});await mouse('mouseReleased',120,180);
   assert.equal((await snapshot()).cursor.lineIndex,3,'Dragging never advances');
   await mouse('mousePressed');await mouse('mouseWheel',80,180,{deltaX:0,deltaY:100,button:'none'});await mouse('mouseReleased');
   assert.equal((await snapshot()).cursor.lineIndex,3,'Scrolling during a press never advances');
   await mouse('mousePressed',80,180,{button:'right'});await mouse('mouseReleased',80,180,{button:'right'});
   assert.equal((await snapshot()).cursor.lineIndex,3,'Right click never advances');
   await fresh();await mouse('mousePressed');await fresh();await mouse('mouseReleased');
   assert.equal((await snapshot()).cursor.lineIndex,0,'An old press cannot advance a newly loaded story');
   await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
   try{
     await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:80,y:180}]});
     await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
     assert.equal((await snapshot()).cursor.lineIndex,1,'A touch tap advances once');
     await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:80,y:180}]});
     await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:80,y:240}]});
     await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
     assert.equal((await snapshot()).cursor.lineIndex,1,'A touch swipe never advances');
   }finally{await call('Emulation.setTouchEmulationEnabled',{enabled:false});}
 });
 await check('Review, log, close, resume, history and Escape never discard or advance unfinished work',async()=>{
   await fresh();await advance();const before=await snapshot(),device=await h.capture();
   for(const open of ['#garden-topics','#garden-log-open']){
     await h.pointer(open);assert.deepEqual(await snapshot(),before);await h.pointer('#garden-drawer-close');assert.deepEqual(await snapshot(),before);
     assert.equal(await evaluate('document.activeElement.id'),open.slice(1));
   }
   await h.pointer('#garden-topics');assert.deepEqual(await evaluate('[...document.querySelectorAll("#garden-drawer [data-topic]")].map(e=>e.dataset.topic)'),['ENTRY_FIRST']);
   await h.pointer('[data-topic="ENTRY_FIRST"]');await advance();assert.deepEqual(await snapshot(),before);await h.pointer('#garden-return-story');assert.deepEqual(await snapshot(),before);
   await h.pointer('#garden-back');assert.equal(await evaluate('document.getElementById("garden-page").dataset.node'),'EXIT');assert.deepEqual(await snapshot(),before);
   for(let i=0;i<4;i++)await advance();assert.equal(await evaluate('LAB.application.status().page'),'menu-page');
   await evaluate('history.back()');await wait('LAB.application.status().page==="garden-page"');assert.equal(await evaluate('LAB.application.garden.status().drawer'),'');assert.deepEqual(await snapshot(),before,'Farewell returns to its exact bookmarked line');
   await evaluate('LAB.application.navigate("menu-page")');await h.pointer('#section-garden');assert.equal(await evaluate('LAB.application.garden.status().drawer'),'resume');
   await h.pointer('#garden-drawer-close');assert.equal(await evaluate('LAB.application.status().page'),'menu-page');assert.deepEqual(await snapshot(),before);
   await h.pointer('#section-garden');await h.pointer('#garden-drawer-body button:first-child');
   await evaluate('document.getElementById("garden-dialogue").focus()');await h.key('Escape',27);assert.equal(await evaluate('LAB.application.garden.status().drawer'),'exit');await h.key('Escape',27);
   await evaluate('location.hash="#menu-page"');await wait('LAB.application.status().page==="menu-page"');await evaluate('location.hash="#garden-page"');await wait('LAB.application.garden.status().drawer==="resume"');
   await h.pointer('#garden-drawer-body button:first-child');assert.deepEqual(await snapshot(),before);assert.equal(await h.capture(),device);
 });
 await check('Three languages and themes keep current portraits, choice shortcuts and small-window controls usable',async()=>{
   for(const language of ['zh-CN','en','ja'])for(const theme of ['warm','graphite','black']){
     const before=await snapshot();await evaluate('LAB.locale.set('+JSON.stringify(language)+');document.documentElement.dataset.theme='+JSON.stringify(theme));await h.viewport(360,480);
     assert.deepEqual(await snapshot(),before);assert.equal(await evaluate('document.getElementById("garden-page").dataset.edition'),'iris');
     assert.doesNotMatch(await evaluate('document.getElementById("garden-page").textContent'),/Paulette|ポーレット|波莱特/);
     await h.pointer('#garden-log-open');await h.pointer('#garden-drawer-close');assert.deepEqual(await snapshot(),before);
   }
   await h.viewport(1440,900);await evaluate('LAB.locale.set("en");document.documentElement.dataset.theme="black"');await fresh();
   await evaluate('document.getElementById("garden-dialogue").focus()');await h.key('Enter',13);assert.equal((await snapshot()).cursor.lineIndex,1);
   await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,autoRepeat:true});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});assert.equal((await snapshot()).cursor.lineIndex,1);
   const count=await evaluate('LAB.garden.opening("en").nodes[0].lines.length');for(let i=1;i<count-1;i++)await advance();
   assert.equal((await snapshot()).cursor.phase,'choosing');const next=await evaluate('LAB.garden.opening("en").nodes[0].choices[0].next');
   await evaluate('document.getElementById("garden-dialogue").focus()');await h.key('a',65);assert.equal((await snapshot()).cursor.nodeId,next);
   const atChoice=await snapshot();assert.equal(atChoice.logs.at(-2).choiceId,'A');assert.equal(atChoice.logs.at(-1).lineIndex,0);
 });
 await check('Guest reload, real saves, next-visit reload and export preserve opaque retired data and current progress',async()=>{
   assert.equal(await evaluate('LAB.shell.status().slotId'),null);await reload();await h.pointer('#section-garden');assert.equal((await snapshot()).cursor.lineIndex,0);
   await h.pointer('#garden-save');assert.equal(await evaluate('LAB.shell.status().slotId'),null);
   await evaluate('LAB.application.navigate("menu-page")');await require('./onboarding-browser.cjs')({evaluate,click,select});
   const device=await h.capture();await evaluate('LAB.locale.set("en");LAB.application.garden.restore({saveVersion:2,chapters:{le9000_garden:'+JSON.stringify(retired)+'}})');await fresh();
   const archiveBefore=await stored();await advance();assert.deepEqual(await stored(),archiveBefore,'Reading does not write archives');
   await h.pointer('#garden-save');await wait('!LAB.shell.status().saveBusy&&!LAB.shell.dirty()');
   const saved=await bank(),archive=await stored();assert.deepEqual(archive.garden,saved);assert.deepEqual(saved.chapters.le9000_garden,retired);assert.equal(archive.payload,archiveBefore.payload);
   const exported=await evaluate('LAB.saves.envelope('+JSON.stringify(archive)+')');assert.deepEqual(exported.garden,saved);
   await reload();await h.pointer('#section-simulations');await h.pointer('#menu-continue');await wait('LAB.shell.status().admitted');await evaluate('LAB.application.navigate("garden-page")');
   assert.deepEqual(await bank(),saved);assert.equal(await evaluate('document.getElementById("garden-page").dataset.edition'),'iris');
   const pending=await evaluate(`(()=>{const r=LAB.garden.create();r.enter();for(let i=0;i<1000&&!r.scene().closed;i++){r.reveal();const n=r.scene().node;r.advance(r.scene().cursor.lineIndex===n.lines.length-1?n.choices?.[0].id:undefined);}if(!r.scene().closed)throw Error('Visit did not end');return r.snapshot();})()`);
   assert.equal(pending.cursor.nodeId,'ENTRY_RETURN');assert.equal(pending.cursor.phase,'typing');
   await evaluate('LAB.application.navigate("menu-page");LAB.application.garden.restore({saveVersion:2,chapters:{le9000_garden:'+JSON.stringify(retired)+',le9000_garden_iris:'+JSON.stringify(pending)+'}})');
   // Save before entering the unread visit, exactly as the real menu permits.
   await evaluate('LAB.shell.saveGarden()');await wait('!LAB.shell.status().saveBusy&&!LAB.shell.dirty()');assert.deepEqual((await stored()).garden.chapters.le9000_garden_iris,pending);
   await reload();await h.pointer('#section-simulations');await h.pointer('#menu-continue');await wait('LAB.shell.status().admitted');await evaluate('LAB.application.navigate("garden-page")');
   assert.equal((await snapshot()).cursor.nodeId,'ENTRY_RETURN');assert.equal((await snapshot()).cursor.lineIndex,0);assert.deepEqual((await snapshot()).flow,pending.flow);assert.deepEqual((await bank()).chapters.le9000_garden,retired);assert.equal(await h.capture(),device);
 });
 await check('A real write failure retains dirty progress and the original archive; retry preserves both chapters',async()=>{
   await advance();const before=await stored();
   await evaluate('window.gardenOriginalWrite=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args){if(this.name==="saves")throw new DOMException("Garden test write failure","QuotaExceededError");return gardenOriginalWrite.apply(this,args);}');
   try{await h.pointer('#garden-save');await wait('!LAB.shell.status().saveBusy');assert.deepEqual(await stored(),before);assert.equal(await evaluate('LAB.shell.dirty()'),true);
     const current=await snapshot();assert.equal(await evaluate('document.getElementById("shell-message").dataset.persistent'), 'true');
     // Explicitly acknowledge the injected failure before trying the underlying
     // toolbar again. Closing the alert must never save or discard the chapter.
     await h.pointer('#shell-message-close');assert.equal(await evaluate('document.getElementById("shell-message").hidden'),true);
     assert.deepEqual(await snapshot(),current);assert.deepEqual(await stored(),before);assert.equal(await evaluate('LAB.shell.dirty()'),true);
   }
   finally{await evaluate('IDBObjectStore.prototype.put=gardenOriginalWrite;delete window.gardenOriginalWrite');}
   await h.pointer('#garden-save');await wait('!LAB.shell.status().saveBusy&&!LAB.shell.dirty()');assert.deepEqual((await stored()).garden.chapters.le9000_garden,retired);
 });
 await check('Old-only, damaged and mixed checkpoints cannot reactivate the retired character or leak listeners',async()=>{
   const device=await h.capture(),current=await snapshot();
   for(const old of [retired,{...retired,cursor:{nodeId:'REMOVED',lineIndex:999},extra:'<script>throw Error()</script>'}]){
     await evaluate('LAB.application.garden.restore({saveVersion:2,chapters:{le9000_garden:'+JSON.stringify(old)+',le9000_garden_iris:'+JSON.stringify(current)+'}})');
     for(const lang of ['en','ja','zh-CN']){await evaluate('LAB.locale.set('+JSON.stringify(lang)+')');assert.deepEqual((await bank()).chapters.le9000_garden,old);assert.deepEqual(await snapshot(),current);}
     assert.equal(await evaluate('document.getElementById("garden-page").dataset.edition'),'iris');
   }
   await evaluate('LAB.application.garden.restore('+JSON.stringify(retired)+')');assert.deepEqual((await bank()).chapters.le9000_garden,retired);assert.equal((await snapshot()).cursor.nodeId,'ENTRY_FIRST');
   await evaluate('LAB.application.garden.restore({bad:true})');assert.equal((await snapshot()).cursor.nodeId,'ENTRY_FIRST');assert.ok(await evaluate('!document.getElementById("garden-notice").hidden'));
   await evaluate('LAB.application.garden.restore({saveVersion:2,chapters:{le9000_garden:'+JSON.stringify(retired)+'}})');
   for(let i=0;i<4;i++){await evaluate('LAB.application.navigate("menu-page");LAB.application.navigate("garden-page")');await h.pointer('#garden-drawer-body button:first-child');}
   await advance();assert.equal((await snapshot()).cursor.lineIndex,1);assert.equal(await h.capture(),device);assert.deepEqual((await bank()).chapters.le9000_garden,retired);
 });
 await check('Shipped English and Japanese restore real saves and the authoring editor preserves the full graph',async()=>{
   await require('./iris-english-browser.cjs')(args);await require('./iris-english-browser.cjs')(args,'ja');await require('./iris-editor-browser.cjs')(args);
 });
 h.report('garden-browser');
};
