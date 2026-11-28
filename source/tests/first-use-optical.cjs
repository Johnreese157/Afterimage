'use strict';
// Real offline Optical Lab DOM; optional native persistence uses an explicit
// delayed IPC fixture. This is not a Windows host or DPI acceptance test.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..'),out=process.argv[4],resources=require('./browser-resources.cjs')(root,'first-use-optical');
const child=resources.launch(require('./browser-environment.cjs').executable('edge'),['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+resources.profile,'about:blank']);
let ws,seq=0;const pending=new Map(),errors=[],checks=[];
function call(method,params={}){return new Promise((resolve,reject)=>{const id=++seq,t=setTimeout(()=>reject(Error('CDP '+method)),20000);pending.set(id,{resolve:r=>{clearTimeout(t);resolve(r);},reject:e=>{clearTimeout(t);reject(e);}});ws.send(JSON.stringify({id,method,params}));});}
async function evaluate(expression){try{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}catch(e){e.message+=' / '+expression;throw e;}}
const wait=expression=>require('./browser-handshake.cjs').waitForDocumentReady({probe:()=>evaluate(expression),description:expression,timeoutMs:20000});
const click=s=>evaluate(`document.querySelector(${JSON.stringify(s)}).click()`);
const ready=async()=>{await wait('document.readyState==="complete"&&!!globalThis.AfterimageConsent?.status().initialized&&!!globalThis.OpticsLab?.debug?.result');await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');};
const reload=async()=>{const before=await evaluate('performance.timeOrigin');await call('Page.reload');await wait('performance.timeOrigin!=='+before+'&&!!globalThis.AfterimageConsent?.status().initialized');};
const clear=()=>evaluate("localStorage.removeItem('afterimage.disclaimer.v1');sessionStorage.clear()");
const check=async(name,fn)=>{await fn();checks.push(name);console.log('PASS',name);};
(async()=>{try{
 const endpoint=await require('./browser-handshake.cjs').waitForPageEndpoint({portFile:path.join(resources.profile,'DevToolsActivePort'),timeoutMs:20000});ws=new WebSocket(endpoint);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
 await call('Page.enable');await call('Runtime.enable');await call('Network.enable');await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'globalThis.paintThemes=[];const paint=()=>{if(document.body)paintThemes.push(document.documentElement.dataset.theme);if(paintThemes.length<10)requestAnimationFrame(paint);};requestAnimationFrame(paint);'});
 await call('Page.navigate',{url:pathToFileURL(process.argv[2]).href});await ready();
 await check('direct Optical Lab is black from first frame and business controls are gated',async()=>{
  assert.equal(await evaluate('AfterimageConsent.blocked()'),true);assert.equal(await evaluate('document.documentElement.dataset.theme'),'black');
  assert.ok((await evaluate('paintThemes')).every(x=>x==='black'));const before=await evaluate('JSON.stringify(OpticsLab.debug.store.state)');await click('[data-experiment="5"]');await click('#lab-settings');
  assert.equal(await evaluate('document.getElementById("desktop-settings").open'),false);assert.equal(await evaluate('JSON.stringify(OpticsLab.debug.store.state)'),before);
  await click('#disclaimer-read');await click('#disclaimer-confirm');await wait('!AfterimageConsent.blocked()');console.log('BEFORE RELOAD',await evaluate('({state:AfterimageConsent.status(),record:localStorage.getItem("afterimage.disclaimer.v1"),url:location.href})'));await reload();await ready();console.log('AFTER RELOAD',await evaluate('({state:AfterimageConsent.status(),record:localStorage.getItem("afterimage.disclaimer.v1"),url:location.href,open:document.getElementById("disclaimer-dialog").open})'));assert.equal(await evaluate('document.getElementById("disclaimer-dialog").open'),false);
 });
 await check('standalone old themes and settings reread preserve optical numbers',async()=>{
  for(const theme of ['warm','graphite','black']){
   await evaluate(`localStorage.setItem('le9000-color-study','${theme}')`);await reload();await ready();assert.equal(await evaluate('document.documentElement.dataset.theme'),theme);assert.ok((await evaluate('paintThemes')).every(x=>x===theme));
   const before=await evaluate('JSON.stringify(OpticsLab.debug.store.state)');await click('#lab-settings');await wait('document.getElementById("desktop-settings").open');await click('#preferences-disclaimer');await click('#disclaimer-close');await click('#desktop-revert');await wait('!document.getElementById("desktop-settings").open');assert.equal(await evaluate('JSON.stringify(OpticsLab.debug.store.state)'),before);
  }
 });
 await check('direct hosted Optical Lab returns to original menu after first confirmation',async()=>{
  await clear();await call('Page.navigate',{url:pathToFileURL(process.argv[2]).href+'?home=FE-100-LAB-v1.0.0.html'});await ready();assert.equal(await evaluate('AfterimageConsent.blocked()'),true);await click('#disclaimer-read');await click('#disclaimer-confirm');await wait('!!globalThis.LAB?.shell?.status().ready&&LAB.application.status().page==="menu-page"');
 });
 await clear();await call('Page.navigate',{url:pathToFileURL(process.argv[2]).href});await ready();
 const mock=await call('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{let busy=false;globalThis.nativeCommits=0;globalThis.AfterimageNative={preferences:{ready:Promise.resolve(),status:()=>({available:true,busy,dirty:false}),getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),commit:async values=>{nativeCommits++;busy=true;try{await new Promise((resolve,reject)=>{globalThis.finishConsent=resolve;globalThis.rejectConsent=reject;});for(const [k,v] of Object.entries(values))localStorage.setItem(k,v);}finally{busy=false;}}},display:async()=>{throw Error('Display is outside this IPC fixture');}};})();`});
 await reload();await ready();
 await check('async native acknowledgement blocks repeated clicks and shutdown until completion',async()=>{
  await click('#disclaimer-read');await evaluate('document.getElementById("disclaimer-confirm").click();document.getElementById("disclaimer-confirm").click()');await wait('AfterimageConsent.status().saving');
  assert.equal(await evaluate('nativeCommits'),1);assert.equal(await evaluate('AfterimageConsent.blocked()'),true);assert.equal(await evaluate('OpticsLab.departure().busy'),true);assert.equal(await evaluate("localStorage.getItem('afterimage.disclaimer.v1')"),null);
  await evaluate('dispatchEvent(new Event("focus"));dispatchEvent(new Event("pageshow"));');assert.equal(await evaluate('AfterimageConsent.blocked()'),true);
  await evaluate('finishConsent()');await wait('!AfterimageConsent.blocked()');assert.equal(await evaluate('OpticsLab.departure().busy'),false);
 });
 await check('closing document before asynchronous save finishes does not imply consent',async()=>{
  await clear();await reload();await ready();await click('#disclaimer-read');await click('#disclaimer-confirm');await wait('AfterimageConsent.status().saving');
  // Isolated fixture navigation models document destruction; acknowledge the
  // existing beforeunload protection explicitly rather than disabling it.
  const navigation=call('Page.reload');await new Promise(r=>setTimeout(r,100));await call('Page.handleJavaScriptDialog',{accept:true}).catch(()=>{});await navigation;await wait('!!globalThis.AfterimageConsent?.status().initialized&&!AfterimageConsent.status().saving');
  assert.equal(await evaluate('AfterimageConsent.blocked()'),true);assert.equal(await evaluate("localStorage.getItem('afterimage.disclaimer.v1')"),null);
  await click('#disclaimer-read');await click('#disclaimer-confirm');await wait('AfterimageConsent.status().saving');await evaluate('rejectConsent(Error("synthetic access refusal"))');await wait('AfterimageConsent.status().failed');assert.equal(await evaluate('AfterimageConsent.blocked()'),true);
  await click('#disclaimer-confirm');await wait('AfterimageConsent.status().saving');await evaluate('finishConsent()');await wait('!AfterimageConsent.blocked()');
 });
 await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:mock.identifier});await clear();
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'Object.defineProperty(window,"localStorage",{get(){throw new DOMException("blocked","SecurityError")}})'});await reload();await ready();
 await check('unavailable standalone store uses black and explicit session-only continuation',async()=>{
  assert.equal(await evaluate('document.documentElement.dataset.theme'),'black');await click('#disclaimer-read');await click('#disclaimer-confirm');await wait('AfterimageConsent.status().failed');await click('#disclaimer-session');await wait('!AfterimageConsent.blocked()');await reload();await ready();assert.equal(await evaluate('AfterimageConsent.blocked()'),false);
 });
 assert.deepEqual(errors,[]);
}catch(e){console.error(e);process.exitCode=1;}finally{
 fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'optical-result.json'),JSON.stringify({passed:!process.exitCode,checks,errors,native:'IPC fixture only; no Windows EXE run'},null,2));
 if(ws){try{await call('Browser.close');}catch{}ws.close();}resources.finish(process.exitCode?'failed':'passed');
}})();
