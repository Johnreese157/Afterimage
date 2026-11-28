'use strict';
module.exports=async({call,evaluate,wait,ready,menu,click,input,shot,pass,assert,path,pathToFileURL,repo,lab,root})=>{
 const host=pathToFileURL(path.join(repo,'FE-100-LAB-v1.0.0.html')).href,standalone=pathToFileURL(path.join(lab,'dist/OPTICS-LAB.html')).href;
 const stored=()=>evaluate("({theme:localStorage.getItem('le9000-color-study'),locale:localStorage.getItem('afterimage-language'),legacy:localStorage.getItem('afterimage.optics.preferences.v1')})");
 const assertMain=async(theme,locale)=>{assert.deepEqual(await evaluate('({theme:document.documentElement.dataset.theme,locale:LAB.locale.get()})'),{theme,locale});assert.equal(await evaluate(`document.querySelector('[data-theme-choice="${theme}"]').getAttribute('aria-pressed')`),'true');assert.equal(await evaluate(`document.querySelector('[data-language-choice="${locale}"]').getAttribute('aria-pressed')`),'true');};
 const assertLab=async(theme,locale,session)=>{assert.deepEqual(await evaluate('({theme:document.documentElement.dataset.theme,locale:OpticsLab.locale.get(),themeControl:document.getElementById("theme").value,languageControl:document.getElementById("language").value})',session),{theme,locale,themeControl:theme,languageControl:locale});};
 const chooseMain=async(theme,locale)=>evaluate(`document.querySelector('[data-theme-choice="${theme}"]').click();document.querySelector('[data-language-choice="${locale}"]').click();`);
 const labReady=session=>wait('!!globalThis.OpticsLab?.debug?.result&&OpticsLab.debug.result.revision===OpticsLab.debug.store.revision',session);
 await call('Page.navigate',{url:standalone});await ready();
 await evaluate("localStorage.removeItem('le9000-color-study');localStorage.removeItem('afterimage-language');localStorage.setItem('afterimage.optics.preferences.v1',JSON.stringify({theme:'graphite',locale:'ja'}))");
 await call('Page.reload');await ready();await assertLab('graphite','ja');assert.equal((await stored()).locale,'ja');assert.equal((await stored()).theme,'graphite');
 pass('Standalone legacy settings migrate into canonical keys');
 await evaluate("localStorage.setItem('afterimage.optics.preferences.v1',JSON.stringify({theme:'black',locale:'zh'}))");
 await call('Page.navigate',{url:host});await menu();
 for(const theme of ['warm','graphite','black'])for(const language of ['zh-CN','en','ja']){
  await chooseMain(theme,language);await assertMain(theme,language);await click('#section-optical');await ready();await assertLab(theme,language==='zh-CN'?'zh':language);
  const nextTheme={warm:'graphite',graphite:'black',black:'warm'}[theme],nextLanguage={'zh-CN':'en',en:'ja',ja:'zh'}[language];
  await input('theme',nextTheme);await input('language',nextLanguage);await click('#lab-home');await menu();await assertMain(nextTheme,nextLanguage==='zh'?'zh-CN':nextLanguage);
 }
 assert.equal(JSON.parse((await stored()).legacy).theme,'black');
 pass('All nine theme/language pairs round-trip through real menu and return controls; global settings override legacy values');
 const history=await call('Page.getNavigationHistory');await click('#section-optical');await ready();await input('theme','black');await input('language','ja');
 await call('Page.navigateToHistoryEntry',{entryId:history.entries[history.currentIndex].id});await menu();await assertMain('black','ja');
 await click('#section-optical');await ready();await input('theme','graphite');await input('language','en');await call('Page.reload');await menu();await assertMain('graphite','en');
 await call('Page.navigate',{url:pathToFileURL(path.join(root,'release/FE-100-LAB-v1.0.0.html')).href});await menu();await click('#section-optical');await ready();await assertLab('graphite','en');await input('theme','warm');await input('language','zh');await click('#lab-home');await menu();await assertMain('warm','zh-CN');
 pass('Browser back, lab reload and published mirror restore the same settings');
 // Two real documents share the canonical keys. This is an actual storage
 // event, not dispatchEvent pretending that another tab wrote a preference.
 const {targetId}=await call('Target.createTarget',{url:'about:blank'}),{sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
 await call('Page.enable',{},sessionId);await call('Page.addScriptToEvaluateOnNewDocument',{source:require('./consent-fixture.cjs').source},sessionId);await call('Runtime.enable',{},sessionId);await call('Page.navigate',{url:standalone},sessionId);await labReady(sessionId);
 await evaluate('OpticsLab.debug.update({...OpticsLab.domain.preset("moderateMyopia"),eyeSphereD:-2.25});',sessionId);await labReady(sessionId);
 await evaluate('OpticsLab.debug.selectEyeMode("3d");OpticsLab.debug.compareCorrection();',sessionId);await wait('!!OpticsLab.debug.comparison',sessionId);await click('[data-eye-side="B"]',sessionId);
 await evaluate('globalThis.prefBefore={state:JSON.stringify(OpticsLab.debug.store.state),snapshots:JSON.stringify(OpticsLab.debug.store.snapshots),result:OpticsLab.debug.result,comparison:OpticsLab.debug.comparison,eye3d:OpticsLab.debug.eye3d,scene:JSON.stringify(OpticsLab.debug.scene),camera:JSON.stringify(OpticsLab.debug.view.eye3d.camera)};void 0;',sessionId);
 await evaluate('LAB.application.newPractice(LAB.data.cases[0].id,"guided");globalThis.hostBefore=LAB.application.capture().payload;');
 await chooseMain('black','en');await wait('OpticsLab.locale.get()==="en"&&document.documentElement.dataset.theme==="black"',sessionId);await assertLab('black','en',sessionId);
 await input('theme','graphite',sessionId);await input('language','ja',sessionId);await wait('LAB.locale.get()==="ja"&&document.documentElement.dataset.theme==="graphite"');await assertMain('graphite','ja');
 assert.equal(await evaluate('LAB.application.capture().payload===hostBefore&&LAB.application.status().dirty'),true);
 assert.equal(await evaluate('(()=>{const d=OpticsLab.debug,b=prefBefore;return JSON.stringify(d.store.state)===b.state&&JSON.stringify(d.store.snapshots)===b.snapshots&&d.result===b.result&&d.comparison===b.comparison&&d.eye3d===b.eye3d&&JSON.stringify(d.scene)===b.scene&&JSON.stringify(d.view.eye3d.camera)===b.camera&&d.view.eye3d.side==="B"&&d.eye3d.result.input.corrected;})()',sessionId),true);
 await shot('host-synced-japanese');
 pass('Live two-tab synchronisation preserves dirty practice, optical state, selected A/B result, camera and GPU viewer');
 // Same-page writes do not emit storage. Focus/pageshow catch missed events.
 await evaluate("localStorage.setItem('afterimage-language','en');localStorage.setItem('le9000-color-study','black');dispatchEvent(new Event('pageshow'));");await assertMain('black','en');
 await evaluate("localStorage.setItem('afterimage-language','zh-CN');localStorage.setItem('le9000-color-study','warm');dispatchEvent(new Event('focus'));",sessionId);await assertLab('warm','zh',sessionId);
 await wait('LAB.locale.get()==="zh-CN"&&document.documentElement.dataset.theme==="warm"');
 await evaluate("localStorage.setItem('afterimage-language','ja');",sessionId);await input('theme','black',sessionId);assert.equal(await evaluate("localStorage.getItem('afterimage-language')",sessionId),'ja');
 pass('Focus/pageshow reconciliation and single-field writes avoid stale paired-preference overwrite');
 // A failed write must not cause focus to replace the visible choice with an
 // older persisted value. The storage failure is surfaced in the existing UI.
 for(const session of [undefined,sessionId])await evaluate('globalThis.restorePreferenceWriter=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(["afterimage-language","le9000-color-study"].includes(key))throw new DOMException("blocked","SecurityError");return restorePreferenceWriter.call(this,key,value);};',session);
 await chooseMain('graphite','en');await evaluate("dispatchEvent(new Event('focus'));dispatchEvent(new Event('pageshow'));");await assertMain('graphite','en');assert.equal(await evaluate('LAB.locale.persisted()'),false);
 await input('theme','warm',sessionId);await input('language','en',sessionId);await evaluate("dispatchEvent(new Event('focus'));dispatchEvent(new Event('pageshow'));",sessionId);await assertLab('warm','en',sessionId);assert.ok(await evaluate('document.getElementById("storage-status").textContent.length>0',sessionId));
 for(const session of [undefined,sessionId])await evaluate('Storage.prototype.setItem=restorePreferenceWriter;delete globalThis.restorePreferenceWriter;',session);
 await input('theme','black',sessionId);await input('language','ja',sessionId);await chooseMain('black','ja');await assertMain('black','ja');await assertLab('black','ja',sessionId);
 pass('Denied preference writes retain current choices, report failure and recover after storage is writable');
 await call('Target.closeTarget',{targetId});
 // Mark only the synthetic test practice as stored so subsequent navigation
 // does not exercise an unrelated save workflow or dismiss a user prompt.
 await evaluate('LAB.application.stored(LAB.application.capture())');
 await call('Page.navigate',{url:standalone});await ready();
 await evaluate("localStorage.setItem('le9000-color-study','bad');localStorage.setItem('afterimage-language','bad');localStorage.setItem('afterimage.optics.preferences.v1','{broken')");await call('Page.reload');await ready();await assertLab('black','zh');
 await evaluate("localStorage.removeItem('le9000-color-study');localStorage.removeItem('afterimage-language');dispatchEvent(new Event('focus'));");await assertLab('black','zh');
 await call('Page.addScriptToEvaluateOnNewDocument',{source:'Object.defineProperty(window,"localStorage",{get(){throw new DOMException("blocked","SecurityError")}})'});await call('Page.reload');await ready();await assertLab('black','zh');await input('theme','black');await input('language','en');await assertLab('black','en');await shot('lab-preferences');
 pass('Invalid/absent preferences and unavailable storage safely fall back; standalone lab remains operable');
};
