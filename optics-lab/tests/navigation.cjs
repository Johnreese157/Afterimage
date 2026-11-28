/* Host navigation only: no device/optical algorithm audit. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{pathToFileURL}=require('node:url');
const lab=path.resolve(__dirname,'..'),repo=path.resolve(lab,'..'),root=path.join(repo,'source'),out=path.join(lab,'audits/20261111-navigation-guard');
const env=require(path.join(root,'tests/browser-environment.cjs')),resources=require(path.join(root,'tests/browser-resources.cjs'))(root,'edge');
const child=resources.launch(env.executable('edge'),['--headless=new','--no-first-run','--no-default-browser-check','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+resources.profile,'about:blank']);
let ws,seq=0,launchLog='',launchError=null,outcome='failed',cancelUnload=false,unloadReply;const pending=new Map(),errors=[],dialogs=[],checks=[],requests=[];
child.stderr?.on('data',d=>launchLog=(launchLog+d).slice(-4000));child.on('error',e=>launchError=e.message);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function call(method,params={}){return new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},15000);pending.set(id,{resolve:r=>{clearTimeout(timer);resolve(r);},reject:e=>{clearTimeout(timer);reject(e);}});ws.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression){const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
async function wait(expression){for(let i=0;i<160;i++){try{if(await evaluate(expression))return;}catch(e){if(!/context|undefined|Cannot read/.test(e.message))throw e;}await sleep(50);}throw Error('Wait failed: '+expression);}
const menu=()=>wait('!!globalThis.LAB?.shell?.status().ready&&LAB.application.status().page==="menu-page"');
const ready=()=>wait('!!globalThis.OpticsLab?.debug?.result&&OpticsLab.debug.result.revision===OpticsLab.debug.store.revision');
async function click(selector){const p=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});for(let a=e.parentElement;a;a=a.parentElement)if(a.tagName==='DETAILS')a.open=true;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,...p,button:'left',clickCount:1});}
async function input(id,value){await evaluate(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('change',{bubbles:true}));})()`);await ready();}
async function shot(name){const s=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(s.data,'base64'));}
function pass(name){checks.push({name,passed:true});console.log('PASS '+name);}
(async()=>{try{
 fs.mkdirSync(out,{recursive:true});const endpoint=await require(path.join(root,'tests/browser-handshake.cjs')).waitForPageEndpoint({portFile:path.join(resources.profile,'DevToolsActivePort'),processState:()=>({exitCode:child.exitCode,log:launchLog,error:launchError})});
 ws=new WebSocket(endpoint);await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);else if(m.method==='Network.requestWillBeSent')requests.push(m.params.request.url);else if(m.method==='Page.javascriptDialogOpening'){dialogs.push(m.params);if(cancelUnload&&m.params.type==='beforeunload')unloadReply=call('Page.handleJavaScriptDialog',{accept:false});}};
 await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:require('../../source/tests/consent-fixture.cjs').source});await call('Runtime.enable');await call('Network.enable');await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:resources.downloads});await call('Emulation.setDeviceMetricsOverride',{width:1366,height:900,deviceScaleFactor:1,mobile:false});
 const targets=()=>call('Target.getTargets').then(r=>r.targetInfos.filter(t=>t.type==='page').map(t=>t.targetId));const originalTargets=await targets();
 for(const entry of [path.join(repo,'FE-100-LAB-v1.0.0.html'),path.join(root,'release/FE-100-LAB-v1.0.0.html')]){
  const url=pathToFileURL(entry).href;await call('Page.navigate',{url});await menu();
  for(const lang of ['zh-CN','en','ja']){await evaluate(`LAB.locale.set(${JSON.stringify(lang)})`);assert.equal(await evaluate('new URL(document.getElementById("menu-optics").href).searchParams.get("home")'),path.basename(entry));assert.equal(await evaluate('document.getElementById("menu-optics").target'),'_self');}
  await click('#menu-optics');await ready();assert.deepEqual(await targets(),originalTargets);assert.equal(await evaluate('typeof globalThis.LAB'),'undefined');assert.equal(await evaluate('OpticsLab.debug.store.state.corrected'),false);
  for(const lang of ['zh','en','ja']){await input('language',lang);assert.equal(await evaluate('document.getElementById("lab-home").textContent'),{zh:'返回主菜单',en:'Return to Main Menu',ja:'メインメニューに戻る'}[lang]);}
  await click('#lab-home');await menu();assert.equal(await evaluate('location.href'),url+'#menu-page');
  const h=await call('Page.getNavigationHistory');assert.ok(!h.entries[h.currentIndex-1]?.url.includes('OPTICS-LAB.html'));
  pass(path.relative(repo,entry)+': same-tab entry and three-language return to exact host');
  for(const ignoreCache of [false,true]){await click('#menu-optics');await ready();await evaluate('OpticsLab.debug.update({eyeSphereD:-3})');await ready();
   const before=dialogs.length;cancelUnload=true;await call('Page.reload',{ignoreCache});await wait('!!globalThis.OpticsLab?.debug');
   for(let i=0;i<80&&dialogs.length===before;i++)await sleep(50);
   assert.equal(dialogs.at(-1)?.type,'beforeunload');assert.equal(dialogs.length,before+1);await unloadReply;
   assert.equal(await evaluate('OpticsLab.debug.store.state.eyeSphereD'),-3);
   cancelUnload=false;const reload=call('Page.reload',{ignoreCache});
   for(let i=0;i<80&&dialogs.length===before+1;i++)await sleep(50);
   assert.equal(dialogs.length,before+2);await call('Page.handleJavaScriptDialog',{accept:true});await reload;
   await menu();assert.equal(await evaluate('location.href'),url+'#menu-page');assert.equal(await evaluate('typeof globalThis.OpticsLab'),'undefined');}
  pass(path.relative(repo,entry)+': normal and cache-bypass reload return to menu without loop');
 }
 // Header remains usable in each theme/language at desktop and narrow width.
 await click('#menu-optics');await ready();for(const width of [1366,390]){await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});for(const lang of ['zh','en','ja'])for(const theme of ['black','warm','graphite']){await input('language',lang);await input('theme',theme);assert.ok(await evaluate('(()=>{document.getElementById("lab-settings").open=true;const r=document.getElementById("lab-home").getBoundingClientRect();return r.top>=0&&r.bottom<innerHeight&&r.left>=0&&r.right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth+1;})()'));}await shot('home-'+width);}
 pass('Return control fits 18 viewport/theme/language combinations');
 await call('Emulation.setDeviceMetricsOverride',{width:1366,height:900,deviceScaleFactor:1,mobile:false});await click('#lab-home');await menu();const history=await call('Page.getNavigationHistory');await click('#menu-optics');await ready();await call('Page.navigateToHistoryEntry',{entryId:history.entries[history.currentIndex].id});await menu();pass('Browser back still returns to host menu');
 await evaluate('LAB.application.newPractice(LAB.data.cases[0].id,"guided")');const saved=await evaluate('LAB.application.capture().payload');assert.equal(await evaluate('LAB.application.status().dirty'),true);const hostDialogs=dialogs.length;cancelUnload=true;await click('#menu-optics');for(let i=0;i<80&&dialogs.length===hostDialogs;i++)await sleep(50);assert.equal(dialogs.length,hostDialogs+1);assert.equal(dialogs.at(-1)?.type,'beforeunload');await unloadReply;assert.equal(await evaluate('LAB.application.capture().payload'),saved);assert.equal(await evaluate('LAB.application.status().dirty'),true);pass('Cancelling host unsaved prompt retains original session');
 cancelUnload=false;await evaluate('window.onbeforeunload=null');await call('Page.setWebLifecycleState',{state:'active'});
 // Clear only this isolated test page's guard by loading through an accepted dialog.
 const previousDialogs=dialogs.length,navigating=call('Page.navigate',{url:pathToFileURL(path.join(lab,'dist/OPTICS-LAB.html')).href});for(let i=0;i<80&&dialogs.length===previousDialogs;i++)await sleep(50);if(dialogs.length>previousDialogs)await call('Page.handleJavaScriptDialog',{accept:true});await navigating;await ready();assert.equal(await evaluate('!!document.getElementById("lab-home")'),false);await call('Page.reload');await ready();assert.equal(await evaluate('location.search'),'');pass('Standalone entry and reload remain independent');
 for(const invalid of ['../FE-100-LAB-v1.0.0.html','https://example.invalid/x.html','x\\menu.html','%2fmenu.html','javascript:alert(1)']){const u=new URL(pathToFileURL(path.join(lab,'dist/OPTICS-LAB.html')).href);u.searchParams.set('home',invalid);await call('Page.navigate',{url:u.href});await ready();assert.equal(await evaluate('!!document.getElementById("lab-home")'),false);}
 pass('Malformed and external return addresses are rejected');assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);assert.deepEqual(await targets(),originalTargets);outcome='passed';
 }catch(e){console.error(e.stack);checks.push({passed:false,error:e.stack});process.exitCode=1;}finally{
 const inputs=Object.fromEntries(['source/src/app-shell.js','source/release/FE-100-LAB-v1.0.0.html','FE-100-LAB-v1.0.0.html','optics-lab/src/ui.js','optics-lab/src/locale.js','optics-lab/dist/OPTICS-LAB.html','source/release/optics-lab/dist/OPTICS-LAB.html','optics-lab/tests/navigation.cjs'].map(n=>[n,crypto.createHash('sha256').update(fs.readFileSync(path.join(repo,n))).digest('hex')]));
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({passed:outcome==='passed',checks,errors,inputs,scope:'Host navigation, reload, return, layout and unload guard only; no full audit'},null,2));
 if(ws){try{await call('Browser.close');}catch{}ws.close();}resources.finish(outcome);
 }
})();
