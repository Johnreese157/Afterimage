'use strict';
const {Host,ROOT,OUT}=require('./host.cjs'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const script=fs.readFileSync(path.join(ROOT,'desktop/src-tauri/src/close-guard.js'),'utf8');
const inject=`(()=>{globalThis.LAB=globalThis.LAB||{};let storage;Object.defineProperty(LAB,'storage',{configurable:true,get:()=>storage,set(value){storage=value;const original=value.browser;value.browser=function(...args){const adapter=original(...args),write=adapter.writeSlot;adapter.writeSlot=async function(...params){if(globalThis.testDelay){globalThis.testInWrite=true;await new Promise((resolve,reject)=>{globalThis.testRelease=resolve;globalThis.testReject=()=>reject(Error('Injected write failure'));});}return write.apply(adapter,params);};return adapter;};}});})()`;
(async()=>{const kind=process.argv[2]||'edge',h=new Host(kind),r={kind,checks:[]};const check=async(name,fn)=>{await fn();r.checks.push(name);console.log('PASS',name);};try{
 await h.start();
 if(kind==='native'){
  await h.captureStorage();
  await h.eval(`(()=>{const write=auditStorage.writeSlot;auditStorage.writeSlot=async function(...params){if(globalThis.testDelay){globalThis.testInWrite=true;await new Promise((resolve,reject)=>{globalThis.testRelease=resolve;globalThis.testReject=()=>reject(Error('Injected write failure'));});}return write.apply(this,params);};})()`);
 }else{await h.call('Page.addScriptToEvaluateOnNewDocument',{source:inject});const origin=await h.eval('performance.timeOrigin');await h.call('Page.reload');await h.wait('performance.timeOrigin!=='+origin);await h.mainReady();}
 await h.onboarding();
 await check('clean committed practice permits close',async()=>assert.equal(await h.eval(script),1));
 const old=await h.eval('LAB.application.capture().payload');
 await h.eval('LAB.application.navigate("new-page");globalThis.testDelay=true');await h.click('[data-shell="new-start"]');await h.wait('globalThis.testInWrite===true&&LAB.shell.status().saveBusy');
 await check('clean pending new practice blocks repeated close and unload',async()=>{assert.equal(await h.eval('LAB.application.status().dirty'),false);assert.equal(await h.eval(script),0);assert.equal(await h.eval(script),0);assert.equal(await h.eval(`(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;})()`),true);});
 await h.eval('testDelay=false;testReject()');await h.wait('!LAB.shell.status().saveBusy');
 await h.wait('!document.getElementById("shell-message").hidden&&document.getElementById("shell-message").dataset.persistent==="true"');
 const retained=await h.eval('({payload:LAB.application.capture().payload,dirty:LAB.application.status().dirty})');await h.pointer('#shell-message-close');
 assert.deepEqual(await h.eval('({payload:LAB.application.capture().payload,dirty:LAB.application.status().dirty})'),retained);
 await check('rejected write preserves prior authoritative payload and remains usable',async()=>{assert.equal(await h.eval('LAB.application.capture().payload'),old);await h.click('[data-shell="new-start"]');await h.wait('LAB.application.status().page==="main"&&!LAB.shell.status().saveBusy');assert.equal(await h.eval(script),1);});
 await h.eval('LAB.application.navigate("garden-page")');await h.pointer('#garden-text');
 await check('dirty close cancellation preserves content',async()=>{const before=await h.eval('LAB.application.garden.snapshot()');h.accept=false;assert.equal(await h.eval(script),2);assert.deepEqual(await h.eval('LAB.application.garden.snapshot()'),before);});
 // The Garden save button intentionally locks chapter advancement. Use the
 // existing general save action to exercise its snapshot-vs-live-data boundary.
 await h.eval('testDelay=true;testInWrite=false');await h.click('[data-shell="save"]');await h.wait('testInWrite&&LAB.shell.status().saveBusy');await h.pointer('#garden-text');await h.pointer('#garden-text');
 await check('edits made during save remain dirty after real commit',async()=>{assert.equal(await h.eval(script),0);await h.eval('testDelay=false;testRelease()');await h.wait('!LAB.shell.status().saveBusy');assert.equal(await h.eval('LAB.shell.departure().dirty'),true);h.accept=false;assert.equal(await h.eval(script),2);await h.click('#garden-save');await h.wait('!LAB.shell.status().saveBusy&&!LAB.shell.departure().dirty');assert.equal(await h.eval(script),1);});
 r.passed=true;
}catch(e){r.error=e.stack;process.exitCode=1;console.error(e.stack);}finally{r.errors=h.errors;r.cleanup=await h.finish(r.passed?'completed':'failed');fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,kind+'-close-busy.json'),JSON.stringify(r,null,2));}})();
