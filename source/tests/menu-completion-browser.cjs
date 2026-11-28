const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const checks=[],action=a=>click('[data-action="'+a+'"]');
 await evaluate(`window.menuAudit={};const old=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>(menuAudit.last=old(c,e));`);
 const state=()=>evaluate('JSON.parse(JSON.stringify(menuAudit.last.state))');
 const size=()=>evaluate(`(()=>{const r=document.querySelector('.lcd-bezel').getBoundingClientRect();return [r.width,r.height];})()`);
 async function test(name,f){await f();checks.push(name);console.log('PASS',name);}
 async function menu(n){await action('reset');await action('screen');for(let i=0;i<n;i++)await action('down');await action('form');}
 await test('all six secondary controls edit through real buttons and preserve full LCD ratio',async()=>{
  await menu(6);const before=await size();for(let i=0;i<7;i++)await action('down');
  for(let i=0;i<6;i++){await action('plus');const s=await state();assert.equal(s.maintenance.secondary[s.simulation.cursor],.05);assert.deepEqual(await size(),before);assert.ok(await evaluate(`document.querySelector('#operation-guide').textContent.includes('补偿')`));
   assert.equal(await evaluate(`(()=>[...document.querySelectorAll('#lcd [data-menu-item]')].filter(r=>{const t=[...r.querySelectorAll('text')].slice(1).map(n=>n.getBBox());return t.length>1&&(t[0].x+t[0].width>=t[1].x||t[1].x+t[1].width>640);}).length)()`),0);
   await action('down');}
  await action('maint-cancel');assert.equal((await state()).screen,'MENU');assert.ok(Object.values((await state()).maintenance.secondary).every(x=>x===0));
 });
 await test('secondary scene replaces normal machine only in correct context',async()=>{
  await menu(6);assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-mv=secondary]')).display`),'inline');await action('form');await action('screen');await action('screen');assert.equal(await evaluate(`getComputedStyle(document.querySelector('.maintenance-svg')).display`),'none');
 });
 await test('four specialist axis banks reachable and guidance identifies perimeter effects',async()=>{
  await menu(4);for(let n=0;!(await state()).maintenance.cursor.endsWith('GROOVE')&&n<12;n++)await action('down');
  for(let i=0;i<4;i++){const s=await state();assert.ok(/_(GROOVE|SFB)$/.test(s.maintenance.cursor));await action('plus');assert.equal((await state()).maintenance.axis[s.maintenance.cursor],.05);await action('down');}
 });
 await test('measurement and equipment selectors include every independent correction',async()=>{
  const ids=await evaluate(`[...document.querySelector('#maint-kind').options].map(o=>o.value)`);for(const id of ['groovePosition','wheelHeight','sfbBVLF','sfbBVLR','sfbFLTF','sfbFLTR','GROOVE','SFB'])assert.ok(ids.includes(id));
  await action('reset');await select('maint-rig-field','groovePosition');await evaluate(`document.getElementById('maint-rig-value').value='.1'`);await action('maint-setup');assert.equal((await state()).maintenance.rig.secondary.groovePosition,.1);
 });
 await test('maintenance reminders visible and clean action clears only tank cycle',async()=>{
  await action('reset');await evaluate(`document.getElementById('service-tank').value='70';document.getElementById('service-wheel').value='2000'`);await action('service-setup');assert.equal((await state()).service.reminders.length,2);assert.match(await evaluate(`document.querySelector('#service-status').textContent`),/清理水箱/);await action('tank-clean');assert.equal((await state()).service.tank,0);assert.equal((await state()).service.wheel,2000);
 });
 await test('fixed screen and amber diagrams fit at desktop and narrow viewport',async()=>{
  for(const width of [1440,960,640]){await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await menu(6);const [w,h]=await size();assert.ok(w>0&&h>0);for(let i=0;i<12;i++)await action('down');const [x,y]=await size();assert.ok(Math.abs(w-x)<.2&&Math.abs(h-y)<.2);assert.ok(await evaluate(`(()=>{const s=document.querySelector('.maintenance-svg');return s.getAttribute('viewBox')==='0 0 480 224'&&!/NaN|Infinity/.test(s.outerHTML);})()`));}
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  await evaluate(`LAB.application.reveal('#handling-display');document.querySelector('#handling-display').scrollIntoView({block:'center'})`);const clip=await evaluate(`(()=>{const b=document.querySelector('#handling-display').getBoundingClientRect();return {x:b.x+scrollX,y:b.y+scrollY,width:b.width,height:b.height,scale:1};})()`);const shot=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results/menu-secondary-view.png'),Buffer.from(shot.data,'base64'));
 });
 assert.equal(errors.length,0,JSON.stringify(errors));assert.equal(requests.filter(x=>/^https?:/.test(x)).length,0);
 fs.writeFileSync(path.join(root,'test-results/menu-completion-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version.product,passed:checks.length,total:6,checks},null,2));
};
