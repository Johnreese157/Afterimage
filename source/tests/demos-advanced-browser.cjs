'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const checks=[],sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const action=a=>click('[data-action="'+a+'"]'),state=()=>evaluate('advancedAudit.last.state');
 await evaluate(`(()=>{window.advancedAudit={};const dispatch=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>{advancedAudit.previous=c;advancedAudit.last=dispatch(c,e);return advancedAudit.last;};})()`);
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await click('[data-action="trace"][data-side="BOTH"]');await action('load');
 await evaluate('advancedAudit.original=advancedAudit.last');
 const defs=await evaluate('LAB.demos.definitions.slice(2,11).map(d=>({id:d.id,topic:d.topics[0],steps:d.steps.length}))');
 async function begin(id,practice=false){const d=defs.find(d=>d.id===id);await select('topic-select',d.topic);await click('[data-action="demo-start'+(practice?'-practice':'')+'"][data-demo-id="'+id+'"]');if(!practice)await action('demo-pause');}
 async function deviceCursor(id){
  const result=await evaluate(`(()=>{for(let i=0;i<25;i++){const s=advancedAudit.last.state,c=['BEVEL','GROOVE'].includes(s.screen)?s.simulation.cursor:s.cursor;if(c===${JSON.stringify(id)})return true;document.querySelector('[data-action="down"]').click();}return false;})()`);assert.ok(result,'cursor '+id);
 }
 async function adjust(actionName,count){await evaluate(`(()=>{for(let i=0;i<${count};i++)document.querySelector('[data-action="${actionName}"]').click();})()`);}
 async function hold(actionName,ms){
  await evaluate(`(()=>{const e=document.querySelector('[data-action="${actionName}"]');e.scrollIntoView({block:'center'});e.focus({preventScroll:true});})()`);
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await sleep(ms+180);
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
 }
 async function checkPractice(id){await action('demo-check');const text=await evaluate('document.querySelector("#demo-check-result").textContent');assert.ok(!text.includes('○'),id+': '+text);checks.push('practice via actual controls: '+id);await action('demo-exit');}
 async function geometryCheck(label){
  const result=await evaluate(`(()=>{const bar=document.querySelector('#demo-controls'),r=bar.getBoundingClientRect();return {overflow:document.documentElement.scrollWidth-innerWidth,bar:r.height,height:innerHeight,buttons:[...bar.querySelectorAll('button')].map(e=>{const b=e.getBoundingClientRect();return [b.left,b.right];}),width:innerWidth,invalid:[...document.querySelectorAll('#lcd svg [d],#lcd svg [transform],#lab-stage svg [d],#lab-stage svg [transform]')].some(e=>/NaN|Infinity|undefined/.test((e.getAttribute('d')||'')+(e.getAttribute('transform')||''))),highlight:!!document.querySelector('.demo-highlight'),description:document.querySelector('#demo-description').textContent};})()`);
  assert.ok(result.overflow<=1,label+' page overflow');assert.ok(result.bar<=result.height*.46,label+' toolbar height');assert.ok(result.buttons.every(([l,r])=>l>=-.5&&r<=result.width+.5),label+' toolbar buttons');assert.equal(result.invalid,false,label+' SVG');assert.ok(result.highlight,label+' highlight target');assert.ok(!result.description.includes('已停止示范'),label+' stopped unexpectedly');
 }
 // Every step renders in the real offline release and exits to the original immutable controller.
 for(const d of defs){
  await begin(d.id);
  for(let i=0;i<d.steps;i++){if(i)await action('demo-next');await geometryCheck(d.id+' step '+i);}
  assert.match(await evaluate('document.querySelector("#demo-progress").textContent'),/已完成/);
  assert.equal(await evaluate(`LAB.demoPlayer.check({definition:LAB.demos.find(${JSON.stringify(d.id)}),controller:advancedAudit.last}).every(x=>x.met)`),true);
  await action('demo-exit');await action('down');assert.equal(await evaluate('advancedAudit.previous===advancedAudit.original'),true,d.id+' original restored');
  await evaluate('advancedAudit.original=advancedAudit.last');checks.push('all steps and original restoration: '+d.id);
 }
 // Pausing an in-flight demonstration freezes both the script and the machine's RAF clock.
 await begin('gui-confirm');await action('demo-next');const frozen=await evaluate('JSON.stringify(advancedAudit.last)');await sleep(2900);
 assert.equal(await evaluate('JSON.stringify(advancedAudit.last)'),frozen);assert.equal((await state()).phase,'running');await action('demo-exit');checks.push('paused running demo freezes machine time and script time');
 // Compact layouts, all new scenarios, collapsed notes, long text, all step targets.
 for(const width of [320,1000]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
  for(const d of defs){await begin(d.id);await action('toggle-learning');for(let i=0;i<d.steps;i++){if(i)await action('demo-next');await geometryCheck(d.id+' width '+width+' step '+i);}await action('demo-exit');}
  checks.push('all nine demos, every step, folded notes at '+width+'px');
 }
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await begin('height-reference',true);await deviceCursor('HEIGHT');await action('form');await action('form');await adjust('minus',80);assert.equal((await state()).settings.height.R,22);await checkPractice('height-reference');
 await begin('blocking-centers',true);await select('block-mode','PAS');await action('block');assert.equal((await state()).block.mode,'PAS');await checkPractice('blocking-centers');
 await begin('blank-coverage',true);await deviceCursor('PD');await adjust('minus',52);assert.equal((await state()).settings.monoPD.R,27);await checkPractice('blank-coverage');
 await begin('gui-confirm',true);await action('form');await action('form');await deviceCursor('PNT');await action('plus');await action('minus');
 await deviceCursor('NONE');await action('plus');
 let angle=(await state()).simulation.angle,travel=0;
 for(let n=0;travel<361&&n<200;n++){await sleep(200);const next=(await state()).simulation.angle;travel+=(next-angle+360)%360;angle=next;}
 assert.ok(travel>=360,'Actual RAF-driven full-circle inspection completed');await action('plus');
 await action('start');await action('finish');await checkPractice('gui-confirm');
 await begin('groove-walls',true);await deviceCursor('WID');await adjust('minus',4);await action('start');await action('finish');await checkPractice('groove-walls');
 await begin('size-retouch',true);await deviceCursor('SIZ');await adjust('minus',8);assert.equal((await state()).settings.siz,-.2);await action('retouch');await action('finish');await checkPractice('size-retouch');
 await begin('memory-display',true);await deviceCursor('MEM');await action('start');await hold('screen',5000);assert.equal((await state()).initialDisplay.pdForm,'BIN');await action('power-cycle');await checkPractice('memory-display');
 await begin('lens-soft',true);await action('material');await hold('material',1000);assert.equal((await state()).settings.material,'GLS');await checkPractice('lens-soft');
 await begin('cover-safety',true);await action('cover');await action('block');await action('mount');await action('clamp');await action('cover');await action('start');await action('stop');await action('cover');await action('cover');await checkPractice('cover-safety');
 // Current screenshots for manual visual review: dense groove description and small viewport.
 await begin('groove-walls');for(let i=0;i<6;i++)await action('demo-next');
 for(const [width,name] of [[1440,'advanced-groove-desktop.png'],[430,'advanced-groove-mobile.png']]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await evaluate('document.querySelector("#lcd").scrollIntoView({block:"center"})');
  const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(shot.data,'base64'));
 }
 await action('demo-exit');
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);checks.push('no runtime exceptions or remote requests');
 fs.writeFileSync(path.join(root,'test-results/demos-advanced-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version.product,passed:checks.length,total:checks.length,checks,errors},null,2));
 console.log('PASS advanced browser',checks.length,'groups');
};
