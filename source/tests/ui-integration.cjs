const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHarness}=require('./dom-harness.cjs'),{root}=require('./load.cjs');
const checks=[];
async function check(name,fn){try{await fn();checks.push({name,passed:true});console.log('PASS',name);}catch(e){checks.push({name,passed:false,error:e.stack});console.error('FAIL',name,e.message);}}
(async()=>{
await check('actual bundled app starts with one viewport, consistent version and no idle timer',()=>{const h=createHarness();require('./bundle-contract.cjs').run(h.sourceHTML);require('./core-boundaries.cjs').run(require('./load.cjs').load());assert.match(h.element('lcd').innerHTML,/viewBox="0 0 640 360"/);assert.equal(h.pendingFrames(),0);assert.match(h.element('lcd-model-note').textContent,new RegExp('v'+h.ctx.LAB.identity.displayVersion.replaceAll('.','\\.')));h.click('support');assert.ok(h.element('support-content').innerHTML.includes('软件版本 '+h.ctx.LAB.identity.displayVersion+'。'));});
await check('panel MENU / SELECT / arrows / MENU operate counter and parameter screens',()=>{const h=createHarness();h.click('screen');h.click('form');assert.match(h.element('lcd').innerHTML,/Glass/);for(let i=0;i<7;i++)h.click('down');assert.match(h.element('lcd').innerHTML,/data-menu-item="TOTAL" aria-selected="true"/);h.click('form');h.click('screen');assert.match(h.element('lcd').innerHTML,/Parameter exchange mode/);h.click('plus');assert.match(h.element('lcd').innerHTML,/>0.05<\/text>/);h.click('screen');assert.match(h.element('lcd').innerHTML,/data-lcd-field="FPD"/);});
await check('POL and help mode never mutate LCD',()=>{const h=createHarness(),L=h.ctx.LAB,s=L.application.status(),payload=L.session.export(L.session.create(s.caseId,s.mode,'PC'));L.application.prepare(payload).commit();h.click('trace');h.click('load');const before=h.element('lcd').innerHTML;h.click('pol');assert.equal(h.element('lcd').innerHTML,before);assert.equal(h.element('teaching-feedback').textContent,'Type PC 兼容配置不支持抛光，抛光状态保持关闭。');assert.doesNotMatch(h.element('machine-feedback').textContent,/POL|Type PC 兼容配置不支持抛光/);h.click('panel-help');h.click('plus');assert.equal(h.element('lcd').innerHTML,before);h.click('panel-help');});
await check('actual animation loop updates AUT section and STOP cancels frames',()=>{
 const h=createHarness();['trace','load','block','mount','clamp','cover','start'].forEach(h.click);
 for(let i=0;i<=31;i++)h.frame(100+i*100);assert.match(h.element('lcd').innerHTML,/B CRV/);
 // The adapter keeps the original innerHTML string; attribute mutations must be
 // checked on live child nodes, just as the browser suite checks the real DOM.
 const line=h.element('lcd').querySelector('[data-lcd-mark="section-line"]'),before=line.getAttribute('d');
 const profile=h.element('lcd').querySelector('[data-lcd-part="profile"]'),index=profile.getAttribute('data-section-index');
 for(let i=32;i<=35;i++)h.frame(100+i*100);
 assert.equal(h.element('lcd').querySelector('[data-lcd-mark="section-line"]'),line);
 assert.notEqual(line.getAttribute('d'),before);assert.notEqual(profile.getAttribute('data-section-index'),index);
 h.click('stop');assert.equal(h.pendingFrames(),0);h.click('start');assert.equal(h.pendingFrames(),1);
 h.click('finish');assert.equal(h.pendingFrames(),0);assert.match(h.element('lcd').innerHTML,/data-lcd-field="FPD"/);
});
await check('completed result export uses current display identity and a frozen machining record',async()=>{const h=createHarness();h.finish();h.click('export-report');const r=JSON.parse(await h.blobs.at(-1).text());assert.equal(r.software,'AFTERIMAGE '+h.ctx.LAB.identity.displayVersion);assert.equal(r.processedRuns.length,1);assert.equal(r.processedRuns[0].snapshot.complete,true);});
await check('save, reset and restore preserve LCD setup and handling display',async()=>{
 const h=createHarness();['trace','load','down','plus','block','mount','clamp','cover'].forEach(h.click);
 const before=h.element('lcd').innerHTML,display=h.element('handling-display');
 assert.equal(display.getAttribute('data-mounted'),'true');assert.equal(display.getAttribute('data-clamped'),'true');
 h.click('save-session');const data=await h.blobs.at(-1).text();h.click('reset');
 assert.equal(display.getAttribute('data-mounted'),'false');assert.equal(display.getAttribute('data-cover'),'open');
 await h.restore({size:Buffer.byteLength(data),text:async()=>data});assert.equal(h.element('lcd').innerHTML,before);
 assert.equal(display.getAttribute('data-mounted'),'true');assert.equal(display.getAttribute('data-clamped'),'true');assert.equal(display.getAttribute('data-cover'),'closed');
 const notebook=createHarness(),api=notebook.ctx.LAB.application;
 const warns=()=>{let warned=false;notebook.listeners.beforeunload({preventDefault(){warned=true;}});return warned;};
 notebook.click('trace');notebook.click('load');api.stored(api.capture());assert.equal(warns(),false);
 const notes=[];let notebookDirty=false;
 // This harness runs app.js without the storage shell. Exercise its controlled
 // notebook boundary; actual write/reload/failure is covered by learning-tools-browser.
 notebook.ctx.LAB.shell={changed(){},dirty:()=>notebookDirty,rememberDiagram(value){notes.push(JSON.parse(JSON.stringify(value)));api.notebookRestore({version:1,records:notes},'test-slot');notebookDirty=true;return true;}};
 const device=api.capture().payload;api.navigate('experiment-page');notebook.click('diagram-save');
 assert.equal(notes.length,1);assert.equal(notebook.element('diagram-records').textContent,notebook.ctx.LAB.learning.text('notebookNote'));assert.equal(warns(),true);
 api.navigate('main');api.navigate('experiment-page');assert.equal(notebook.element('diagram-record-a').value,'1');
 notebook.click('diagram-export');const exported=JSON.parse(await notebook.blobs.at(-1).text());assert.equal(exported.records.length,1);
 assert.equal(api.capture().payload,device);assert.equal(warns(),true,'Download initiation does not prove persistence');
 const reloaded=createHarness();reloaded.click('trace');reloaded.click('load');reloaded.ctx.LAB.application.navigate('experiment-page');reloaded.click('diagram-export');assert.equal(JSON.parse(await reloaded.blobs.at(-1).text()).records.length,0);
 reloaded.ctx.LAB.application.notebookRestore({version:1,records:notes},'test-slot');reloaded.click('diagram-export');assert.equal(JSON.parse(await reloaded.blobs.at(-1).text()).records.length,1);
});
await check('known device prompt is separate from translated teaching explanation',()=>{const h=createHarness();h.element('case-select').value='guided-groove';h.element('case-select').handlers.change();h.click('screen');h.click('screen');assert.doesNotMatch(h.element('lcd').innerHTML,/未模拟|本版|↑ ↓/);assert.match(h.element('lcd-model-note').textContent,/参数/);});
await check('no external resources or module fetch required by release',()=>{const h=createHarness();assert.ok(!/<(?:script|link|img|iframe|source)\b[^>]*(?:src|href)\s*=\s*["'](?:https?:)?\/\//i.test(h.sourceHTML));assert.ok(!/\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\b|(?<![.\w])import\s*\(/.test(h.script));});
await check('all newly rendered LCD pages fit the same logical size',()=>{const h=createHarness();for(const action of ['screen','form','down','down','form','screen','screen']){h.click(action);assert.match(h.element('lcd').innerHTML,/viewBox="0 0 640 360"/);assert.doesNotMatch(h.element('lcd').innerHTML,/NaN|Infinity/);}});
await check('actual long-press UI schedules one confirmation tone and suppresses the following click',async()=>{
 const starts=[],stops=[];
 class Audio {constructor(){this.currentTime=1;this.state='running';this.destination={};}createOscillator(){return {frequency:{},connect(){},start:t=>starts.push(t),stop:t=>stops.push(t)};}createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(){}};}}
 const h=createHarness({manualTimers:true,AudioContext:Audio});
 const hold=(action,delay)=>{const b=h.document.querySelector(`[data-action="${action}"]`);h.listeners.pointerdown({target:b,button:0});h.fireTimer(delay);h.listeners.pointerup();b.click();};
 hold('screen',5000);assert.equal(starts.length,1);assert.equal((await h.snapshot()).screen,'LAYOUT');
 let s=await h.snapshot();while(s.settings.material!=='GLS'){h.click('material');s=await h.snapshot();}
 hold('material',1000);assert.equal(starts.length,2);assert.equal((await h.snapshot()).settings.soft,true);
 hold('material',1000);assert.equal(starts.length,3);assert.equal((await h.snapshot()).settings.soft,false);
 assert.equal(stops.length,3);
 h.click('trace');h.click('load');s=await h.snapshot();
 while(s.cursor!=='MEM'){h.click('down');s=await h.snapshot();}h.click('start');
 hold('load',1000);assert.equal(starts.length,5,'MEM still schedules two tones');
 h.click('down');assert.equal(starts.length,5,'later events must not repeat a signal');
});
await check('section locator and chart follow one section; display interpolation preserves samples and bounds',async()=>{
 const h=createHarness(),draw=h.ctx.LAB.lcdView.sectionChartPath;
 for(const values of [[0,1,4,4,2,-1],[3,3,3,3],[0,5,0,5],[9,7,2,-3]]){
  const points=values.map((y,x)=>({x:x*10,y})),path=draw(points),parts=[...path.matchAll(/C ([\d. -]+)/g)];assert.equal(parts.length,values.length-1);
  parts.forEach((m,i)=>{const q=m[1].trim().split(/\s+/).map(Number);assert.equal(q[4],points[i+1].x);assert.equal(q[5],points[i+1].y);for(const y of [q[1],q[3]])assert.ok(y>=Math.min(values[i],values[i+1])-1e-6&&y<=Math.max(values[i],values[i+1])+1e-6);});
  assert.match(draw(points,[true]),/ L 10\.0000 /,'known discontinuity remains linear');
 }
 const measure=h.ctx.LAB.lcdView.sectionPerimeter;
 const positions=measure({sections:[{point:{x:0,y:0}},{point:{x:3,y:0}},{point:{x:3,y:4}}]}).positions;
 assert.deepEqual(Array.from(positions),[0,.25,7/12,1],'percent uses cumulative 3-4-5 perimeter lengths, not point index');
 assert.doesNotMatch(draw([{x:0,y:1},{x:0,y:2},{x:2,y:3}]),/NaN|Infinity/,'coincident positions remain finite');
 h.element('case-select').value='guided-bevel';h.element('case-select').handlers.change();
 for(let i=0;i<5&&(await h.snapshot()).settings.mode!=='GUI';i++)h.click('mode');
 ['trace','load','block','mount','clamp','cover','start','finish'].forEach(h.click);
 assert.equal((await h.snapshot()).phase,'awaiting');
 const read=()=>[h.element('section-content').querySelector('[data-section-locator]').getAttribute('data-section-locator'),h.element('section-content').querySelector('[data-section-current]').getAttribute('data-section-current')];
 let before=read();assert.equal(before[0],before[1]);h.click('form');const after=read();assert.equal(after[0],after[1]);assert.notEqual(after[0],before[0]);
 assert.match(h.element('section-content').innerHTML,/不是加工进度/);assert.match(h.element('section-content').innerHTML,/间距才是厚度/);
 h.click('plus');for(let i=0;i<8;i++)h.frame(1000+i*120);const moved=read();assert.equal(moved[0],moved[1]);assert.notEqual(moved[0],after[0]);h.click('stop');
 h.element('case-select').value='executive-bevel';h.element('case-select').handlers.change();h.click('trace');h.click('load');
 const ex=h.element('section-content').querySelector('[data-section-curve="front"]').getAttribute('d');assert.match(ex,/ C /);assert.match(ex,/ L /,'actual EX zone boundary remains unsmoothed');
});
await check('Independent measurement tools do not reveal an unsubmitted eye when the current eye is submitted',async()=>{
 const h=createHarness();
 const payload=require('node:vm').runInContext(`(()=>{
  const S=LAB.session;let c=S.create('first-night','independent','PLB-2R');
  const send=(type,fields={})=>{c=S.dispatch(c,{type,...fields});};
  send('TRACE',{source:'FRAME',side:'BOTH'});send('DATA');
  for(const eye of ['R','L']){
   if(eye==='L'){send('COVER',{closed:false});send('CHUCK');send('MOUNT');send('EYE',{eye});}
   for(const type of ['BLOCK','MOUNT','CHUCK','COVER','START','FINISH'])send(type);
  }
  send('SUBMIT_REVIEW');send('COVER',{closed:false});send('CHUCK');send('MOUNT');
  return S.export(c);
 })()`,h.ctx);
 await h.restore({size:Buffer.byteLength(payload),text:async()=>payload});
 const state=await h.snapshot();assert.equal(state.eye,'L');assert.equal(state.runs.length,2);assert.equal(state.reviewedRunIds.length,1);
 for(const tool of ['size','bevel']){
  h.element(tool+'-run').value=state.runs[0].runId;h.element(tool+'-run').handlers.change();
  assert.equal(h.document.querySelector('[data-action="'+tool+'-read"]').disabled,true,tool+' unsubmitted R');
  assert.equal(h.element(tool+'-measured').disabled,true);
  const hint=h.element(tool==='size'?'size-caliper':'bevel-measure-hint').textContent;
  assert.doesNotMatch(hint,/目标宽度 [\d.]|本次试片薄处 [\d.]/);
  h.element(tool+'-run').value=state.runs[1].runId;h.element(tool+'-run').handlers.change();
  assert.equal(h.document.querySelector('[data-action="'+tool+'-read"]').disabled,false,tool+' submitted L');
 }
});
fs.writeFileSync(path.join(root,'test-results','ui-integration.json'),JSON.stringify({releaseSha256:require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,'release','FE-100-LAB-v1.0.0.html'))).digest('hex'),method:'Stateful DOM adapter executes actual release app; not a browser renderer',passed:checks.filter(x=>x.passed).length,total:checks.length,checks},null,2));if(checks.some(x=>!x.passed))process.exitCode=1;
})();
