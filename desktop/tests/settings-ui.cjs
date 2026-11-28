'use strict';
const {Host,OUT,sleep}=require('./host.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{const kind=process.argv[2]||'native',h=new Host(kind),r={kind,checks:[]};const check=async(name,fn)=>{await fn();r.checks.push(name);console.log('PASS',name);};
const settings='document.querySelector("[data-afterimage-settings]")';
try{await h.start();
 await check('localized six-entry home keeps three business Sections',async()=>{
  const titles={'zh-CN':['模拟练习','光学实验室','花园','设置','致谢','退出'],en:['Simulations','Optical Lab','Garden','Settings','Credit','Exit'],ja:['シミュレーション','光学実験室','庭園','設定','クレジット','終了']};
  for(const lang of Object.keys(titles)){await h.eval(`LAB.locale.set('${lang}')`);assert.deepEqual(await h.eval('[...document.querySelectorAll("#section-entries [data-section-copy$=Title]")].map(e=>e.textContent)'),titles[lang]);}
  assert.deepEqual(await h.eval('[...document.querySelectorAll("#section-entries>a")].map(e=>e.id)'),['section-simulations','section-optical','section-garden']);
  assert.match(await h.eval('document.getElementById("menu-settings").innerText'),/^04/);await h.pointer('#menu-settings');assert.equal(await h.eval(settings+'.open'),true);
  assert.equal(await h.eval('document.querySelectorAll("dialog[open]").length'),1);await h.oneWindow('04 settings');await h.click('[data-desktop-back]');assert.equal(await h.eval('document.activeElement.id'),'menu-settings');
 });
 await h.pointer('#menu-settings');await h.pointer('[data-settings-tab=saves]');await h.pointer('#settings-archives');
 await h.wait('LAB.application.status().page==="saves-page"&&!document.getElementById("settings-dialog").open');await sleep(100);
 assert.equal(await h.eval('document.activeElement.id'),'saves-page','Settings close must preserve destination focus');
 await h.eval('LAB.application.navigate("menu-page")');
 await h.onboarding();const payload=await h.eval('LAB.application.capture().payload');
 await check('one settings surface, three languages and themes, no model choices',async()=>{
  await h.click('[data-action=settings]');assert.equal(await h.eval('document.querySelector("#device-model,#new-device,[data-action=model-new]")'),null);
  for(const lang of ['zh-CN','en','ja'])for(const theme of ['warm','graphite','black']){
   await h.click('[data-settings-tab=language]');await h.click(`[data-language-choice="${lang}"]`);await h.click('[data-settings-tab=display]');await h.click(`[data-theme-choice="${theme}"]`);
   assert.equal(await h.eval('document.documentElement.dataset.theme'),theme);assert.equal(await h.eval('LAB.application.capture().payload'),payload);
   assert.equal(await h.eval(settings+'.scrollWidth<='+settings+'.clientWidth+1'),true);
   assert.equal(await h.eval('document.querySelectorAll("dialog[open]").length'),1);
  }
  await h.eval('LAB.locale.set("zh-CN")');await h.shot('settings-display');await h.pointer('[data-settings-tab=audio]');await h.shot('settings-audio');await h.pointer('[data-settings-tab=language]');await h.shot('settings-language');await h.pointer('[data-settings-tab=saves]');await h.shot('settings-saves');
 });
 await check('window previews survive refresh until explicitly confirmed or cancelled',async()=>{
  await h.click('#desktop-revert');await h.wait('!'+settings+'.open');await h.eval('LAB.locale.set("zh-CN")');await h.eval('AfterimagePreferences.open()');await h.click('[data-settings-tab=display]');
  if(kind==='native'){
   await h.wait('!!AfterimagePreferences.display()');const actual=await h.eval('AfterimagePreferences.display()');
   await h.pointer('[data-preference-step=size][data-direction="1"]');const choice=await h.eval('document.getElementById("desktop-size").value');await h.eval('window.dispatchEvent(new Event("focus"));window.dispatchEvent(new Event("resize"))');await sleep(550);
   assert.equal(await h.eval('document.getElementById("desktop-size").value'),choice);assert.equal(await h.eval('document.getElementById("desktop-apply").disabled'),false);assert.equal(await h.eval('document.getElementById("desktop-change-status").textContent'),'有未确认的更改');
   await h.pointer('#desktop-revert');await h.wait('!'+settings+'.open');assert.equal(await h.eval('document.getElementById("desktop-size").value'),actual.windowed.join('x'));
   await h.eval('AfterimagePreferences.open()');await h.pointer('[data-preference-step=size][data-direction="1"]');await h.pointer('#desktop-apply');await h.wait('!'+settings+'.open');
   assert.equal(await h.eval('document.getElementById("desktop-size").value'),await h.eval('AfterimagePreferences.display().windowed.join("x")'));
   assert.equal(await h.eval('LAB.application.capture().payload'),payload);
   const file=path.join(h.res.profile,'savedat/settings.json'),before=fs.readFileSync(file);
   await h.eval('AfterimagePreferences.open()');fs.chmodSync(file,0o444);
   try{await h.pointer('[data-preference-step=size][data-direction="-1"]');await h.pointer('#desktop-apply');await h.wait('!AfterimagePreferences.status().busy');assert.equal(await h.eval('document.getElementById("desktop-notice").textContent.includes("保存失败")'),true,'A successful resize must not conceal a failed preference write');assert.deepEqual(fs.readFileSync(file),before);}finally{fs.chmodSync(file,0o666);}
   await h.pointer('#desktop-revert');await h.wait('!'+settings+'.open');
  }else {assert.equal(await h.eval('document.getElementById("desktop-display-fields").disabled'),true);await h.click('#desktop-revert');}
 });
 await check('three-language confirmation cancels without altering dirty data',async()=>{
  await h.eval('LAB.application.navigate("garden-page")');await h.pointer('#garden-text');h.manual=true;
  const expected={'zh-CN':'继续编辑',en:'Keep Editing',ja:'編集を続ける'};
  for(const lang of Object.keys(expected)){
   await h.eval(`LAB.locale.set('${lang}')`);await h.wait('!LAB.shell.departure().busy');const garden=await h.eval('LAB.application.garden.snapshot()');
   if(kind==='native')await h.eval('void AfterimageNative.close()');else await h.eval('void AfterimagePreferences.confirmDeparture("close")');
   await h.wait('document.getElementById("afterimage-departure")?.open');assert.equal(await h.eval('document.activeElement.id'),'departure-keep');assert.equal(await h.eval('document.getElementById("departure-keep").textContent'),expected[lang]);
   await h.shot('confirmation-'+lang);await h.pointer('#departure-keep');await h.wait('!document.getElementById("afterimage-departure").open');assert.deepEqual(await h.eval('LAB.application.garden.snapshot()'),garden);assert.equal(await h.eval('LAB.shell.departure().dirty'),true);
  }h.manual=false;
 });
 await check('dirty native navigation uses one in-app prompt and stays in one window',async()=>{
  await h.eval('LAB.application.navigate("menu-page")');await h.wait('!LAB.shell.departure().busy');h.accept=false;const count=h.dialogs.length;await h.pointer('#section-optical');await sleep(300);
  assert.ok(h.dialogs.length>count);assert.equal(await h.eval('LAB.application.status().page'),'menu-page');if(kind==='native')assert.equal(h.dialogs.at(-1).type,'afterimage');
  h.accept=true;await h.pointer('#section-optical');await h.wait('!!globalThis.OpticsLab?.debug?.result&&!OpticsLab.departure().busy');await h.oneWindow('Optical navigation');
  if(kind==='native')assert.equal(h.dialogs.filter(d=>d.type!=='afterimage').length,0,'Controlled native navigation must not show WebView dialogs');
  await h.pointer('#lab-settings');await h.wait(settings+'.open');const state=await h.eval('JSON.stringify(OpticsLab.debug.store.state)');
  for(const lang of ['zh','en','ja']){await h.click('[data-settings-tab=language]');await h.select('#language',lang);await h.click('[data-settings-tab=display]');await h.select('#theme','warm');assert.equal(await h.eval(settings+'.open'),true);assert.equal(await h.eval('JSON.stringify(OpticsLab.debug.store.state)'),state);}
  await h.shot('settings-optical');await h.eval('document.getElementById(AfterimagePreferences.status().dirty?"desktop-apply":"desktop-revert").click()');await h.wait('!'+settings+'.open');await h.pointer('#lab-home');await h.mainReady();await h.oneWindow('Optical return');
 });
 assert.deepEqual(h.errors,[]);r.passed=true;
}catch(e){r.error=e.stack;console.error(e.stack);process.exitCode=1;await h.shot('settings-ui-failure').catch(()=>{});}finally{r.dialogs=h.dialogs;r.errors=h.errors;r.cleanup=await h.finish(r.passed?'passed':'failed');fs.writeFileSync(path.join(OUT,kind+'-settings-ui.json'),JSON.stringify(r,null,2));}})();
