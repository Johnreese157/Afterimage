const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const checks=[],action=a=>click('[data-action="'+a+'"]'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
 await evaluate(`window.sizeAudit={};const original=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>(sizeAudit.last=original(c,e));`);
 const state=()=>evaluate('JSON.parse(JSON.stringify(sizeAudit.last.state))');
 await action('screen');await action('down');await action('down');await action('form');assert.equal((await state()).screen,'SIZE_ADJUST');
 for(let i=0;i<16;i++){
  const info=await evaluate(`(()=>{const row=document.querySelector('#lcd [aria-selected="true"]'),texts=[...row.querySelectorAll('text')],b=row.querySelector('rect').getBBox();return {id:row.dataset.menuItem,expected:sizeAudit.last.state.sizeAdjustment.cursor,inside:texts.every(t=>{const r=t.getBBox();return r.x>=b.x&&r.x+r.width<=b.x+b.width+.1;}),font:texts.every(t=>getComputedStyle(t).fontFamily===getComputedStyle(document.querySelector('#lcd')).fontFamily)};})()`);
  assert.equal(info.id,info.expected);assert.ok(info.inside&&info.font);await action('down');
 }checks.push('all 16 maintenance rows scroll with aligned values and original font');
 await action('plus');assert.equal((await state()).sizeAdjustment.values.FINISH_PLA_BEVEL,.05);assert.equal((await state()).settings.siz,0);
 await action('size-cancel');assert.equal((await state()).sizeAdjustment.values.FINISH_PLA_BEVEL,0);assert.equal((await state()).screen,'MENU');
 await action('form');await action('plus');await action('form');await action('screen');await action('screen');assert.equal((await state()).screen,'LAYOUT');checks.push('edit cancel and SELECT save preserve independent SIZ');
 const before=await evaluate('LAB.session.export(sizeAudit.last)');
 await click('#size-study [data-demo-id="size-adjustment"]');await action('demo-pause');
 for(let i=1;i<8;i++)await action('demo-next');
 let s=await state();assert.equal(s.sizeMeasurements.length,2);assert.ok(Math.abs(s.sizeMeasurements[1].error)<.02);assert.match(await evaluate('document.querySelector("#size-comparison").textContent'),/run-2/);
 await action('demo-exit');await action('down');assert.equal((await state()).sizeAdjustment.values.FINISH_PLA_BEVEL,.05);assert.equal((await state()).runs.length,0);checks.push('full demonstration measures two trials and exits without changing original calibration');
 await select('topic-select','size');await click('[data-action="demo-start-practice"][data-demo-id="size-adjustment"]');
 for(let i=0;i<6;i++)await action('minus');await action('form');await action('screen');await action('screen');await action('new-blank');await action('block');await action('mount');await action('clamp');await action('cover');await action('start');await action('finish');
 await action('cover');await action('clamp');await action('mount');
 assert.equal(await evaluate('document.querySelector("[data-action=size-measure]").disabled'),false);
 await evaluate('document.querySelector("#size-measured").value=""');await action('size-measure');assert.equal((await state()).sizeMeasurements.length,1);assert.match(await evaluate('document.querySelector("#size-caliper").textContent'),/有效实测宽度/);
 await action('size-read');assert.ok(+await evaluate('document.querySelector("#size-measured").value')>0);await action('size-measure');
 s=await state();assert.equal(s.sizeMeasurements.length,2);assert.ok(Math.abs(s.sizeMeasurements[1].error)<.02);await action('demo-check');assert.equal(await evaluate('LAB.demos.find("size-adjustment").check(sizeAudit.last.state).every(x=>x.met)'),true);checks.push('take-over practice uses real controls, rejects blank measurement and records a corrected second trial');
 const restored=await evaluate(`(()=>{const text=LAB.session.export(sizeAudit.last),r=LAB.session.import(text);return {same:JSON.stringify(r.state)===JSON.stringify(sizeAudit.last.state),version:JSON.parse(text).replayVersion,rows:r.state.sizeMeasurements.length};})()`);assert.deepEqual(restored,{same:true,version:23,rows:2});checks.push('browser session round-trip retains correction and both frozen measurements');
 await evaluate('document.documentElement.style.scrollbarGutter="stable";LAB.application.reveal("#size-study");document.querySelector("#size-study").open=true;document.querySelector("#size-study").scrollIntoView({block:"start",behavior:"instant"});window.scrollBy(0,-document.querySelector("#demo-controls").getBoundingClientRect().bottom-12)');await sleep(100);
 const comparedClip=await evaluate(`(()=>{const r=document.querySelector('#size-study').getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1};})()`),comparedShot=await call('Page.captureScreenshot',{format:'png',clip:comparedClip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results/size-adjustment-comparison.png'),Buffer.from(comparedShot.data,'base64'));await evaluate('document.documentElement.style.removeProperty("scrollbar-gutter")');
 await action('demo-exit');await action('screen');await action('form');
 for(const width of [320,430,760,1440,1920]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await sleep(100);
  await evaluate('document.querySelector("#size-study").open=true');
  const m=await evaluate(`(()=>{const p=document.querySelector('#size-study'),b=p.getBoundingClientRect();return {overflow:document.documentElement.scrollWidth-innerWidth,inside:[...p.querySelectorAll('input,select,button,svg')].every(e=>{const r=e.getBoundingClientRect();return r.left>=b.left-.5&&r.right<=b.right+.5;}),finite:!(/NaN|Infinity|undefined/.test(document.querySelector('#size-outline').innerHTML))};})()`);assert.ok(m.overflow<=1&&m.inside&&m.finite,JSON.stringify({width,...m}));
 }
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await sleep(100);
 for(const [selector,name] of [['#lcd','size-adjustment-lcd.png'],['#size-study','size-adjustment-study.png']]){
  await evaluate(`LAB.application.reveal(${JSON.stringify(selector)});document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'start',behavior:'instant'})`);await sleep(50);
  const clip=await evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1};})()`),shot=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(shot.data,'base64'));
 }checks.push('maintenance LCD and measurement study fit five viewport widths without clipping');
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(x=>/^https?:/.test(x)),[]);checks.push('offline browser has no exceptions or network dependencies');
 fs.writeFileSync(path.join(root,'test-results/size-adjustment-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:7,checks,errors},null,2));checks.forEach(c=>console.log('PASS',c));
};
