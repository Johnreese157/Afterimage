'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
module.exports=async({root,file,call,evaluate,errors,requests,skipBoot})=>{
 const checks=[],wait=expression=>require('./browser-handshake.cjs').waitForDocumentReady({probe:()=>evaluate(expression),description:expression,timeoutMs:15000});
 const check=async(name,fn)=>{await fn();checks.push(name);console.log('PASS',name);};
 const click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
 const userClick=async selector=>{
  const point=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',...point});
  for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
 };
 const gate=()=>wait('!!globalThis.AfterimageConsent?.status().initialized&&document.getElementById("disclaimer-dialog").open');
 const menu=()=>wait('!!globalThis.LAB?.shell?.status().ready&&LAB.application.status().page==="menu-page"&&!AfterimageConsent.blocked()');
 const reload=async(hash='')=>{const before=await evaluate('performance.timeOrigin');await evaluate(`history.replaceState(null,'',${JSON.stringify(hash||'#menu-page')})`);await call('Page.reload');await wait('performance.timeOrigin!=='+before+'&&!!globalThis.AfterimageConsent?.status().initialized');};
 const press=async(key,code,n)=>{for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:n});};
 const shot=async name=>{const p=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,'test-results','first-use-'+name+'.png'),Buffer.from(p.data,'base64'));};
 const clear=()=>evaluate("localStorage.removeItem('afterimage.disclaimer.v1');sessionStorage.removeItem('afterimage.disclaimer.v1.session')");
 const record=()=>evaluate("localStorage.getItem('afterimage.disclaimer.v1')");
 await gate();
 await check('fresh startup is black, blocked and initially unchecked',async()=>{
  assert.equal(await evaluate('document.documentElement.dataset.theme'),'black');assert.ok((await evaluate('firstPaintThemes')).every(t=>t==='black'));
  assert.equal(await evaluate('document.getElementById("disclaimer-read").checked'),false);
  assert.equal(await evaluate('document.getElementById("disclaimer-confirm").disabled'),true);
  assert.equal(await record(),null);assert.equal(await evaluate('getComputedStyle(document.getElementById("menu-page")).visibility'),'hidden');
  await shot('initial');assert.equal(await evaluate('document.getElementById("disclaimer-dialog").contains(document.activeElement)'),true);
 });
 await check('keyboard, scrolling and external controls cannot acknowledge or escape',async()=>{
  await press('Enter','Enter',13);await press('Escape','Escape',27);await press('End','End',35);
  await click('#menu-credits');await evaluate('AfterimagePreferences.open();document.getElementById("menu-title").focus();');
  assert.equal(await evaluate('document.getElementById("credits-dialog").open'),false);
  assert.equal(await evaluate('document.getElementById("settings-dialog").open'),false);
  assert.equal(await evaluate('document.getElementById("disclaimer-dialog").contains(document.activeElement)'),true);
  assert.equal(await record(),null);assert.equal(await evaluate('AfterimageConsent.blocked()'),true);
 });
 await check('all routes, hash navigation and browser history remain gated',async()=>{
  for(const page of ['menu-page','simulations-page','garden-page','main','experiment-page','new-page','saves-page']){
   assert.equal(await evaluate(`LAB.application.navigate('${page}')`),false);
   await evaluate(`location.hash='${page}'`);await new Promise(r=>setTimeout(r,30));
   assert.equal(await evaluate('document.getElementById("disclaimer-dialog").open'),true);
   assert.equal(await evaluate('LAB.application.status().page'),'boot-page');
  }
  await evaluate('history.back()');await new Promise(r=>setTimeout(r,60));assert.equal(await record(),null);
 });
 await check('complete unchanged legal copy in three languages, keyboard and narrow layout',async()=>{
  for(const lang of ['zh-CN','en','ja']){
   await evaluate(`(()=>{const lang=document.getElementById('disclaimer-language');lang.value='${lang}';lang.dispatchEvent(new Event('change',{bubbles:true}));})()`);
   assert.equal(await evaluate('document.querySelectorAll("#disclaimer-body p").length'),7);
   assert.equal(await evaluate(`JSON.stringify([...document.querySelectorAll('#disclaimer-body p')].map(p=>p.textContent))===JSON.stringify(AfterimageDisclaimer.copy['${lang}'].paragraphs)`),true);
   await call('Emulation.setDeviceMetricsOverride',{width:390,height:640,deviceScaleFactor:1,mobile:false});
   assert.equal(await evaluate('(()=>{const d=document.getElementById("disclaimer-dialog"),b=document.getElementById("disclaimer-body"),c=document.getElementById("disclaimer-confirm").getBoundingClientRect();return d.scrollWidth<=d.clientWidth+1&&b.scrollHeight>b.clientHeight&&c.bottom<=innerHeight;})()'),true);
   await shot(lang+'-narrow');
  }
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await evaluate('document.getElementById("disclaimer-body").focus()');await press('Tab','Tab',9);assert.equal(await evaluate('document.activeElement.id'),'disclaimer-read');
 });
 await check('checking alone does not save; reload asks again',async()=>{
  await click('#disclaimer-read');assert.equal(await evaluate('document.getElementById("disclaimer-confirm").disabled'),false);assert.equal(await record(),null);
  await reload('#garden-page');await gate();assert.equal(await evaluate('document.getElementById("disclaimer-read").checked'),false);
 });
 await check('explicit confirmation saves version then admits only to main menu',async()=>{
  await click('#disclaimer-read');await click('#disclaimer-confirm');await menu();
  assert.deepEqual(JSON.parse(await record()),{version:'2026-11-22',accepted:true});
  assert.equal(await evaluate('document.querySelectorAll("[data-consent-inert]").length'),0);
  assert.equal(await evaluate('document.activeElement.id'),'menu-page');
 });
 await check('reload and retained section URL do not repeat confirmed version',async()=>{
  await reload('#garden-page');await menu();assert.equal(await evaluate('document.getElementById("disclaimer-dialog").open'),false);assert.equal(await evaluate('document.documentElement.hasAttribute("data-first-use")'),false);
 });
 await check('legacy warm and graphite preferences survive required first consent',async()=>{
  for(const theme of ['warm','graphite']){
   await clear();await evaluate(`localStorage.setItem('le9000-color-study','${theme}');localStorage.setItem('afterimage-language','ja')`);await reload();await gate();
   assert.equal(await evaluate('document.documentElement.dataset.theme'),theme);assert.ok((await evaluate('firstPaintThemes')).every(t=>t===theme));assert.equal(await evaluate('document.getElementById("disclaimer-title").textContent'),'免責事項');
   await click('#disclaimer-read');await click('#disclaimer-confirm');await menu();await reload();await menu();assert.equal(await evaluate('document.documentElement.dataset.theme'),theme);
  }
 });
 await check('invalid record never admits; invalid theme uses black',async()=>{
  for(const raw of ['{bad','null','{"accepted":true,"version":"old"}','{"accepted":false,"version":"2026-11-22"}']){
   await evaluate(`localStorage.setItem('afterimage.disclaimer.v1',${JSON.stringify(raw)});localStorage.setItem('le9000-color-study','invalid')`);await reload();await gate();assert.equal(await evaluate('AfterimageConsent.blocked()'),true);assert.equal(await evaluate('document.documentElement.dataset.theme'),'black');
  }
 });
 await check('failed storage keeps gate closed, explains failure and permits retry',async()=>{
  await evaluate('globalThis.writeOriginal=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==="afterimage.disclaimer.v1")throw new DOMException("denied","SecurityError");return writeOriginal.call(this,k,v)}');
  await click('#disclaimer-read');await click('#disclaimer-confirm');await wait('AfterimageConsent.status().failed');
  assert.equal(await evaluate('AfterimageConsent.blocked()'),true);assert.ok(await evaluate('document.getElementById("disclaimer-message").textContent.length>30'));
  await evaluate('Storage.prototype.setItem=writeOriginal');await click('#disclaimer-confirm');await menu();
 });
 await check('session-only fallback is explicit and is not written as permanent consent',async()=>{
  await clear();await reload();await gate();await evaluate('globalThis.writeOriginal=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==="afterimage.disclaimer.v1")throw Error("synthetic write refusal");return writeOriginal.call(this,k,v)}');
  await click('#disclaimer-read');await click('#disclaimer-confirm');await wait('AfterimageConsent.status().failed');assert.equal(await record(),null);
  await click('#disclaimer-session');await menu();assert.equal(await record(),null);await reload();await menu();
  await evaluate("sessionStorage.removeItem('afterimage.disclaimer.v1.session')");await reload();await gate();await click('#disclaimer-read');await click('#disclaimer-confirm');await menu();
 });
 await check('settings reread preserves consent, existing draft and unsaved practice',async()=>{
  const saved=await record(),payload=await evaluate('LAB.application.capture().payload');
  await evaluate('AfterimagePreferences.open()');await wait('document.getElementById("settings-dialog").open');
  await click('[data-preference-step="theme"][data-direction="1"]');const theme=await evaluate('document.documentElement.dataset.theme');
  // Both programmatic activation and real user clicks
  // must leave the underlying Settings draft open when the reader closes.
  for(let visit=0;visit<4;visit++){
   await (visit?userClick:click)('#preferences-disclaimer');await wait('document.getElementById("disclaimer-dialog").open');assert.equal(await evaluate('document.getElementById("disclaimer-read-row").hidden'),true);
   await press('Escape','Escape',27);await wait('!document.getElementById("disclaimer-dialog").open');assert.equal(await record(),saved);assert.equal(await evaluate('document.getElementById("settings-dialog").open'),true);assert.equal(await evaluate('document.documentElement.dataset.theme'),theme);assert.equal(await evaluate('LAB.application.capture().payload'),payload);
  }
  await click('#desktop-revert');await wait('!document.getElementById("settings-dialog").open');
 });
 await check('default colors previews black; cancel restores, confirm persists only theme',async()=>{
  await evaluate("document.querySelector('[data-theme-choice=warm]').click()");
  const before=await evaluate('({...localStorage})');await evaluate('AfterimagePreferences.open()');await wait('document.getElementById("settings-dialog").open');await click('#preferences-theme-default');assert.equal(await evaluate('document.documentElement.dataset.theme'),'black');
  await click('#desktop-revert');await wait('!document.getElementById("settings-dialog").open');assert.equal(await evaluate('document.documentElement.dataset.theme'),'warm');
  await evaluate('AfterimagePreferences.open()');await wait('document.getElementById("settings-dialog").open');await click('#preferences-theme-default');await click('#desktop-apply');await wait('!document.getElementById("settings-dialog").open');
  assert.equal(await evaluate("localStorage.getItem('le9000-color-study')"),'black');
  const after=await evaluate('({...localStorage})');delete before['le9000-color-study'];delete after['le9000-color-study'];assert.deepEqual(after,before);await reload();await menu();assert.equal(await evaluate('document.documentElement.dataset.theme'),'black');
 });
 await check('Credits retains music licenses, scrolling and keyboard; legal gate text removed',async()=>{
  const audio=await evaluate('AfterimageBGM.status()');await click('#menu-credits');
  assert.equal(await evaluate('document.querySelectorAll(".credits-track").length'),4);assert.equal(await evaluate('document.getElementById("credits-disclaimer")'),null);assert.equal(await evaluate('document.getElementById("credits-disclaimer-link")'),null);
  assert.ok(await evaluate('document.querySelector(".credits-legal").textContent.includes("MIT")'));await new Promise(r=>setTimeout(r,400));assert.ok(await evaluate('document.getElementById("credits-viewport").scrollTop>0'));
  await press(' ','Space',32);assert.equal(await evaluate('document.getElementById("credits-dialog").dataset.scrolling'),'false');await press('Escape','Escape',27);assert.equal(await evaluate('document.getElementById("credits-dialog").open'),false);assert.equal(await evaluate('AfterimageBGM.status().generation'),audio.generation);
 });
 await check('three palettes and locales render gate with complete readable text',async()=>{
  for(const theme of ['warm','graphite','black'])for(const lang of ['zh-CN','en','ja']){
   await evaluate(`document.querySelector('[data-theme-choice=${theme}]').click();LAB.locale.set('${lang}');AfterimageConsent.review()`);
   assert.equal(await evaluate('document.getElementById("disclaimer-title").textContent'),{'zh-CN':'免责声明',en:'Disclaimer',ja:'免責事項'}[lang]);
   const colors=await evaluate('(()=>{const s=getComputedStyle(document.getElementById("disclaimer-dialog"));return [s.color,s.backgroundColor];})()');assert.notEqual(colors[0],colors[1]);await shot(theme+'-'+lang);await press('Escape','Escape',27);
  }
 });
 await check('no new unhandled exception or online dependency',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);});
 fs.writeFileSync(path.join(root,'test-results/first-use-browser.json'),JSON.stringify({passed:checks.length,total:checks.length,checks,releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),errors},null,2));
};
