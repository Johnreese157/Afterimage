const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const closeWorkspace=require('./workspace-layout-helpers.cjs')({call,evaluate}).close;
 const checks=[];
 const action=a=>click((a==='demo-start'?'#help-content ':'')+'[data-action="'+a+'"]');
 async function pointerAction(action){
  const p=await evaluate(`(()=>{const e=document.querySelector('[data-action="'+${JSON.stringify(action)}+'"]');e.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,hit:e.contains(document.elementFromPoint(x,y))};})()`);
  assert.equal(p.hit,true,'Demo toolbar pointer is not covered');
  await call('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1});
 }
 const status=()=>evaluate("document.querySelector('#demo-progress').textContent");
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await evaluate(`(()=>{window.demoAudit={};const dispatch=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>{demoAudit.previous=c;demoAudit.last=dispatch(c,e);return demoAudit.last;};})()`);
 await action('trace');await action('load');
 await select('topic-select','tracing');
 await evaluate("document.querySelector('#block-dx').value='1.7';document.querySelectorAll('#help-content details').forEach(e=>e.open=true);demoAudit.original=demoAudit.last");
 const before=await evaluate("JSON.stringify({lcd:document.querySelector('#lcd').textContent,topic:document.querySelector('#topic-select').value,details:[...document.querySelectorAll('#help-content details')].map(e=>e.open)})");
 const guidesBefore=await evaluate("JSON.stringify({checked:document.getElementById('geometry-guides').checked,grid:!!document.querySelector('#lab-stage rect[fill=\"url(#geometry-grid)\"]')})");
 await action('demo-start');await action('demo-pause');
 assert.deepEqual(await evaluate("({checked:document.getElementById('geometry-guides').checked,grid:!!document.querySelector('#lab-stage rect[fill=\"url(#geometry-grid)\"]')})"),{checked:true,grid:true});
 assert.equal(await evaluate("(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;})()"),true,'Original unsaved work remains protected');
 assert.match(await status(),/已暂停/);
 // Font fitting can occur when a hidden LCD is shown; compare its displayed values.
 const watched=await evaluate("JSON.stringify(demoAudit.last.state)");
 const lcd=await evaluate("document.querySelector('#lcd').textContent");
 await action('plus');assert.equal(await evaluate("document.querySelector('#lcd').textContent"),lcd,'Watching blocks device inputs');assert.equal(await evaluate("JSON.stringify(demoAudit.last.state)"),watched);
 await action('demo-next');assert.match(await status(),/2 \/ 4/);
 assert.equal(await evaluate('demoAudit.last.state.loaded'),false);
 await action('demo-next');assert.equal(await evaluate('demoAudit.last.state.loaded'),true);
 await action('demo-next');assert.match(await status(),/已完成/);
 await action('demo-practice');assert.match(await status(),/自己试试/);
 assert.equal(await evaluate("document.querySelector('[data-action=save-session]').disabled"),true);
 await click('[data-action="trace"][data-side="BOTH"]');await action('load');await action('demo-check');
 assert.ok(!(await evaluate("document.querySelector('#demo-check-result').textContent")).includes('○'));
 await action('demo-exit');
 assert.equal(await evaluate("JSON.stringify({checked:document.getElementById('geometry-guides').checked,grid:!!document.querySelector('#lab-stage rect[fill=\"url(#geometry-grid)\"]')})"),guidesBefore,'Demo restores the original guide preference and drawing together');
 assert.equal(await evaluate("JSON.stringify({lcd:document.querySelector('#lcd').textContent,topic:document.querySelector('#topic-select').value,details:[...document.querySelectorAll('#help-content details')].map(e=>e.open)})"),before);
 assert.equal(await evaluate("document.querySelector('#block-dx').value"),'1.7');
 await action('down');assert.equal(await evaluate('demoAudit.previous===demoAudit.original'),true,'Exact original controller restored');
 checks.push('trace sequence, watch protection, practice and exact restoration');
 await select('topic-select','pd');await action('demo-start');await action('demo-pause');
 for(let i=0;i<23;i++)await action('demo-next');
 assert.match(await status(),/已完成/);
 assert.deepEqual(await evaluate('demoAudit.last.state.settings.monoPD'),{R:29,L:34});
 await action('demo-practice');
 for(let i=0;i<10;i++)await action('minus');await action('eye');for(let i=0;i<10;i++)await action('plus');
 await action('demo-check');assert.ok(!(await evaluate("document.querySelector('#demo-check-result').textContent")).includes('○'));
 checks.push('PD display, 0.25 mm physical steps, two-eye correction and practice');
 // Toolbar and targets remain usable with the notes hidden at all key layouts.
 for(const width of [320,430,760,1000,1100,1440,1920]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
  await action('demo-restart');await pointerAction('demo-pause');
  if(await evaluate('document.getElementById("workspace-layer").open')){await closeWorkspace();await new Promise(r=>setTimeout(r,100));}
  const geometry=await evaluate(`(()=>{const b=document.querySelector('#demo-controls').getBoundingClientRect();return {overflow:document.documentElement.scrollWidth-innerWidth,bar:b.height,viewport:innerHeight,buttons:[...document.querySelectorAll('.demo-buttons button')].map(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right};})};})()`);
  assert.ok(geometry.overflow<=1);assert.ok(geometry.bar<=geometry.viewport*.46);assert.ok(geometry.buttons.every(b=>b.left>=0&&b.right<=width));
  assert.equal(await evaluate("document.querySelector('#demo-controls').hidden"),false);
  if(width===1440){await action('demo-next');const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,'test-results/demo-pd.png'),Buffer.from(shot.data,'base64'));}
  if(await evaluate('document.getElementById("workspace-layer").open')){await closeWorkspace();await new Promise(r=>setTimeout(r,100));}
 }
 checks.push('seven viewport widths, folded notes, readable toolbar and no page overflow');
 await action('demo-exit');
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 // Explanations wait for acknowledgement; resumed animation advances once.
 // Pause, restart and exit must still invalidate callbacks.
 await select('topic-select','tracing');await action('demo-start');
 await new Promise(resolve=>setTimeout(resolve,2800));assert.match(await status(),/1 \/ 4/);
 await action('demo-play');
 await new Promise(resolve=>setTimeout(resolve,2800));assert.match(await status(),/2 \/ 4/);
 await action('demo-pause');const paused=await status();await new Promise(resolve=>setTimeout(resolve,2800));assert.equal(await status(),paused);
 await action('demo-restart');await action('demo-exit');const afterExit=await evaluate("document.querySelector('#lcd').textContent");
 await new Promise(resolve=>setTimeout(resolve,2800));assert.equal(await evaluate("document.querySelector('#lcd').textContent"),afterExit);
 // Capture the exact controller at entry, including any accumulated frame ticks.
 await evaluate(`(()=>{const create=LAB.session.create;LAB.session.create=(...args)=>{if(demoAudit.capture){demoAudit.originalAtEntry=demoAudit.last;demoAudit.capture=false;}return create(...args);};const dispatch=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>{if(demoAudit.captureRestore){demoAudit.restoredBase=c;demoAudit.captureRestore=false;}return dispatch(c,e);};})()`);
 await action('reset');await evaluate("document.querySelector('#block-dx').value='0'");
 await click('[data-action="trace"][data-side="BOTH"]');await action('load');await action('block');await action('mount');await action('clamp');await action('cover');await action('start');
 assert.equal(await evaluate('demoAudit.last.state.phase'),'running');
 await select('topic-select','tracing');await evaluate('demoAudit.capture=true');await action('demo-start');await action('demo-pause');
 const originalProgress=await evaluate('demoAudit.originalAtEntry.state.progress');
 await new Promise(resolve=>setTimeout(resolve,350));
 await evaluate('demoAudit.captureRestore=true');await action('demo-exit');
 await new Promise(resolve=>setTimeout(resolve,120));
 assert.equal(await evaluate('demoAudit.restoredBase===demoAudit.originalAtEntry'),true,'Running controller restored exactly');
 assert.equal(await evaluate('demoAudit.last.state.phase'),'running');
 assert.ok((await evaluate('demoAudit.last.state.progress'))-originalProgress<.05,'Demonstration time is not charged to original processing');
 await action('stop');
 for(const mode of ['stopped','complete']){
  if(mode==='complete'){await action('start');await action('finish');}
  assert.equal(await evaluate('demoAudit.last.state.phase'),mode);
  await select('topic-select','pd');await evaluate('demoAudit.capture=true');await action('demo-start');await action('demo-pause');
  // Switching lessons keeps the same original backup.
  await select('topic-select','tracing');await action('demo-start');await action('demo-pause');
  await action('demo-exit');await evaluate('demoAudit.captureRestore=true');await action('down');
  assert.equal(await evaluate('demoAudit.restoredBase===demoAudit.originalAtEntry'),true,mode+' preserved across multiple demonstrations');
 }
 checks.push('unsaved protection, running clock, stopped/completed restoration and demo switching');
 await select('practice-mode','independent');await select('topic-select','pd');
 await action('demo-start');await action('demo-pause');assert.equal(await evaluate('demoAudit.last.state.practiceMode'),'explore');
 await action('demo-exit');assert.equal(await evaluate("document.querySelector('#practice-mode').value"),'independent');
 assert.match(await evaluate("document.querySelector('#history-list').textContent"),/提交后开放/);
 checks.push('independent exercises remain separate from demonstration answers');
 // A file read started before entering a demonstration must not replace either session later.
 await evaluate(`(()=>{const input=document.querySelector('#session-file');const payload=LAB.session.export(LAB.session.create('first-night'));Object.defineProperty(input,'files',{configurable:true,value:[{size:payload.length,text:()=>new Promise(resolve=>{demoAudit.finishFile=()=>resolve(payload);})}]});input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await action('demo-start');await action('demo-pause');const activeLCD=await evaluate("document.querySelector('#lcd').textContent");
 await evaluate('demoAudit.finishFile();Promise.resolve()');
 assert.equal(await evaluate("document.querySelector('#lcd').textContent"),activeLCD);
 await action('demo-exit');assert.equal(await evaluate("document.querySelector('#practice-mode').value"),'independent');
 await evaluate("delete document.querySelector('#session-file').files");
 await select('topic-select','tracing');await action('demo-start');await action('demo-pause');
 await evaluate("demoAudit.expected=LAB.demos.find('trace-load').steps[1].expect;LAB.demos.find('trace-load').steps[1].expect=()=>false");
 await action('demo-next');assert.match(await status(),/已停止/);
 assert.match(await evaluate("document.querySelector('#demo-description').textContent"),/预期状态/);
 await evaluate("LAB.demos.find('trace-load').steps[1].expect=demoAudit.expected");
 await action('demo-restart');await action('demo-pause');await action('demo-next');assert.match(await status(),/2 \/ 4/);await action('demo-exit');
 checks.push('stale file read ignored and failed step stops safely with restart available');
 await require('./demo-modal-browser.cjs')({root,file,call,evaluate,click,select,version,errors,requests,checks});
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);
 checks.push('autoplay, pause and cancellation after restart/exit');
 fs.writeFileSync(path.join(root,'test-results/demos-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,checks,errors},null,2));
 console.log(checks);
};
