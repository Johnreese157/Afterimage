'use strict';
const {Host,OUT,sleep}=require('./host.cjs'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{const kind=process.argv[2]||'native',h=new Host(kind),r={kind,cases:[]};try{await h.start();await h.onboarding();
 for(const section of ['simulation','garden','optical']){
  if(section==='simulation'){await h.click('[data-action="settings"]');}
  if(section==='garden'){await h.eval('LAB.application.navigate("garden-page")');await h.click('.garden-toolbar [data-desktop-open]');}
  if(section==='optical'){await h.click('#garden-save');await h.wait('!LAB.shell.status().saveBusy');await h.eval('LAB.application.navigate("menu-page")');await h.wait('!LAB.shell.departure().busy');await h.pointer('#section-optical');await h.wait('!!globalThis.OpticsLab?.debug?.result');await h.eval('document.querySelector("[data-desktop-open]").click()');}
  for(const lang of ['zh','en','ja'])for(const theme of ['warm','graphite','black']){
   if(section==='optical'){await h.select('#language',lang);await h.select('#theme',theme);}else{await h.eval(`LAB.locale.set(${JSON.stringify(lang==='zh'?'zh-CN':lang)})`);await h.click(`[data-theme-choice="${theme}"]`);}
   // Confirm the preview before testing durable preferences, then reopen the same surface.
   await h.eval('document.getElementById(AfterimagePreferences.status().dirty?"desktop-apply":"desktop-revert").click()');await h.wait('!document.querySelector("[data-afterimage-settings]").open');await h.eval('AfterimagePreferences.open()');
   if(kind==='native'){const state=await h.eval('AfterimageNative.preferences.flush()');assert.equal(state.error,'');assert.equal(state.dirty,false);}
   await h.wait('AfterimageBGM.status().duration>0');await sleep(80);const data=await h.eval(`(()=>{const d=document.querySelector('[data-afterimage-settings]'),b=d.getBoundingClientRect();return {open:d.open,title:d.querySelector('h2').textContent,status:document.getElementById('desktop-audio-status').textContent,audioState:AfterimageBGM.status().state,theme:document.documentElement.dataset.theme,overflow:d.scrollWidth>d.clientWidth,visible:b.width>0&&b.right<=innerWidth,playDisabled:document.getElementById('desktop-play').disabled};})()`);
   const audioLabels={zh:{playing:'正在播放',paused:'已暂停',blocked:'点击播放以启用声音。'},en:{playing:'Playing',paused:'Paused',blocked:'Press Play to enable audio.'},ja:{playing:'再生中',paused:'一時停止中',blocked:'再生を押すと音声が有効になります。'}};
   assert.equal(data.open,true);assert.equal(data.theme,theme);assert.equal(data.overflow,false);assert.equal(data.visible,true);assert.equal(data.playDisabled,false);assert.ok(Object.hasOwn(audioLabels[lang],data.audioState));assert.equal(data.status,audioLabels[lang][data.audioState]);assert.equal(data.title,{zh:'设置',en:'Settings',ja:'設定'}[lang]);r.cases.push({section,lang,theme,...data});
  }
  await h.shot(section+'-preferences');await h.click('#desktop-revert');await h.wait('!document.querySelector("[data-afterimage-settings]").open');
 }
 assert.deepEqual(h.errors,[]);r.passed=true;
}catch(e){r.failure=e.stack;try{r.failureState=await h.eval('({url:location.href,shell:globalThis.LAB?.shell?.status(),departure:globalThis.LAB?.shell?.departure(),preferences:globalThis.AfterimageNative?.preferences?.status(),page:globalThis.LAB?.application?.status(),message:document.getElementById("shell-message")?.textContent,dialogs:[...document.querySelectorAll("dialog[open]")].map(d=>d.innerText)})');r.dialogs=h.dialogs;console.error(r.failureState);await h.shot('preferences-failure');}catch{}console.error(e.stack);process.exitCode=1;}finally{r.errors=h.errors;r.cleanup=await h.finish(r.passed?'passed':'failed');fs.writeFileSync(path.join(OUT,kind+'-preferences-matrix.json'),JSON.stringify(r,null,2));}})();
