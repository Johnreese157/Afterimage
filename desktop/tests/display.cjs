'use strict';
const {Host,OUT,sleep}=require('./host.cjs'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const kind=process.argv[2]||'native',h=new Host(kind),r={kind,checks:[],states:[]};try{
 await h.start();await h.wait('!!globalThis.AfterimagePreferences');
 if(kind==='native'){
  await h.wait('!!AfterimagePreferences.display()');await sleep(400);
  assert.equal(await h.eval('typeof window.__TAURI__'),'undefined');assert.equal(await h.eval('typeof window.__TAURI_IIFE__'),'undefined');
  const before=await h.eval('LAB.application.capture().payload');
  for(const mode of ['windowed','maximized','fullscreen','windowed','fullscreen','maximized','windowed']){
   assert.equal(await h.eval(`AfterimagePreferences.applyDisplay({mode:${JSON.stringify(mode)},width:1280,height:720})`),true);await sleep(350);
   const actual=await h.eval('AfterimageNative.display("read")');r.states.push(actual);console.log('MODE',actual.mode,actual.logical);assert.equal(actual.mode,mode);assert.equal(await h.eval('LAB.application.capture().payload'),before);
  }
  await h.eval('AfterimagePreferences.applyDisplay({mode:"windowed",width:1920,height:1080})');await sleep(350);const clamped=await h.eval('AfterimageNative.display("read")');assert.ok(clamped.physical[0]<=clamped.workArea[0]&&clamped.physical[1]<=clamped.workArea[1]);r.states.push(clamped);
  assert.equal(await h.eval('AfterimageNative.display("apply",{mode:"exclusive",width:100,height:100}).then(()=>false,()=>true)'),true);
  assert.equal(await h.eval('window.__TAURI_INTERNALS__.invoke("plugin:window|create",{options:{label:"forbidden"}}).then(()=>false,()=>true)'),true);await h.oneWindow('forbidden creation denied');
  await h.eval('AfterimagePreferences.applyDisplay({mode:"windowed",width:1280,height:720})');await sleep(250);await h.eval('AfterimagePreferences.applyDisplay({mode:"fullscreen",width:1280,height:720})');await sleep(250);
  await h.stop();await h.start();await h.wait('AfterimagePreferences.display()?.mode==="fullscreen"');
  await sleep(400);assert.equal(await h.eval('AfterimagePreferences.applyDisplay({mode:"windowed",width:AfterimagePreferences.display().windowed[0],height:AfterimagePreferences.display().windowed[1]})'),true);await sleep(350);const restored=await h.eval('AfterimageNative.display("read")');assert.equal(restored.mode,'windowed');assert.deepEqual(restored.windowed,[1280,720]);
  r.checks.push('real native mode cycles and clamping','mode and windowed size survive process restart','business payload unchanged','invalid preferences and forbidden create denied');
  const authoritative=await h.eval('AfterimageNative.preferences.getItem("afterimage.desktop.display.v1")');
  await h.eval('localStorage.setItem("afterimage.desktop.display.v1","corrupt")');await sleep(1000);await h.eval('AfterimageNative.close()');await sleep(1000);await h.stop();await h.start();await h.wait('AfterimagePreferences.display()?.mode==="windowed"');assert.deepEqual(JSON.parse(await h.eval('AfterimageNative.preferences.getItem("afterimage.desktop.display.v1")')),JSON.parse(authoritative));r.checks.push('corrupt legacy preference cache cannot replace authoritative native settings');
 }else{assert.equal(await h.eval('document.getElementById("desktop-display-fields").disabled'),true);r.checks.push('standalone HTML disables native controls');}
 await h.click('[data-action="settings"]');await h.shot('display-settings');
 assert.ok(await h.eval('document.querySelector("[data-afterimage-settings]").open'));r.passed=true;
}catch(e){r.error=e.stack;try{r.failureState=await h.eval('({actual:AfterimagePreferences.display(),notice:document.getElementById("desktop-notice").textContent,pref:localStorage.getItem("afterimage.desktop.display.v1")})');console.error(r.failureState);}catch{}console.error(e.stack);process.exitCode=1;}finally{r.errors=h.errors;r.targets=h.targets;r.cleanup=await h.finish(r.passed?'completed':'failed');fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,kind+'-display.json'),JSON.stringify(r,null,2));}})();
