const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const checks=[],action=a=>click('[data-action="'+a+'"]'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
 await evaluate(`document.documentElement.style.scrollbarGutter='stable';window.maintAudit={};const dispatch=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>(maintAudit.last=dispatch(c,e));const create=LAB.demoPlayer.create;LAB.demoPlayer.create=id=>(maintAudit.demo=create(id));`);
 const state=()=>evaluate('JSON.parse(JSON.stringify(maintAudit.last.state))');
 const screenSize=()=>evaluate(`(()=>{const b=document.querySelector('.lcd-bezel').getBoundingClientRect(),l=document.querySelector('#lcd').getBoundingClientRect();return {outerWidth:b.width,outerHeight:b.height,lcdWidth:l.width,lcdHeight:l.height};})()`);
 const sameSize=(a,b)=>{for(const key of Object.keys(a))assert.ok(Math.abs(a[key]-b[key])<.1,JSON.stringify({key,before:a,after:b}));};
 async function check(name,f){await f();checks.push(name);console.log('PASS',name);}
 async function waterGeometry(){
  const result=await evaluate(`(()=>{
   const group=document.querySelector('[data-mv=water]'),counts={},tracks=[...group.querySelectorAll('[data-water-kind]')];
   let clearance=Infinity,mirrorError=0,curled=0;
   for(const p of tracks){
    const key=p.dataset.waterKind+'-'+p.dataset.waterSide;counts[key]=(counts[key]||0)+1;
    const length=p.getTotalLength(),other=tracks.find(q=>q.dataset.waterKind===p.dataset.waterKind&&q.dataset.waterLane===p.dataset.waterLane&&q.dataset.waterSide!==p.dataset.waterSide);
    if(p.dataset.waterKind==='lower'&&(p.getAttribute('d').match(/A/g)||[]).length===2)curled++;
    for(let i=0;i<=200;i++){
     const a=p.getPointAtLength(length*i/200),b=other.getPointAtLength(other.getTotalLength()*i/200);
     clearance=Math.min(clearance,Math.hypot(a.x,a.y));mirrorError=Math.max(mirrorError,Math.hypot(a.x+b.x,a.y-b.y));
    }
   }
   const parallel=['L','R'].map(side=>{
    const lanes=tracks.filter(p=>p.dataset.waterKind==='upper'&&p.dataset.waterSide===side).map(p=>{const a=p.getPointAtLength(0),b=p.getPointAtLength(p.getTotalLength()),length=Math.hypot(b.x-a.x,b.y-a.y);return {a,x:(b.x-a.x)/length,y:(b.y-a.y)/length};});
    return lanes.slice(1).map((p,i)=>({dot:p.x*lanes[0].x+p.y*lanes[0].y,spacing:Math.hypot(p.a.x-lanes[i].a.x,p.a.y-lanes[i].a.y),startOffset:Math.abs((p.a.x-lanes[0].a.x)*lanes[0].x+(p.a.y-lanes[0].a.y)*lanes[0].y)}));
   }).flat();
   return {counts,clearance,mirrorError,curled,parallel,offset:+group.getAttribute('stroke-dashoffset'),turn:maintAudit.last.state.maintenance.dressing.turn,clip:group.getAttribute('clip-path')};
  })()`);
  assert.deepEqual(result.counts,{'upper-L':3,'upper-R':3,'lower-L':2,'lower-R':2});
  assert.ok(result.clearance>49.58,JSON.stringify(result));assert.ok(result.mirrorError<.02,JSON.stringify(result));assert.equal(result.curled,4);assert.equal(result.clip,'url(#maintenance-water-outside)');
  for(const lane of result.parallel){assert.ok(lane.dot>.999999,JSON.stringify(lane));assert.ok(Math.abs(lane.spacing-8)<.003,JSON.stringify(lane));assert.ok(lane.startOffset<.003,JSON.stringify(lane));}
  assert.ok(Math.abs(result.offset+result.turn*.2)<1e-6,'Water moves at one quarter of the original visual speed');
 }
 async function menu(index){await action('reset');await action('screen');for(let i=0;i<index;i++)await action('down');}
 async function dressingDrawing(contact=false){
  await evaluate(`LAB.application.reveal("#handling-display")`);await sleep(80);
  const r=await evaluate(`(()=>{
   const svg=document.querySelector('.maintenance-svg'),stick=svg.querySelector('[data-mv=stick]'),face=svg.querySelector('[data-mv=stick-end]'),hands=svg.querySelector('[data-mv=hands]'),label=svg.querySelector('[data-mv=tool-label]'),status=svg.querySelector('[data-mv=bottom]');
   const matrix=stick.transform.baseVal.consolidate().matrix,p=face.getPointAtLength(face.getTotalLength()/2),box=label.getBBox(),line=status.getBBox();
   const palm=[...hands.querySelectorAll('path')].map(p=>p.getAttribute('d')),original=[...document.querySelectorAll('[data-handling-part=hand] path')].map(p=>p.getAttribute('d'));
   return {samePalm:JSON.stringify(palm)===JSON.stringify(original)&&palm.length===2,twoHands:status.textContent.includes('双手握持'),font:getComputedStyle(label).fontFamily,screenFont:getComputedStyle(document.querySelector('#handling-display')).fontFamily,fonts:[...svg.querySelectorAll('text')].every(t=>getComputedStyle(t).fontFamily===getComputedStyle(label).fontFamily),held:stick.contains(hands)&&stick.contains(svg.querySelector('[data-mv=end-leader]')),endX:p.x+matrix.e,clear:box.y+box.height<line.y,inside:box.x+box.width<480&&line.x+line.width<480,label:label.textContent};
  })()`);
  assert.equal(r.font,r.screenFont);assert.ok(r.samePalm&&r.twoHands&&r.fonts&&r.held&&r.clear&&r.inside,JSON.stringify(r));assert.match(r.label,/修整棒/);
  if(contact)assert.ok(Math.abs(r.endX-223)<.01,'stick end meets main wheel perimeter');
 }
 async function shot(selector,name){await evaluate(`LAB.application.reveal(${JSON.stringify(selector)});document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center'})`);await sleep(80);const clip=await evaluate(`(()=>{const b=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:b.x+scrollX,y:b.y+scrollY,width:b.width,height:b.height,scale:1};})()`);const image=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(image.data,'base64'));}
 await check('menu previews replace normal SVG without starting and exit restores default handling',async()=>{
  for(const index of [1,4,5]){await menu(index);assert.equal((await state()).maintenance.dressing.running,false);const p=await evaluate(`(()=>{const v=document.querySelector('.handling-viewport'),s=[...v.querySelectorAll(':scope > svg')];return {visible:s.map(x=>getComputedStyle(x).display),message:document.querySelector('.handling-message').textContent};})()`);assert.deepEqual(p.visible,['none','block']);assert.match(p.message,/不会启动/);await action('form');assert.ok(['DRESSING','AXIS_ADJUST','PD_ADJUST'].includes((await state()).screen));await action('form');await action('screen');await action('screen');assert.equal(await evaluate('getComputedStyle(document.querySelector(".maintenance-svg")).display'),'none');}
  // Compare the complete frame as well as the SVG: a fixed viewBox alone misses added footer content.
  for(let index=0;index<7;index++){await menu(index);const size=await screenSize();await action('form');sameSize(size,await screenSize());}
  await menu(1);await dressingDrawing();await shot('#handling-display','maintenance-handheld-preview.png');
 });
 await check('axis six groups edit cancel and contextual navigation work with real buttons',async()=>{
  await menu(4);await action('form');assert.equal(await evaluate('document.querySelector("#topic-select").value'),'axisAdjustment');await action('plus');assert.equal((await state()).maintenance.axis.PLA_bevel,.05);await action('maint-cancel');assert.equal((await state()).maintenance.axis.PLA_bevel,0);await action('form');const ids=[];for(let i=0;i<6;i++){ids.push((await state()).maintenance.cursor);await action('down');}assert.equal(new Set(ids).size,6);await action('study-jump');assert.equal(await evaluate('document.activeElement.parentElement.id'),'maintenance-study');await shot('#lcd','maintenance-axis-lcd.png');await shot('#handling-display','maintenance-axis-view.png');
 });
 await check('PD has both real rows with correct tilt increment, separate constant and no text overlap',async()=>{
  await menu(5);await action('form');await action('down');await action('plus');assert.equal((await state()).maintenance.tilt,5.5);assert.equal((await state()).maintenance.pd,0);assert.equal(await evaluate('document.querySelector("[data-mv=tilt]").style.display'),'');const bad=await evaluate(`(()=>[...document.querySelectorAll('#lcd [data-menu-item]')].filter(r=>{const t=[...r.querySelectorAll('text')].slice(1).map(n=>n.getBBox());return t[0].x+t[0].width>=t[1].x||t[1].x+t[1].width>640;}).length)()`);assert.equal(bad,0);await shot('#lcd','maintenance-pd-lcd.png');await shot('#handling-display','maintenance-tilt-view.png');
 });
 await check('help mode explains maintenance controls without changing machine or starting animation',async()=>{
  await menu(1);await action('form');const before=JSON.stringify(await state());await action('panel-help');for(const a of ['start','sfb','stop','form','cover','retouch'])await action(a);assert.equal(JSON.stringify(await state()),before);assert.match(await evaluate('document.querySelector("#key-help").textContent'),/修整|砂轮/);
  for(const a of ['up','down','minus','plus']){await action(a);assert.match(await evaluate('document.querySelector("#key-help").textContent'),/没有方向光标/);assert.equal(JSON.stringify(await state()),before);}await action('panel-help');
 });
 await check('dressing retains independent guidance, direction feedback and navigation without enlarging the screen',async()=>{
  await menu(1);await action('form');const before=await state(),lcd=await evaluate('document.querySelector("#lcd").innerHTML');
  assert.equal(await evaluate('document.querySelector(".lcd-bezel").children.length'),2);
  assert.equal(await evaluate('document.querySelector(".lcd-bezel #operation-guide")'),null);
  const size=await screenSize();
  for(const [a,prefix] of [['up','↑'],['down','↓'],['minus','←'],['plus','→']]){await action(a);const text=await evaluate('document.querySelector("#teaching-feedback").textContent');assert.ok(text.startsWith(prefix));assert.match(text,/没有方向光标/);assert.deepEqual((await state()).maintenance,before.maintenance);sameSize(size,await screenSize());}
  await evaluate('document.querySelector("[data-machine-keyboard]").focus()');
  for(const [key,n,prefix] of [['ArrowUp',38,'↑'],['ArrowDown',40,'↓'],['ArrowLeft',37,'←'],['ArrowRight',39,'→']]){
   await call('Input.dispatchKeyEvent',{type:'keyDown',key,code:key,windowsVirtualKeyCode:n});await call('Input.dispatchKeyEvent',{type:'keyUp',key,code:key,windowsVirtualKeyCode:n});
   assert.deepEqual((await state()).maintenance,before.maintenance);const text=await evaluate('document.querySelector("#teaching-feedback").textContent');assert.ok(text.startsWith(prefix));assert.match(text,/没有方向光标/);sameSize(size,await screenSize());
  }
  assert.equal(await evaluate('document.querySelector("#lcd").innerHTML'),lcd);
  const unchanged=JSON.stringify(await state());await click('#operation-guide [data-action="dressing-tools-jump"]');assert.equal(await evaluate('document.activeElement.id'),'dressing-tools');assert.equal(await evaluate('document.querySelector("#maintenance-study").open'),true);await action('dressing-panel-jump');assert.equal(await evaluate('document.activeElement.hasAttribute("data-machine-keyboard")'),true);assert.equal(JSON.stringify(await state()),unchanged);
  await shot('.lcd-bezel','maintenance-dressing-lcd.png');await shot('#operation-guide','maintenance-dressing-guidance.png');await action('form');sameSize(size,await screenSize());await action('down');assert.equal((await state()).menuCursor,'SIZE_ADJUST');
 });
 await check('all five demos complete through UI and restore the original workorder',async()=>{
  await action('reset');await action('screen');const before=JSON.stringify(await state());
  for(const id of ['axis-adjustment','pd-adjustment','wheel-dressing','sfb-dressing','flat-tilt']){
   await click('#maintenance-study [data-demo-id="'+id+'"]');await action('demo-pause');for(let i=0;i<12;i++){if(await evaluate('maintAudit.demo.status==="complete"'))break;await action('demo-next');}
   assert.equal(await evaluate('maintAudit.demo.status'),'complete',id);assert.equal(await evaluate('maintAudit.demo.definition.check(maintAudit.demo.controller.state).every(x=>x.met)'),true,id);await action('demo-exit');await action('screen');await action('screen');await action('screen');assert.equal(JSON.stringify((await state()).maintenance),JSON.stringify(JSON.parse(before).maintenance));
  }
 });
 await check('PD takeover runs a new trial and real measurement controls record independent residual',async()=>{
  await select('topic-select','pdAdjustment');await click('#help-content [data-action="demo-start-practice"][data-demo-id="pd-adjustment"]');for(let i=0;i<10;i++)await action('plus');await action('form');await action('screen');await action('screen');for(const a of ['new-blank','block','mount','clamp','cover','start','finish','cover','clamp','mount'])await action(a);
  await select('maint-kind','PD');await action('maint-read');assert.equal(+await evaluate('document.querySelector("#maint-value").value'),31);await action('maint-measure');const s=await state();assert.equal(s.maintenance.measurements.length,2);assert.equal(s.maintenance.measurements[0].error,-.25);assert.equal(s.maintenance.measurements[1].error,0);assert.match(await evaluate('document.querySelector("#maintenance-comparison").textContent'),/run-2/);await shot('#maintenance-study','maintenance-comparison.png');await action('demo-exit');
 });
 await check('maintenance readings and history follow the selected reviewed run, not the current eye',async()=>{
  const result=await evaluate(`(()=>{
   const host=document.createElement('details'),sent=[],study=LAB.maintenanceStudy.create(host,e=>sent.push(e)),demo=LAB.demoPlayer.create('pd-adjustment');
   for(let i=0;demo.status!=='complete'&&i<20;i++)LAB.demoPlayer.next(demo);
   const s=structuredClone(demo.controller.state),first=s.runs[0],last=s.runs.at(-1),q=id=>host.querySelector('#'+id),button=a=>host.querySelector('[data-action="'+a+'"]');
   if(demo.status!=='complete'||!first||first===last||s.maintenance.measurements.length!==2)throw Error('measurement fixture incomplete');
   s.practiceMode='independent';s.eye=first.eye;s.reviewedRunIds=[first.runId];q('maint-kind').value='PD';
   study.render(s,{answersHidden:false});q('maint-value').value='999';study.render(s,{answersHidden:false});study.action('maint-read');
   const denied={read:button('maint-read').disabled,record:button('maint-measure').disabled,value:q('maint-value').value,hint:q('maint-hint').textContent,history:q('maintenance-comparison').textContent,sent:sent.length};
   q('maint-run').value=first.runId;q('maint-run').dispatchEvent(new Event('change'));study.action('maint-read');
   const allowed={read:button('maint-read').disabled,value:q('maint-value').value};
   s.reviewedRunIds.push(last.runId);q('maint-run').value=last.runId;q('maint-run').dispatchEvent(new Event('change'));study.action('maint-read');
   const submitted={read:button('maint-read').disabled,value:q('maint-value').value,history:q('maintenance-comparison').textContent};
   study.render(s,{answersHidden:true});const currentHidden={value:q('maint-value').value,history:q('maintenance-comparison').textContent};
   return {denied,allowed,submitted,currentHidden,first:first.runId,last:last.runId};
  })()`);
  assert.ok(result.denied.read&&result.denied.record);assert.equal(result.denied.value,'');assert.equal(result.denied.sent,0);assert.doesNotMatch(result.denied.hint,/目标/);
  assert.ok(result.denied.history.includes(result.first));assert.ok(!result.denied.history.includes(result.last));assert.equal(result.allowed.read,false);assert.notEqual(result.allowed.value,'');
  assert.equal(result.submitted.read,false);assert.notEqual(result.submitted.value,'');assert.ok(result.submitted.history.includes(result.last));assert.equal(result.currentHidden.value,'');assert.ok(!result.currentHidden.history.includes(result.first));
 });
 await check('free dressing animates with real time, rejects wrong stick and requires retract before wash',async()=>{
  await menu(1);await action('form');await select('dress-wheel','GLASS');await action('dress-select');await action('start');assert.equal((await state()).maintenance.dressing.running,false);await select('dress-tool','WA80K');await action('dress-select');await action('start');await waterGeometry();const flowA=await evaluate('document.querySelector("[data-mv=water]").getAttribute("stroke-dashoffset")');await sleep(160);const flowB=await evaluate('document.querySelector("[data-mv=water]").getAttribute("stroke-dashoffset")');assert.notEqual(flowA,flowB,'Water advances with the dressing clock');await shot('#handling-display','maintenance-water-flow.png');await action('retouch');assert.equal(await evaluate('document.querySelector("[data-mv=chamber]").style.display'),'none');await action('retouch');assert.equal((await state()).maintenance.dressing.chamber,true);await action('dress-wet');await action('start');await action('dress-contact');const a=await evaluate('document.querySelector("[data-mv=wheel-turn]").getAttribute("transform")');await sleep(250);const b=await evaluate('document.querySelector("[data-mv=wheel-turn]").getAttribute("transform")');assert.notEqual(a,b);await action('start');assert.equal((await state()).maintenance.dressing.water,false);await sleep(5100);assert.ok((await state()).maintenance.dressing.elapsed>=5);await dressingDrawing(true);await shot('#handling-display','maintenance-dressing-view.png');await action('dress-contact');await action('start');await action('stop');assert.equal((await state()).maintenance.dressing.log.at(-1).passes,1);assert.equal(await evaluate('document.querySelector("[data-mv=water]").style.display'),'none','STOP removes water immediately');const stopped=await evaluate('document.querySelector("[data-mv=wheel-turn]").getAttribute("transform")');await sleep(200);assert.equal(await evaluate('document.querySelector("[data-mv=wheel-turn]").getAttribute("transform")'),stopped);await action('form');assert.equal((await state()).screen,'MENU');
 });
 await check('SFB extends and retracts and restored running maintenance is stopped',async()=>{
  await action('form');await select('dress-wheel','SFB');await select('dress-tool','WA320K');await action('dress-select');await action('sfb');assert.equal((await state()).maintenance.dressing.extended,true);assert.equal(await evaluate('document.querySelector("[data-mv=sfb-head]").getAttribute("transform")'),'translate(0 0)');await waterGeometry();assert.equal(await evaluate('document.querySelector("[data-mv=water]").getAttribute("transform")'),'translate(175 108) scale(0.5)');await shot('#handling-display','maintenance-sfb-view.png');const saved=await evaluate(`(()=>{const text=LAB.session.export(maintAudit.last),r=LAB.session.import(text);return {version:JSON.parse(text).replayVersion,running:r.state.maintenance.dressing.running,water:r.state.maintenance.dressing.water,extended:r.state.maintenance.dressing.extended,paused:r.resumedPaused};})()`);assert.deepEqual(saved,{version:23,running:false,water:false,extended:false,paused:true});await action('stop');assert.equal((await state()).maintenance.dressing.extended,false);assert.equal(await evaluate('document.querySelector("[data-mv=sfb-head]").getAttribute("transform")'),'translate(0 37)');
 });
 await check('three maintenance pages fit five widths and three themes without overflow and keep LCD size',async()=>{
  for(const index of [1,4,5]){await menu(index);await action('form');for(const width of [320,430,760,1440,1920])for(const theme of ['warm','graphite','black']){
   await click('[data-theme-choice="'+theme+'"]');await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
   const result=await evaluate(`(()=>{const p=document.querySelector('#maintenance-study'),b=p.getBoundingClientRect();return {overflow:document.documentElement.scrollWidth-innerWidth,inside:[...p.querySelectorAll('input,select,button')].filter(x=>x.getBoundingClientRect().width>0).every(x=>{const r=x.getBoundingClientRect();return r.left>=b.left-.5&&r.right<=b.right+.5;}),viewBox:document.querySelector('#lcd svg').getAttribute('viewBox'),finite:!(/NaN|Infinity|undefined/.test(document.querySelector('#handling-display').innerHTML))};})()`);
   assert.ok(result.overflow<=1&&result.inside&&result.finite,JSON.stringify({index,width,theme,...result}));assert.equal(result.viewBox,'0 0 640 360');
   const size=await screenSize();await action('form');sameSize(size,await screenSize());await action('form');sameSize(size,await screenSize());
   await sleep(40);const frame=await evaluate(`(()=>{const b=document.querySelector('.lcd-bezel').getBoundingClientRect(),k=document.querySelector('.keyboard-scroll').getBoundingClientRect(),g=document.querySelector('#operation-guide');return {clear:b.bottom<=k.top+1,left:b.left,right:b.right,guideFits:g.scrollWidth<=g.clientWidth+1};})()`);
   assert.ok(frame.clear&&frame.guideFits&&frame.left>=0&&frame.right<=width+1,JSON.stringify({width,theme,frame}));
   if(index===1&&width===320&&theme==='black')await shot('.lcd-bezel','maintenance-dressing-lcd-mobile.png');
  }}
 });
 await check('reduced motion keeps maintenance state meaningful and offline browser has no exceptions',async()=>{
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await menu(1);await action('form');await action('start');assert.equal(await evaluate('document.querySelector("[data-mv=water]").getAttribute("stroke-dashoffset")'),'0');const p=await evaluate('document.querySelector("[data-mv=wheel-turn]").getAttribute("transform")');await sleep(300);assert.equal(await evaluate('document.querySelector("[data-mv=wheel-turn]").getAttribute("transform")'),p);assert.match(await evaluate('document.querySelector(".handling-message").textContent'),/供水/);await action('stop');assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(x=>/^https?:/.test(x)),[]);
 });
 fs.writeFileSync(path.join(root,'test-results/maintenance-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:12,checks,errors},null,2));
};
