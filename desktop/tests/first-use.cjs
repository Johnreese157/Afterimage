'use strict';
// Real native settings and process restarts, isolated by the existing Host.
const {Host,ROOT,OUT,sleep}=require('./host.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const fixture=require(path.join(ROOT,'source/tests/consent-fixture.cjs')).source;
class ConsentHost extends Host {
 constructor(){super('native');}
 async call(method,params={}){if(method==='Page.addScriptToEvaluateOnNewDocument'&&params.source===fixture)return {};return super.call(method,params);}
 async eval(expression){if(expression===fixture)return;return super.eval(expression);}
 async mainReady(){await this.wait('!!globalThis.AfterimageConsent?.status().initialized');}
}
const r={checks:[],cleanup:[]};let h;
const settings=()=>path.join(h.res.profile,'savedat/settings.json');
const read=()=>JSON.parse(fs.readFileSync(settings(),'utf8'));
const menu=()=>h.wait('LAB.application.status().page==="menu-page"&&LAB.shell.status().ready&&!AfterimageNative.preferences.status().busy');
async function finish(){if(h){r.cleanup.push(await h.finish('completed'));h=null;}}
async function check(name,fn){await fn();r.checks.push(name);console.log('PASS',name);}
async function accept(){await h.pointer('#disclaimer-read');await h.pointer('#disclaimer-confirm');await menu();}
const seed=(theme,disclaimer)=>({format:'AFTERIMAGE-SETTINGS',schemaVersion:1,values:{language:'ja',theme,audio:{volume:37,muted:true},display:{mode:'windowed',width:1000,height:700},...(disclaimer?{disclaimer}:{})}});
(async()=>{try{
 fs.mkdirSync(OUT,{recursive:true});h=new ConsentHost();await h.start();
 await check('fresh native launch is black and cannot enter business before explicit consent',async()=>{
  assert.equal(await h.eval('document.documentElement.dataset.theme'),'black');
  assert.equal(await h.eval('document.getElementById("disclaimer-read").checked'),false);
  assert.equal(await h.eval('document.getElementById("disclaimer-confirm").disabled'),true);
  for(const section of ['menu-page','simulations-page','garden-page','saves-page'])await h.eval(`LAB.application.navigate(${JSON.stringify(section)})`);
  await h.eval('AfterimagePreferences.open();location.hash="#garden-page"');
  assert.equal(await h.eval('AfterimageConsent.blocked()&&document.getElementById("disclaimer-dialog").open'),true);
  assert.equal(await h.eval('!!document.querySelector("[data-afterimage-settings]")?.open'),false);
  await h.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await h.call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  assert.equal(await h.eval('AfterimageConsent.blocked()'),true);assert.equal(read().values.disclaimer,undefined);
  await h.shot('first-use-unchecked');
 });
 await check('checking alone is not persisted and ordinary close remains available',async()=>{
  await h.wait('LAB.shell.status().ready&&!LAB.shell.departure().busy');
  await h.pointer('#disclaimer-read');assert.equal(read().values.disclaimer,undefined);
  await h.eval('AfterimageNative.close()');for(let i=0;i<100&&h.ws.readyState===WebSocket.OPEN;i++)await sleep(50);
  assert.notEqual(h.ws.readyState,WebSocket.OPEN);await h.stop();await h.start();
  assert.equal(await h.eval('AfterimageConsent.blocked()&&!document.getElementById("disclaimer-read").checked'),true);
 });
 await check('real durable write precedes admission; pending acknowledgement blocks duplicate confirmation and close',async()=>{
  // Tauri's invoke property is deliberately read-only. Hold only the real
  // successful callback through its documented-in-source debugging map.
  await h.eval(`globalThis.consentAcknowledgements=0;const callbacks=__TAURI_INTERNALS__.callbacks,originalSet=callbacks.set;globalThis.restoreConsentCallbacks=()=>{callbacks.set=originalSet;};callbacks.set=function(id,callback){return originalSet.call(this,id,value=>{if(value?.values?.disclaimer&&AfterimageConsent.status().saving){consentAcknowledgements++;if(!globalThis.releaseConsent){globalThis.releaseConsent=()=>callback(value);return;}}callback(value);});};`);
  await h.pointer('#disclaimer-read');await h.pointer('#disclaimer-confirm');await h.wait('!!globalThis.releaseConsent');
  assert.deepEqual(read().values.disclaimer,{version:'2026-11-22',accepted:true});
  assert.equal(await h.eval('AfterimageConsent.blocked()&&AfterimageConsent.status().saving'),true);
  await h.click('#disclaimer-confirm');assert.equal(await h.eval('consentAcknowledgements'),1);
  await h.eval('AfterimageNative.close()');await sleep(200);assert.equal(h.ws.readyState,WebSocket.OPEN);
  await h.eval('restoreConsentCallbacks();releaseConsent()');await menu();
 });
 await check('native acknowledgement survives cleared browser cache and an actual process restart',async()=>{
  await h.eval('localStorage.clear()');await h.stop();await h.start();await menu();
  assert.equal(await h.eval('AfterimageConsent.blocked()'),false);assert.equal(await h.eval('document.documentElement.dataset.theme'),'black');
 });
 await check('settings reread preserves acknowledgement and draft, credits no longer contains the legal body',async()=>{
  const before=read();await h.eval('AfterimagePreferences.open()');await h.click('#preferences-disclaimer');
  assert.equal(await h.eval('document.getElementById("disclaimer-dialog").open&&document.getElementById("disclaimer-read-row").hidden'),true);
  for(const lang of ['zh-CN','en','ja']){await h.select('#disclaimer-language',lang);assert.equal(await h.eval('document.querySelectorAll("#disclaimer-body p").length'),7);await h.shot('first-use-reader-'+lang);}
  await h.call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await h.call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  assert.equal(await h.eval('document.querySelector("[data-afterimage-settings]").open'),true);await h.click('#desktop-revert');assert.deepEqual(read(),before);
  await h.click('#menu-credits');assert.equal(await h.eval('document.getElementById("credits-dialog").open'),true);assert.equal(await h.eval('document.getElementById("credits-disclaimer")'),null);await h.click('#credits-back');await menu();
 });
 assert.deepEqual(h.errors,[]);await finish();
 for(const theme of ['warm','graphite'])await check('legacy '+theme+' preferences survive one-time native consent and restart',async()=>{
  h=new ConsentHost();fs.mkdirSync(path.dirname(settings()),{recursive:true});const prior=seed(theme);fs.writeFileSync(settings(),JSON.stringify(prior));await h.start();
  assert.equal(await h.eval('AfterimageConsent.blocked()'),true);assert.equal(await h.eval('document.documentElement.dataset.theme'),theme);await accept();
  for(const key of Object.keys(prior.values))assert.deepEqual(read().values[key],prior.values[key]);
  await h.stop();await h.start();await menu();assert.equal(await h.eval('document.documentElement.dataset.theme'),theme);assert.deepEqual(h.errors,[]);await finish();
 });
 await check('unwritable native preferences never claim permanent acknowledgement; explicit session choice stays local',async()=>{
  h=new ConsentHost();fs.mkdirSync(settings(),{recursive:true});await h.start();await h.pointer('#disclaimer-read');await h.pointer('#disclaimer-confirm');await h.wait('AfterimageConsent.status().failed');
  assert.equal(await h.eval('AfterimageConsent.blocked()'),true);assert.equal(fs.statSync(settings()).isDirectory(),true);
  await h.shot('first-use-storage-error');await h.pointer('#disclaimer-session');await menu();
  assert.equal(await h.eval('AfterimageNative.preferences.getItem("afterimage.disclaimer.v1")'),null);await finish();
 });
 await check('a different consent version is not accepted automatically',async()=>{
  h=new ConsentHost();fs.mkdirSync(path.dirname(settings()),{recursive:true});fs.writeFileSync(settings(),JSON.stringify(seed('black',{version:'old',accepted:true})));await h.start();assert.equal(await h.eval('AfterimageConsent.blocked()'),true);await accept();assert.equal(read().values.disclaimer.version,'2026-11-22');await finish();
 });
 r.passed=true;
}catch(error){r.failure=error.stack;console.error(error.stack);process.exitCode=1;}
finally{if(h){try{r.failureState=await h.eval('({consent:AfterimageConsent.status(),prefs:AfterimageNative.preferences.status(),page:LAB.application.status().page})');}catch{}r.cleanup.push(await h.finish('failed'));}fs.writeFileSync(path.join(OUT,'native-first-use.json'),JSON.stringify(r,null,2));}})();
