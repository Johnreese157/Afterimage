'use strict';
// Supplemental audit only. No application source, storage schema or existing
// acceptance assertion is changed. Every profile/download/process is leased.
const fs=require('node:fs'),path=require('node:path'),net=require('node:net');
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const ROOT=path.resolve(__dirname,'../..'),OUT=process.env.AFTERIMAGE_EVIDENCE||__dirname;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const {Host}=require('./host.cjs');
const guard=`(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;})()`;
const garden=`(()=>{const b=LAB.application.garden.snapshot(),id=LAB.garden.opening(LAB.locale.get()).storyId;return {id,chapter:b.chapters[id],status:LAB.application.garden.status(),text:document.getElementById('garden-text').textContent};})()`;
const optical=`({state:OpticsLab.debug.store.state,result:OpticsLab.debug.result,eye:OpticsLab.debug.eyeGeometry(OpticsLab.debug.result),readouts:document.getElementById('metrics').innerText,scene:OpticsLab.debug.scene})`;
async function journey(kind,baseline){
 const h=new Host(kind),r={kind,started:new Date().toISOString(),checks:[],observations:{}};
 const openOptical=async()=>{await h.wait('!LAB.shell.departure().busy');await h.eval('Promise.all(document.getAnimations().filter(a=>a.effect.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))');await h.pointer('#section-optical');};
 const check=async(name,fn)=>{try{const data=await fn();r.checks.push({name,passed:true,...(data===undefined?{}:{data})});console.log('PASS',kind,name);}catch(e){r.checks.push({name,passed:false,error:e.stack});throw e;}};
 try{
  await h.start();r.runtime=h.version;await h.call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await check('entry-inventory-and-single-target',async()=>{r.observations.entries=await h.eval(`[...document.querySelectorAll('#system-menu-actions>a,#system-menu-actions>button')].map(e=>({id:e.id,text:e.innerText,href:e.getAttribute('href'),target:e.getAttribute('target'),page:e.dataset.page,hidden:e.hidden}))`);await h.oneWindow('menu');await h.shot('menu');});
  await h.onboarding();await h.select('[data-language-choice="en"]','en').catch(()=>{});await h.click('[data-language-choice="en"]');
  await check('main-export-roundtrip-authority',async()=>{
   const file=await h.download('[data-action="save-session"]','AFTERIMAGE-session-');r.observations.session=JSON.parse(fs.readFileSync(file,'utf8'));
   assert.deepEqual(r.observations.session,JSON.parse(await h.eval('LAB.application.capture().payload')));
   const imported=baseline?.session||r.observations.session;const cross=path.join(h.res.run.directory,'tmp','cross-session.json');fs.writeFileSync(cross,JSON.stringify(imported));
   await h.upload('#session-file',cross);await sleep(400);if(await h.eval('document.getElementById("shell-dialog").open'))await h.click('#shell-discard');
   await h.wait('LAB.application.status().dirty');assert.deepEqual(JSON.parse(await h.eval('LAB.application.capture().payload')),imported);
   r.observations.session=imported;r.observations.mainDisplayRaw=await h.eval(`document.getElementById('lcd').innerText`);r.observations.mainDisplay=await h.eval(`({lcd:document.getElementById('lcd').textContent.replace(/\\s+/g,''),context:LAB.application.guideContext()})`);await h.shot('main-parity');
   if(baseline)assert.deepEqual(r.observations.mainDisplay,baseline.mainDisplay);
  });
  // Re-admit the original saved slot after the raw session import.
  h.accept=true;await h.call('Page.reload');await h.mainReady();h.accept=false;await h.onboarding();
  await check('garden-main-return-reentry-preserves-memory',async()=>{
   await h.eval('LAB.application.navigate("menu-page")');await h.pointer('#section-garden');await h.wait('LAB.application.status().page==="garden-page"');
   for(let i=0;i<3;i++)await h.pointer('#garden-text');const g=await h.eval(garden);r.observations.garden=g;
   const payload=await h.eval('LAB.application.capture().payload');await h.eval('LAB.application.navigate("menu-page")');await h.oneWindow('garden-return');
   await h.pointer('#section-garden');if(await h.eval('LAB.application.garden.status().drawer==="resume"'))await h.click('#garden-drawer-body button:first-child');
   assert.deepEqual((await h.eval(garden)).chapter.cursor,g.chapter.cursor);assert.equal(await h.eval('LAB.application.capture().payload'),payload);assert.equal(await h.eval(guard),true);
   await h.oneWindow('garden-reentry');
   if(baseline){assert.equal(g.text,baseline.garden.text);assert.deepEqual(g.chapter.cursor,baseline.garden.chapter.cursor);}
  });
  await check('garden-explicit-save-refresh-and-continue',async()=>{
   await h.click('#garden-save');await h.wait('!LAB.shell.status().saveBusy');await sleep(600);assert.equal(await h.eval(guard),false);
   const saved=await h.eval(garden);r.observations.savedGarden=saved;await h.call('Page.reload');await h.mainReady();await h.onboarding();await h.eval('LAB.application.navigate("garden-page")');
   if(await h.eval('LAB.application.garden.status().drawer==="resume"'))await h.click('#garden-drawer-body button:first-child');
   assert.deepEqual((await h.eval(garden)).chapter.cursor,saved.chapter.cursor);await h.oneWindow('garden-refresh');
  });
  await check('garden-three-languages-three-themes',async()=>{
   r.observations.gardenMatrix=[];for(const lang of ['zh-CN','en','ja'])for(const theme of ['black','warm','graphite']){
    await h.eval(`LAB.locale.set(${JSON.stringify(lang)})`);await h.click(`[data-theme-choice="${theme}"]`);await sleep(150);
    const a=await h.eval(`({lang:LAB.locale.get(),theme:document.documentElement.dataset.theme,text:document.getElementById('garden-text').textContent,images:[...document.querySelectorAll('#garden-page img')].filter(e=>!e.hidden&&e.getAttribute('src')).map(e=>({id:e.id,ok:e.complete&&e.naturalWidth>0})),overflow:document.documentElement.scrollWidth>innerWidth})`);
    assert.equal(a.lang,lang);assert.equal(a.theme,theme);assert.ok(a.text);assert.ok(a.images.every(i=>i.ok));assert.equal(a.overflow,false);r.observations.gardenMatrix.push(a);await h.shot('garden-'+lang+'-'+theme);
   }
  });
  await check('dirty-main-to-optical-cancel-keeps-controller',async()=>{
   if(await h.eval('LAB.application.garden.status().drawer==="resume"'))await h.click('#garden-drawer-body button:first-child');
   await h.pointer('#garden-text');assert.equal(await h.eval(guard),true,'Precondition: an actual unsaved story advance');
   await h.eval('LAB.application.navigate("menu-page")');const before=await h.eval('LAB.application.capture().payload');const n=h.dialogs.length;
   await openOptical();await sleep(600);assert.ok(h.dialogs.length>n);assert.equal(await h.eval('LAB.application.capture().payload'),before);await h.oneWindow('optical-navigation-cancel');
  });
  h.accept=true;await openOptical();await h.wait('!!globalThis.OpticsLab?.debug?.result');h.accept=false;
  await check('optical-numeric-and-display-baseline',async()=>{
   await h.select('#language','en');await h.select('#theme','warm');await h.click('[data-action="edit-eye"]');await h.select('#f-eyeSphereD',-2);await sleep(1300);
   r.observations.optical=await h.eval(optical);assert.ok(r.observations.optical.result.points.length>0);if(baseline)assert.deepEqual(r.observations.optical,baseline.optical);
   await h.oneWindow('optical-edited');await h.shot('optical-edited');
  });
  await check('optical-export-import-invalid-input-and-dirty',async()=>{
   const before=await h.eval('JSON.stringify(OpticsLab.debug.store.state)'),file=await h.download('[data-action="export"]','Optics-Lab-experiment');
   assert.equal(await h.eval(guard),true);await h.select('#f-eyeSphereD',-3);await sleep(800);
   await h.eval('document.getElementById("file").dataset.kind="experiment"');await h.upload('#file',file);await h.wait(`JSON.stringify(OpticsLab.debug.store.state)===${JSON.stringify(before)}`);
   const bad=path.join(h.res.run.directory,'tmp','invalid.json');fs.writeFileSync(bad,'{"schema":999999,"state":{"eyeSphereD":"bad"}}');
   await h.upload('#file',bad);await sleep(600);assert.equal(await h.eval('JSON.stringify(OpticsLab.debug.store.state)'),before);
   r.observations.opticalExport={sha256:hash(file),bytes:fs.statSync(file).size,pack:JSON.parse(fs.readFileSync(file,'utf8'))};
  });
  await check('optical-home-cancel-and-discard-reentry-reset',async()=>{
   // Desktop uses the shared in-app departure prompt; standalone HTML retains
   // the Optical dialog. Exercise keep/discard explicitly on both real surfaces.
   const dialog=kind==='native'?'#afterimage-departure':'#dialog',keep=kind==='native'?'#departure-keep':'#dialog [data-action="close"]',discard=kind==='native'?'#departure-discard':'[data-action="leave-discard"]';
   h.manual=true;await h.wait('!OpticsLab.departure().busy');const before=await h.eval('JSON.stringify(OpticsLab.debug.store.state)');await h.click('[data-action="home"]');await h.wait(`document.querySelector('${dialog}').open`);assert.equal(await h.eval(`document.querySelector('${dialog}').open`),true);await h.click(keep);await h.wait(`!document.querySelector('${dialog}').open`);assert.equal(await h.eval('JSON.stringify(OpticsLab.debug.store.state)'),before);
   await h.click('[data-action="home"]');await h.wait(`document.querySelector('${dialog}').open`);await h.click(discard);await h.mainReady();h.manual=false;await h.oneWindow('optical-home');
   await openOptical();await h.wait('!!globalThis.OpticsLab?.debug?.result');assert.notEqual(await h.eval('JSON.stringify(OpticsLab.debug.store.state)'),before);assert.equal(await h.eval(guard),false);
  });
  await check('optical-three-languages-three-themes',async()=>{
   r.observations.opticalMatrix=[];for(const lang of ['zh','en','ja'])for(const theme of ['black','warm','graphite']){await h.select('#language',lang);await h.select('#theme',theme);await sleep(120);const a=await h.eval('({lang:OpticsLab.debug.view.locale,theme:OpticsLab.debug.view.theme,title:document.querySelector("h1").textContent})');assert.equal(a.lang,lang);assert.equal(a.theme,theme);r.observations.opticalMatrix.push(a);}
  });
  await check('optical-3d-and-device-scale-emulation',async()=>{
   r.observations.scaleEmulation=[];for(const dpr of [1,1.25,1.5,2]){await h.call('Emulation.setDeviceMetricsOverride',{width:Math.round(1440/dpr),height:Math.round(900/dpr),deviceScaleFactor:dpr,mobile:false});await h.click('[data-eye-mode="3d"]');await sleep(650);const a=await h.eval('({dpr:devicePixelRatio,w:innerWidth,h:innerHeight,canvas:!!document.querySelector("#eye3d-host canvas"),failed:!document.getElementById("eye3d-failure").hidden,overflow:document.documentElement.scrollWidth>innerWidth})');assert.ok(a.canvas);assert.equal(a.failed,false);assert.equal(a.overflow,false);r.observations.scaleEmulation.push(a);await h.shot('3d-dpr-'+dpr);}
   await h.call('Emulation.clearDeviceMetricsOverride');await h.oneWindow('3d-scale-emulation');
  });
  await check('optical-refresh-cancel-and-confirm',async()=>{
   await h.click('[data-action="edit-eye"]');await h.select('#f-eyeSphereD',-2);await sleep(700);const state=await h.eval('JSON.stringify(OpticsLab.debug.store.state)'),n=h.dialogs.length;
   await h.call('Page.reload');await sleep(600);assert.ok(h.dialogs.length>n);assert.equal(await h.eval('JSON.stringify(OpticsLab.debug.store.state)'),state);
   h.accept=true;await h.call('Page.reload');await h.mainReady();h.accept=false;await h.oneWindow('optical-refresh-to-menu');
  });
  await check('abrupt-process-stop-retains-last-saved-slot-and-garden',async()=>{
   await h.onboarding();await h.eval('LAB.application.navigate("garden-page")');if(await h.eval('LAB.application.garden.status().drawer==="resume"'))await h.click('#garden-drawer-body button:first-child');
   const persisted=await h.eval(garden),slot=await h.eval('LAB.shell.status().slotId');await h.pointer('#garden-text');r.observations.abrupt={slot,persistedCursor:persisted.chapter.cursor,unsavedCursor:(await h.eval(garden)).chapter.cursor};
   await h.stop();await h.start();await h.onboarding();assert.equal(await h.eval('LAB.shell.status().slotId'),slot);await h.eval('LAB.application.navigate("garden-page")');if(await h.eval('LAB.application.garden.status().drawer==="resume"'))await h.click('#garden-drawer-body button:first-child');assert.deepEqual((await h.eval(garden)).chapter.cursor,persisted.chapter.cursor);await h.oneWindow('post-abrupt-restart');
  });
  await check('no-runtime-errors-or-external-http-requests',async()=>{assert.deepEqual(h.errors,[]);assert.deepEqual(h.requests.filter(u=>/^https?:/.test(u)&&!u.startsWith('https://tauri.localhost/')&&!u.startsWith('https://ipc.localhost/')),[]);});
 }catch(e){r.failure=e.stack;try{r.failureState=await h.eval('({url:location.href,page:globalThis.LAB?.application.status(),departure:globalThis.LAB?.shell.departure(),dialogs:[...document.querySelectorAll("dialog[open]")].map(d=>d.innerText),active:document.activeElement?.outerHTML})');await h.shot('journey-failure');}catch{}console.error(e.stack);}
 finally{r.dialogs=h.dialogs;r.errors=h.errors;r.targets=h.targets;r.requests=h.requests;r.cleanup=await h.finish(r.failure?'failed':'passed');r.finished=new Date().toISOString();fs.writeFileSync(path.join(OUT,kind+'-journey.json'),JSON.stringify(r,null,2));}
 return r;
}
module.exports={Host,ROOT,OUT,sleep,guard,garden,journey};
if(require.main===module)(async()=>{
 if(process.argv.includes('--gui')){
  const h=new Host('native');try{await h.start();await h.onboarding();await h.eval('LAB.application.navigate("garden-page")');await h.pointer('#garden-text');h.manual=true;
   fs.writeFileSync(path.join(OUT,'gui-ready.json'),JSON.stringify({endpoint:h.endpoint,port:h.port,lease:h.res.run,downloads:h.res.downloads}));console.log('GUI_READY');
   const until=Date.now()+25*60*1000;while(Date.now()<until&&!fs.existsSync(path.join(OUT,'gui-done.signal')))await sleep(500);
  }finally{const cleanup=await h.finish('gui-reviewed');fs.writeFileSync(path.join(OUT,'gui-session.json'),JSON.stringify({dialogs:h.dialogs,errors:h.errors,cleanup},null,2));}
 }else{const edge=await journey('edge');if(edge.failure){process.exitCode=1;return;}const native=await journey('native',edge.observations);process.exitCode=native.failure?1:0;}
})().catch(e=>{console.error(e);process.exitCode=1;});
