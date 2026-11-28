// Release acceptance follows visible destinations; no auto-reveal or device dispatch.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async args=>{
 const h=require('./workspace-layout-helpers.cjs')(args),{evaluate,pointer}=h;
 const station=key=>pointer('.workspace-stations [data-value="'+key+'"]');
 const device=key=>pointer('[data-action="'+key+'"]');
 async function wait(expression){for(let i=0;i<100;i++){if(await evaluate(expression))return;await h.sleep(40);}throw Error('Not reached: '+expression);}
 async function check(name,fn){await fn();h.checks.push(name);console.log('PASS',name);}
 async function panel(key){
  await h.close();
  if(['teach','library','coach','context'].includes(key)){
   if(await evaluate('innerWidth<1180'))await pointer('[data-workspace-action="mobile-pane"][data-value="reference"]');
   const page=key==='library'?'manual':'guide';
   await pointer('[data-workspace-action="page"][data-value="'+page+'"]');
   if(page==='guide')await pointer('[data-workspace-action="guide-section"][data-value="'+(key==='context'?'context':'coach')+'"]');
   assert.equal(await evaluate('document.querySelector(".workspace-shell").dataset.leftPage'),page);
   assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false);
   const id=key==='library'?'learning-panel':key==='context'?'operation-guide':'practice-coach';
   assert.equal(await evaluate('document.getElementById('+JSON.stringify(id)+').checkVisibility()'),true);return;
  }
  if(key==='tools')await pointer('#workspace-tools-link');
  else if(key==='order')await pointer('.workspace-menus [data-value="order"]');
  else if(key==='motion'){
   if(await evaluate('innerWidth<1180'))await pointer('[data-workspace-action="mobile-pane"][data-value="reference"]');
   await pointer('[data-workspace-action="page"][data-value="observation"]');
   assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false);
   assert.equal(await evaluate('document.querySelector(".workspace-observation-foot #speed-select").checkVisibility()'),true);
   return;
  }
  else {await pointer('#workspace-tools-link');await pointer('#workspace-layer [data-workspace-action="open"][data-value="'+key+'"]');}
  assert.equal(await evaluate('document.getElementById("workspace-layer").dataset.panel'),key);
  assert.equal(await evaluate('document.querySelector("#workspace-layer [data-panel='+key+']").checkVisibility()'),true);
 }
 await h.viewport(1366,768);
 await evaluate(`window.journeyState=null;const journeyDispatch=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>{const n=journeyDispatch(c,e);journeyState=n.state;return n;}`);
 for(const lang of ['zh-CN','en','ja'])await check(lang+': visible task stations complete both eyes, with help, STOP/resume and frozen inspection',async()=>{
  await evaluate('LAB.locale.set('+JSON.stringify(lang)+')');await h.settle();
  await panel('order');await device('reset');
  if(await evaluate('document.getElementById("shell-dialog").open'))await pointer('#shell-discard');
  await wait('journeyState?.phase==="idle"');await h.close();
  await panel('coach');assert.ok(await evaluate('document.getElementById("practice-coach").innerText.length>60'));await h.close();
  await station('trace');await device('trace-install');await device('trace-finish');
  await pointer('[data-action="trace"][data-side="BOTH"]');await device('trace-finish');
  assert.equal(await evaluate('journeyState.pendingTrace.eyes.length'),2);
  await station('edge');await device('load');assert.equal(await evaluate('journeyState.loaded'),true);
  for(const eye of ['R','L']){
   if(eye==='L'){
    await station('edge');await device('cover');await device('clamp');await device('mount');await device('eye');
    // The two authored frame outlines are not exact mirror images. Select the
    // current eye as the trace basis through the real parameter page and reload;
    // phase completion alone must not be mistaken for a correct lens result.
    await device('screen');await device('screen');
    assert.equal(await evaluate('journeyState.screen'),'PARAM');
    for(let i=0;i<24&&await evaluate('journeyState.paramCursor')!=='MIRROR';i++)await device('down');
    assert.equal(await evaluate('journeyState.paramCursor'),'MIRROR');
    await device('plus');assert.equal(await evaluate('journeyState.parameters.mirrorEye'),'L');
    await device('screen');await device('load');
    assert.equal(await evaluate('journeyState.trace.mirrorEye'),'L');
   }
   assert.equal(await evaluate('journeyState.eye'),eye);
   await station('block');await device('block');assert.ok(await evaluate('!!journeyState.block'));
   await station('edge');for(const action of ['mount','clamp','cover','start'])await device(action);
   assert.equal(await evaluate('journeyState.phase'),'running');
   await pointer('.workspace-status [data-workspace-action="stop"]');assert.equal(await evaluate('journeyState.phase'),'stopped');
   await device('start');assert.equal(await evaluate('journeyState.phase'),'running');
   await panel('motion');await device('finish');assert.equal(await evaluate('journeyState.phase'),'complete');await h.close();
   if(eye==='L'){
    await wait('document.getElementById("player-settlement").open&&!LAB.shell.playerStatus().saving&&!LAB.shell.playerStatus().dirty');
    const finished=await evaluate('LAB.application.capture().payload');
    assert.equal(await evaluate('LAB.shell.playerStatus().progress.current.status'),'completed');
    assert.equal(await evaluate('LAB.shell.playerStatus().progress.current.result.eyes.length'),2);
    await pointer('#player-settlement [data-player-action="close-settlement"]');
    await wait('!document.getElementById("player-settlement").open&&LAB.shell.playerStatus().progress.current.seen&&!LAB.shell.playerStatus().saving&&!LAB.shell.playerStatus().dirty');
    assert.equal(await evaluate('LAB.application.capture().payload'),finished,'Closing the automatic result preserves the completed device evidence');
   }else assert.equal(await evaluate('document.getElementById("player-settlement").open'),false,'A single eye must not settle a paired work order');
   await station('inspect');assert.equal(await evaluate('document.querySelector(".result-section").checkVisibility()'),true);
   assert.ok(await evaluate('!!journeyState.completed['+JSON.stringify(eye)+']'));
   const result=await evaluate('journeyState.completed['+JSON.stringify(eye)+'].result');
   assert.equal(result.positioned,true,eye+' positioning');
   assert.equal(result.outlineMatches,true,eye+' target outline');
   assert.equal(result.knownChecksPassed,true,eye+' modeled checks');
   assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),true);
  }
  const frozen=await evaluate('JSON.stringify(journeyState.completed)');
  await panel('review');assert.ok(await evaluate('document.getElementById("review-content").innerText.length>100'));await h.close();
  assert.equal(await evaluate('JSON.stringify(journeyState.completed)'),frozen);
  const roundtrip=await evaluate('(()=>{const p=LAB.application.capture().payload,c=LAB.session.import(p);return {eyes:Object.keys(c.state.completed).filter(e=>c.state.completed[e]),count:c.state.runs.length}})()');
  assert.deepEqual(roundtrip.eyes.sort(),['L','R']);assert.equal(roundtrip.count,2);
  await h.shot('release-journey-'+lang+'.png');
 });
 await check('Every auxiliary destination uses its declared reader or overlay without reflow or device events',async()=>{
  await station('edge');const before=await h.capture(),lcd=await h.box('.lcd-bezel');
  for(const key of ['order','tools','teach','section','assessment','review','history','polishing','maintenance','daily','faults','bevel','size','traceError','calibration','coach','library','context','motion']){
   await panel(key);assert.deepEqual(await h.box('.lcd-bezel'),lcd,key+' reflows machine');await h.close();assert.equal(await h.capture(),before,key+' mutates session');
  }
 });
 await check('Configured release identity, single controller and offline error-free runtime',async()=>{
  const identity=JSON.parse(fs.readFileSync(path.join(args.root,'project.json'),'utf8'));
  assert.deepEqual(await evaluate('LAB.identity'),identity,'Offline release identity must match the declared project version and compatibility contract');
  assert.equal(await evaluate('document.querySelectorAll("#lcd").length'),1);
  assert.equal(await evaluate('document.querySelectorAll("#workspace-layer").length'),1);
 });
 h.report('release-journey',{scope:'Windows Edge file://; trusted pointer controls; real navigation; public animation skip; both eyes in all three languages. Not a learner efficacy study.'});
};
