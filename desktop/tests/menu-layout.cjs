'use strict';
const {Host,OUT,sleep}=require('./host.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{const kind=process.argv[2]||'edge',h=new Host(kind),r={kind,checks:[],layouts:[]};
const check=async(name,fn)=>{await fn();r.checks.push(name);console.log('PASS',name);};
const page=()=>h.eval('LAB.application.status().page');
const key=async(key,code,n)=>{for(const type of ['keyDown','keyUp'])await h.call('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:n,...(type==='keyDown'&&key==='Enter'?{text:'\r',unmodifiedText:'\r'}:{})});};
const layout=async(id)=>{
 const sample=await h.eval(`(()=>{const root=document.getElementById('${id}'),scroll=root.querySelector('.terminal-scroll');return {page:LAB.application.status().page,width:innerWidth,height:innerHeight,overflow:scroll.scrollWidth-scroll.clientWidth,hiddenPages:[...document.querySelectorAll('main[hidden]')].filter(e=>e.checkVisibility()).map(e=>e.id),items:[...root.querySelectorAll('.system-menu>a,.system-menu>button,.terminal-actions>button,.terminal-back')].filter(e=>!e.hidden).map(e=>{e.scrollIntoView({block:'center',behavior:'instant'});const b=e.getBoundingClientRect();return {id:e.id,text:e.textContent.trim(),width:b.width,height:b.height,visible:e.checkVisibility(),hit:e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),left:b.left,right:b.right};})};})()`);
 assert.equal(sample.page,id);assert.equal(await h.eval(`getComputedStyle(document.querySelector('#${id} .terminal-scroll')).overflowX`),'hidden');assert.deepEqual(sample.hiddenPages,[]);
 // Decorative orbit rings intentionally extend outside the scroll box. All
 // actual controls must still fit and be hit-testable; no horizontal scrollbar.
 for(const e of sample.items){assert.ok(e.visible&&e.hit&&e.width>0&&e.height>=44,JSON.stringify(e));assert.ok(e.left>=0&&e.right<=sample.width+1,JSON.stringify(e));}
 await h.eval(`document.querySelector('#${id} .terminal-scroll').scrollTop=0`);r.layouts.push(sample);
};
try{fs.mkdirSync(OUT,{recursive:true});await h.start();await h.call('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});await sleep(1100);
await check('visible home peers and first-entry submenu without a fabricated save',async()=>{
 await layout('menu-page');await h.shot('menu-home');await h.pointer('#section-simulations');assert.equal(await page(),'simulations-page');
 assert.equal(await h.eval('!document.getElementById("entry-setup")&&document.getElementById("menu-continue").disabled&&!document.getElementById("menu-resume")'),true);
 await layout('simulations-page');await h.shot('menu-first-entry');assert.equal(await h.eval('LAB.shell.status().slotId'),null);
 await h.pointer('.terminal-back');assert.equal(await h.eval('document.activeElement.id'),'section-simulations');
});
await check('keyboard activation and Back/Forward follow the visible hierarchy',async()=>{
 await key('Enter','Enter',13);assert.equal(await page(),'simulations-page');await h.eval('history.back()');await h.wait('LAB.application.status().page==="menu-page"');await h.eval('history.forward()');await h.wait('LAB.application.status().page==="simulations-page"');await h.pointer('.terminal-back');await key('Tab','Tab',9);assert.equal(await h.eval('document.activeElement.id'),'section-optical');await key('Tab','Tab',9);assert.equal(await h.eval('document.activeElement.id'),'section-garden');
});
await check('Garden and Optical are available before practice admission in one window',async()=>{
 await h.pointer('#section-garden');await h.wait('LAB.application.status().page==="garden-page"');assert.equal(await h.eval('LAB.shell.status().slotId'),null);await h.pointer('#garden-back');await key('Escape','Escape',27);await h.wait('LAB.application.status().page==="menu-page"');h.accept=true;await h.pointer('#section-optical');await h.wait('!!globalThis.OpticsLab?.debug?.result&&!OpticsLab.departure().busy');await h.oneWindow('unadmitted Optical');await h.click('[data-action="home"]');await h.mainReady();h.accept=false;assert.equal(await h.eval('LAB.shell.status().admitted'),false);
});
await check('four practice entries retain current-session resume and local returns lead to Simulations',async()=>{
 await h.onboarding();await h.eval('LAB.application.navigate("menu-page")');await h.pointer('#section-simulations');const state=await h.eval('LAB.application.capture().payload');
 await h.eval(`(()=>{const input=document.getElementById('session-file');Object.defineProperty(input,'files',{configurable:true,value:[{size:2,text:()=>new Promise(resolve=>window.finishMenuImport=resolve)}]});input.dispatchEvent(new Event('change'));LAB.application.navigate('simulations-page');})()`);
 await h.wait('LAB.application.status().pendingImports===1&&!LAB.shell.status().saveBusy');await sleep(250);await h.eval('finishMenuImport("{}")');await h.wait('LAB.application.status().pendingImports===0&&!LAB.shell.departure().busy');assert.equal(await h.eval('document.getElementById("menu-continue").disabled'),false,'completed import cannot strand Continue in a busy state');
 await h.wait('!document.getElementById("menu-continue").disabled');await h.pointer('#menu-continue');assert.equal(await page(),'main');assert.equal(await h.eval('LAB.application.capture().payload'),state);await h.pointer('.top-nav [data-page="simulations-page"]');
 for(const p of ['new-page','saves-page']){await h.pointer('#system-menu-actions [data-page="'+p+'"]');await h.wait(`!!document.querySelector('#${p} [data-page="simulations-page"]')&&!LAB.shell.departure().busy`);await h.pointer('#'+p+' [data-page="simulations-page"]');assert.equal(await page(),'simulations-page');}
 await h.pointer('#system-menu-actions [data-page="experiment-page"]');assert.equal(await page(),'experiment-page');await h.pointer('.top-nav [data-page="simulations-page"]');await h.wait('!document.getElementById("menu-continue").disabled');await h.pointer('#menu-continue');assert.equal(await page(),'main');assert.equal(await h.eval('LAB.application.capture().payload'),state);
});
await check('shared settings, support and player overview retain modal focus and exit capability',async()=>{
 await h.eval('LAB.application.navigate("menu-page")');await h.pointer('#menu-settings');await h.wait('document.getElementById("settings-dialog").open&&!AfterimagePreferences.status().busy');await key('Escape','Escape',27);assert.equal(await h.eval('document.getElementById("settings-dialog").open'),false);assert.equal(await h.eval('document.activeElement.id'),'menu-settings');
 // The retired footer's features retain their existing Settings / workbench routes.
 await h.pointer('#menu-settings');await h.wait('!AfterimagePreferences.status().busy');await h.pointer('[data-settings-tab=saves]');await h.pointer('#settings-dialog [data-shell="player-overview"]');assert.equal(await h.eval('!!document.querySelector("dialog[open] #player-overview-title")'),true);await key('Escape','Escape',27);await key('Escape','Escape',27);
 await h.eval('LAB.application.navigate("main")');await h.pointer('.top-nav [data-action=support]');assert.equal(await h.eval('document.getElementById("support-dialog").open'),true);await key('Escape','Escape',27);assert.equal(await h.eval('document.getElementById("support-dialog").open'),false);assert.equal(await h.eval('document.activeElement.dataset.action'),'support');await h.eval('LAB.application.navigate("menu-page")');
 assert.equal(await h.eval('document.querySelector("#menu-exit[data-desktop-exit]").disabled'),kind!=='native');
});
await check('nine language/theme combinations and four viewport sizes have usable targets',async()=>{
 await h.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});const combos=[];
 for(const language of ['zh-CN','en','ja'])for(const theme of ['warm','graphite','black'])combos.push({language,theme,width:1280,height:720});for(const [width,height] of [[960,640],[768,695],[360,640]])combos.push({language:'ja',theme:'warm',width,height});
 for(const c of combos){await h.call('Emulation.setDeviceMetricsOverride',{width:c.width,height:c.height,deviceScaleFactor:1,mobile:false});await h.eval(`LAB.locale.set('${c.language}');document.querySelector('[data-theme-choice="${c.theme}"]').click()`);await sleep(300);for(const p of ['menu-page','simulations-page']){await h.eval(`LAB.application.navigate('${p}')`);await layout(p);await h.shot(`menu-${c.language}-${c.theme}-${c.width}-${p}`);}}
 await h.call('Emulation.clearDeviceMetricsOverride');await h.call('Emulation.setEmulatedMedia',{features:[]});
});
await check('submenu refresh returns to existing startup and explicit saved-session restore',async()=>{
 await h.eval('globalThis.AfterimageNative?.preferences?.flush?.()');await h.wait('!LAB.shell.departure().busy');h.accept=true;
 const origin=await h.eval('performance.timeOrigin');await h.call('Page.reload');await h.wait('performance.timeOrigin!=='+origin+'&&!!globalThis.LAB?.shell?.status().ready');await h.mainReady();assert.equal(await h.eval('LAB.shell.status().admitted'),false);await h.pointer('#section-simulations');await h.wait('!document.getElementById("menu-continue").disabled');await h.pointer('#menu-continue');await h.wait('LAB.shell.status().admitted');
});
assert.deepEqual(h.errors,[]);r.passed=true;
}catch(e){r.error=e.stack;process.exitCode=1;console.error(e.stack);try{await h.shot('menu-failure');r.failureState=await h.eval('({page:LAB.application.status().page,departure:LAB.shell.departure(),focus:document.activeElement.outerHTML})');}catch{}}finally{r.errors=h.errors;r.cleanup=await h.finish(r.passed?'completed':'failed');fs.writeFileSync(path.join(OUT,kind+'-menu-layout.json'),JSON.stringify(r,null,2));}})();
