const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const closeWorkspace=require('./workspace-layout-helpers.cjs')({call,evaluate}).close;
 const checks=[],sleep=ms=>new Promise(r=>setTimeout(r,ms)),action=a=>click('[data-action="'+a+'"]'),trace=async side=>{await prepare(side);return click('[data-action="trace"][data-side="'+side+'"]');};
 await evaluate(`document.documentElement.style.scrollbarGutter='stable';window.traceAudit={};const original=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>(traceAudit.last=original(c,e));`);
 const state=()=>evaluate('JSON.parse(JSON.stringify(traceAudit.last.state))');
 async function prepare(side='R') {const current=await state();if(!current.traceRig||current.traceRig.status==='empty'){const src=await evaluate('document.getElementById("trace-source").value');await select('tracing-eye',src==='DUMMY'?(side==='L'?'R':'L'):side==='L'?'L':'R');await action('trace-install');if((await state()).traceRig?.status==='installing')await action('trace-finish');}}
 async function remove(){if((await state()).traceRig&&(await state()).traceRig.status!=='empty'){await action('trace-remove');await action('trace-finish');}}
 async function size(){
  const read=selector=>evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)}),b=e.getBoundingClientRect();return [b.width,b.height];})()`);
  if(await evaluate('innerWidth>=1180'))return evaluate(`['.workspace-observation','.workspace-operation'].map(q=>{const b=document.querySelector(q).getBoundingClientRect();return [b.width,b.height];})`);
  // Narrow layouts deliberately expose one pane at a time. Measure both in
  // their real visible destinations; a hidden [0,0] box proves no geometry.
  const original=await evaluate('document.getElementById("main").dataset.mobilePane'),sizes=[];
  for(const [pane,selector] of [['reference','.workspace-observation'],['operation','.workspace-operation']]){
   await click('[data-workspace-action="mobile-pane"][data-value="'+pane+'"]');
   const dimensions=await read(selector);assert.ok(dimensions.every(n=>n>0),'Visible pane has measurable dimensions: '+pane);sizes.push(dimensions);
  }
  await click('[data-workspace-action="mobile-pane"][data-value="'+original+'"]');
  assert.equal(await evaluate('document.getElementById("main").dataset.mobilePane'),original,'Measurement restores the selected pane');
  return sizes;
 }
 const same=(a,b,narrow=false)=>a.flat().forEach((v,i)=>{if(!narrow||i%2===0)assert.ok(Math.abs(v-b.flat()[i])<.5,JSON.stringify({a,b}));});
 async function check(name,fn){await fn();checks.push(name);console.log('PASS',name);}
 async function centeredStage(){
  await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  const layout=await evaluate(`(()=>{const scene=document.querySelector('.tracing-scene'),caption=scene.querySelector('[data-tv=stage]'),track=scene.querySelector('[data-tv=progress-track]'),c=caption.getBBox(),p=track.getBBox();return {text:caption.textContent,visible:!!caption.getClientRects().length&&!scene.hidden,captionCenter:c.x+c.width/2,trackCenter:p.x+p.width/2,left:c.x,right:c.x+c.width};})()`);
  assert.equal(layout.visible,true,'Measure the visible tracing caption');assert.ok(layout.text);
  assert.ok(Math.abs(layout.captionCenter-layout.trackCenter)<.6,'Caption remains centered beneath its progress track: '+JSON.stringify(layout));
  assert.ok(layout.left>=7.5&&layout.right<=354.5,'Translated caption stays in the main tracing pane: '+JSON.stringify(layout));
 }
 async function shot(selector,name){await evaluate(`LAB.application.reveal(${JSON.stringify(selector)});document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center'})`);await sleep(80);const clip=await evaluate(`(()=>{const b=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:b.x+scrollX,y:b.y+scrollY,width:b.width,height:b.height,scale:1};})()`);const image=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(image.data,'base64'));}
 await check('source preview and manual view selection are readonly and retain both complete frame sizes',async()=>{
  await action('reset');const before=JSON.stringify(await state()),dims=await size();await select('trace-source','FRAME');assert.equal(await evaluate('document.querySelector(".tracing-scene").hidden'),false);assert.match(await evaluate('document.querySelector("[data-tv=stage]").textContent'),/尚未开始/);same(dims,await size());await action('view-machine');same(dims,await size());await action('view-tracer');assert.equal(JSON.stringify(await state()),before);assert.equal(await evaluate('document.querySelectorAll(".lcd-bezel > *").length'),2);await click('[data-workspace-action="pin"]');
 });
 await check('single eye advances in real time, blocks premature DATA SET and remains visible when complete',async()=>{
  await trace('R');assert.equal((await state()).scan.status,'scanning');assert.equal((await state()).pendingTrace,null);const before=await evaluate('document.querySelector("[data-tv=probe]").getAttribute("transform")');await action('load');assert.equal((await state()).loaded,false);await click('[data-workspace-action="station"][data-value="trace"]');await sleep(800);assert.notEqual(await evaluate('document.querySelector("[data-tv=probe]").getAttribute("transform")'),before);await centeredStage();await shot('#handling-display','tracing-frame-active.png');for(let i=0;i<160&&(await state()).scan.status==='scanning';i++)await sleep(50);assert.equal((await state()).scan.status,'complete');assert.deepEqual((await state()).pendingTrace.eyes,['R']);assert.equal(await evaluate('document.querySelector(".tracing-scene").hidden'),false);await action('load');assert.equal((await state()).loaded,true);assert.equal(await evaluate('document.querySelector(".tracing-scene").hidden'),true);
 });
 await check('both eyes survive rapid clicks and skip completes the same acquisition before transfer',async()=>{
  await action('reset');await trace('BOTH');await trace('L');assert.equal((await state()).scan.side,'BOTH');await sleep(300);await action('trace-finish');assert.deepEqual((await state()).pendingTrace.eyes,['R','L']);assert.equal((await state()).loaded,false);await centeredStage();await shot('#handling-display','tracing-frame-complete.png');await action('load');assert.equal((await state()).loaded,true);
 });
 await check('half automatic hold requires separate manual placement for each eye',async()=>{
  await action('reset');await prepare('BOTH');await evaluate(`document.querySelector('[data-action="trace"][data-side="BOTH"]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:1}))`);await sleep(3100);await evaluate(`document.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}));document.querySelector('[data-action="trace"][data-side="BOTH"]').click()`);assert.equal((await state()).scan.status,'positioning');await action('trace-finish');assert.equal((await state()).scan.status,'waiting');await shot('#handling-display','tracing-manual-placement.png');await action('tracer-place');await trace('BOTH');await action('trace-finish');assert.equal((await state()).tracer.index,1);assert.equal((await state()).pendingTrace,null);await action('tracer-place');await trace('BOTH');await action('trace-finish');assert.equal((await state()).scan.status,'complete');assert.deepEqual((await state()).pendingTrace.eyes,['R','L']);
  await action('reset');await prepare('BOTH');await click('[data-workspace-action="view"][data-value="geometry"]');
  await evaluate(`document.querySelector('[data-action="trace"][data-side="BOTH"]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerId:2}))`);await sleep(3100);
  await evaluate(`document.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:2}));document.querySelector('[data-action="trace"][data-side="BOTH"]').click()`);
  assert.equal((await state()).scan.status,'positioning');assert.equal(await evaluate('document.querySelector(".tracing-scene").checkVisibility()'),true,'Accepted half-automatic positioning opens the scene');
  await action('trace-finish');assert.equal((await state()).scan.status,'waiting');
  assert.equal(await evaluate('document.querySelector(".workspace-status [data-workspace-action=trace-stop]").hidden'),false,'Waiting for manual placement remains cancelable from the global status');
  await click('.workspace-status [data-workspace-action="trace-stop"]');await action('trace-finish');
  assert.equal((await state()).scan.status,'stopped');assert.equal((await state()).pendingTrace,null);
  assert.equal(await evaluate('document.querySelector(".workspace-status [data-workspace-action=trace-stop]").hidden'),true,'Stopping manual placement removes the obsolete running control');
  const stopFractions=await evaluate(`(()=>{
   const E=LAB.engine,V=LAB.tracingView,rows=[];
   const ready=()=>E.dispatch(E.dispatch(E.initial(),{type:'TRACE_INSTALL',source:'FRAME',eye:'R',mount:'standard',rigidity:'normal'}),{type:'TRACE_FINISH'});
   const start=(s,side,holdMs=0)=>E.dispatch(s,{type:'TRACE_RUN',source:'FRAME',side,holdMs});
   const finish=s=>E.dispatch(s,{type:'TRACE_FINISH'}),place=s=>E.dispatch(s,{type:'TRACER_PLACE'});
   const quarter=s=>E.dispatch(s,{type:'TRACE_TICK',delta:s.scan.duration/4});
   function sample(label,s,expected){
    const frozen=JSON.stringify(s),values=[V.presentation(s).progress],stopped=E.dispatch(s,{type:'TRACE_STOP'});
    values.push(V.presentation(stopped).progress,V.presentation(finish(stopped)).progress);
    if(JSON.stringify(s)!==frozen)throw Error('Presentation mutated '+label);
    if(values.some(p=>Math.abs(p-expected)>1e-8))throw Error(label+' expected '+expected+' got '+values.join(','));
    rows.push(label);
   }
   let s=start(ready(),'BOTH',3100);
   sample('initial positioning',E.dispatch(s,{type:'TRACE_TICK',delta:.2}),0);
   s=finish(s);sample('first manual placement',s,0);
   s=start(place(s),'BOTH');sample('first eye scan',quarter(s),.125);
   s=finish(s);sample('second manual placement',s,.5);
   s=place(s);sample('second eye placed',s,.5);
   s=start(s,'BOTH');sample('second eye scan',quarter(s),.625);
   s=start(place(finish(start(ready(),'R',3100))),'BOTH');sample('single eye manual scan',quarter(s),.25);
   sample('automatic both-eye scan',quarter(start(ready(),'BOTH')),.25);
   return rows;
  })()`);
  assert.equal(stopFractions.length,8,'Stopped progress remains the actual acquisition fraction across automatic and manual stages');
 });
 await check('dummy and pattern previews distinguish the fixture and preserve physical eye mapping',async()=>{
  await action('reset');await select('trace-source','DUMMY');assert.equal(await evaluate('document.querySelector("[data-tv=frame]").style.display'),'none');await prepare('L');await trace('BOTH');assert.equal((await state()).scan,undefined);await trace('L');await action('trace-finish');assert.deepEqual((await state()).pendingTrace.eyes,['R']);await centeredStage();await shot('#handling-display','tracing-dummy.png');await remove();await select('trace-source','PATTERN');await trace('L');await action('trace-finish');assert.deepEqual((await state()).pendingTrace.eyes,['L']);
 });
 await check('stop and reset cancel timers without late acquisition or automatic view theft',async()=>{
  await action('reset');await trace('BOTH');await action('trace-stop');assert.equal((await state()).scan.status,'stopping');await action('trace-finish');const stopped=JSON.stringify((await state()).pendingTrace);await sleep(300);assert.equal(JSON.stringify((await state()).pendingTrace),stopped);assert.equal((await state()).scan.status,'stopped');await trace('R');await action('reset');await sleep(300);assert.equal((await state()).scan,undefined);assert.equal(await evaluate('document.querySelector("#main").dataset.station'),'trace');assert.equal(await evaluate('document.querySelector(".tracing-scene").hidden'),false);
  assert.equal(await evaluate('document.querySelector(".workspace-status [data-workspace-action=trace-stop]").hidden'),true,'Reset removes the active tracer stop affordance');
  // Calibration uses a different controller event than ordinary tracing. Its
  // shared stop affordance must cancel calibration rather than silently fail.
  await click('[data-workspace-action="view"][data-value="geometry"]');
  await action('tc-setup');await action('tc-install');await action('tc-enter');
  await closeWorkspace();await sleep(100);
  await click('[data-action="trace"][data-side="BOTH"]');
  assert.equal((await state()).tracerCalibration.status,'running');
  assert.equal(await evaluate('document.querySelector(".tracer-calibration-scene").checkVisibility()'),true,'Starting calibration opens the physical calibration scene from a pinned geometry preview');
  await sleep(350);
  const active=await evaluate('({label:document.querySelector(".workspace-status > span").textContent,calibration:traceAudit.last.state.tracerCalibration,stop:document.querySelector(".workspace-status [data-workspace-action=trace-stop]").hidden})');
  assert.equal(active.stop,false);assert.equal((active.label.match(/\d+(?=%)/g)||[]).length,1);
  assert.ok(Math.abs(Number(active.label.match(/\d+(?=%)/)[0])-active.calibration.elapsed/active.calibration.duration*100)<4,'Calibration reports its own elapsed fraction instead of the idle edger: '+active.label);
  await action('tc-finish');
  assert.equal((await state()).tracerCalibration.status,'calibrated');
  assert.equal(await evaluate('document.getElementById("workspace-layer").open'),true);
  await action('tc-verify');assert.equal((await state()).tracerCalibration.status,'verifying');
  assert.equal(await evaluate('document.getElementById("workspace-layer").open'),true,'Starting a verification from its tool preserves the open tool layer');
  const factors=JSON.stringify((await state()).tracerCalibration.factor);
  await closeWorkspace();await sleep(100);
  await click('.workspace-status [data-workspace-action="trace-stop"]');
  assert.equal((await state()).tracerCalibration.status,'ready','The shared trace stop dispatches calibration cancellation');
  assert.equal(JSON.stringify((await state()).tracerCalibration.factor),factors,'Canceling remeasurement does not alter the committed calibration bank');
  assert.equal(await evaluate('document.querySelector(".workspace-status [data-workspace-action=trace-stop]").hidden'),true);
  await click('[data-workspace-action="station"][data-value="block"]');await click('[data-workspace-action="station"][data-value="edge"]');
  assert.equal(await evaluate('document.querySelector(".manual-handling").checkVisibility()&&!document.querySelector(".tracer-calibration-scene").checkVisibility()&&!document.querySelector(".tracing-scene").checkVisibility()'),true,'Section 02 to 03 selects the edger even while a calibration fixture remains installed');
  await click('[data-workspace-action="station"][data-value="trace"]');
  assert.equal(await evaluate('document.querySelector(".tracer-calibration-scene").checkVisibility()'),true,'Returning to the tracing station restores its calibration view');
  await action('tc-remove');await action('reset');
 });
 await check('next-frame tracing coexists with machining and view switches do not alter either operation',async()=>{
  await trace('BOTH');await action('trace-finish');for(const a of ['load','block','mount','clamp','cover','start'])await action(a);assert.equal((await state()).phase,'running');const snap=JSON.stringify((await state()).snapshot);await trace('L');await action('view-machine');await sleep(300);assert.equal(await evaluate('document.querySelector(".tracing-scene").hidden'),true);await action('stop');assert.equal((await state()).phase,'stopped');assert.equal((await state()).scan.status,'scanning');await action('view-tracer');await action('trace-finish');assert.equal(JSON.stringify((await state()).snapshot),snap);assert.deepEqual((await state()).pendingTrace.eyes,['L']);await action('reset');
 });
 await check('teaching demo shares the tracing scene, pauses its progress and transfers back to machining',async()=>{
  await select('topic-select','tracing');await click('[data-action="demo-start"][data-demo-id="trace-load"]');
  assert.equal((await state()).scan,undefined,'Read the opening explanation before tracing begins');await action('demo-play');
  for(let i=0;i<80;i++){if((await state()).scan?.status==='scanning')break;await sleep(50);}
  assert.equal((await state()).scan.status,'scanning');assert.equal(await evaluate('document.querySelector(".tracing-scene").hidden'),false);await action('demo-pause');const p=await evaluate('document.querySelector("[data-tv=progress]").getAttribute("d")');await sleep(250);assert.equal(await evaluate('document.querySelector("[data-tv=progress]").getAttribute("d")'),p);await action('view-machine');assert.equal(await evaluate('document.querySelector(".tracing-scene").hidden'),true);await action('view-tracer');await action('demo-next');assert.equal((await state()).loaded,false);await click('[data-workspace-action="pin"]');await action('demo-next');assert.equal((await state()).loaded,true);assert.equal(await evaluate('document.querySelector(".tracing-scene").hidden'),true);await action('demo-exit');await action('reset');
 });
 await check('all sources fit narrow and wide screens with reduced motion and no exceptions or network',async()=>{
  for(const width of [320,430,760,1440,1920]){await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await sleep(60);for(const source of ['FRAME','DUMMY','PATTERN']){
   await action('view-machine');const dims=await size();await select('trace-source',source);await sleep(60);same(dims,await size(),width<1180);assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'));assert.equal(await evaluate('document.querySelector(".tracing-scene svg").getAttribute("viewBox")'),'0 0 480 224');
   if(width===430||width===1440){
    await action('view-tracer');await click('[data-workspace-action="page"][data-value="observation"]');
    if(width<1180)await click('[data-workspace-action="mobile-pane"][data-value="reference"]');
    for(const language of ['zh-CN','en','ja']){await evaluate(`LAB.locale.set(${JSON.stringify(language)})`);await centeredStage();}
    await evaluate("LAB.locale.set('zh-CN')");
   }
  }}
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await select('trace-source','FRAME');await trace('R');await sleep(250);const p=(await state()).scan.progress;await sleep(250);assert.ok((await state()).scan.progress>p);assert.equal(await evaluate('document.querySelector(".tracing-scene").getAnimations({subtree:true}).length'),0);await action('trace-finish');assert.equal((await state()).scan.status,'complete');assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(x=>/^https?:/.test(x)),[]);
 });
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 // The responsive checks deliberately pin the machine; resume following the
 // tracing station before checking the live tracer's rendered installation.
 if(await evaluate('document.querySelector("[data-workspace-action=pin]").getAttribute("aria-pressed")==="true"'))await click('[data-workspace-action="pin"]');
 await check('real installation progresses from slider to contacts without changing display frames or machining clamp',async()=>{
  await action('reset');const dims=await size();await select('trace-source','FRAME');await action('trace-install');assert.equal((await state()).traceRig.status,'installing');assert.equal((await state()).mounted,false);await sleep(1250);await shot('#handling-display','tracing-installation.png');await sleep(2200);assert.equal((await state()).traceRig.status,'ready');same(dims,await size());const data=await evaluate(`(()=>{const s=traceAudit.last.state,g=LAB.tracingView.geometry(s.caseData.frame,null,'FRAME');return {contacts:g.contacts,d:document.querySelector('[data-tv=upper-clips]').getAttribute('d')};})()`);for(const e of ['R','L'])assert.ok(data.d.includes(String(data.contacts[e].top.x)));await trace('R');await click('[data-action="trace"][data-side="BOTH"]');assert.equal((await state()).scan.status,'stopping');await action('trace-finish');assert.equal((await state()).traceRig.status,'released');
 });
 await check('goggle requires hand support and one rim and maintains the support through acquisition',async()=>{
  await action('reset');await select('tracing-mount','goggle');await action('trace-install');for(let i=0;i<50;i++){if(await evaluate('LAB.tracing.phase(traceAudit.last.state).kind === "upper"'))break;await sleep(40);}const attached=await evaluate(`(()=>{const s=traceAudit.last.state,g=LAB.tracingView.geometry(s.caseData.frame,null,'FRAME'),x=Number(document.querySelector('[data-tv=temple]').getAttribute('d').match(/^M([^ ]+)/)[1]),shift=Number(document.querySelector('[data-tv=l-base]').getAttribute('transform').split('(')[1].split(' ')[0]);return Math.abs(x-Math.max(...g.paths.L.map(p=>p.x))-shift)<.001;})()`);assert.equal(attached,true,'temple remains attached while the rim is centered');await action('trace-finish');await trace('R');assert.equal((await state()).scan,undefined);await action('trace-support');await trace('BOTH');assert.equal((await state()).scan,undefined);await trace('R');await sleep(1600);await shot('#handling-display','tracing-goggle.png');assert.equal(await evaluate('document.querySelector("[data-tv=hand]").style.display'),'');await action('trace-finish');assert.equal((await state()).pendingTrace.measuredFPD,null);assert.deepEqual((await state()).pendingTrace.eyes,['R']);
 });
 await check('flexible frame requests dummy acquisition and exposes convex-side cup and orientation',async()=>{
  await action('reset');await select('tracing-rigidity','flexible');await action('trace-install');assert.equal((await state()).traceRig,undefined);await select('trace-source','DUMMY');await action('trace-install');await sleep(800);assert.equal(await evaluate('document.querySelector("[data-tv=detail-cup]").style.display'),'');await shot('#handling-display','tracing-dummy-blocking.png');await action('trace-finish');await trace('L');await action('trace-finish');assert.deepEqual((await state()).pendingTrace.eyes,['R']);assert.match(await evaluate('document.querySelector("[data-tv=legend]").textContent'),/左：鼻侧/);
 });
 await check('pattern interruption holds the pin until fixture removal and exit is replayable',async()=>{
  await action('reset');await select('trace-source','PATTERN');await prepare('R');await trace('R');await sleep(1400);await click('[data-action="trace"][data-side="BOTH"]');await action('trace-finish');assert.equal((await state()).traceRig.status,'held');assert.equal(await evaluate('document.querySelector("[data-tv=probe]").style.display'),'');await action('trace-remove');assert.equal((await state()).traceRig.plan[0].kind,'detach');await shot('#handling-display','tracing-pattern-removal.png');await action('trace-finish');assert.equal((await state()).traceRig.status,'empty');assert.equal((await state()).pendingTrace,null);
 });
 await check('different built-in frame geometries drive contacts and preserve the fixed display',async()=>{
  const directional=await evaluate(`(()=>{
   const E=LAB.engine,view=LAB.tracingView.create(document.querySelector('#handling-display')),options={view:'tracer',reducedMotion:false,interpolation:0,hidden:true};
   const node=document.querySelector('[data-tv=probe]'),samples=[];
   const render=s=>{view.update(s,options);return node.getAttribute('transform');};
   for(const source of ['FRAME','DUMMY','PATTERN'])for(const eye of ['R','L']){
    let seed=E.dispatch(E.initial(),{type:'TRACE_INSTALL',source,eye,mount:'standard',rigidity:'normal'});
    seed=E.dispatch(seed,{type:'TRACE_FINISH'});
    seed=E.dispatch(seed,{type:'TRACE_RUN',source,side:source==='DUMMY'?(eye==='R'?'L':'R'):eye,holdMs:0});
    const plan=seed.scan.plan,index=plan.findIndex(p=>p.kind==='sweep'),before=plan.slice(0,index).reduce((a,p)=>a+p.duration,0),duration=plan[index].duration;
    for(const t of [0,.125,.25,.375,.5,.625,.75,.875,1]){
     const s=E.dispatch(seed,{type:'TRACE_TICK',delta:before+duration*t});render(s);
     const fraction=t<.12?t*t/.2112:t>.88?1-(1-t)*(1-t)/.2112:(t-.06)/.88;
     const rim=document.querySelector('[data-tv='+eye.toLowerCase()+'-base]'),length=rim.getTotalLength(),at=rim.getPointAtLength(length*fraction);
     const wrap=u=>((u%1)+1)%1,a=rim.getPointAtLength(length*wrap(fraction-.002)),b=rim.getPointAtLength(length*wrap(fraction+.002));
     const matrix=node.transform.baseVal.consolidate().matrix,dx=b.x-a.x,dy=b.y-a.y;
     // Independent containment check against the actual displayed SVG outline:
     // frame tip reaches the inner wall from inside; pin body sits outside.
     const polygon=Array.from({length:720},(_,i)=>rim.getPointAtLength(length*i/720));
     const inside=q=>{let yes=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i],b=polygon[j];if((a.y>q.y)!==(b.y>q.y)&&q.x<(b.x-a.x)*(q.y-a.y)/(b.y-a.y)+a.x)yes=!yes;}return yes;};
     samples.push({source,eye,t,positionError:Math.hypot(matrix.e-at.x,matrix.f-at.y),tangentDot:Math.abs((matrix.c*dx+matrix.d*dy)/Math.hypot(dx,dy)),tipOutside:!inside({x:matrix.e+2*matrix.c,y:matrix.f+2*matrix.d}),tailInside:inside({x:matrix.e-2*matrix.c,y:matrix.f-2*matrix.d})});
    }
    let stopped=E.dispatch(seed,{type:'TRACE_TICK',delta:before+duration*.375});
    const atStop=render(stopped);
    stopped=E.dispatch(stopped,{type:'TRACE_STOP'});
    if(source!=='FRAME'){
     if(render(stopped)!==atStop)throw Error('Stop changed probe pose');
     stopped=E.dispatch(stopped,{type:'TRACE_FINISH'});
     if(render(stopped)!==atStop)throw Error('Held probe lost pose');
     const removing=E.dispatch(stopped,{type:'TRACE_REMOVE'});
     if(render(removing)!==atStop)throw Error('Detaching fixture moved probe');
    }
    const reduced=E.dispatch(seed,{type:'TRACE_TICK',delta:before+duration*.375});
    view.update(reduced,{...options,reducedMotion:true});
    if(document.querySelector('[data-tv=stylus]').style.display!==(source==='FRAME'?'':'none'))throw Error('Wrong tracing tool');
    if(document.querySelector('[data-tv=edge-pin]').style.display!==(source==='FRAME'?'none':''))throw Error('Wrong external pin');
    if(!node.getAttribute('transform').includes('rotate('))throw Error('Reduced motion lost orientation');
   }
   return samples;
  })()`);
  for(const sample of directional){assert.ok(sample.positionError<.06,JSON.stringify(sample));assert.ok(sample.tangentDot<.04,JSON.stringify(sample));assert.ok(sample.tipOutside&&sample.tailInside,JSON.stringify(sample));}
  for(const frame of ['metal-oval','acetate-rect']){await action('reset');const id=await evaluate(`LAB.data.cases.find(c=>c.frame.id===${JSON.stringify(frame)}).id`);await select('case-select',id);await select('trace-source','FRAME');await prepare('R');const dims=await size();await action('view-tracer');same(dims,await size());const safe=await evaluate(`(()=>{const s=traceAudit.last.state,g=LAB.tracingView.geometry(s.caseData.frame,null,'FRAME');return ['R','L'].every(e=>g.paths[e].every(p=>p.x>=46&&p.x<=318&&p.y>=57&&p.y<=159));})()`);assert.equal(safe,true);}assert.deepEqual(errors,[]);await action('reset');
 });
 await check('carrier and probe remain continuous and live progress never rewinds on rejected keys',async()=>{
  const transition=await evaluate(`(()=>{
   const E=LAB.engine,view=LAB.tracingView.create(document.querySelector('#handling-display')),o={view:'tracer',reducedMotion:false,interpolation:0,hidden:true};
   let s=E.dispatch(E.initial(),{type:'TRACE_INSTALL',source:'FRAME',eye:'R',mount:'standard',rigidity:'normal'});
   s=E.dispatch(s,{type:'TRACE_FINISH'});s=E.dispatch(s,{type:'TRACE_RUN',source:'FRAME',side:'BOTH'});
   let elapsed=0,maxJump=0;
   const xy=()=>{const m=document.querySelector('[data-tv=probe]').transform.baseVal.consolidate().matrix;const c=document.querySelector('[data-tv=carrier]').transform.baseVal.consolidate().matrix;return [m.e,m.f,c.e,c.f];};
   for(const p of s.scan.plan.slice(0,-1)){
    elapsed+=p.duration;
    view.update(E.dispatch(s,{type:'TRACE_TICK',delta:elapsed-.00001}),o);const a=xy();
    view.update(E.dispatch(s,{type:'TRACE_TICK',delta:elapsed+.00001}),o);const b=xy();
    maxJump=Math.max(maxJump,Math.hypot(...a.map((v,i)=>v-b[i])));
   }
   return maxJump;
  })()`);
  assert.ok(transition<.05,'phase boundary jump '+transition);
  await action('reset');await select('trace-source','FRAME');await prepare('BOTH');await trace('BOTH');
  const samples=await evaluate(`new Promise(resolve=>{
   const rows=[];let frames=0;
   function sample(){
    const node=document.querySelector('[data-tv=progress]'),p=Number(node.getAttribute('d').split('H')[1]);
    rows.push(p);
    if(++frames%2===0)document.querySelector('[data-action="trace"][data-side="L"]').click();
    rows.push(Number(node.getAttribute('d').split('H')[1]));
    if(frames<90)requestAnimationFrame(sample);else resolve(rows);
   }requestAnimationFrame(sample);
  })`);
  assert.ok(samples.at(-1)>samples[0]);for(let i=1;i<samples.length;i++)assert.ok(samples[i]>=samples[i-1]-1e-8,'progress rewound '+samples[i-1]+' -> '+samples[i]);
  await shot('#handling-display','tracing-carrier-frame.png');await action('trace-finish');await remove();
  await select('trace-source','PATTERN');await trace('R');await sleep(1700);await shot('#handling-display','tracing-carrier-pin.png');await action('trace-finish');await action('reset');
 });
 await check('large turntable, teaching cutaway and detailed fixtures preserve external contact and assembly stages',async()=>{
  const result=await evaluate(`(()=>{
   const E=LAB.engine,V=LAB.tracingView,view=V.create(document.querySelector('#handling-display')),o={view:'tracer',reducedMotion:false,interpolation:0,hidden:true},out=[];
   for(const source of ['FRAME','PATTERN','DUMMY']){
    let s=E.dispatch(E.initial(),{type:'TRACE_INSTALL',source,eye:'R',mount:'standard',rigidity:'normal'});
    if(source!=='FRAME'){
     view.update(E.dispatch(s,{type:'TRACE_TICK',delta:s.traceRig.duration-.00001}),o);
     const assembly=document.querySelector('[data-tv=detail-edge]'),before=assembly.innerHTML,bounds=assembly.getBBox();
     view.update(E.dispatch(s,{type:'TRACE_FINISH'}),o);
     if(assembly!==document.querySelector('[data-tv=detail-edge]')||assembly.innerHTML!==before)throw Error('Installation completion replaced or jumped the side assembly');
     const after=assembly.getBBox();
     if(Math.abs(bounds.width-after.width)+Math.abs(bounds.height-after.height)>.001)throw Error('Side assembly camera changed on ready');
    }
    s=E.dispatch(s,{type:'TRACE_FINISH'});
    s=E.dispatch(s,{type:'TRACE_RUN',source,side:source==='DUMMY'?'L':'R'});
    const index=s.scan.plan.findIndex(p=>p.kind==='sweep'),elapsed=s.scan.plan.slice(0,index).reduce((n,p)=>n+p.duration,0)+.8;
    s=E.dispatch(s,{type:'TRACE_TICK',delta:elapsed});view.update(s,o);
    const carrier=document.querySelector('[data-tv=carrier]'),solid=document.querySelector('[data-tv=object-fill]'),probe=document.querySelector('[data-tv=probe]'),g=V.geometry(s.caseData.frame,null,source),r=Number(carrier.querySelector('circle').getAttribute('r'));
    const guide=document.querySelector('[data-tv=frame-guide]'),track=guide.querySelector('path').getBBox();
    out.push({source,r,encloses:g.paths.R.every(p=>Math.hypot(p.x-g.centers.R,p.y-108)<r),solid:solid.style.display!=='none',transparent:Number(getComputedStyle(solid).fillOpacity)<=.1,fullRail:guide.style.display!=='none'&&track.x<=-54&&track.x+track.width>=54,ordered:!!(carrier.compareDocumentPosition(solid)&Node.DOCUMENT_POSITION_FOLLOWING)&&!!(solid.compareDocumentPosition(probe)&Node.DOCUMENT_POSITION_FOLLOWING),noSurfaceArm:document.querySelector('[data-tv=carriage]').style.display==='none',slot:!!document.querySelector('[data-tv=slider] rect'),cup:document.querySelector('[data-tv=lens-cup]').style.display!=='none',mount:document.querySelector('[data-tv=pattern-mount]').style.display!=='none'});
    if(source!=='FRAME'){
     const stopped=E.dispatch(E.dispatch(s,{type:'TRACE_STOP'}),{type:'TRACE_FINISH'}),removing=E.dispatch(stopped,{type:'TRACE_REMOVE'}),boundary=removing.traceRig.plan[0].duration;
     for(const elapsed of [boundary-.00001,boundary+.00001]){
      view.update(E.dispatch(removing,{type:'TRACE_TICK',delta:elapsed}),o);
      const m=document.querySelector('[data-tv=detail-object]').transform.baseVal.consolidate().matrix;
      if(Math.abs(m.f+24)>.001)throw Error('Detached workpiece jumped back during pin retraction');
      const top=document.querySelector('[data-tv=object-fill]').transform.baseVal.consolidate().matrix;
      if(Math.abs(top.f+24)>.001)throw Error('Detached top workpiece jumped back during pin retraction');
     }
     view.update(E.dispatch(removing,{type:'TRACE_FINISH'}),o);
     if(document.querySelector('[data-tv=detail-object]').style.display!=='none')throw Error('Removed workpiece stayed in side assembly');
    }else{
     const stopped=E.dispatch(E.dispatch(s,{type:'TRACE_STOP'}),{type:'TRACE_FINISH'}),removing=E.dispatch(stopped,{type:'TRACE_REMOVE'});
     view.update(E.dispatch(removing,{type:'TRACE_TICK',delta:removing.traceRig.plan[0].duration/2}),o);
     if(document.querySelector('[data-tv=r-base]').transform.baseVal.consolidate().matrix.f!==0)throw Error('Frame lifts before its lower clamp is opened');
    }
   }return out;
  })()`);
  for(const r of result){assert.equal(r.r,61);assert.ok(r.encloses&&r.slot&&r.fullRail);if(r.source!=='FRAME')assert.ok(r.solid&&r.transparent&&r.ordered&&r.noSurfaceArm);assert.equal(r.cup,r.source==='DUMMY');assert.equal(r.mount,r.source==='PATTERN');}
  await action('reset');await select('trace-source','PATTERN');await action('trace-install');await sleep(350);await shot('#handling-display','tracing-pattern-fixture-detail.png');await action('trace-finish');await trace('R');await sleep(1350);await shot('#handling-display','tracing-pattern-external.png');await action('trace-finish');await remove();
  await select('trace-source','DUMMY');await prepare('L');await trace('L');await sleep(1350);await shot('#handling-display','tracing-dummy-external.png');await action('trace-finish');await action('reset');
  assert.deepEqual(errors,[]);
 });
 await check('side projections follow contact and actual rotor transforms remain stable throughout closing',async()=>{
  const result=await evaluate(`(()=>{
   const E=LAB.engine,V=LAB.tracingView,view=V.create(document.querySelector('#handling-display')),o={view:'tracer',reducedMotion:false,interpolation:0,hidden:true},out=[];
   for(const source of ['FRAME','PATTERN','DUMMY'])for(const eye of ['R','L']){
    const deckY=181;
    let s=E.dispatch(E.initial(),{type:'TRACE_INSTALL',source,eye,mount:'standard',rigidity:'normal'});
    s=E.dispatch(s,{type:'TRACE_FINISH'});s=E.dispatch(s,{type:'TRACE_RUN',source,side:source==='DUMMY'?(eye==='R'?'L':'R'):eye});
    const index=s.scan.plan.findIndex(p=>p.kind==='sweep'),before=s.scan.plan.slice(0,index).reduce((n,p)=>n+p.duration,0),samples=[],positions=[],depths=[];
    const readHead=pin=>{const m=pin.getAttribute('d').match(/ M([\\d.]+) ([\\d.]+)a2.16/);if(!m)throw Error('Missing external pin head');return {x:Number(m[1])-2.16,y:Number(m[2])};};
    let fixture,object;
    for(const t of [.15,.4,.65,.9]){
     view.update(E.dispatch(s,{type:'TRACE_TICK',delta:before+2.4*t}),o);
     const needle=document.querySelector('[data-tv=detail-needle]'),pin=document.querySelector('[data-tv=detail-pin]');
     samples.push(source==='FRAME'?needle.getAttribute('transform'):pin.getAttribute('d'));
     if(source!=='FRAME'){
      if(document.querySelector('[data-tv=detail-pattern]').style.display==='none')throw Error('Scanning discarded the mounting assembly');
      if(document.querySelector('[data-tv=detail-cup]').style.display!==(source==='DUMMY'?'':'none'))throw Error('Side fixture lost source-specific cup');
      const pm=document.querySelector('[data-tv=probe]').transform.baseVal.consolidate().matrix,cm=document.querySelector('[data-tv=carrier]').transform.baseVal.consolidate().matrix;
      const shaft=new DOMPoint(0,3).matrixTransform(pm),head=readHead(pin),depth=shaft.y-cm.f;
      // Independent orthographic projection of the actual top-view pin body.
      if(Math.abs(head.x-(416+.72*(shaft.x-cm.e)))>.001||Math.abs(head.y-(deckY-49+.28*depth))>.001)throw Error('Side pin diverges from full top-view orbit');
      const physicalHeight=deckY+.28*depth-head.y;
      if(Math.abs(physicalHeight-49)>.001)throw Error('XY depth has been mistaken for vertical lift');
      const back=document.querySelector('[data-tv=detail-pin-back]');
      if(back.getAttribute('d')!==pin.getAttribute('d'))throw Error('Front and rear disagree on pin position');
      if(depth<-3&&Number(pin.getAttribute('opacity'))!==0||depth>3&&Number(pin.getAttribute('opacity'))!==1)throw Error('Wrong front/back layer');
      if(!back.getAttribute('stroke-dasharray'))throw Error('Rear pin needs a hidden-line convention');
      positions.push(head.x);depths.push(depth);
      if(document.querySelector('[data-tv=detail-edge]').getAttribute('transform'))throw Error('Side scanner unexpectedly mirrored or rotated');
      if(document.querySelector('[data-tv=frame-guide]').style.display==='none')throw Error('Switching tool discarded diameter rail');
      if(document.querySelector('[data-tv=slider]').transform.baseVal.consolidate().matrix.e!==0)throw Error('External pin activated the stowed frame stylus');
      const holder=document.querySelector('[data-tv=detail-pattern]'),body=document.querySelector('[data-tv=detail-object]');
      if(fixture&&fixture!==holder.innerHTML||object&&object!==body.innerHTML)throw Error('Fixed holder or workpiece followed rotating pin');
      fixture=holder.innerHTML;object=body.innerHTML;
      const disk=document.querySelector('[data-tv=edge-drive]').getBBox(),holderBox=holder.getBBox(),piece=body.getBBox();
      if(disk.width<=holderBox.width*1.25||disk.width<=piece.width)throw Error('Carrier must surround and exceed holder and workpiece');
      const topOutline=document.querySelector('[data-tv='+eye.toLowerCase()+'-base]').getBBox(),upper=document.querySelector('[data-tv=edge-section]').getBBox();
      if(Math.abs(upper.width-.72*topOutline.width)>.03||Math.abs(upper.height-.28*topOutline.height)>.03)throw Error('Side workpiece is not the projected top-view contour');
      {
       const topHolder=document.querySelector('[data-tv=fixture]'),topPose=document.querySelector('[data-tv=mount-pose]').transform.baseVal.consolidate().matrix,sidePose=holder.transform.baseVal.consolidate().matrix;
       const topCup=document.querySelector('[data-tv='+(source==='DUMMY'?'lens-cup':'pattern-mount')+']'),topPiece=document.querySelector('[data-tv=object-fill]'),b=topHolder.getBBox();
       if(topPose.a!==1||topPose.d!==1||topPose.e!==0||topPose.f!==0||b.y<120||Math.abs(b.x+b.width/2-182)>.001)throw Error('Top fixture must retain the original lower, centered mounting layout');
       if(sidePose.d!==-1||Math.abs(new DOMPoint(416,102).matrixTransform(sidePose).y-130)>.001)throw Error('Cup must face down onto lens rear surface');
       const sideBody=document.querySelector('[data-tv=detail-mount-body]'),bodyPose=sidePose.multiply(sideBody.transform.baseVal.consolidate().matrix);
       const rear=new DOMPoint(416,170).matrixTransform(bodyPose),nose=new DOMPoint(416,123).matrixTransform(bodyPose);
       if(Math.abs(rear.y-nose.y)>.001||nose.x-rear.x<30||nose.y>=130)throw Error('Side holder must lie horizontally above the lens');
       const elbow=document.querySelector('[data-tv=detail-mount-connector]');
       for(const p of [[409,120],[416,120],[416,109]])if(!elbow.isPointInFill(new DOMPoint(...p)))throw Error('Short downward L bracket is disconnected');
       if(elbow.isPointInFill(new DOMPoint(409,109)))throw Error('Bracket must retain the open inside of its bend');
       if(!(topPiece.compareDocumentPosition(topHolder)&Node.DOCUMENT_POSITION_FOLLOWING)||!(topPiece.compareDocumentPosition(topCup)&Node.DOCUMENT_POSITION_FOLLOWING)||!(body.compareDocumentPosition(holder)&Node.DOCUMENT_POSITION_FOLLOWING))throw Error('Rear mount must occlude lens, not sit behind it');
       const diskPose=document.querySelector('[data-tv=edge-drive]').transform.baseVal.consolidate().matrix;
       if(diskPose.f!==32||deckY-17.08<=upper.y+upper.height)throw Error('Tracer disk must remain below face-down lens');
      }
      const rail=document.querySelector('[data-tv=edge-rail]').transform.baseVal.consolidate().matrix,rotor=document.querySelector('[data-tv=rotor]').transform.baseVal.consolidate().matrix;
      for(const [actual,expected] of [[rail.a,.72*rotor.a],[rail.b,.28*rotor.b],[rail.c,.72*rotor.c],[rail.d,.28*rotor.d]])if(Math.abs(actual-expected)>1e-6)throw Error('Top/side diameter rails rotate differently');
     }else{
      const face=document.querySelector('[data-tv=detail-groove-face]');
      for(const x of [380,400,415,435,450])if(!face.isPointInFill(new DOMPoint(x,148)))throw Error('Frame outer base is not flat solid material');
      if(face.isPointInFill(new DOMPoint(415,120)))throw Error('V groove is filled solid');
      const idle=document.querySelector('[data-tv=edge-slide]').transform.baseVal.consolidate().matrix;
      if(Math.abs(idle.e-55)>.001)throw Error('Independent edge pin must stay stowed at outer carrier');
     }
    }
    if(source!=='FRAME'&&(Math.max(...positions)-Math.min(...positions)<45||Math.max(...depths)<15||Math.min(...depths)>-15))throw Error('Side projection omits part of orbit');
    let previous,previousHead,maxAngle=0,maxPosition=0,maxPinStep=0;
    for(let elapsed=before+2.4;elapsed<s.scan.duration+.004;elapsed+=.004){
     view.update(E.dispatch(s,{type:'TRACE_TICK',delta:elapsed}),o);
     const m=document.querySelector('[data-tv=rotor]').transform.baseVal.consolidate().matrix,c=document.querySelector('[data-tv=carrier]').transform.baseVal.consolidate().matrix;
     const angle=Math.atan2(m.b,m.a),p={angle,x:c.e,y:c.f};
     if(previous){maxAngle=Math.max(maxAngle,Math.abs(Math.atan2(Math.sin(angle-previous.angle),Math.cos(angle-previous.angle)))*180/Math.PI);maxPosition=Math.max(maxPosition,Math.hypot(p.x-previous.x,p.y-previous.y));}
     if(source!=='FRAME'){
      const h=readHead(document.querySelector('[data-tv=detail-pin]'));
      if(previousHead)maxPinStep=Math.max(maxPinStep,Math.hypot(h.x-previousHead.x,h.y-previousHead.y));
      previousHead=h;
     }
     previous=p;
    }
    if(source!=='FRAME'){
     // Check rendered positions across every transition, not just plan poses.
     let boundary=0;
     for(const phase of s.scan.plan){
      boundary+=phase.duration;const pair=[];
      for(const delta of [Math.max(0,boundary-.00001),boundary+.00001]){
       view.update(E.dispatch(s,{type:'TRACE_TICK',delta}),o);
       pair.push(readHead(document.querySelector('[data-tv=detail-pin]')));
      }
      if(Math.hypot(pair[0].x-pair[1].x,pair[0].y-pair[1].y)>.02)throw Error('Side pin jumps across '+phase.kind);
     }
     for(const fraction of [.2,.55,.85]){
      const active=E.dispatch(s,{type:'TRACE_TICK',delta:before+2.4*fraction});view.update(active,o);
      const held=readHead(document.querySelector('[data-tv=detail-pin]'));
      const stopped=E.dispatch(E.dispatch(active,{type:'TRACE_STOP'}),{type:'TRACE_FINISH'});view.update(stopped,o);
      const after=readHead(document.querySelector('[data-tv=detail-pin]'));
      if(Math.hypot(held.x-after.x,held.y-after.y)>.001)throw Error('STOP moved external pin before fixture removal');
      const removal=E.dispatch(stopped,{type:'TRACE_REMOVE'});let boundary=0;
      for(const phase of removal.traceRig.plan){
       boundary+=phase.duration;const pair=[];
       for(const delta of [boundary-.00001,boundary+.00001]){
        view.update(E.dispatch(removal,{type:'TRACE_TICK',delta}),o);
        pair.push(readHead(document.querySelector('[data-tv=detail-pin]')));
       }
       if(Math.hypot(pair[0].x-pair[1].x,pair[0].y-pair[1].y)>.02)throw Error('Side pin jumps during interrupted removal '+phase.kind);
      }
     }
     {
      // Rear cup and lens stay together while insertion moves toward the upper
      // holder and while the entire mounted assembly is lifted out.
      const installing=E.dispatch(E.initial(),{type:'TRACE_INSTALL',source,eye,mount:'standard',rigidity:'normal'});
      let boundary=0;
      for(const phase of installing.traceRig.plan){
       boundary+=phase.duration;const positions=[];
       for(const delta of [boundary-.00001,boundary+.00001]){
        view.update(E.dispatch(installing,{type:'TRACE_TICK',delta}),o);
        const side=document.querySelector('[data-tv=detail-object]').transform.baseVal.consolidate().matrix.f;
        const top=document.querySelector('[data-tv=object-fill]').transform.baseVal.consolidate().matrix.f;
        if(Math.abs(side-top)>.001)throw Error('Installation top and side objects diverge at '+phase.kind);
        positions.push(side);
       }
       if(Math.abs(positions[0]-positions[1])>.01)throw Error('Lens jumps at installation '+phase.kind);
      }
      const active=E.dispatch(s,{type:'TRACE_TICK',delta:before+1}),stopped=E.dispatch(E.dispatch(active,{type:'TRACE_STOP'}),{type:'TRACE_FINISH'}),removal=E.dispatch(stopped,{type:'TRACE_REMOVE'});
      for(const delta of [0,.1,.3,.55,.8]){
       view.update(E.dispatch(removal,{type:'TRACE_TICK',delta}),o);
       const top=document.querySelector('[data-tv=object-fill]').transform.baseVal.consolidate().matrix,cup=document.querySelector('[data-tv='+(source==='DUMMY'?'lens-cup':'pattern-mount')+']').transform.baseVal.consolidate().matrix;
       const side=document.querySelector('[data-tv=detail-object]').transform.baseVal.consolidate().matrix,holder=document.querySelector('[data-tv=detail-pattern]').transform.baseVal.consolidate().matrix;
       if(Math.abs(top.f-cup.f)>.001||Math.abs(top.f-side.f)>.001||Math.abs(holder.f-232-side.f)>.001)throw Error('Removing lens leaves its rear mounting behind');
       const topMount=document.querySelector('[data-tv=mount-pose]').transform.baseVal.consolidate().matrix;
       if(Math.abs(topMount.f-top.f)>.001)throw Error('Removing lens detaches the front fixture');
      }
     }
    }
    out.push({source,eye,unique:new Set(samples).size,maxAngle,maxPosition,maxPinStep});
   }return out;
  })()`);
  for(const r of result){assert.equal(r.unique,4,r.source+' side view is static');assert.ok(r.maxAngle<3,JSON.stringify(r));assert.ok(r.maxPosition<2&&r.maxPinStep<2,JSON.stringify(r));}
  for(const source of ['DUMMY','PATTERN'])for(const stage of ['installing','ready']){
   await evaluate(`(()=>{
    const E=LAB.engine,source=${JSON.stringify(source)},s=E.dispatch(E.initial(),{type:'TRACE_INSTALL',source,eye:'R',mount:'standard',rigidity:'normal'});
    const shown=E.dispatch(s,${stage==='ready'?"{type:'TRACE_FINISH'}":"{type:'TRACE_TICK',delta:s.traceRig.duration-.001}"});
    LAB.tracingView.create(document.querySelector('#handling-display')).update(shown,{view:'tracer',reducedMotion:false,interpolation:0,hidden:true});
   })()`);
   await shot('#handling-display','tracing-assembly-'+source.toLowerCase()+'-'+stage+'.png');
  }
  for(const source of ['FRAME','DUMMY','PATTERN']){
   for(const fraction of source==='FRAME'?[.2,.7]:[.125,.375,.625,.875]){
    await evaluate(`(()=>{
     const E=LAB.engine,source=${JSON.stringify(source)};
     let s=E.dispatch(E.initial(),{type:'TRACE_INSTALL',source,eye:'R',mount:'standard',rigidity:'normal'});s=E.dispatch(s,{type:'TRACE_FINISH'});s=E.dispatch(s,{type:'TRACE_RUN',source,side:source==='DUMMY'?'L':'R'});
     const index=s.scan.plan.findIndex(p=>p.kind==='sweep'),before=s.scan.plan.slice(0,index).reduce((n,p)=>n+p.duration,0);
     LAB.tracingView.create(document.querySelector('#handling-display')).update(E.dispatch(s,{type:'TRACE_TICK',delta:before+2.4*${fraction}}),{view:'tracer',reducedMotion:false,interpolation:0,hidden:true});
    })()`);
    await shot('#handling-display','tracing-side-'+source.toLowerCase()+'-'+fraction+'.png');
    if(source!=='FRAME'&&fraction===.875){
     await call('Emulation.setDeviceMetricsOverride',{width:430,height:932,deviceScaleFactor:1,mobile:false});
     const clipped=await evaluate(`(()=>{const root=document.querySelector('.tracing-scene svg');return ['detail-edge','detail-title','cutaway-label'].some(id=>{const n=root.querySelector('[data-tv='+id+']'),b=n.getBBox();return b.x<355||b.x+b.width>480||b.y<0||b.y+b.height>224;});})()`);
     assert.equal(clipped,false,'Oblique assembly or caption clips in narrow layout');
     await shot('#handling-display','tracing-orbit-'+source.toLowerCase()+'-430.png');
     await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    }
   }
  }
  await action('reset');assert.deepEqual(errors,[]);
 });
 await check('reduced motion retains actual acquisition fraction and pose in both views',async()=>{
  const comparisons=await evaluate(`(()=>{
   const E=LAB.engine,V=LAB.tracingView,view=V.create(document.querySelector('#handling-display')),o={view:'tracer',interpolation:0,hidden:true};let count=0;
   for(const source of ['FRAME','PATTERN','DUMMY']){
    let s=E.dispatch(E.initial(),{type:'TRACE_INSTALL',source,eye:'R',mount:'standard',rigidity:'normal'});
    s=E.dispatch(s,{type:'TRACE_FINISH'});s=E.dispatch(s,{type:'TRACE_RUN',source,side:source==='DUMMY'?'L':'R'});
    const index=s.scan.plan.findIndex(p=>p.kind==='sweep'),start=s.scan.plan.slice(0,index).reduce((n,p)=>n+p.duration,0);
    const read=()=>['r-scan','probe','rotor','edge-rail','detail-pin','detail-needle','progress'].map(id=>{
     const n=document.querySelector('[data-tv='+id+']');return [n.getAttribute('stroke-dasharray'),n.getAttribute('transform'),n.getAttribute('d')];
    });
    for(const t of [.1,.5,.9]){
     const current=E.dispatch(s,{type:'TRACE_TICK',delta:start+2.4*t});
     view.update(current,{...o,reducedMotion:false});const normal=JSON.stringify(read());
     view.update(current,{...o,reducedMotion:true});if(JSON.stringify(read())!==normal)throw Error('Reduced motion jumped to stage end '+source+'/'+t);count++;
    }
   }return count;
  })()`);
  assert.equal(comparisons,9);await action('reset');assert.deepEqual(errors,[]);
 });
 fs.writeFileSync(path.join(root,'test-results/tracing-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:18,checks,errors},null,2));
};
