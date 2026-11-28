'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
module.exports=async({root,file,call,evaluate,click,select,version,errors,requests,restartBrowser,skipBoot})=>{
 const checks=[],bootEvidence={},storageEvidence={},check=async(name,fn)=>{await fn();checks.push(name);console.log('PASS',name);};
 const wait=(expression,timeout=4000)=>require('./browser-handshake.cjs').waitForDocumentReady({probe:()=>evaluate(expression),description:expression,timeoutMs:timeout});
 // A reload acknowledgement can precede replacement of the old document.
 // Wait for a new time origin before accepting application readiness.
 const reload=async(readiness='!!globalThis.LAB?.shell?.status().ready')=>{
  const previous=await evaluate('performance.timeOrigin');
  await call('Page.reload');
  await wait('performance.timeOrigin!=='+JSON.stringify(previous)+'&&('+readiness+')');
 };
 const pointer=async selector=>{
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',behavior:'instant'})`);
  await new Promise(r=>setTimeout(r,100));
  const point=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)}),r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,hit:r.width>0&&r.height>0&&e.contains(document.elementFromPoint(x,y)),disabled:!!e.disabled}})()`);
  assert.ok(point.hit&&!point.disabled,'Visible enabled pointer target: '+selector+' '+JSON.stringify(point));
  for(const type of ['mouseMoved','mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,x:point.x,y:point.y,button:'left',clickCount:1});
 };
 // Save management is reached from Settings; the workbench has no duplicate
 // operator badge or save buttons. Exercise the visible link and native dialog.
 const openArchives=async()=>{
  if(await evaluate('LAB.application.status().page==="saves-page"'))return;
  const before=await evaluate('LAB.application.capture().payload');
  await require('./workspace-layout-helpers.cjs')({root,file,call,evaluate,click,select,version,errors,requests}).close();
  await pointer(await evaluate('LAB.application.status().page==="menu-page"')?'#menu-page [data-action="settings"]':'.top-nav [data-action="settings"]');
  await wait('document.getElementById("settings-dialog").open');
  await pointer('[data-settings-tab=saves]');
  await pointer('#settings-archives');
  await wait('LAB.application.status().page==="saves-page"&&!document.getElementById("settings-dialog").open&&!!document.querySelector("#archive-content [data-shell=save]")');
  assert.equal(await evaluate('document.activeElement.id'),'saves-page','Settings closes before archive navigation receives focus');
  assert.equal(await evaluate('LAB.application.capture().payload'),before,'Opening save management never resets the practice');
 };
 const archiveAction=async(kind='save')=>{
  await openArchives();await click('#archive-content [data-shell="'+kind+'"]');
  if(kind==='save')await pointer('.top-nav [data-page="main"]');
 };
 const form=async(id,value)=>evaluate(`document.getElementById(${JSON.stringify(id)}).value=${JSON.stringify(value)}`);
 const confirm=async(value)=>{await wait('document.getElementById("shell-dialog").open');if(value!==undefined)await form('shell-name',value);await click('#shell-confirm');};
 const noticeHidden='document.getElementById("shell-message").hidden&&!document.getElementById("shell-message").textContent';
 const noticeVisible='!document.getElementById("shell-message").hidden&&!!document.getElementById("shell-message").textContent';
 const acknowledgeFailure=async()=>{
  await wait('!document.getElementById("shell-message").hidden&&document.getElementById("shell-message").dataset.persistent==="true"');
  const before=await evaluate('({payload:LAB.application.capture().payload,dirty:LAB.application.status().dirty})');
  await pointer('#shell-message-close');assert.equal(await evaluate(noticeHidden),true);
  assert.deepEqual(await evaluate('({payload:LAB.application.capture().payload,dirty:LAB.application.status().dirty})'),before,'Acknowledging an injected failure never changes the practice or its dirty state');
 };
 const workspaceBoxes=()=>evaluate(`['.workspace-stations','.workspace-grid','.machine'].map(selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {selector,x:r.x,y:r.y,width:r.width,height:r.height};})`);
 const watchNotice=()=>evaluate(`(()=>{window.noticeProbe?.observer.disconnect();const e=document.getElementById('shell-message'),probe=window.noticeProbe={events:[]};let visible=!e.hidden;probe.observer=new MutationObserver(records=>{const next=!e.hidden;if(next&&records.some(r=>r.type==='childList'))probe.events.push({kind:'show',at:performance.now(),text:e.textContent});if(visible&&!next)probe.events.push({kind:'hide',at:performance.now(),text:e.textContent});visible=next;});probe.observer.observe(e,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});})()`);
 const noticeEvent=kind=>evaluate(`noticeProbe.events.filter(e=>e.kind===${JSON.stringify(kind)}).at(-1)`);
 const until=at=>evaluate(`new Promise(resolve=>setTimeout(resolve,Math.max(0,${at}-performance.now())))`);
 const assertCompactNotice=async(persistent=false)=>{
  await wait(noticeVisible);
  const view=await evaluate(`(()=>{const e=document.getElementById('shell-message'),r=e.getBoundingClientRect(),h=document.querySelector('.site-header'),headerRect=h.getBoundingClientRect(),header=h.getClientRects().length?headerRect.bottom:0,rootRect=document.documentElement.getBoundingClientRect(),bodyRect=document.body.getBoundingClientRect(),s=getComputedStyle(e),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {position:s.position,pointerEvents:s.pointerEvents,role:e.getAttribute('role'),live:e.getAttribute('aria-live'),atomic:e.getAttribute('aria-atomic'),left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height,viewport:rootRect.right,rootWidth:rootRect.width,clientWidth:document.documentElement.clientWidth,bodyWidth:bodyRect.width,bodyRight:bodyRect.right,headerRight:headerRect.right,cssRight:s.right,scrollbarGutter:getComputedStyle(document.documentElement).scrollbarGutter,visualViewportWidth:visualViewport.width,viewportHeight:innerHeight,header,intercepts:!!hit&&e.contains(hit),overflow:e.scrollWidth>e.clientWidth+1,pageOverflow:document.documentElement.scrollWidth>innerWidth};})()`);
  assert.equal(view.position,'fixed');assert.equal(view.pointerEvents,persistent?'auto':'none');assert.equal(view.role,persistent?'alert':'status');assert.equal(view.live,persistent?'assertive':'polite');assert.equal(view.atomic,'true');
  assert.ok(view.width<=360.5&&view.width<=view.viewport-23.5,'Compact notice width: '+JSON.stringify(view));
  // scrollbar-gutter:stable reserves root layout space even when clientWidth
  // still includes it. Fixed right is measured from the actual root box edge.
  assert.equal(view.cssRight,'16px');assert.ok(view.left>=8&&Math.abs(view.viewport-view.right-16)<=1,'Notice stays at the right edge: '+JSON.stringify(view));
  assert.ok(Math.abs(view.top-Math.max(8,Math.min(view.header+8,view.viewportHeight-view.height-8)))<=1,'Notice follows the visible header: '+JSON.stringify(view));
  assert.equal(view.intercepts,persistent,'Only a persistent failure panel accepts pointer input');assert.equal(view.overflow,false);assert.equal(view.pageOverflow,false);
  return view;
 };
 const expireNotice=async(start)=>{
  await wait(noticeHidden,4200);const end=await noticeEvent('hide'),duration=end.at-start.at;
  assert.ok(duration>=2950&&duration<4000,'Notice remains visible for three seconds: '+duration);
  return duration;
 };
 const cover=async(page='boot-page')=>{
  const result=await evaluate(`(()=>{const e=document.getElementById(${JSON.stringify(page)}),r=e.getBoundingClientRect();return {visible:!e.hidden,x:r.x,y:r.y,width:r.width,height:r.height,viewport:[innerWidth,innerHeight],corners:[[1,1],[innerWidth-1,1],[1,innerHeight-1],[innerWidth-1,innerHeight-1]].map(([x,y])=>e.contains(document.elementFromPoint(x,y))),header:getComputedStyle(document.querySelector('.site-header')).display,footer:getComputedStyle(document.querySelector('.site-footer')).display,scrollWidth:document.documentElement.scrollWidth,page:LAB.application.status().page};})()`);
  assert.ok(result.visible&&result.x===0&&result.y===0&&result.width===result.viewport[0]&&result.height===result.viewport[1]&&result.corners.every(Boolean)&&result.header==='none'&&result.footer==='none'&&result.scrollWidth===result.viewport[0],JSON.stringify({requested:page,...result}));
 };
 await check('Every cold launch starts with an opaque full viewport and no visible skip button',async()=>{
  // Reproduce a refresh while the URL still points at the experiment page.
  await evaluate('location.hash="#experiment-page"');
  const observation=await call('Page.addScriptToEvaluateOnNewDocument',{source:`window.bootClock={samples:[]};new MutationObserver(()=>{const e=document.getElementById('boot-page');if(!e)return;if(e.dataset.phase!==undefined&&bootClock.started===undefined)bootClock.started=performance.now();if(e.hidden&&bootClock.finished===undefined)bootClock.finished=performance.now();const text=document.getElementById('boot-diagnostics')?.textContent||'';if(e.dataset.phase!=='complete'&&text&&text!==bootClock.last){bootClock.samples.push(text);bootClock.last=text;}}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-phase','hidden']});`});
  await reload();
  await cover();assert.equal(await evaluate('document.activeElement.id'),'boot-page');
  assert.equal(await evaluate('document.querySelector("#boot-page button")'),null);
  assert.equal(await evaluate('document.getElementById("boot-page").getAttribute("aria-describedby")'),'boot-skip-help');
  assert.equal(await evaluate(`document.querySelector('meta[name="application-version"]').content===LAB.identity.displayVersion&&document.title.includes(LAB.identity.displayVersion)&&['.boot-frame','.system-version','.terminal-frame','.site-footer'].every(selector=>document.querySelector(selector).textContent.includes(LAB.identity.displayVersion))`),true);
  assert.equal(await evaluate('document.getElementById("boot-page").textContent.includes("10 SEC")||!!document.querySelector(".boot-note")'),false);
  await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:observation.identifier});
 });
 await check('3 real seconds type diagnostics character by character and animate the optical scene',async()=>{
  const sample=()=>evaluate(`({beam:getComputedStyle(document.querySelector('#boot-brand .afterimage-beams')).transform,ring:getComputedStyle(document.querySelector('#boot-brand .boot-reticle')).transform,progress:parseInt(document.getElementById('boot-percent').textContent),phase:document.getElementById('boot-page').dataset.phase})`);
  const first=await sample();await new Promise(r=>setTimeout(r,700));const second=await sample();
  assert.notEqual(first.beam,second.beam);assert.notEqual(first.ring,second.ring);assert.ok(second.progress>first.progress);
  await call('Input.dispatchMouseEvent',{type:'mousePressed',x:40,y:90,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:40,y:90,button:'left',clickCount:1});
  assert.equal(await evaluate('LAB.application.status().page'),'boot-page');
  // Phase 2 may already be active at the second sample under concurrent load.
  // Require a new progress frame instead of sampling the same integer twice.
  await wait('document.getElementById("boot-page").dataset.phase==="2"&&parseInt(document.getElementById("boot-percent").textContent)>'+second.progress,7000);const third=await sample();assert.ok(third.progress>second.progress);await cover();
  await wait('LAB.application.status().page==="menu-page"',8000);
  const duration=await evaluate('bootClock.finished-bootClock.started');assert.ok(duration>=2950&&duration<4000,'Actual boot duration: '+duration);bootEvidence.durationMs=duration;bootEvidence.beamAndLogoMoved=true;bootEvidence.singleClickSkipped=false;
  const letteringDuration=await evaluate('parseFloat(getComputedStyle(document.querySelector("#boot-brand .boot-lettering")).animationDuration)*1000');assert.ok(letteringDuration>0&&letteringDuration<3000,'Logo drawing completes within the visual timeline');bootEvidence.letteringDurationMs=letteringDuration;
  const samples=await evaluate('bootClock.samples');assert.ok(samples.length>40,'Diagnostics need many actual text updates');assert.ok(samples.some(t=>t.length>0&&t.length<'光学核心'.length));assert.ok(samples.some(t=>t.startsWith('光学核心')&&!t.includes('练习模块')));assert.ok(samples.every((t,i)=>!i||t.startsWith(samples[i-1])),'Typed output never rewinds');assert.match(samples.at(-1),/离线模式 ........ 已启用/);bootEvidence.typedUpdates=samples.length;
  assert.equal(await evaluate('document.activeElement.id'),'menu-page');
  assert.equal(await evaluate('location.hash'),'#menu-page');
 });
 await check('Double click skips a repeated launch while a narrow boot still fills all edges',async()=>{
  await call('Emulation.setDeviceMetricsOverride',{width:360,height:640,deviceScaleFactor:1,mobile:false});
  await reload();await cover();
  assert.equal(await evaluate(`(()=>{const r=document.querySelector('.boot-content').getBoundingClientRect();return r.top>=50&&r.bottom<=innerHeight-45;})()`),true);
  const start=Date.now();await skipBoot();await wait('LAB.application.status().page==="menu-page"');bootEvidence.doubleClickExitMs=Date.now()-start;assert.ok(bootEvidence.doubleClickExitMs<1500);bootEvidence.fullViewportSizes=[[1440,1000],[360,640]];
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 });
 await check('Keyboard skip supports Enter, Space and Escape without leaving boot handlers active',async()=>{
  for(const key of ['Enter',' ','Escape']){
   await reload();await cover();const start=Date.now();
   if(key===' ')await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
   const code=key===' '?'Space':key,windowsVirtualKeyCode=key===' '?32:key==='Enter'?13:27;
   await call('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode});await call('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode});
   await wait('LAB.application.status().page==="menu-page"');assert.ok(Date.now()-start<1500);assert.equal(await evaluate('document.activeElement.id'),'menu-page');
   const progress=await evaluate('document.getElementById("boot-percent").textContent');assert.equal(progress,'100%');
   await evaluate('LAB.application.navigate("experiment-page");document.getElementById("boot-page").dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}));document.getElementById("boot-page").dispatchEvent(new MouseEvent("dblclick",{button:0}))');
   assert.equal(await evaluate('LAB.application.status().page'),'new-page');assert.equal(await evaluate('document.getElementById("boot-percent").textContent'),progress);
   await call('Emulation.setEmulatedMedia',{features:[]});
  }
  bootEvidence.skipMethods=['doubleClick','Enter','Space','Escape'];await evaluate('LAB.application.navigate("menu-page")');
 });
 await check('Cold file launch reaches menu with no fabricated continue session',async()=>{
  assert.equal(await evaluate('LAB.application.status().page'),'menu-page');
  assert.equal(await evaluate('document.getElementById("menu-continue").disabled'),true);
  assert.equal(await evaluate('document.activeElement.id'),'menu-page');
  await pointer('#section-simulations');
  assert.equal(await evaluate('LAB.application.status().page'),'simulations-page');
  assert.equal(await evaluate('!document.getElementById("entry-setup")&&!document.getElementById("menu-resume")&&!document.getElementById("simulations-context")&&document.getElementById("menu-continue").dataset.continueAction==="none"'),true);
  assert.deepEqual(await evaluate('[...document.querySelectorAll("#system-menu-actions>*")].map(e=>e.textContent.trim().slice(0,2))'),['01','02','03','04']);
  await evaluate('LAB.application.navigate("menu-page")');
  const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,'test-results/onboarding-terminal.png'),Buffer.from(shot.data,'base64'));
 });
 await check('New-practice mode explanations follow the selected mode without changing the current session',async()=>{
  const before=await evaluate('LAB.application.capture().payload');await evaluate('LAB.application.navigate("new-page")');await wait('!!document.getElementById("new-mode")');
  const notes={guided:'引导练习采用病例教学预设，并逐步说明操作原因。',independent:'独立练习从统一设备默认值开始。请根据工单自行设置设备。',explore:'自由探索采用病例教学基准，可使用试验台观察参数关系。'};
  for(const language of ['zh-CN','en','ja']){
   await evaluate('LAB.locale.set('+JSON.stringify(language)+')');
   for(const [mode,note] of Object.entries(notes)){
    await select('new-mode',mode);await wait('document.getElementById("new-mode-note").textContent===LAB.locale.displayText('+JSON.stringify(note)+')');
    assert.equal(await evaluate('document.getElementById("new-mode").getAttribute("aria-describedby")'),'new-mode-note');
    assert.equal(await evaluate('LAB.application.capture().payload'),before);
   }
  }
  await evaluate('LAB.locale.set("zh-CN")');await select('new-mode','independent');await evaluate('LAB.shell.routeChanged("new-page")');await wait('document.getElementById("new-mode").value==="independent"&&document.getElementById("new-mode-note").textContent.includes("统一设备默认值")');
  await select('new-mode','guided');await evaluate('LAB.application.navigate("menu-page")');
 });
 await check('Reloading every application page finishes at Local Terminal without adding history or resetting the controller',async()=>{
  for(const page of ['experiment-page','main','new-page','saves-page','simulations-page']){
   await evaluate(`LAB.application.navigate(${JSON.stringify(page)})`);
   const length=await evaluate('history.length');
   await reload();await cover();
   const before=await evaluate('({payload:LAB.application.capture().payload,status:LAB.application.status()})');
   await skipBoot();await wait('LAB.application.status().page==="menu-page"');await cover('menu-page');
   assert.equal(await evaluate('location.hash'),'#menu-page',page);
   assert.equal(await evaluate('document.activeElement.id'),'menu-page',page);
   assert.equal(await evaluate('history.length'),length,page);
   assert.equal(await evaluate('LAB.application.capture().payload'),before.payload,page);
   assert.deepEqual(await evaluate('LAB.application.status()'),{...before.status,page:'menu-page'},page);
  }
  await evaluate('LAB.application.navigate("experiment-page");LAB.application.finishBoot()');
  assert.equal(await evaluate('LAB.application.status().page'),'new-page','A completed boot cannot bypass the entry guard');
  await evaluate('history.back()');await wait('LAB.application.status().page==="menu-page"');
  await evaluate('history.forward()');await wait('LAB.application.status().page==="new-page"');
  await evaluate('LAB.application.navigate("menu-page")');
 });
 await check('Fresh file launches with old page and anchor addresses always enter Local Terminal first',async()=>{
  for(const hash of ['#experiment-page','#main','#simulations-page','#lcd','#boot-page','#unknown-old-route']){
   await call('Page.navigate',{url:'about:blank'}).catch(error=>{throw Error('Leave document before '+hash+': '+error.message);});
   await wait('location.href==="about:blank"&&document.readyState==="complete"');
   await call('Page.navigate',{url:pathToFileURL(file).href+hash}).catch(error=>{throw Error('Open old address '+hash+': '+error.message);});
   await wait('!!globalThis.LAB?.shell?.status().ready');await cover();
   await skipBoot();await wait('LAB.application.status().page==="menu-page"');await cover('menu-page');
   assert.equal(await evaluate('location.hash'),'#menu-page',hash);
   assert.equal(await evaluate('document.activeElement.id'),'menu-page',hash);
  }
 });
 await check('Local Terminal fills the viewport and keeps its orbit and light beams moving',async()=>{
  await cover('menu-page');
  const sample=()=>evaluate(`({ring:getComputedStyle(document.querySelector('.terminal-orbit')).transform,ray:getComputedStyle(document.querySelector('.terminal-ray')).strokeDashoffset,beam:getComputedStyle(document.querySelector('.terminal-beam')).opacity})`);
  const first=await sample();await new Promise(r=>setTimeout(r,550));const second=await sample();assert.notEqual(first.ring,second.ring);assert.notEqual(first.ray,second.ray);assert.notEqual(first.beam,second.beam);
  const before=await evaluate('LAB.application.capture().payload');await evaluate('LAB.application.navigate("main");LAB.application.navigate("menu-page")');assert.equal(await evaluate('LAB.application.capture().payload'),before);await cover('menu-page');bootEvidence.menuAnimated=true;
 });
 await check('Full-screen menu preserves settings, support, focus and narrow-screen scrolling',async()=>{
  await call('Emulation.setDeviceMetricsOverride',{width:360,height:640,deviceScaleFactor:1,mobile:false});await cover('menu-page');
  for(const [action,id] of [['settings','settings-dialog'],['support','support-dialog']]){
    // Support moved off the home footer; its existing workbench route remains.
    if(action==='support')await evaluate('LAB.application.navigate("main")');
    const selector=action==='settings'?'#menu-page [data-action=settings]':'.top-nav [data-action=support]';
    const point=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
    for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{...point,type,button:'left',clickCount:1});
    assert.equal(await evaluate(`document.getElementById('${id}').open`),true);
    if(action==='support'){
     assert.equal(await evaluate(`(()=>{const text=document.getElementById('support-content').textContent;return text.includes(LAB.identity.displayVersion)&&text.includes(LAB.locale.displayText('已验证环境'))&&text.includes(LAB.locale.displayText('待验证环境'))&&text.includes(LAB.locale.displayText('规则 5–21 须确认重算副本；FE-100 从规则 20 起受支持；无需联网或在线账户'))&&!text.includes('用户已反馈')&&!text.includes('v0.7');})()`),true);
    }
    await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    assert.equal(await evaluate(`document.getElementById('${id}').open`),false);assert.equal(await evaluate('document.activeElement.dataset.action'),action);
  }
  await evaluate('LAB.application.navigate("menu-page")');
  assert.ok(await evaluate('document.querySelector(".terminal-scroll").scrollTop')>0);await cover('menu-page');
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});assert.equal(await evaluate('getComputedStyle(document.querySelector(".terminal-orbit")).animationName'),'none');await call('Emulation.setEmulatedMedia',{features:[]});
  await evaluate('document.querySelector(".terminal-scroll").scrollTop=0');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 });
 await check('Workbench, experiment, menu and browser history preserve device state',async()=>{
  await require('./onboarding-browser.cjs')({evaluate,click,select});
  await click('[data-page="main"]');await click('[data-action="plus"]');
  const before=await evaluate('document.getElementById("lcd").innerHTML');
  await click('[data-page="experiment-page"]');await click('[data-page="menu-page"]');
  await evaluate('history.back()');for(let i=0;i<50&&await evaluate('LAB.application.status().page')!=='experiment-page';i++)await new Promise(r=>setTimeout(r,20));
  assert.equal(await evaluate('LAB.application.status().page'),'experiment-page');
  await click('[data-page="main"]');assert.equal(await evaluate('document.getElementById("lcd").innerHTML'),before);
 });
 const capabilities=await evaluate(`(async()=>{
  const result={protocol:location.protocol,origin:location.origin,secureContext:isSecureContext,indexedDB:typeof indexedDB==='object',directoryPicker:typeof showDirectoryPicker==='function',directoryPermissionRequested:false};
  const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('afterimage-capability-probe',1);r.onupgradeneeded=()=>r.result.createObjectStore('probe');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  await new Promise((resolve,reject)=>{const tx=db.transaction('probe','readwrite');tx.objectStore('probe').put('persisted','proof');tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});db.close();result.writeCommitted=true;return result;
 })()`);
 await check('IndexedDB actually commits at file origin and survives page reload',async()=>{
  assert.equal(capabilities.protocol,'file:');assert.equal(capabilities.writeCommitted,true);
  storageEvidence.index=await require('./storage-index-browser.cjs').run(evaluate);
  await reload();
  await skipBoot();await require('./onboarding-entry-browser.cjs').freshImport({evaluate,click,select,wait,assert});await reload();
  assert.equal(await evaluate(`(async()=>{const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('afterimage-capability-probe',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});const value=await new Promise((resolve,reject)=>{const r=db.transaction('probe').objectStore('probe').get('proof');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});db.close();return value;})()`),'persisted');
 });
 await wait('LAB.shell.status().ready');await skipBoot();await evaluate('LAB.application.navigate("saves-page")');await wait('!!document.getElementById("archive-operator")');
 let a,b,first;
 await check('Create operator, manually save current controller and overwrite the same Slot',async()=>{
  const previousOwner=await evaluate('LAB.shell.status().operatorId');await click('[data-shell="profile-create"]');await confirm('Operator <A>');await wait('LAB.shell.status().operatorId!=='+JSON.stringify(previousOwner));a=await evaluate('LAB.shell.status().operatorId');
  await require('./onboarding-entry-browser.cjs')({root,call,evaluate,click,select,wait,assert});
  // The onboarding fixture injected a storage failure. A later unrelated save
  // must not erase its persistent alert; acknowledge it through the real X
  // before checking the distinct, transient successful-save notification.
  await assertCompactNotice(true);const beforeAcknowledgement=await evaluate('LAB.application.capture().payload');
  await pointer('#shell-message-close');assert.equal(await evaluate(noticeHidden),true);
  assert.equal(await evaluate('LAB.application.capture().payload'),beforeAcknowledgement);assert.equal(await evaluate('LAB.application.status().dirty'),false);
  await evaluate('LAB.application.navigate("main")');await click('[data-action="plus"]');assert.equal(await evaluate('LAB.application.status().dirty'),true);
  await evaluate('scrollTo(0,0)');const boxes=await workspaceBoxes(),payload=await evaluate('LAB.application.capture().payload'),focused=await evaluate('document.activeElement.id');await watchNotice();
  await archiveAction();await wait('!!LAB.shell.status().slotId&&!LAB.shell.status().saveBusy');first=await evaluate('LAB.shell.status().slotId');assert.equal(await evaluate('LAB.application.status().dirty'),false);
  await assertCompactNotice();const initialNotice=await noticeEvent('show');assert.ok(initialNotice);assert.deepEqual(await workspaceBoxes(),boxes,'Saving must not push the workbench down');assert.equal(await evaluate('LAB.application.capture().payload'),payload);assert.equal(await evaluate('document.activeElement.id'),focused,'The notification does not steal keyboard focus');
  // The second real storage commit repeats the same text. Its visibility must
  // receive a fresh deadline rather than inheriting the first save's timeout.
  await until(initialNotice.at+1400);
  await click('[data-action="plus"]');await archiveAction();await wait('!LAB.shell.status().saveBusy&&!LAB.application.status().dirty');assert.equal(await evaluate('LAB.shell.status().slotId'),first);
  const replacement=await noticeEvent('show');assert.ok(replacement.at>initialNotice.at);assert.equal(replacement.text,initialNotice.text);
  const savedPayload=await evaluate('LAB.application.capture().payload');await until(initialNotice.at+3200);assert.equal(await evaluate(noticeVisible),true,'An old timeout cannot hide a newer identical message');
  const repeatedSaveDurationMs=await expireNotice(replacement);assert.deepEqual(await workspaceBoxes(),boxes,'Notice expiry must not move the workbench');assert.equal(await evaluate('LAB.application.capture().payload'),savedPayload);assert.equal(await evaluate('LAB.application.status().dirty'),false);assert.equal(await evaluate('document.activeElement.id'),focused);
  await evaluate('noticeProbe.observer.disconnect();delete window.noticeProbe');
  const originalTheme=await evaluate('document.documentElement.dataset.theme'),samples=[];
  for(const language of ['zh-CN','en','ja'])for(const [theme,width] of [['warm',1440],['graphite',1440],['black',1440],['warm',360]]){
   await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
   await evaluate(`LAB.locale.set(${JSON.stringify(language)});document.querySelector('[data-theme-choice="${theme}"]').click();scrollTo(0,0)`);
   await evaluate(`(async()=>{for(let i=0;i<30;i++){await new Promise(resolve=>requestAnimationFrame(resolve));const transitions=document.getAnimations().filter(a=>a instanceof CSSTransition);if(!transitions.length)return;await Promise.all(transitions.map(a=>a.finished.catch(()=>{})));}throw Error('Theme transitions did not settle');})()`);
   const layout=await workspaceBoxes(),session=await evaluate('LAB.application.capture().payload');
   await archiveAction();await wait('!LAB.shell.status().saveBusy');const view=await assertCompactNotice();
   assert.deepEqual(await workspaceBoxes(),layout,language+' '+theme+' '+width+' layout');assert.equal(await evaluate('LAB.application.capture().payload'),session);assert.equal(await evaluate('LAB.shell.status().slotId'),first);
   const screenshot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,'test-results/shell-notice-'+language+'-'+theme+'-'+width+'.png'),Buffer.from(screenshot.data,'base64'));samples.push({language,theme,width,view});
  }
  storageEvidence.notifications={repeatedSaveDurationMs,samples};
  await evaluate(`LAB.locale.set('zh-CN');document.querySelector('[data-theme-choice="${originalTheme}"]').click();scrollTo(0,0)`);await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 });
 await check('JSON downloads do not acknowledge storage; canceled reset preserves controller',async()=>{
  await click('[data-action="plus"]');await click('[data-action="save-session"]');assert.equal(await evaluate('LAB.application.status().dirty'),true);
  const before=await evaluate('LAB.application.capture().payload');await click('[data-action="reset"]');await wait('document.getElementById("shell-dialog").open');await click('#shell-cancel');assert.equal(await evaluate('LAB.application.capture().payload'),before);
 });
 await check('Failed backend write leaves dirty state and existing Slot intact',async()=>{
  await evaluate(`window.originalPut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(...args){if(this.name==='saves')throw new DOMException('Test quota','QuotaExceededError');return window.originalPut.apply(this,args);}`);
  await archiveAction();await wait('!LAB.shell.status().saveBusy');assert.equal(await evaluate('LAB.application.status().dirty'),true);
  await evaluate('IDBObjectStore.prototype.put=window.originalPut');await archiveAction();await wait('!LAB.shell.status().saveBusy&&!LAB.application.status().dirty');
 });
 await check('Late successful write cannot clear changes made after the captured revision',async()=>{
  await click('[data-action="plus"]');
  await evaluate(`window.realTransaction=IDBDatabase.prototype.transaction;IDBDatabase.prototype.transaction=function(...args){const tx=window.realTransaction.apply(this,args);if(args[1]!=='readwrite'||!Array.isArray(args[0])||!args[0].includes('saves'))return tx;return new Proxy(tx,{get(t,k){const value=Reflect.get(t,k,t);return typeof value==='function'?value.bind(t):value;},set(t,k,v){Reflect.set(t,k,k==='oncomplete'?e=>setTimeout(()=>v(e),250):v,t);return true;}});};`);
  await openArchives();await click('#archive-content [data-shell="save"]');await wait('LAB.shell.status().saveBusy');await click('.top-nav [data-page="main"]');await click('[data-action="plus"]');await wait('!LAB.shell.status().saveBusy');assert.equal(await evaluate('LAB.application.status().dirty'),true);
  await evaluate('IDBDatabase.prototype.transaction=window.realTransaction');await archiveAction();await wait('!LAB.shell.status().saveBusy&&!LAB.application.status().dirty');
 });
 await check('Same-name save-as uses a new ID; slot rename preserves its identity',async()=>{
  await archiveAction('save-as');await confirm('Initial retry');await wait('LAB.shell.status().slotId!=='+JSON.stringify(first)+'&&!LAB.shell.status().saveBusy');
  const second=await evaluate('LAB.shell.status().slotId');await evaluate('LAB.application.navigate("saves-page")');await wait('document.querySelectorAll(".archive-list .archive-slot").length===3');
  await wait('!document.querySelector(\'[data-shell="rename"][data-slot="'+second+'"]\').disabled');await click('[data-shell="rename"][data-slot="'+second+'"]');await confirm('Renamed <safe>');await wait('document.querySelector(".archive-list").textContent.includes("Renamed <safe>")');assert.equal(await evaluate('LAB.shell.status().slotId'),second);
 });
 await check('Same-name operators stay isolated; switching honors cancellation',async()=>{
  await click('[data-shell="profile-create"]');await confirm('Operator <A>');await wait('LAB.shell.status().operatorId!=='+JSON.stringify(a));b=await evaluate('LAB.shell.status().operatorId');assert.notEqual(a,b);
  await wait('document.querySelectorAll(".archive-list .archive-slot").length===0');await select('archive-operator',a);await wait('document.getElementById("shell-dialog").open');await click('#shell-cancel');assert.equal(await evaluate('LAB.shell.status().operatorId'),b);
  await select('archive-operator',a);await wait('document.getElementById("shell-dialog").open');await click('#shell-discard');await wait('LAB.shell.status().operatorId==='+JSON.stringify(a));await wait('document.querySelectorAll(".archive-list .archive-slot").length===3');
 });
 await check('Loading validates before replacement, dirty decision is explicit and reload can Continue',async()=>{
  await watchNotice();
  await click('[data-shell="load"][data-slot="'+first+'"]');await wait('document.getElementById("shell-dialog").open');await click('#shell-discard');await wait('LAB.application.status().page==="main"');assert.equal(await evaluate('LAB.shell.status().slotId'),first);assert.equal(await evaluate('LAB.application.status().dirty'),false);
  await assertCompactNotice();const restoredNotice=await noticeEvent('show'),restoredPayload=await evaluate('LAB.application.capture().payload');assert.ok(restoredNotice);
  const settings=await evaluate('JSON.stringify(LAB.session.import(LAB.application.capture().payload).state.settings)');
  await until(restoredNotice.at+1000);await evaluate('LAB.application.navigate("menu-page")');await assertCompactNotice();
  storageEvidence.notifications.restoreDurationMs=await expireNotice(restoredNotice);assert.equal(await evaluate('LAB.application.capture().payload'),restoredPayload,'Navigation and notification expiry preserve the restored controller');
  await reload();await skipBoot();await wait('!document.getElementById("menu-continue").disabled');await wait('!document.getElementById("menu-continue").disabled');if(await evaluate('LAB.application.status().page==="menu-page"'))await pointer('#section-simulations');await pointer('#continue-reason');await wait('LAB.application.status().page==="main"');
  assert.equal(await evaluate('JSON.stringify(LAB.session.import(LAB.application.capture().payload).state.settings)'),settings);
 });
 await check('Delete confirms, preserves memory and offers recovery without overwriting',async()=>{
  const slot=await evaluate('LAB.shell.status().slotId');await evaluate('LAB.application.navigate("saves-page")');await wait('!!document.querySelector("[data-shell=delete][data-slot=\\"'+slot+'\\"]")');
  await click('[data-shell="delete"][data-slot="'+slot+'"]');await confirm();await wait('!document.querySelector(".archive-list [data-slot=\\"'+slot+'\\"]")');
  assert.equal(await evaluate('LAB.application.status().dirty'),true);await click('[data-shell="recover"][data-slot="'+slot+'"]');await wait('document.getElementById("shell-dialog").open');await click('#shell-discard');await wait('LAB.application.status().page==="main"');assert.equal(await evaluate('LAB.shell.status().slotId'),null);assert.equal(await evaluate('LAB.application.status().dirty'),true);
 });
 await check('Recovery permanent delete names its object, supports cancel, retains failures and does not change the practice',async()=>{
  await evaluate('LAB.application.navigate("saves-page")');await wait('!!document.querySelector("[data-shell=recovery-delete]")');
  const target=await evaluate('(()=>{const b=document.querySelector("[data-shell=recovery-delete]");b.closest("details").open=true;return {id:b.dataset.slot,name:b.closest("article").querySelector("h2").textContent}})()');
  const selector='[data-shell="recovery-delete"][data-slot="'+target.id+'"]',before=await evaluate('LAB.application.capture().payload'),status=await evaluate('LAB.application.status()');
  const storedCopy=()=>evaluate(`(async()=>{const adapter=LAB.storage.browser();await adapter.init();try{return {body:await adapter.read('backups',${JSON.stringify(target.id)}),header:(await adapter.listMetadata('backups',LAB.shell.status().operatorId)).find(value=>value.slotId===${JSON.stringify(target.id)})||null};}finally{adapter.close();}})()`),persistedBefore=await storedCopy();
  await pointer(selector);await wait('document.getElementById("shell-dialog").open');assert.match(await evaluate('document.getElementById("shell-dialog-text").textContent'),/不可撤销/);assert.ok((await evaluate('document.getElementById("shell-dialog-text").textContent')).includes(target.name));await pointer('#shell-cancel');
  assert.equal(await evaluate('!!document.querySelector('+JSON.stringify(selector)+')'),true);
  // Abort after the delete requests have been queued. A synchronous abort
  // inside delete() makes any following index request throw InvalidStateError
  // before the adapter can receive the transaction's normal abort event.
  await evaluate('window.originalRecoveryDelete=IDBObjectStore.prototype.delete;window.recoveryAbortCount=0;IDBObjectStore.prototype.delete=function(...args){const result=originalRecoveryDelete.apply(this,args);if(this.name==="backups"){const tx=this.transaction;queueMicrotask(()=>{recoveryAbortCount++;tx.abort();});}return result;}');
  try{await pointer(selector);await pointer('#shell-confirm');await wait('document.getElementById("shell-message").textContent.includes("存储事务已取消")');assert.equal(await evaluate('!!document.querySelector('+JSON.stringify(selector)+')'),true);assert.equal(await evaluate('window.recoveryAbortCount'),1);assert.deepEqual(await storedCopy(),persistedBefore,'Aborted deletion retains both the authoritative body and its index');}
  finally{await evaluate('IDBObjectStore.prototype.delete=originalRecoveryDelete;delete window.originalRecoveryDelete;delete window.recoveryAbortCount');}
  await acknowledgeFailure();assert.deepEqual(await storedCopy(),persistedBefore,'Acknowledging the aborted deletion preserves both recovery records');
  await pointer(selector);await pointer('#shell-confirm');await wait('!document.querySelector('+JSON.stringify(selector)+')');assert.match(await evaluate('document.getElementById("shell-message").textContent'),/已永久删除/);
  assert.equal(await evaluate('LAB.application.capture().payload'),before);assert.deepEqual(await evaluate('LAB.application.status()'),status);
  assert.equal(await evaluate(`(async()=>{const a=LAB.storage.browser();await a.init();try{return await a.read('backups',${JSON.stringify(target.id)})===null;}finally{a.close();}})()`),true);
  assert.deepEqual(await storedCopy(),{body:null,header:null},'Successful retry removes body and metadata together');
  await evaluate('LAB.application.navigate("main")');
 });
 await check('Real IndexedDB recovery deletion rejects stale or foreign copies and permits deleting a fully cleared operator',async()=>{
  const result=await evaluate(`(async()=>{
   const a=LAB.storage.browser('afterimage-recovery-cas-test');await a.init();const m=LAB.saves.create(a),p=await m.createProfile('Recovery CAS'),q=await m.createProfile('Other'),payload=LAB.application.capture().payload;
   try{
    const one=await m.save({operatorId:p.operatorId,displayName:'one',payload}),two=await m.save({operatorId:p.operatorId,displayName:'two',payload,previous:one}),old=await m.read(one.slotId,p.operatorId,'backups');await m.save({operatorId:p.operatorId,displayName:'three',payload,previous:two});
    let stale=false,foreign=false,dependency=false;
    try{await m.deleteRecovery(old);}catch(e){stale=e.code==='CONFLICT';}
    const current=await m.read(one.slotId,p.operatorId,'backups');try{await m.deleteRecovery({...current,operatorId:q.operatorId});}catch(e){foreign=e.code==='CONFLICT';}
    const retained=(await m.read(one.slotId,p.operatorId,'backups')).storageRevision===two.storageRevision;
    await m.delete(await m.read(one.slotId,p.operatorId));try{await m.deleteProfile(p.operatorId);}catch(e){dependency=true;}
    const recovery=await m.read(one.slotId,p.operatorId,'backups');const restorable=LAB.session.import(recovery.payload).state.caseId;await m.deleteRecovery(recovery);await m.deleteProfile(p.operatorId);
    return {stale,foreign,dependency,retained,restorable:!!restorable,absent:await a.read('profiles',p.operatorId)===null,other:!!await a.read('profiles',q.operatorId)};
   }finally{a.close();}
  })()`);
  assert.deepEqual(result,{stale:true,foreign:true,dependency:true,retained:true,restorable:true,absent:true,other:true});
 });
 await check('Full browser shutdown/relaunch restores saved data through the root entry path',async()=>{
  await archiveAction();await wait('!!LAB.shell.status().slotId&&!LAB.shell.status().saveBusy&&!LAB.application.status().dirty');
  const saved=await evaluate('LAB.shell.status().slotId'),settings=await evaluate('JSON.stringify(LAB.session.import(LAB.application.capture().payload).state.settings)');
  await restartBrowser(require('node:url').pathToFileURL(path.join(root,'..','FE-100-LAB-v1.0.0.html')).href);await wait('!!globalThis.LAB?.shell?.status().ready');await skipBoot();
  assert.equal(await evaluate('LAB.shell.status().operatorId'),a);await wait('!document.getElementById("menu-continue").disabled');if(await evaluate('LAB.application.status().page==="menu-page"'))await pointer('#section-simulations');await pointer('#continue-reason');await wait('LAB.application.status().page==="main"');assert.equal(await evaluate('LAB.shell.status().slotId'),saved);
  assert.equal(await evaluate('JSON.stringify(LAB.session.import(LAB.application.capture().payload).state.settings)'),settings);
 });
 const inventory=[];let inventoryOwner;
 await check('Ten distinct slots are created through real visible Save as controls and listed above storage settings',async()=>{
  await evaluate('LAB.application.navigate("saves-page")');await wait('!document.getElementById("menu-continue").getAttribute("aria-busy").includes("true")');
  await pointer('#archive-content [data-shell="profile-create"]');await confirm('Ten-slot audit');await wait('LAB.shell.status().operatorId!=='+JSON.stringify(a));inventoryOwner=await evaluate('LAB.shell.status().operatorId');
  for(let i=1;i<=10;i++){
   if(i>1){await evaluate('LAB.application.navigate("main")');await click('[data-action="plus"]');}
   const settings=await evaluate('JSON.stringify(LAB.session.import(LAB.application.capture().payload).state.settings)');
   await evaluate('LAB.application.navigate("saves-page")');await wait('document.getElementById("archive-count").textContent==='+JSON.stringify(String(i-1)));
   await pointer('#archive-content [data-shell="save-as"]');await wait('document.getElementById("shell-dialog").open');await form('shell-name','Slot '+String(i).padStart(2,'0'));await pointer('#shell-confirm');
   await wait('!LAB.shell.status().saveBusy&&!LAB.application.status().dirty&&document.getElementById("archive-count").textContent==='+JSON.stringify(String(i)));
   inventory.push({id:await evaluate('LAB.shell.status().slotId'),settings});
  }
  assert.equal(new Set(inventory.map(x=>x.id)).size,10);
  assert.equal(await evaluate('document.querySelectorAll(".archive-list .archive-slot").length'),10);
  assert.equal(await evaluate('document.getElementById("archive-list").getBoundingClientRect().top<document.getElementById("archive-storage-options").getBoundingClientRect().top'),true);
  assert.equal(await evaluate('document.querySelector(".archive-list .archive-slot h2").textContent'),'Slot 10');
  storageEvidence.pagination=await require('./storage-index-browser.cjs').pagination({evaluate,wait,click,call,root});
 });
 await check('Search, exact-slot load and confirmed single deletion leave the other saves and memory intact',async()=>{
  const filterArchive=async value=>evaluate(`(()=>{const input=document.getElementById('archive-search');input.value=${JSON.stringify(value)};input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  // Navigation keeps the old archive DOM while the IndexedDB refresh is pending.
  // Wait for that refresh, and model one native input event in one browser task:
  // separate value/event RPCs can straddle replacement of the input element.
  await wait('LAB.application.status().page==="saves-page"&&document.getElementById("menu-continue").getAttribute("aria-busy")==="false"&&document.getElementById("archive-count").textContent==="10"');
  await filterArchive('Slot 04');
  assert.equal(await evaluate('document.querySelectorAll(".archive-list .archive-slot").length'),1);
  assert.equal(await evaluate('document.querySelector(".archive-list .archive-slot").dataset.slotCard'),inventory[3].id);
  await pointer('.archive-list [data-shell="load"]');await wait('LAB.application.status().page==="main"');
  assert.equal(await evaluate('LAB.shell.status().slotId'),inventory[3].id);
  assert.equal(await evaluate('JSON.stringify(LAB.session.import(LAB.application.capture().payload).state.settings)'),inventory[3].settings);
  const memory=await evaluate('LAB.application.capture().payload');
  await evaluate('LAB.application.navigate("saves-page")');await wait('LAB.application.status().page==="saves-page"&&document.getElementById("menu-continue").getAttribute("aria-busy")==="false"&&document.getElementById("archive-count").textContent==="10"');
  await filterArchive('Slot 07');
  assert.equal(await evaluate('document.getElementById("archive-search").value'),'Slot 07');
  assert.equal(await evaluate('document.querySelectorAll(".archive-list .archive-slot").length'),1);
  assert.equal(await evaluate('document.querySelector(".archive-list .archive-slot").dataset.slotCard'),inventory[6].id);
  await pointer('.archive-list [data-shell="delete"]');await wait('document.getElementById("shell-dialog").open');assert.match(await evaluate('document.getElementById("shell-dialog-text").textContent'),/Slot 07/);await pointer('#shell-cancel');
  assert.equal(await evaluate('document.getElementById("archive-count").textContent'),'10');
  await pointer('.archive-list [data-shell="delete"]');await pointer('#shell-confirm');await wait('document.getElementById("archive-count").textContent==="9"');
  assert.equal(await evaluate('LAB.application.capture().payload'),memory);assert.equal(await evaluate('LAB.application.status().dirty'),false);
  await filterArchive('');
  const ids=await evaluate('[...document.querySelectorAll(".archive-list .archive-slot")].map(e=>e.dataset.slotCard)');assert.deepEqual(ids.sort(),inventory.filter((_,i)=>i!==6).map(x=>x.id).sort());
  assert.equal(await evaluate('!!document.querySelector('+JSON.stringify('[data-shell="recover"][data-slot="'+inventory[6].id+'"]')+')'),true);
 });
 await check('Nine retained slots survive a complete browser restart and Continue responds to a real mouse click',async()=>{
  await restartBrowser();await wait('!!globalThis.LAB?.shell?.status().ready');await skipBoot();await wait('LAB.application.status().page==="menu-page"&&!document.getElementById("menu-continue").disabled');
  assert.equal(await evaluate('LAB.shell.status().operatorId'),inventoryOwner);assert.match(await evaluate('document.getElementById("menu-archive-summary").textContent'),/9/);
  if(await evaluate('LAB.application.status().page==="menu-page"'))await pointer('#section-simulations');await pointer('#continue-reason');await wait('LAB.application.status().page==="main"');assert.equal(await evaluate('LAB.shell.status().slotId'),inventory[9].id);
  assert.equal(await evaluate('JSON.stringify(LAB.session.import(LAB.application.capture().payload).state.settings)'),inventory[9].settings);
 });
 await check('Deleted external records cannot leave a stale Continue target or silently replace the current practice',async()=>{
  await evaluate('LAB.application.navigate("simulations-page")');await wait('!document.getElementById("menu-continue").disabled');const before=await evaluate('LAB.application.capture().payload');
  await pointer('#system-menu-actions [data-page="saves-page"]');await wait('document.getElementById("menu-continue").getAttribute("aria-busy")==="false"');
  const deletedTarget='[data-shell="load"][data-slot="'+inventory[9].id+'"]';
  await evaluate(`(async()=>{const a=LAB.storage.browser();await a.init();const m=LAB.saves.create(a);await m.delete(await m.read(${JSON.stringify(inventory[9].id)},${JSON.stringify(inventoryOwner)}));a.close();})()`);
  await pointer(deletedTarget);await wait('document.getElementById("shell-message").textContent.includes("当前存档已被移除")');
  assert.equal(await evaluate('LAB.application.capture().payload'),before);assert.equal(await evaluate('LAB.application.status().page'),'saves-page');
  assert.equal(await evaluate('LAB.application.status().dirty'),true);assert.equal(await evaluate('LAB.shell.status().slotId'),null);
  assert.match(await evaluate('document.getElementById("continue-reason").textContent'),/Slot 10/);assert.match(await evaluate('document.getElementById("menu-archive-summary").textContent'),/8/);
  await acknowledgeFailure();
  await evaluate('LAB.application.navigate("simulations-page")');await wait('!document.getElementById("menu-continue").disabled');assert.equal(await evaluate('document.getElementById("menu-continue").dataset.continueAction'),'current');await pointer('#menu-continue');assert.equal(await evaluate('LAB.application.capture().payload'),before);assert.equal(await evaluate('LAB.application.status().dirty'),true);
  await evaluate('LAB.application.navigate("saves-page")');await wait('document.getElementById("menu-continue").getAttribute("aria-busy")==="false"');const replacement='[data-shell="load"][data-slot="'+inventory[8].id+'"]';
  await pointer(replacement);await wait('document.getElementById("shell-dialog").open');await pointer('#shell-cancel');assert.equal(await evaluate('LAB.application.capture().payload'),before);assert.equal(await evaluate('LAB.application.status().dirty'),true);
  await pointer(replacement);await wait('document.getElementById("shell-dialog").open');await pointer('#shell-discard');await wait('LAB.application.status().page==="main"');assert.equal(await evaluate('LAB.shell.status().slotId'),inventory[8].id);
 });
 await check('Failed storage rechecks preserve current practice without loading stale saves and recovery refreshes the inventory honestly',async()=>{
  await evaluate('LAB.application.navigate("saves-page")');await wait('document.getElementById("archive-count").textContent==="8"');
  await evaluate(`window.inventoryOpen=indexedDB.open.bind(indexedDB);indexedDB.open=()=>{throw new DOMException('Denied test','SecurityError');};document.getElementById('archive-storage-options').open=true;`);
  await pointer('[data-shell="storage-retry"]');await wait('LAB.shell.status().storage==="UNAVAILABLE"');
  const current=await evaluate('LAB.application.capture().payload');await evaluate('LAB.application.navigate("simulations-page")');await wait('!document.getElementById("menu-continue").disabled');assert.equal(await evaluate('document.getElementById("menu-continue").dataset.continueAction'),'current');assert.match(await evaluate('document.getElementById("continue-reason").textContent'),/不可用/);await pointer('#menu-continue');assert.equal(await evaluate('LAB.application.capture().payload'),current);
  await acknowledgeFailure();assert.equal(await evaluate('LAB.shell.status().storage'),'UNAVAILABLE','Acknowledging the failure does not falsely restore storage');
  await evaluate('indexedDB.open=window.inventoryOpen;LAB.application.navigate("saves-page")');await wait('document.getElementById("archive-storage-options").open');await pointer('[data-shell="storage-retry"]');
  await wait('LAB.shell.status().storage==="READY"&&document.getElementById("archive-count").textContent==="8"&&!document.getElementById("menu-continue").disabled');
 });
 await check('Archive inventory remains readable and clickable in three languages at desktop and narrow widths',async()=>{
  for(const language of ['zh-CN','en','ja'])for(const width of [1440,360]){
   await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await evaluate('LAB.locale.set('+JSON.stringify(language)+');LAB.application.navigate("saves-page")');await wait('document.getElementById("archive-count").textContent==="8"');
   await new Promise(r=>setTimeout(r,150));
   assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,language+' '+width);
   assert.equal(await evaluate('[...document.querySelectorAll(".archive-list .archive-slot")].every(e=>e.scrollWidth<=e.clientWidth+1)'),true,language+' cards');
   await pointer('.archive-list [data-shell="rename"]');await wait('document.getElementById("shell-dialog").open');await pointer('#shell-cancel');
   if(width===1440){await evaluate('scrollTo(0,0)');const image=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,'test-results/shell-archive-'+language+'.png'),Buffer.from(image.data,'base64'));}
  }
  await evaluate('LAB.locale.set("zh-CN")');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 });
 await check('Actual IndexedDB CAS prevents a second connection from losing another save',async()=>{
  const result=await evaluate(`(async()=>{const a=LAB.storage.browser(),b=LAB.storage.browser();await a.init();await b.init();const m=LAB.saves.create(a),n=LAB.saves.create(b),p=await m.createProfile('Concurrency'),payload=LAB.application.capture().payload;const old=await m.save({operatorId:p.operatorId,displayName:'first',payload});const current=await m.save({operatorId:p.operatorId,displayName:'winner',payload,previous:old});let blocked=false;try{await n.save({operatorId:p.operatorId,displayName:'stale',payload,previous:old});}catch(e){blocked=e.code==='CONFLICT';}const final=await n.read(old.slotId,p.operatorId);a.close();b.close();return {blocked,name:final.displayName,backup:current.slotId===old.slotId};})()`);
  assert.deepEqual(result,{blocked:true,name:'winner',backup:true});
 });
 await check('Profile revisions and deletion stay atomic across two actual IndexedDB connections',async()=>{
  const result=await evaluate(`(async()=>{
   const a=LAB.storage.browser(),b=LAB.storage.browser();await a.init();await b.init();const m=LAB.saves.create(a),n=LAB.saves.create(b),p=await m.createProfile('Original'),read=a.read;
   async function delayedRename(){let resume;a.read=async(...args)=>{const value=await read(...args);await new Promise(r=>resume=r);return value;};const pending=m.renameProfile(p.operatorId,'Stale');while(!resume)await new Promise(r=>setTimeout(r,1));a.read=read;return {pending,resume};}
   const first=await delayedRename();await n.renameProfile(p.operatorId,'Winner');first.resume();let conflict=false;try{await first.pending;}catch(e){conflict=e.code==='CONFLICT';}const name=(await b.read('profiles',p.operatorId)).displayName;
   const second=await delayedRename();await n.deleteProfile(p.operatorId);second.resume();let deleted=false;try{await second.pending;}catch(e){deleted=e.code==='CONFLICT';}const absent=await b.read('profiles',p.operatorId)===null;a.close();b.close();return {conflict,name,deleted,absent};
  })()`);assert.deepEqual(result,{conflict:true,name:'Winner',deleted:true,absent:true});
 });
 await check('Repeated storage recheck uses a single initialization and preserves the practice',async()=>{
  await evaluate('LAB.application.navigate("saves-page")');await wait('!!document.querySelector("[data-shell=storage-retry]")');const before=await evaluate('LAB.application.capture().payload');
  await evaluate(`window.realAuditOpen=indexedDB.open.bind(indexedDB);window.auditOpenCount=0;indexedDB.open=(...args)=>{window.auditOpenCount++;return new Proxy(window.realAuditOpen(...args),{get(t,k){const v=Reflect.get(t,k,t);return typeof v==='function'?v.bind(t):v;},set(t,k,v){t[k]=k==='onsuccess'?e=>setTimeout(()=>v(e),180):v;return true;}});};const b=document.querySelector('[data-shell=storage-retry]');b.click();b.click();`);
  await wait('LAB.shell.status().storage==="READY"');assert.equal(await evaluate('window.auditOpenCount'),1);await evaluate('indexedDB.open=window.realAuditOpen');assert.equal(await evaluate('LAB.application.capture().payload'),before);
 });
 await check('Invalid import and delayed JSON results leave the active controller unchanged',async()=>{
  const before=await evaluate('LAB.application.capture().payload');
  await evaluate(`(()=>{const e=document.getElementById('archive-file');Object.defineProperty(e,'files',{configurable:true,value:[{size:2,text:async()=>'{}'}]});e.dispatchEvent(new Event('change'));})()`);
  await wait('document.getElementById("shell-message").textContent.includes("格式")||document.getElementById("shell-message").textContent.includes("练习")');assert.equal(await evaluate('LAB.application.capture().payload'),before);
  await acknowledgeFailure();
  await evaluate(`(()=>{window.delayed=LAB.application.capture().payload;const e=document.getElementById('archive-file');Object.defineProperty(e,'files',{configurable:true,value:[{size:100,text:()=>new Promise(r=>window.resolveImport=r)}]});e.dispatchEvent(new Event('change'));})()`);
  await click('[data-action="plus"]');const edited=await evaluate('LAB.application.capture().payload');await evaluate('window.resolveImport(window.delayed)');await new Promise(r=>setTimeout(r,80));assert.equal(await evaluate('LAB.application.capture().payload'),edited);
 });
 await check('Save-before-reset writes first and retains the player slot while archiving the unfinished attempt',async()=>{
  const before=await evaluate('({player:LAB.shell.playerStatus(),payload:LAB.application.capture().payload,owner:LAB.shell.status().operatorId})');
  assert.ok(before.player.slotId);assert.equal(before.player.progress.current.status,'active');
  await click('[data-action="reset"]');await confirm();await wait('!document.getElementById("shell-dialog").open&&!LAB.shell.status().saveBusy&&LAB.shell.playerStatus().progress.current.attemptId!=='+JSON.stringify(before.player.progress.current.attemptId));
  const after=await evaluate('LAB.shell.playerStatus()');assert.equal(after.slotId,before.player.slotId);assert.equal(await evaluate('LAB.application.status().dirty'),true);assert.equal(after.dirty,true);
  assert.equal(after.progress.current.status,'ready');assert.equal(after.progress.history.length,before.player.progress.history.length+1);
  const archived=after.progress.history.at(-1);assert.equal(archived.attemptId,before.player.progress.current.attemptId);assert.equal(archived.payload,before.payload);assert.equal(archived.status,'abandoned');
  const disk=await evaluate(`(async()=>{const a=LAB.storage.browser();await a.init();try{return await LAB.saves.create(a).read(${JSON.stringify(before.player.slotId)},${JSON.stringify(before.owner)});}finally{a.close();}})()`);
  assert.equal(disk.payload,before.payload,'The old attempt was committed before reset');assert.equal(disk.progress.current.attemptId,before.player.progress.current.attemptId,'The new attempt is still explicitly unsaved');
 });
 await check('Probe actual file-origin private filesystem capability and report access denial honestly',async()=>{
  const result=await evaluate(`(async()=>{try{const privateRoot=await navigator.storage.getDirectory(),parent=await privateRoot.getDirectoryHandle('afterimage-test',{create:true});const adapter=LAB.storage.folder(parent);await adapter.init();const m=LAB.saves.create(adapter),p=await m.createProfile('Actual streams'),slot=await m.save({operatorId:p.operatorId,displayName:'Stored',payload:LAB.application.capture().payload});const saved=await m.read(slot.slotId,p.operatorId);return {status:adapter.status,same:saved.payload===slot.payload,files:(await m.slots(p.operatorId)).items.length};}catch(error){return {status:'UNAVAILABLE',error:error.name,message:error.message};}})()`);
  capabilities.privateFilesystem=result;
  if(result.status==='READY')assert.deepEqual(result,{status:'READY',same:true,files:1});else{assert.equal(result.status,'UNAVAILABLE');assert.equal(result.error,'SecurityError');}
 });
 await check('Directory picker cancellation retains current backend and active practice',async()=>{
  await evaluate('LAB.application.navigate("saves-page")');await wait('!!document.querySelector("[data-shell=folder-select]")');const before=await evaluate('LAB.application.capture().payload');
  await evaluate(`window.realPicker=window.showDirectoryPicker;window.showDirectoryPicker=async()=>{throw new DOMException('User cancelled','AbortError');}`);await click('[data-shell="folder-select"]');await wait('document.getElementById("shell-message").textContent.includes("已取消选择文件夹")');
  assert.equal(await evaluate('LAB.shell.status().backend'),'browser');assert.equal(await evaluate('LAB.application.capture().payload'),before);await evaluate('window.showDirectoryPicker=window.realPicker');
 });
 await check('Legacy links, unknown hash fallback, focus and reduced motion retain navigation',async()=>{
  await evaluate('location.hash="#experiment-page"');await wait('LAB.application.status().page==="experiment-page"');assert.equal(await evaluate('document.activeElement.id'),'experiment-page');
  await evaluate('location.hash="#unknown-old-route"');await wait('LAB.application.status().page==="menu-page"');assert.equal(await evaluate('location.hash'),'#menu-page');
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await click('[data-page="main"]');await archiveAction();await wait('!LAB.shell.status().saveBusy&&!LAB.application.status().dirty');
  await reload();await new Promise(r=>setTimeout(r,250));assert.equal(await evaluate('LAB.application.status().page'),'boot-page');assert.equal(await evaluate('getComputedStyle(document.querySelector("#boot-brand .afterimage-beams")).animationName'),'none');await skipBoot();await wait('LAB.application.status().page!=="boot-page"');await call('Emulation.setEmulatedMedia',{features:[]});
 });
 await check('Saving a running device preserves the existing paused-on-restore contract',async()=>{
  await require('./onboarding-browser.cjs')({evaluate,click,select});
  await click('[data-page="main"]');for(const action of ['trace','load','block','mount','clamp','cover','start'])await click('[data-action="'+action+'"]');
  assert.equal(await evaluate('LAB.application.status().phase'),'running');await evaluate('LAB.application.navigate("saves-page")');await wait('!!document.querySelector("#archive-content [data-shell=save]")');
  await click('#archive-content [data-shell="save"]');await wait('!LAB.shell.status().saveBusy&&!LAB.application.status().dirty');const slot=await evaluate('LAB.shell.status().slotId');
  await click('[data-shell="load"][data-slot="'+slot+'"]');await wait('LAB.application.status().page==="main"');assert.equal(await evaluate('LAB.application.status().phase'),'stopped');
 });
 await require('./shell-profile-race-browser.cjs')({evaluate,click,select,check,call,root,acknowledgeFailure});
 await check('Skip affects visuals only and cannot bypass pending IndexedDB initialization',async()=>{
  // Hold initialization until the assertion, rather than racing six protocol
  // calls against a 450 ms timer while other browser suites share the CPU.
  const injection=await call('Page.addScriptToEvaluateOnNewDocument',{source:`window.bootStorageGate={pending:[],released:false,release(){this.released=true;this.pending.splice(0).forEach(done=>done());}};const realOpen=indexedDB.open.bind(indexedDB);indexedDB.open=(...args)=>new Proxy(realOpen(...args),{get(t,k){return Reflect.get(t,k,t);},set(t,k,v){t[k]=k==='onsuccess'?e=>{if(bootStorageGate.released)v(e);else bootStorageGate.pending.push(()=>v(e));}:v;return true;}});`});
  await reload('!!globalThis.LAB?.shell&&!LAB.shell.status().ready&&bootStorageGate.pending.length>0');await evaluate('location.hash="#experiment-page"');await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});assert.equal(await evaluate('LAB.application.status().page'),'boot-page');assert.equal(await evaluate('document.getElementById("boot-page").dataset.phase'),'complete');assert.equal(await evaluate('document.getElementById("boot-percent").textContent'),'100%');assert.equal(await evaluate('LAB.shell.status().ready'),false);await evaluate('bootStorageGate.release()');
  await wait('LAB.shell.status().ready&&LAB.application.status().page==="menu-page"');assert.equal(await evaluate('location.hash'),'#menu-page');await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:injection.identifier});
 });
 await check('Unavailable storage is reported honestly and blocks practice while keeping settings accessible',async()=>{
  const injection=await call('Page.addScriptToEvaluateOnNewDocument',{source:`Object.defineProperty(window,'indexedDB',{get(){throw new DOMException('Blocked for test','SecurityError');}});`});
  await reload();assert.equal(await evaluate('LAB.shell.status().storage'),'UNAVAILABLE');await cover();assert.equal(await evaluate('document.getElementById("shell-message").hidden'),true,'Initialization errors do not cover the boot animation');await watchNotice();
  await wait('document.getElementById("boot-diagnostics").textContent.includes("不可用")',5500);assert.doesNotMatch(await evaluate('document.getElementById("boot-diagnostics").textContent'),/存储服务.*就绪/);await wait('LAB.application.status().page==="menu-page"',4500);
  await assertCompactNotice(true);const deferredNotice=await noticeEvent('show');assert.ok(deferredNotice,'A pending startup error becomes visible at Local Terminal');
  const deferredSource='存储不可用：'+await evaluate('LAB.locale.errorText(new DOMException("Blocked for test","SecurityError"))')+' 请先恢复存储连接，再创建或载入存档。';
  for(const language of ['en','ja','zh-CN']){
   await evaluate(`LAB.locale.set(${JSON.stringify(language)})`);await wait(`document.getElementById('shell-message').textContent===LAB.locale.displayText(${JSON.stringify(deferredSource)})`);await assertCompactNotice(true);assert.equal(await evaluate('document.activeElement.id'),'menu-page','Live translation preserves focus');
  }
  await until(deferredNotice.at+4200);assert.equal(await evaluate(noticeVisible),true,'Startup failures persist until acknowledged');await pointer('#shell-message-close');assert.equal(await evaluate(noticeHidden),true);bootEvidence.deferredNoticePersistent=true;await evaluate('noticeProbe.observer.disconnect();delete window.noticeProbe');
  assert.match(await evaluate('document.getElementById("continue-reason").textContent'),/不可用/);assert.equal(await evaluate('document.getElementById("menu-continue").disabled'),true);
  const original=await evaluate('LAB.application.capture().payload');await click('[data-page="main"]');assert.equal(await evaluate('LAB.application.status().page'),'new-page');assert.equal(await evaluate('document.querySelector("#new-page [data-shell=new-start]").disabled'),true);assert.equal(await evaluate('LAB.application.capture().payload'),original);await click('.top-nav [data-action="settings"]');assert.equal(await evaluate('document.getElementById("settings-dialog").open'),true);await evaluate('document.getElementById("settings-dialog").close()');await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:injection.identifier});
 });
 await check('Archive action text has accessible contrast with explicit shell button colors',async()=>{
  await evaluate('LAB.application.navigate("saves-page")');await wait('!!document.querySelector("[data-shell=storage-retry]")');
  const ratio=await evaluate(`(()=>{const style=getComputedStyle(document.querySelector('[data-shell=storage-retry]'));const luminance=s=>{const c=s.match(/[\\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return c[0]*.2126+c[1]*.7152+c[2]*.0722;};const a=luminance(style.color),b=luminance(style.backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);})()`);assert.ok(ratio>=4.5,'Button contrast '+ratio);
 });
 await check('Shell narrow layout stays in viewport and offline scripts have no errors',async()=>{
  await call('Emulation.setDeviceMetricsOverride',{width:480,height:900,deviceScaleFactor:1,mobile:false});await evaluate('LAB.application.navigate("menu-page")');
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);assert.equal(errors.length,0);
  assert.ok(requests.every(u=>u.startsWith('file:')||u.startsWith('data:')||u.startsWith('blob:')));
 });
 fs.writeFileSync(path.join(root,'test-results/shell-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,environment:'Windows headless Edge; actual offline file://; fresh browser profile',checks,errors,requests,capabilities,bootEvidence,storageEvidence,folderPickerVerified:false},null,2));
};
