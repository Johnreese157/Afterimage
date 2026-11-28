'use strict';
module.exports=async({check,assert,evaluate,ready,input,click,call,wait,shot,sleep,path,root})=>{
 const escape=async()=>{for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await sleep(60);};
 const snapshot=()=>evaluate('JSON.stringify({state:OpticsLab.debug.store.state,snapshots:OpticsLab.debug.store.snapshots})');
 // Enter through the visible settings button, not a programmatic showModal.
 const toggle=async()=>{const p=await evaluate('(()=>{const e=document.querySelector("#lab-settings");e.scrollIntoView({block:"nearest"});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,...p,button:'left',clickCount:1});await sleep(60);};
 await check('settings-contains-requested-controls',async()=>{
  assert.equal(await evaluate('document.getElementById("desktop-settings").open'),false);
  assert.equal(await evaluate('document.getElementById("theme").getClientRects().length'),0);
  await toggle();assert.equal(await evaluate('document.getElementById("desktop-settings").open'),true);
  assert.equal(await evaluate('["theme","language"].every(id=>document.querySelector("#desktop-settings").contains(document.getElementById(id)))'),true);
  assert.equal(await evaluate('document.querySelectorAll("#desktop-settings [data-action=sources]").length'),1);
  assert.equal(await evaluate('document.querySelector("#desktop-settings [data-action=sources]").closest(".preferences-footer")!==null'),true);
  assert.equal(await evaluate('document.querySelector("header [data-action=undo]").closest("#lab-settings")===null'),true);
 });
 await check('theme-and-language-preserve-experiment-and-open-menu',async()=>{
  await evaluate('OpticsLab.debug.update({eyeSphereD:-2,sphereD:-2,corrected:true})');await ready();const before=await snapshot();
  for(const [lang,theme] of [['en','black'],['ja','graphite'],['zh','warm']]){
   await input('theme',theme);await input('language',lang);assert.equal(await snapshot(),before);
   assert.equal(await evaluate('document.getElementById("desktop-settings").open'),true);
   assert.equal(await evaluate('document.querySelector("#lab-settings").textContent===OpticsLab.locale.t("settings")'),true);
   assert.equal(await evaluate('document.documentElement.dataset.theme'),theme);
  }
  await shot('settings-desktop');
 });
 await check('sources-modal-escape-and-explicit-dismissal',async()=>{
  await click('#desktop-settings [data-action=sources]');await wait('document.getElementById("dialog").open');
  assert.equal(await evaluate('document.querySelectorAll("#dialog .source-list li").length>0'),true);
  await escape();assert.equal(await evaluate('document.getElementById("dialog").open'),false);assert.equal(await evaluate('document.getElementById("desktop-settings").open'),true);
  await escape();assert.equal(await evaluate('document.getElementById("desktop-settings").open'),false);assert.equal(await evaluate('document.activeElement===document.querySelector("#lab-settings")'),true);
  await toggle();await click('[data-desktop-back]');assert.equal(await evaluate('document.getElementById("desktop-settings").open'),false);
 });
 await check('small-window-and-persisted-preferences',async()=>{
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await toggle();
  const bounds=await evaluate('(()=>{const r=document.querySelector("#desktop-settings").getBoundingClientRect();return {left:r.left,right:r.right,bottom:r.bottom,w:innerWidth,h:innerHeight};})()');
  assert.ok(bounds.left>=0&&bounds.right<=bounds.w&&bounds.bottom<=bounds.h,JSON.stringify(bounds));await shot('settings-mobile');
  const origin=await evaluate('performance.timeOrigin');await call('Page.reload');await wait('performance.timeOrigin!=='+origin+'&&!!globalThis.OpticsLab?.debug?.result');await ready();assert.equal(await evaluate('OpticsLab.debug.view.theme'),'warm');assert.equal(await evaluate('OpticsLab.debug.view.locale'),'zh');assert.equal(await evaluate('document.getElementById("desktop-settings").open'),false);
 });
 await check('host-return-remains-in-same-tab',async()=>{
  const {pathToFileURL}=require('node:url');const url=pathToFileURL(path.join(root,'dist/OPTICS-LAB.html'));url.searchParams.set('home','FE-100-LAB-v1.0.0.html');
  await call('Page.navigate',{url:url.href});await ready();
  assert.equal(await evaluate('document.getElementById("lab-home").checkVisibility()&&!document.getElementById("desktop-settings").open'),true);
  await click('#lab-home');await wait('location.pathname.endsWith("/FE-100-LAB-v1.0.0.html")');
 });
};
