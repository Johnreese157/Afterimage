'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,version,errors,requests}){
 const checks=[],sleep=ms=>new Promise(r=>setTimeout(r,ms)),action=a=>click('[data-action="'+a+'"]');
 await evaluate(`(()=>{window.lcdAudit={};const dispatch=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>{lcdAudit.last=dispatch(c,e);return lcdAudit.last;};})()`);
 const state=()=>evaluate('lcdAudit.last.state');
 async function until(fn){for(let i=0;i<120;i++){if(await fn())return;await sleep(100);}throw Error('LCD flow timeout');}
 async function prepare(gui=false){await action('reset');await click('[data-action="trace"][data-side="BOTH"]');await action('load');if(gui)await action('mode');for(const a of ['block','mount','clamp','cover','start'])await action(a);assert.equal((await state()).screen,'LAYOUT');}
 const line=()=>evaluate(`document.querySelector('[data-lcd-mark="section-line"]')?.getAttribute('d')`);
 await prepare();await until(async()=>(await state()).screen==='BEVEL');
 await evaluate('lcdAudit.screen=document.querySelector("#lcd .lcd-screen");lcdAudit.line=document.querySelector("[data-lcd-mark=section-line]")');
 const first=await line();await sleep(350);assert.notEqual(await line(),first);
 assert.equal(await evaluate('lcdAudit.screen===document.querySelector("#lcd .lcd-screen")&&lcdAudit.line===document.querySelector("[data-lcd-mark=section-line]")'),true);
 checks.push('AUT measurement to bevel; continuous scan preserves SVG and line nodes');
 await action('stop');const stopped=await evaluate('document.querySelector("#lcd").innerHTML');await sleep(250);assert.equal(await evaluate('document.querySelector("#lcd").innerHTML'),stopped);
 await action('start');await sleep(250);assert.notEqual(await evaluate('document.querySelector("#lcd").innerHTML'),stopped);await action('finish');assert.equal((await state()).screen,'LAYOUT');assert.equal((await state()).phase,'complete');
 checks.push('STOP freezes exact LCD; START resumes and completion returns layout');
 await prepare(true);await until(async()=>(await state()).phase==='awaiting');
 assert.equal((await state()).screen,'BEVEL');await action('finish');assert.equal((await state()).phase,'awaiting');
 const waiting=await line();await sleep(250);assert.equal(await line(),waiting);checks.push('GUI waits after measurement and cannot be skipped');
 await action('plus');await sleep(250);assert.notEqual(await line(),waiting);await action('minus');const frozen=await line();await sleep(200);assert.equal(await line(),frozen);
 await action('form');assert.ok(['THIN','THICK'].includes((await state()).simulation.stopId));assert.equal((await state()).simulation.rotation,0);
 checks.push('GUI plus rotates, second adjustment stops, SELECT jumps thin/thick');
 await action('screen');const settings=JSON.stringify((await state()).settings);for(const a of ['start','plus','down','form'])await action(a);
 assert.equal((await state()).screen,'LAYOUT');assert.equal((await state()).phase,'awaiting');assert.equal(JSON.stringify((await state()).settings),settings);
 assert.match(await evaluate('document.querySelector("#panel-mode-note").textContent'),/只接受 MENU（菜单） 返回截面/);await action('screen');assert.equal((await state()).screen,'BEVEL');
 checks.push('GUI layout reminder is read-only and MENU restores section');
 for(const width of [320,430,1000,1440,1920]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
  // At narrow widths the observation and device panes are mutually exclusive.
  // Inline animation controls leave the observation selected; reveal the LCD
  // before measuring its rendered geometry, just as a user opens the device.
  await evaluate('LAB.application.reveal(".original-keyboard");new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  assert.equal(await evaluate('document.querySelector("#lcd .lcd-screen").checkVisibility()'),true);
  const bounds=await evaluate(`(()=>{const svg=document.querySelector('#lcd .lcd-screen'),b=svg.getBoundingClientRect();return {ratio:b.width/b.height,overflow:document.documentElement.scrollWidth-innerWidth,invalid:/NaN|Infinity|undefined/.test(svg.innerHTML),texts:[...svg.querySelectorAll(':scope > g[data-lcd-field] > text,:scope > text')].map(t=>{const r=t.getBBox();return [r.x,r.y,r.x+r.width,r.y+r.height];})};})()`);
  assert.ok(Math.abs(bounds.ratio-640/360)<.01);assert.ok(bounds.overflow<=1);assert.equal(bounds.invalid,false);
  assert.ok(bounds.texts.every(([x,y,r,b])=>x>=0&&y>=0&&r<=640&&b<=360));
 }
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await evaluate('document.querySelector("#lcd").scrollIntoView({block:"center"})');
 const clip=await evaluate(`(()=>{const b=document.querySelector('#lcd').getBoundingClientRect();return {x:b.left+scrollX,y:b.top+scrollY,width:b.width,height:b.height,scale:1};})()`);
 const shot=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results/lcd-gui.png'),Buffer.from(shot.data,'base64'));
 checks.push('GUI LCD finite and proportionate at five viewport widths; text within viewBox');
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await action('plus');const reduced=await line();await sleep(350);assert.notEqual(await line(),reduced);assert.equal((await state()).progress,.2);
 await action('minus');await action('start');await action('screen');assert.equal((await state()).screen,'BEVEL');await action('finish');assert.equal((await state()).phase,'complete');assert.equal((await state()).screen,'LAYOUT');
 checks.push('reduced motion retains essential scan and GUI confirmation through completion');
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);checks.push('offline release has no runtime exceptions or remote requests');
 fs.writeFileSync(path.join(root,'test-results/lcd-flow-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version.product,passed:checks.length,total:8,checks,errors},null,2));
 console.log('PASS LCD browser',checks.length,'groups');
};
