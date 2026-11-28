'use strict';
// Real UI previews and durable preferences, in an isolated native / file host.
const {Host,OUT,sleep}=require('./host.cjs'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const kind=process.argv[2]||'native',h=new Host(kind),report={kind,checks:[]};let settingsFile;
const capture=h.shot.bind(h);h.shot=async name=>{await h.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');await h.eval('Promise.all(document.getAnimations({subtree:true}).filter(a=>Number.isFinite(a.effect.getTiming().iterations)).map(a=>a.finished.catch(()=>{})))');return capture(name);};
const settings='document.querySelector("[data-afterimage-settings]")';
const state=()=>h.eval('AfterimagePreferences.status()');
const stored=()=>h.eval('(()=>{const s=globalThis.AfterimageNative?.preferences||localStorage;return Object.fromEntries(["afterimage-language","le9000-color-study","afterimage.audio.preferences.v1","afterimage.desktop.display.v1","afterimage.music.preferences.v1"].map(k=>[k,s.getItem(k)]));})()');
async function open(){await h.eval('AfterimagePreferences.open()');await h.wait(settings+'.open&&!AfterimagePreferences.status().busy');}
async function step(name,direction=1){await h.pointer(`[data-preference-step=${name}][data-direction="${direction}"]`);await h.wait('!AfterimagePreferences.status().busy');}
async function close(action){await h.click(action==='save'?'#desktop-apply':'#desktop-revert');await h.wait('!'+settings+'.open');}
async function check(name,fn){await fn();report.checks.push(name);console.log('PASS '+name);}
async function disk(){if(kind==='native'){await h.eval('AfterimageNative.preferences.flush()');return fs.readFileSync(settingsFile,'utf8');}return JSON.stringify(await stored());}
(async()=>{try{
 await h.start();h.manual=true;await h.wait('!!AfterimageBGM.status().trackId');if(kind==='native'){await h.wait('!!AfterimagePreferences.display()&&!AfterimageNative.preferences.status().busy');settingsFile=path.join(h.res.profile,'savedat/settings.json');}
 await check('three-language shared arrow structure previews language/theme without saving',async()=>{
  const before=await disk();await open();const initial=await h.eval('document.documentElement.lang');
  for(const lang of ['en','ja','zh-CN']){await h.click('[data-settings-tab=language]');await step('language');assert.equal(await h.eval('document.documentElement.lang'),lang);assert.equal(await h.eval('document.querySelectorAll("[data-preference-step]").length'),8);assert.equal(await h.eval(settings+'.scrollWidth<='+settings+'.clientWidth+1'),true);await h.shot('language-'+lang);}
  assert.equal(await h.eval('document.documentElement.lang'),initial);await h.click('[data-settings-tab=display]');await step('theme');assert.equal((await state()).dirty,true);assert.equal(await disk(),before);
  await close('discard');assert.equal(await h.eval('document.documentElement.dataset.theme'),'black');assert.equal(await disk(),before);
 });
 await check('confirm persists all previewed fields, reopening does not restart BGM',async()=>{
  await open();const generation=await h.eval('AfterimageBGM.status().generation');await h.click('[data-settings-tab=language]');await step('language');await h.click('[data-settings-tab=display]');await step('theme');await h.click('[data-settings-tab=audio]');await h.eval('AfterimageBGM.setVolume(35);AfterimageBGM.setMuted(true);AfterimageBGM.setRepeat("all")');await close('save');
  assert.equal((await stored())['afterimage-language'],'en');assert.equal((await stored())['le9000-color-study'],'warm');assert.deepEqual(JSON.parse((await stored())['afterimage.audio.preferences.v1']),{volume:35,muted:true});
  await open();assert.equal(await h.eval('AfterimageBGM.status().generation'),generation);await close('discard');
 });
 await check('cancel restores sound preferences and manual selection without duplicate playback',async()=>{
  const before=await disk(),original=await h.eval('AfterimageBGM.status()');await open();await h.eval('AfterimageBGM.select("vaporware");AfterimageBGM.setVolume(10);AfterimageBGM.setMuted(false);AfterimageBGM.setRepeat("off");AfterimageBGM.setShuffle(true);AfterimageBGM.pause()');await close('discard');
  const after=await h.eval('AfterimageBGM.status()');assert.equal(after.trackId,original.trackId);assert.equal(after.volume,original.volume);assert.equal(after.muted,original.muted);assert.equal(after.repeat,original.repeat);assert.equal(after.shuffle,original.shuffle);assert.equal(after.pausedIntent,original.pausedIntent);assert.equal(after.live,1);assert.equal(after.created-after.disposed,1);assert.equal(await disk(),before);
 });
 await check('close and Escape offer save, discard and keep editing in three languages',async()=>{
  for(const lang of ['zh-CN','en','ja']){
   await h.eval(`LAB.locale.set('${lang}')`);if(kind==='native')await h.eval('AfterimageNative.preferences.flush()');const before=await disk();await open();await h.click('[data-settings-tab=display]');await step('theme');await h.click('[data-desktop-back]');await h.wait('document.getElementById("settings-departure")?.open');assert.equal(await h.eval('document.activeElement.id'),'settings-keep');assert.equal(await h.eval('document.getElementById("settings-save").textContent'),{'zh-CN':'保存更改',en:'Save Changes',ja:'変更を保存'}[lang]);await h.shot('unsaved-'+lang);await h.click('#settings-keep');assert.equal(await h.eval(settings+'.open'),true);assert.equal((await state()).dirty,true);
   await h.eval('document.querySelector("[data-afterimage-settings]").dispatchEvent(new Event("cancel",{cancelable:true}))');await h.wait('document.getElementById("settings-departure").open');await h.click('#settings-discard');await h.wait('!'+settings+'.open');assert.equal(await disk(),before);
  }
 });
 await check('window arrows preview actual native size/mode and cancel restores without disk change',async()=>{
  await open();await h.click('[data-settings-tab=display]');assert.equal(await h.eval('document.getElementById("desktop-reset").disabled'),kind!=='native','Native-only reset follows the window controls availability');if(kind==='native'){
   const original=await h.eval('AfterimagePreferences.display()'),before=await disk();await step('size');const size=await h.eval('AfterimagePreferences.display()');assert.notDeepEqual(size.windowed,original.windowed);assert.equal(await disk(),before);await step('mode');assert.equal(await h.eval('AfterimagePreferences.display().mode'),'maximized');await step('mode');assert.equal(await h.eval('AfterimagePreferences.display().mode'),'fullscreen');assert.equal(await h.eval('document.querySelector("[data-preference-step=size]").disabled'),true);await close('discard');const after=await h.eval('AfterimagePreferences.display()');assert.equal(after.mode,original.mode);assert.deepEqual(after.windowed,original.windowed);assert.equal(await disk(),before);
  }else{assert.equal(await h.eval('document.getElementById("desktop-display-fields").disabled'),true);await close('discard');}
 });
 if(kind==='native')await check('real refused atomic save leaves disk unchanged and draft recoverable',async()=>{
  const before=await disk();await open();await h.click('[data-settings-tab=language]');await step('language');await h.click('[data-settings-tab=display]');await step('theme');fs.chmodSync(settingsFile,0o444);await h.click('#desktop-apply');await h.wait('!AfterimagePreferences.status().busy');assert.equal(await h.eval(settings+'.open'),true);assert.equal((await state()).dirty,true);assert.equal(fs.readFileSync(settingsFile,'utf8'),before);assert.ok(await h.eval('document.getElementById("desktop-notice").textContent.length>10'));fs.chmodSync(settingsFile,0o666);await close('save');assert.notEqual(await disk(),before);
 });
 await check('archive navigation resolves settings first and preserves destination focus',async()=>{
  await open();await h.click('[data-settings-tab=language]');await step('language');await h.click('[data-settings-tab=saves]');await h.click('#settings-archives');await h.wait('document.getElementById("settings-departure").open');assert.equal(await h.eval('LAB.application.status().page'),'menu-page');await h.click('#settings-save');await h.wait('LAB.application.status().page==="saves-page"&&!document.querySelector("[data-afterimage-settings]").open');await sleep(100);assert.equal(await h.eval('document.activeElement.id'),'saves-page');await h.eval('LAB.application.navigate("menu-page")');
 });
 await check('compact viewport and three themes keep controls reachable',async()=>{
  await open();await h.click('[data-settings-tab=display]');for(const theme of ['warm','graphite','black']){await h.eval(`document.querySelector('[data-theme-choice=${theme}]').click()`);await h.shot('display-'+theme);}
  await h.call('Emulation.setDeviceMetricsOverride',{width:480,height:600,deviceScaleFactor:1,mobile:false});assert.equal(await h.eval(settings+'.scrollWidth<='+settings+'.clientWidth+1'),true);await h.shot('display-small');await h.call('Emulation.clearDeviceMetricsOverride');await close('discard');
 });
 if(kind==='native')await check('native Close respects keep-editing, saves on exit and restores after restart',async()=>{
  await open();await h.click('[data-settings-tab=language]');await step('language');const expected=await h.eval('document.documentElement.lang');await h.eval('void AfterimageNative.close()');await h.wait('document.getElementById("settings-departure").open');await h.click('#settings-keep');assert.equal(h.child.exitCode,null);assert.equal((await state()).dirty,true);await h.oneWindow('cancel native settings close');
  await h.eval('void AfterimageNative.close()');await h.wait('document.getElementById("settings-departure").open');await h.click('#settings-save');for(let i=0;i<100&&h.child.exitCode===null;i++)await sleep(100);assert.notEqual(h.child.exitCode,null,'Native close finishes after settings acknowledgement');await h.stop();await h.start();h.manual=true;await h.wait('!AfterimageNative.preferences.status().busy');assert.equal(await h.eval('document.documentElement.lang'),expected);await h.oneWindow('settings restart');
 });
 await check('saving settings does not authorize discarding Garden progress',async()=>{
  await h.onboarding();await h.eval('LAB.application.navigate("garden-page")');await h.pointer('#garden-text');const before=await h.eval('LAB.application.garden.snapshot()');await open();await h.click('[data-settings-tab=language]');await step('language');await h.eval('globalThis.settingsDepartureResult=null;void AfterimagePreferences.confirmDeparture("close").then(value=>settingsDepartureResult=value)');await h.wait('document.getElementById("settings-departure").open');await h.click('#settings-save');await h.wait('document.getElementById("afterimage-departure")?.open');await h.click('#departure-keep');await h.wait('settingsDepartureResult===false');assert.deepEqual(await h.eval('LAB.application.garden.snapshot()'),before);assert.equal(await h.eval('LAB.shell.departure().dirty'),true);await h.click('[data-desktop-back]');
 });
 assert.deepEqual(h.errors,[]);report.passed=true;
}catch(e){report.error=e.stack;console.error(e.stack);process.exitCode=1;await h.shot('settings-transaction-failure').catch(()=>{});}finally{if(settingsFile&&fs.existsSync(settingsFile))fs.chmodSync(settingsFile,0o666);report.errors=h.errors;report.cleanup=await h.finish(report.passed?'passed':'failed');fs.writeFileSync(path.join(OUT,kind+'-settings-transaction.json'),JSON.stringify(report,null,2));}})();
