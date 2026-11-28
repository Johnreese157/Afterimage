'use strict';
const {Host,OUT,sleep}=require('./host.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{const kind=process.argv[2]||'edge',h=new Host(kind),r={kind,checks:[],layouts:[]};
const check=async(name,fn)=>{await fn();r.checks.push(name);console.log('PASS',name);};
const key=async(key,code,n)=>{for(const type of ['keyDown','keyUp'])await h.call('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:n});};
const open=async()=>{await h.pointer('#menu-credits');await h.wait('document.getElementById("credits-dialog").open');};
const close=async()=>{await h.pointer('#credits-back');assert.equal(await h.eval('document.getElementById("credits-dialog").open'),false);};
const pos=()=>h.eval('document.getElementById("credits-viewport").scrollTop');
try{fs.mkdirSync(OUT,{recursive:true});await h.start();await h.call('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
await check('six numbered entries replace footer; all three locales preserve original music names and complete licensing',async()=>{
 const titles={'zh-CN':['致谢','退出'],en:['Credit','Exit'],ja:['クレジット','終了']};
 for(const lang of Object.keys(titles)){
  await h.eval(`LAB.locale.set('${lang}')`);
  assert.deepEqual(await h.eval('[...document.querySelectorAll("#section-entries>*")].map(e=>e.textContent.trim().slice(0,2))'),['01','02','03','04','05','06']);
  assert.deepEqual(await h.eval('[...document.querySelectorAll("#menu-credits [data-section-copy$=Title],#menu-exit [data-section-copy$=Title]")].map(e=>e.textContent)'),titles[lang]);
  assert.equal(await h.eval('document.getElementById("menu-common-actions")'),null);await open();
  const content=await h.eval('({titles:[...document.querySelectorAll(".credits-track h2")].map(e=>e.textContent),authors:[...document.querySelectorAll(".credits-composer")].map(e=>e.textContent),attrs:[...document.querySelectorAll(".credits-attribution")].map(e=>e.textContent),links:[...document.querySelectorAll(".credits-links a")].map(e=>e.href),legal:document.querySelector(".credits-legal").innerText,converted:document.querySelectorAll(".credits-modification").length})');
  assert.deepEqual(content.titles,['Nenastny Iyun (Rainy June)','Neon Drive – Retro Synth Game Music','Speedier than Photons','Vaporware (Calm Piano 1)']);assert.deepEqual(content.authors,['Alexandr Zhelanov','Hitctrl','Joth','The Cynic Project']);assert.deepEqual(content.attrs,['HitCtrl Game Music','The Cynic Project / cynicmusic.com / pixelsphere.org']);
  assert.equal(content.links.length,11);assert.ok(content.links.includes('https://www.youtube.com/c/AlexandrZhelanovsMusic'));assert.ok(content.links.includes('https://opengameart.org/users/joth'));assert.ok(content.links.includes('https://creativecommons.org/licenses/by/4.0/'));assert.ok(content.links.includes('https://creativecommons.org/licenses/by/3.0/'));assert.ok(content.links.includes('https://creativecommons.org/publicdomain/zero/1.0/'));assert.equal(content.converted,2);
  assert.ok(content.legal.includes('MIT'));assert.ok(content.legal.includes({en:'does not imply endorsement','zh-CN':'不表示其创作者',ja:'推奨、後援'}[lang]));await close();assert.equal(await h.eval('document.activeElement.id'),'menu-credits');
 }
 assert.equal(await h.eval('document.getElementById("menu-exit").disabled'),kind!=='native');
});
await check('real automatic scrolling, pause, resume, restart, natural end and re-entry clean up',async()=>{
 await h.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});await open();const a=await pos();await sleep(1100);assert.ok(await pos()>a+20);
 await h.pointer('#credits-toggle');const b=await pos();await sleep(250);assert.equal(await pos(),b);
 await h.pointer('#credits-toggle');await sleep(500);assert.ok(await pos()>b+10);await h.pointer('#credits-restart');assert.ok(await pos()<20);
 await h.pointer('#credits-toggle');await h.eval('const v=document.getElementById("credits-viewport");v.scrollTop=v.scrollHeight-v.clientHeight-2');await h.pointer('#credits-toggle');await h.wait('document.getElementById("credits-dialog").dataset.scrolling==="false"');assert.ok(await h.eval('document.getElementById("credits-status").textContent.length>0'));
 await close();const end=await pos();await sleep(250);assert.equal(await pos(),end);await open();assert.ok(await pos()<20);await key('Escape','Escape',27);assert.equal(await h.eval('document.getElementById("credits-dialog").open'),false);assert.equal(await h.eval('document.activeElement.id'),'menu-credits');
});
await check('three-language Settings disclaimer preserves audio, practice and confirmation',async()=>{
 const titles={'zh-CN':'免责声明',en:'Disclaimer',ja:'免責事項'};
 for(const [language,title] of Object.entries(titles)){
  await h.eval(`LAB.locale.set('${language}')`);const state=await h.eval('LAB.application.capture().payload');const audio=await h.eval('AfterimageBGM.status()');
  await open();assert.equal(await h.eval('document.getElementById("credits-disclaimer")'),null);await close();
  await h.eval('AfterimagePreferences.open()');await h.wait('document.getElementById("settings-dialog").open');await h.pointer('#preferences-disclaimer');
  const notice=await h.eval('(()=>{const e=document.getElementById("disclaimer-body"),v=e;return {title:document.getElementById("disclaimer-title").textContent,paragraphs:e.querySelectorAll("p").length,text:e.textContent,focus:document.activeElement.id,scrolling:document.getElementById("credits-dialog").dataset.scrolling,top:e.getBoundingClientRect().top-v.getBoundingClientRect().top,height:v.clientHeight};})()');
  assert.equal(notice.title,title);assert.equal(notice.paragraphs,7);assert.ok(['disclaimer-body','disclaimer-dialog'].includes(notice.focus));assert.equal(notice.scrolling,'false');assert.ok(notice.top>=0&&notice.top<notice.height/3);assert.ok(notice.text.includes('MIT'));
  assert.ok(notice.text.includes({'zh-CN':'不排除或限制适用法律规定不得排除或限制的责任',en:'Nothing in this notice excludes or limits liability',ja:'適用法令により除外・制限できない責任'}[language]));
  const p=await pos();await sleep(350);assert.equal(await pos(),p);assert.equal(await h.eval('LAB.application.capture().payload'),state);
  const after=await h.eval('AfterimageBGM.status()');assert.equal(after.trackId,audio.trackId);assert.equal(after.generation,audio.generation);
  await h.shot('disclaimer-'+language);await key('Escape','Escape',27);assert.equal(await h.eval('document.getElementById("disclaimer-dialog").open'),false);assert.equal(await h.eval('document.activeElement.id'),'preferences-disclaimer');await h.pointer('#desktop-revert');
 }
});
await check('credits preserve menu audio generation and playback position in one window',async()=>{
 await h.eval('AfterimageBGM.play()');await h.wait('AfterimageBGM.status().state==="playing"');await h.eval('AfterimageBGM.seek(30)');const before=await h.eval('AfterimageBGM.status()');await open();await sleep(400);await close();const after=await h.eval('AfterimageBGM.status()');assert.equal(after.generation,before.generation);assert.equal(after.trackId,before.trackId);assert.ok(after.currentTime>=30);assert.equal(after.section,'menu-page');await h.oneWindow('credits overlay');
});
await check('reduced motion stays still, keyboard browse pauses, Space explicitly resumes',async()=>{
 await h.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await open();await sleep(200);assert.equal(await pos(),0);await key('ArrowDown','ArrowDown',40);await sleep(250);assert.ok(await pos()>0);assert.equal(await h.eval('document.getElementById("credits-dialog").dataset.scrolling'),'false');await key(' ','Space',32);const p=await pos();await sleep(600);assert.ok(await pos()>p+10);await key(' ','Space',32);await close();
});
await check('three themes and languages plus narrow layouts keep text and controls reachable',async()=>{
 for(const language of ['zh-CN','en','ja'])for(const theme of ['warm','graphite','black']){
  await h.eval(`LAB.locale.set('${language}');document.querySelector('[data-theme-choice="${theme}"]').click()`);await open();assert.match(await h.eval('getComputedStyle(document.getElementById("credits-dialog")).backgroundColor'),/^rgb\(/,'credits must have an opaque theme background');await h.shot(`credits-${language}-${theme}`);await close();
 }
 for(const [width,height] of [[1280,800],[960,640],[360,640]]){
  await h.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await open();
  const layout=await h.eval('(()=>{const v=document.getElementById("credits-viewport");return {width:innerWidth,height:innerHeight,overflow:v.scrollWidth-v.clientWidth,controls:[...document.querySelectorAll("#credits-dialog button")].map(e=>{const b=e.getBoundingClientRect();return {hit:e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)),left:b.left,right:b.right,height:b.height};})};})()');assert.ok(layout.overflow<=1);for(const c of layout.controls)assert.ok(c.hit&&c.left>=0&&c.right<=width+1&&c.height>=44);r.layouts.push(layout);
  await h.eval('document.querySelector(".credits-track").scrollIntoView({block:"center"})');await h.shot('credits-track-'+width);await h.eval('document.querySelector(".credits-legal").scrollIntoView({block:"center"})');await h.shot('credits-license-'+width);await close();await h.shot('menu-six-'+width);
 }
 await h.call('Emulation.clearDeviceMetricsOverride');
});
await check(kind==='native'?'06 uses existing unsaved native close protection and cancels safely':'standalone HTML keeps native-only 06 disabled',async()=>{
 if(kind==='native'){
  await h.onboarding();await h.eval('LAB.application.navigate("garden-page")');await h.pointer('#garden-text');await h.wait('LAB.shell.departure().dirty&&!LAB.shell.departure().busy');await h.eval('LAB.application.navigate("menu-page")');await h.wait('!LAB.shell.departure().busy&&!AfterimageNative.preferences.status().busy');h.manual=true;
  await h.pointer('#menu-exit');await h.wait('document.getElementById("afterimage-departure")?.open');await h.pointer('#departure-keep');await h.wait('!document.getElementById("afterimage-departure").open');await h.oneWindow('cancel 06 exit');assert.equal(await h.eval('LAB.application.status().page'),'menu-page');
 }else assert.equal(await h.eval('document.getElementById("menu-exit").disabled'),true);
});
assert.deepEqual(h.errors,[]);assert.deepEqual(h.dialogs.filter(d=>d.type!=='afterimage'),[]);r.nativeIPC=h.requests.filter(u=>u.startsWith('https://ipc.localhost/'));r.externalRequests=h.requests.filter(u=>/^https?:/.test(u)&&!u.startsWith('http://tauri.localhost/')&&!u.startsWith('https://tauri.localhost/')&&!u.startsWith('https://ipc.localhost/'));assert.deepEqual(r.externalRequests,[]);r.passed=true;
}catch(e){r.error=e.stack;process.exitCode=1;console.error(e.stack);try{await h.shot('credits-failure');r.failureState=await h.eval('({departure:LAB.shell.departure(),notice:document.getElementById("afterimage-native-close-status")?.textContent,preferences:AfterimagePreferences.status(),focus:document.activeElement.outerHTML})');}catch{}}
finally{r.errors=h.errors;r.targets=h.targets;r.cleanup=await h.finish(r.passed?'completed':'failed');fs.writeFileSync(path.join(OUT,kind+'-credits.json'),JSON.stringify(r,null,2));}})();
