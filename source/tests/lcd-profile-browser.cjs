'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,version,errors,requests}){
 const checks=[],action=a=>click('[data-action="'+a+'"]'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
 await evaluate(`(()=>{window.profileAudit={};const dispatch=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>{profileAudit.last=dispatch(c,e);return profileAudit.last;};})()`);
 for(const a of ['trace','load','mode','block','mount','clamp','cover','start'])await action(a);
 await action('finish');assert.equal(await evaluate('profileAudit.last.state.phase'),'awaiting');
 const read=()=>evaluate(`(()=>{const p=document.querySelector('[data-lcd-part="profile"] > svg');return {scale:+p.dataset.sectionScale,center:+p.dataset.sectionCenter,slope:+p.dataset.sectionSlope,ruler:p.querySelector('[data-section-ruler]').innerHTML,material:[...p.querySelectorAll('[data-section-material]')].map(e=>e.getAttribute('d')).join(' '),tip:+p.querySelector('[data-tip-x]')?.dataset.tipX,note:document.querySelector('#lcd-model-note').textContent,html:p.innerHTML};})()`);
 async function cursor(id){assert.equal(await evaluate(`(()=>{for(let i=0;i<12;i++){if(profileAudit.last.state.simulation.cursor===${JSON.stringify(id)})return true;document.querySelector('[data-action="down"]').click();}return false;})()`),true);}
 async function repeat(a,n){await evaluate(`(()=>{for(let i=0;i<${n};i++)document.querySelector('[data-action="${a}"]').click();})()`);}
 async function shot(name){await evaluate('document.querySelector("#lcd").scrollIntoView({block:"center",behavior:"instant"})');const clip=await evaluate(`(()=>{const r=document.querySelector('#lcd').getBoundingClientRect();return {x:r.left+scrollX,y:r.top+scrollY,width:r.width,height:r.height,scale:1};})()`);const image=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(image.data,'base64'));}
 const thin=await read();await shot('lcd-profile-thin.png');await action('form');const thick=await read();
 assert.notEqual(thin.material,thick.material);assert.equal(thin.ruler,thick.ruler);assert.equal(thin.scale,thick.scale);assert.equal(thin.center,thick.center);assert.notEqual(thin.note,thick.note);assert.ok(Math.abs(thin.slope)>.01);
 await shot('lcd-profile-thick.png');checks.push('actual SELECT reveals thin/thick sections on identical ruler and gives current thickness');
 await cursor('PNT');const before=await read();await repeat('plus',6);const pnt=await read();
 assert.ok(Math.abs(pnt.tip-before.tip-.6*before.scale)<1e-7);assert.equal(pnt.ruler,before.ruler);assert.notEqual(pnt.material,before.material);assert.match(pnt.note,/距前表面/);
 await shot('lcd-profile-pnt.png');await repeat('minus',6);checks.push('six actual PNT keypresses move tip exactly three ruler divisions');
 await cursor('CRV');await action('plus');const curveBefore=await read();await action('minus');const curveAfter=await read();
 assert.notEqual(curveAfter.material,curveBefore.material);assert.equal(curveAfter.ruler,curveBefore.ruler);assert.equal(curveAfter.scale,curveBefore.scale);checks.push('B CRV edits change physical section without moving comparison ruler');
 for(const width of [320,430,1000,1440,1920]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
  const b=await evaluate(`(()=>{const p=document.querySelector('[data-lcd-part="profile"] > svg'),r=p.getBoundingClientRect();return {overflow:document.documentElement.scrollWidth-innerWidth,ratio:r.width/r.height,bad:/NaN|undefined|Infinity/.test(p.innerHTML),bounds:[...p.querySelectorAll('path')].map(e=>{const r=e.getBBox();return [r.x,r.y,r.x+r.width,r.y+r.height];})};})()`);
  assert.ok(b.overflow<=1);assert.equal(b.bad,false);assert.ok(b.bounds.every(([x,y,r,b])=>x>=0&&y>=0&&r<=190&&b<=100));
 }
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await cursor('NONE');const scanBefore=await read();await action('plus');await sleep(400);await action('minus');const scanAfter=await read();assert.notEqual(scanAfter.material,scanBefore.material);assert.equal(scanAfter.ruler,scanBefore.ruler);
 checks.push('five viewport widths retain finite unclipped sections; reduced-motion scan retains common ruler');
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);checks.push('offline release without runtime exceptions or remote resources');
 fs.writeFileSync(path.join(root,'test-results/lcd-profile-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version.product,passed:checks.length,total:5,checks,errors},null,2));
 console.log('PASS LCD profile browser',checks.length,'groups');
};
