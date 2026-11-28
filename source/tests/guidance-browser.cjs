const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const checks=[],action=a=>click('[data-action="'+a+'"]');
 const keyGuide=await require('./key-guide-browser.cjs')({root,call,evaluate,click});
 await evaluate('window.guideAudit={};const original=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>(guideAudit.last=original(c,e));');
 const state=()=>evaluate('JSON.stringify(guideAudit.last.state)'),topic=()=>evaluate('document.querySelector("#topic-select").value');
 async function check(name,fn){await fn();checks.push(name);console.log('PASS',name);}
 const follow=async()=>{if(await evaluate('innerWidth<1180'))await click('[data-workspace-action="mobile-pane"][data-value="reference"]');await click('.workspace-reader-tabs [data-workspace-action="page"][data-value="guide"]');};
 async function menu(index){await action('reset');await follow();await action('screen');for(let i=0;i<index;i++)await action('down');}
 await check('real buttons select correct FRAME MODE FC and SFB lessons',async()=>{
  await follow();
  for(const [a,id] of [['frame','materials'],['mode','processModes'],['fc','frameChanging'],['sfb','sfb']]){await action(a);assert.equal(await topic(),id);}
 });
 await check('both calibrations expose nearby guidance and explicit keyboard-focusable measurement navigation',async()=>{
  for(const [index,id,panel] of [[2,'sizeAdjustment','size-study'],[3,'bevelAdjustment','bevel-study']]){
   await menu(index);await action('form');assert.equal(await topic(),id);
   const before=await state();await action('panel-help');await action('form');assert.equal(await state(),before);assert.match(await evaluate('document.querySelector("#key-help").textContent'),/保留返回/);await action('panel-help');
   await action('study-jump');assert.equal(await evaluate('document.activeElement.parentElement.id'),panel);assert.equal(await state(),before);
   assert.equal(await evaluate('document.querySelector("#'+panel+'").open'),true);
  }
 });
 await check('all parameter meanings remain visible in independent practice without target or coverage answers',async()=>{
  await select('practice-mode','independent');await action('screen');await action('screen');
  for(let i=0;i<24;i++){
   const text=await evaluate('document.querySelector("#help-context").textContent');assert.match(text,/当前机器参数/);assert.doesNotMatch(text,/毛坯直径|当前几何满足|只影响本参数定义/);
   assert.ok((await evaluate('document.querySelector("#operation-guide p").textContent')).length>50);await action('down');
  }
  await select('practice-mode','guided');
 });
 await check('maintenance menus explain purposes before SELECT and enter their dedicated pages',async()=>{
  for(const [index,word] of [[1,'砂轮'],[4,'轴位'],[5,'定位']]){await menu(index);const text=await evaluate('document.querySelector("#operation-guide").textContent');assert.ok(text.includes(word)&&text.includes('选择'));await action('form');assert.equal(JSON.parse(await state()).screen,({1:'DRESSING',4:'AXIS_ADJUST',5:'PD_ADJUST'})[index]);}
 });
 await check('Rough short comparison is reversible and never changes machine settings or records',async()=>{
  const before=await state();await action('rough-compare');assert.match(await evaluate('document.querySelector("#rough-comparison").textContent'),/0.70/);await action('rough-compare');assert.match(await evaluate('document.querySelector("#rough-comparison").textContent'),/0.50/);assert.equal(await state(),before);
 });
 await check('all 51 topics including new step lists are selectable with valid sources and links',async()=>{
  const ids=await evaluate('LAB.data.topics.map(t=>t.id)');assert.equal(ids.length,51);
  for(const id of ids){await select('topic-select',id);assert.equal(await topic(),id);assert.doesNotMatch(await evaluate('document.querySelector("#help-content").textContent'),/undefined|NaN/);}
  await select('topic-select','bevelAdjustment');assert.equal(await evaluate('document.querySelectorAll("#help-content .operation-steps li").length'),5);
 });
 await check('guidance fits five viewport widths and three themes while LCD keeps its logical size',async()=>{
  await menu(3);await action('form');await follow();
  for(const theme of ['warm','graphite','black'])for(const width of [320,430,760,1440,1920]){
   await click('[data-theme-choice="'+theme+'"]');await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
   await evaluate('LAB.application.reveal("#operation-guide")');
   const m=await evaluate(`(()=>{const g=document.querySelector('#operation-guide'),r=g.getBoundingClientRect();return {visible:g.checkVisibility(),modal:!!g.closest('dialog'),overflow:document.documentElement.scrollWidth-innerWidth,inside:[...g.querySelectorAll('button')].every(e=>{const b=e.getBoundingClientRect();return b.left>=r.left-.5&&b.right<=r.right+.5;}),viewBox:document.querySelector('#lcd svg').getAttribute('viewBox')};})()`);
   assert.ok(m.visible&&!m.modal&&m.overflow<=1&&m.inside,JSON.stringify({theme,width,...m}));assert.equal(m.viewBox,'0 0 640 360');
  }
  await click('[data-theme-choice="warm"]');await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  await evaluate('document.querySelector("#operation-guide").scrollIntoView({block:"center",behavior:"instant"})');
  const image=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,'test-results/guidance-desktop.png'),Buffer.from(image.data,'base64'));
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:1000,deviceScaleFactor:1,mobile:false});await evaluate('document.querySelector("#operation-guide").scrollIntoView({block:"center",behavior:"instant"})');
  const narrow=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,'test-results/guidance-mobile.png'),Buffer.from(narrow.data,'base64'));
 });
 await check('new topic launches existing demo and exits with original practice and guide restored offline',async()=>{
  const before=await state();await select('topic-select','bevelAdjustment');await click('#help-content [data-demo-id="bevel-adjustment"][data-action="demo-start"]');await action('demo-pause');await action('demo-exit');
  await action('down');assert.equal(JSON.parse(await state()).screen,JSON.parse(before).screen);assert.equal(JSON.parse(await state()).bevelAdjustment.value,JSON.parse(before).bevelAdjustment.value);
  assert.equal(await topic(),'bevelAdjustment','A demonstration returns to the reader topic and later machine actions do not steal it');
  assert.match(await evaluate('document.querySelector("#operation-guide").textContent'),/尖边校正/);assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(x=>/^https?:/.test(x)),[]);
 });
 await check('confirmed wheel selection updates all teaching surfaces and support information stays read-only',async()=>{
  await evaluate('LAB.application.navigate("new-page")');await click('[data-shell="new-start"]');
  await evaluate('new Promise((resolve,reject)=>{const until=performance.now()+8000;const poll=()=>{if(LAB.application.status().page==="main"&&!LAB.shell.departure().busy)return resolve();if(performance.now()>until)return reject(Error("New practice did not finish"));setTimeout(poll,25);};poll();})');
  assert.equal(await evaluate('LAB.session.import(LAB.application.capture().payload).state.deviceType'),'PLB-2R');
  await menu(1);await action('form');
  for(const [wheel,tool,meaning] of [['GLASS','WA80K',/稍加压力/],['FINISH','WA320K',/稍加压力/],['SFB','WA320K',/轻触倒角刃，不可用力压/],['POLISH','WA4000',/轻触，避免划伤工作面/]]){
   await select('dress-wheel',wheel);await select('dress-tool',tool);await action('dress-select');
   assert.equal(JSON.parse(await state()).maintenance.dressing.wheel,wheel);
   for(const id of ['maintenance-instructions','operation-guide'])assert.match(await evaluate('document.getElementById('+JSON.stringify(id)+').textContent'),meaning);
   assert.equal(await evaluate('document.querySelector("[data-action=dress-contact]").textContent'),'端面接触砂轮');
  }
  const before=await state();await action('support');
  const support=await evaluate('document.querySelector("#support-content").textContent');
  assert.match(support,/描形器校准.*□45/);assert.match(support,/试验台.*组合试验/);assert.doesNotMatch(support,/不模拟校准菜单/);assert.equal(await state(),before);
  await click('#support-dialog .dialog-close');
  await call('Emulation.setDeviceMetricsOverride',{width:430,height:1000,deviceScaleFactor:1,mobile:false});
  await evaluate('document.querySelector("#maintenance-instructions").scrollIntoView({block:"center",behavior:"instant"})');
  assert.ok(await evaluate('document.documentElement.scrollWidth-innerWidth<=1'));
  const screenshot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,'test-results/teaching-dressing-430.png'),Buffer.from(screenshot.data,'base64'));
  assert.deepEqual(errors,[]);
 });
 fs.writeFileSync(path.join(root,'test-results/guidance-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:9,checks,keyGuide,errors},null,2));
};
