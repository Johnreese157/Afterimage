const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const checks=[],layouts=[];
 const test=async(name,fn)=>{await fn();checks.push(name);console.log('PASS',name);};
 const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
 async function shot(name,selector='#diagram-panel'){
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:"start",behavior:"instant"})`);await settle();
  const clip=await evaluate(`(()=>{const b=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:b.x+scrollX,y:b.y+scrollY,width:b.width,height:b.height,scale:1}})()`);
  const r=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(r.data,'base64'));
 }
 await evaluate(`window.diagramController=null;const originalDiagramDispatch=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>(window.diagramController=originalDiagramDispatch(c,e));`);
 await click('[data-action="trace"][data-side="BOTH"]');await click('[data-action="load"]');
 await evaluate('window.diagramDeviceBefore=JSON.stringify(diagramController)');
 await test('experiment is a separate navigable page and keeps drafts and device state across history',async()=>{
  assert.equal(await evaluate('document.getElementById("experiment-page").hidden'),true);
  assert.equal(await evaluate('document.getElementById("main").contains(document.getElementById("diagram-panel"))'),false);
  const navigate=async page=>{
   const selector='.top-nav [data-page="'+page+'"]';
   const p=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'center',behavior:'instant'});const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,width:b.width};})()`);
   assert.ok(p.width>0,'page navigation remains visible on narrow screens');
   await call('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});
   await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1});
   await settle();
   assert.equal(await evaluate(`document.querySelector('.top-nav [aria-current="page"]').dataset.page`),page);
  };
  for(const width of [1440,430,320]){
   await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
   await navigate('experiment-page');
   assert.equal(await evaluate('document.getElementById("main").hidden&&!document.getElementById("experiment-page").hidden'),true);
   assert.equal(await evaluate('document.getElementById("diagram-title").textContent'),'试验台');
   assert.equal(await evaluate('document.getElementById("diagram-panel").textContent.includes("教学沙盘 · 不操作机器")'),false);
   assert.ok(await evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1'));
   const screenshot=await call('Page.captureScreenshot',{format:'png'});
   fs.writeFileSync(path.join(root,'test-results','experiment-page-'+width+'.png'),Buffer.from(screenshot.data,'base64'));
   await navigate('main');
  }
  await navigate('experiment-page');
  await evaluate('window.pageInput=document.getElementById("diagram-value");pageInput.value="70";pageInput.dispatchEvent(new Event("input",{bubbles:true}))');
  await navigate('main');
  const historyPage=async(direction,page)=>{
   await evaluate('history.'+direction+'()');
   let ready=false;
   for(let i=0;i<50;i++){
    ready=await evaluate(`document.querySelector('.top-nav [aria-current="page"]').dataset.page===${JSON.stringify(page)}`);
    if(ready)break;
    await new Promise(resolve=>setTimeout(resolve,20));
   }
   assert.ok(ready,'browser history changes the visible page');await settle();
  };
  await historyPage('back','experiment-page');
  assert.equal(await evaluate('pageInput===document.getElementById("diagram-value")&&pageInput.value==="70"'),true);
  await historyPage('forward','main');
  await navigate('experiment-page');
  assert.equal(await evaluate('JSON.stringify(diagramController)===diagramDeviceBefore'),true);
  await click('[data-action="diagram-reset"]');
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await settle();
 });
 await test('real keyboard input keeps focus and the same number input from first character',async()=>{
  await evaluate('window.diagramInput=document.getElementById("diagram-value");diagramInput.focus();diagramInput.select()');
  await call('Input.insertText',{text:'7'});
  assert.equal(await evaluate('document.activeElement===diagramInput&&diagramInput===document.getElementById("diagram-value")'),true);
  await call('Input.insertText',{text:'0'});
  assert.equal(await evaluate('diagramInput.value'), '70');
  assert.equal(await evaluate('document.activeElement===diagramInput&&diagramInput===document.getElementById("diagram-value")'),true);
  assert.match(await evaluate('document.querySelector(".diagram-outcome").textContent'),/右眼 输入变化 -1.00/);
 });
 await test('invalid edits report their cause and switching fields starts from baseline',async()=>{
  await evaluate('diagramInput.value="68.1";diagramInput.dispatchEvent(new Event("input",{bubbles:true}))');
  assert.match(await evaluate('document.getElementById("diagram-content").textContent'),/0.5 毫米 步长/);
  await select('diagram-field','monoPD');assert.equal(await evaluate('document.getElementById("diagram-value").value'),'31');
  assert.match(await evaluate('document.querySelector(".diagram-outcome").textContent'),/与基准相同/);
  await click('[data-action="diagram-reset"]');assert.equal(await evaluate('document.getElementById("diagram-value").value'),'68');
 });
 await test('section controls replace plan layers and select a stable physical section',async()=>{
  await select('diagram-topic','section');
  assert.equal(await evaluate('document.getElementById("diagram-layers").checkVisibility()'),false);
  assert.equal(await evaluate('document.getElementById("diagram-section").checkVisibility()'),true);
  await select('diagram-section','angle:90');
  const angle=Number((await evaluate('document.querySelector(".diagram-section-note").textContent')).match(/实际采样角 ([\d.]+)/)[1]);
  assert.ok(Math.abs(angle-90)<1,'nearest sampled section must be near the requested angle, not a fabricated exact angle');
  const before=await evaluate('document.querySelector(".diagram-section-note").textContent');
  await evaluate('const v=document.getElementById("diagram-value");v.value=".1";v.dispatchEvent(new Event("input",{bubbles:true}))');
  assert.equal(await evaluate('document.querySelector(".diagram-section-note").textContent'),before);
  await shot('diagrams-section.png');
 });
 await test('layer toggles and section changes never dispatch or alter the device',async()=>{
  await select('diagram-topic','pd');
  assert.equal(await evaluate('document.getElementById("diagram-layers").checkVisibility()'),true);
  await click('#diagram-target');
  assert.doesNotMatch(await evaluate('document.querySelector(".diagram-points").textContent'),/工单目标/);
  await click('#diagram-target');await click('#diagram-cup');
  assert.doesNotMatch(await evaluate('document.querySelector(".diagram-points").textContent'),/杯中心/);
  await click('#diagram-cup');
  assert.equal(await evaluate('JSON.stringify(diagramController)===diagramDeviceBefore'),true);
 });
 await test('loaded eye-point mode offers horizontal trial instead of false load warning',async()=>{
  await click('[data-action="form"]');await click('[data-action="form"]');
  assert.equal(await evaluate('diagramController.state.settings.fpdForm'),'EYEPOINT');
  assert.equal(await evaluate('document.getElementById("diagram-field").value'),'eyePoint');
  assert.doesNotMatch(await evaluate('document.getElementById("diagram-controls").textContent'),/先载入/);
  await click('[data-action="form"]');
 });
 await test('three themes and narrow widths retain legible text and undistorted contained SVGs',async()=>{
  for(const width of [320,390,1000,1440])for(const theme of ['warm','graphite','black']){
   await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
   await click('[data-action="settings"]');await click('[data-theme-choice="'+theme+'"]');await evaluate('document.getElementById(AfterimagePreferences.status().dirty?"desktop-apply":"desktop-revert").click()');
   // A fresh black default makes the first warm choice an actual transition.
   // Assert the final palette after the existing CSS transition, not mid-frame.
   await evaluate('Promise.all(document.querySelector("#diagram-content svg").getAnimations().map(animation=>animation.finished))');
   for(const topic of ['pd','height','section']){
    await select('diagram-topic',topic);await settle();
    const r=await evaluate(`(()=>{const svg=document.querySelector('#diagram-content svg'),m=svg.getScreenCTM(),b=svg.getBoundingClientRect();
     const text=[...svg.querySelectorAll('text')].map(e=>{const r=e.getBoundingClientRect();return {label:e.textContent,fontPixels:parseFloat(getComputedStyle(e).fontSize)*m.a,height:r.height,left:r.left,right:r.right,top:r.top,bottom:r.bottom}});
     return {overflow:document.documentElement.scrollWidth-innerWidth,scale:[m.a,m.d],box:b.toJSON(),text,body:parseFloat(getComputedStyle(document.querySelector('.diagram-outcome')).fontSize),table:parseFloat(getComputedStyle(document.querySelector('#diagram-content td')).fontSize),background:getComputedStyle(svg).backgroundColor};})()`);
    assert.ok(r.overflow<=1,JSON.stringify({width,theme,topic,r}));assert.ok(Math.abs(r.scale[0]-r.scale[1])<.001);
    assert.ok(r.body>=14&&r.table>=13);assert.ok(r.text.every(t=>t.left>=r.box.left-1&&t.right<=r.box.right+1&&t.top>=r.box.top-1&&t.bottom<=r.box.bottom+1),'SVG text outside viewport');
    assert.ok(r.text.every(t=>t.fontPixels>=11.9&&t.fontPixels<=12.2),'diagram labels remain 12px in screen space, including the ruler');
    const overlaps=r.text.flatMap((a,i)=>r.text.slice(i+1).filter(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top));
    assert.equal(overlaps.length,0,'diagram labels must not overlap');
    assert.equal(r.background,{warm:'rgb(246, 241, 232)',graphite:'rgb(224, 227, 223)',black:'rgb(33, 27, 22)'}[theme],'Teaching diagrams follow the selected theme');layouts.push({width,theme,topic,...r});
   }
  }
 });
 await test('plan legends describe merged markers and precision outside the scaled SVG',async()=>{
  await select('diagram-topic','pd');await click('[data-action="diagram-reset"]');
  assert.match(await evaluate('document.querySelector(".diagram-points").textContent'),/位置重合|位置接近，合并标记/);
  assert.match(await evaluate('document.querySelector(".diagram-model-note").textContent'),/不代表测量精度/);
  await shot('diagrams-desktop.png');
  await evaluate('const edit=document.getElementById("diagram-value");edit.value="47.5";edit.dispatchEvent(new Event("input",{bubbles:true}))');
  await shot('diagrams-trial.png');
  await shot('diagrams-trial-screen.png','.diagram-screen');
  for(const width of [1440,320]){
   await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await settle();
   const annotations=await evaluate(`(()=>{const svg=document.querySelector('#diagram-content svg'),b=svg.getBoundingClientRect(),texts=[...svg.querySelectorAll('text')].map(e=>e.getBoundingClientRect().toJSON());return {count:svg.querySelectorAll('.diagram-callout text').length,expected:document.querySelectorAll('.diagram-points li').length,inside:texts.every(r=>r.left>=b.left&&r.right<=b.right&&r.top>=b.top&&r.bottom<=b.bottom),overlaps:texts.flatMap((r,i)=>texts.slice(i+1).filter(t=>r.left<t.right&&r.right>t.left&&r.top<t.bottom&&r.bottom>t.top)).length,grid:!!svg.querySelector('#diagram-plan-grid'),glow:getComputedStyle(svg.querySelector('.diagram-optics')).filter};})()`);
   assert.equal(annotations.count,annotations.expected);assert.ok(annotations.inside);assert.equal(annotations.overlaps,0);assert.ok(annotations.grid);assert.notEqual(annotations.glow,'none');
   assert.ok(await evaluate(`document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('#diagram-content td:not(:first-child)')].every(e=>{const r=document.createRange();r.selectNodeContents(e);return r.getClientRects().length===1})`),'comparison values stay on one line without page overflow');
  }
  await shot('diagrams-mobile.png');
 });
 const editValue=async value=>evaluate(`(()=>{const e=document.getElementById('diagram-value');e.value=${JSON.stringify(String(value))};e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 await test('locked workspace configures eyes and height references without device writes',async()=>{
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1100,deviceScaleFactor:1,mobile:false});
  await evaluate("document.querySelectorAll('#diagram-panel details.diagram-workspace').forEach(e=>e.open=true);window.labDeviceBefore=JSON.stringify(diagramController);window.labBlobs=[];window.labURL=URL.createObjectURL;URL.createObjectURL=b=>{labBlobs.push(b);return labURL(b);}");
  await click('[data-action="diagram-reset"]');await click('[data-action="diagram-lock"]');
  await select('diagram-eye','L');assert.match(await evaluate('document.getElementById("diagram-baseline-status").textContent'),/左眼/);
  await select('diagram-eye','R');await select('diagram-height-form','CENTER');await select('diagram-topic','height');
  assert.match(await evaluate('document.getElementById("diagram-content").textContent'),/同一定位点的三种读数/);
  assert.match(await evaluate('document.getElementById("diagram-baseline-status").textContent'),/等效换算/);
  assert.equal(await evaluate('JSON.stringify(diagramController)===labDeviceBefore'),true);
  assert.equal(await evaluate('/\\?{3,}/.test(document.getElementById("diagram-panel").textContent)'),false);
 });
 await test('combined trials retain dependent BF inputs and support undo and removal',async()=>{
  await select('diagram-mode','combined');await select('diagram-topic','blocking');await select('diagram-value','BF');
  assert.equal(await evaluate('!!document.querySelector("#diagram-field option[value=bfChuckSide]")'),true);
  await select('diagram-field','bfChuckSide');await editValue(2);await editValue(3);await click('[data-action="diagram-undo"]');
  assert.equal(await evaluate('document.getElementById("diagram-value").value'),'2');
  await select('diagram-field','bfChuckHeight');await editValue(1);await select('diagram-field','bfChuckSide');
  await evaluate('window.combinedInput=document.getElementById("diagram-value");combinedInput.focus();combinedInput.select()');
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});
  assert.equal(await evaluate('document.activeElement===combinedInput&&combinedInput===document.getElementById("diagram-value")'),true);
  assert.equal(await evaluate('document.getElementById("diagram-field").value'),'bfChuckSide');
  assert.match(await evaluate('document.getElementById("diagram-content").textContent'),/本次输入无效/);
  await call('Input.insertText',{text:'-2'});
  assert.equal(await evaluate('document.getElementById("diagram-value").value'),'-2');
  assert.doesNotMatch(await evaluate('document.getElementById("diagram-content").textContent'),/本次输入无效/);
  await click('[data-action="diagram-remove"][data-field="bfChuckHeight"]');
  await select('diagram-topic','height');await editValue(1);
  assert.match(await evaluate('document.getElementById("diagram-change-list").textContent'),/双光/);
  await click('[data-action="diagram-remove"][data-field="height"]');
  assert.doesNotMatch(await evaluate('document.getElementById("diagram-change-list").textContent'),/定位高度/);
  assert.equal(await evaluate('JSON.stringify(diagramController)===labDeviceBefore'),true);
 });
 await test('saved A and B records export reproducible inputs and numeric differences',async()=>{
  await click('[data-action="diagram-reset"]');await select('diagram-topic','height');await editValue(0);await click('[data-action="diagram-save"]');
  await editValue(2);await click('[data-action="diagram-save"]');
  assert.match(await evaluate('document.getElementById("diagram-compare").textContent'),/2.000/);
  await click('[data-action="diagram-export"]');
  const result=await evaluate(`(async()=>{const b=JSON.parse(await labBlobs.at(-1).text());return {count:b.records.length,replay:b.records.every(r=>JSON.stringify(LAB.diagrams.metrics(LAB.diagrams.experiment(r.snapshot,r.changes,r.options).variant))===JSON.stringify(r.after)),inputs:b.records.map(r=>r.snapshot.settings.height.R)};})()`);
  assert.equal(result.count,2);assert.equal(result.replay,true);assert.equal(result.inputs[0],result.inputs[1]);
 });
 await test('sweep uses the requested range and exports all grid samples',async()=>{
  await evaluate("document.getElementById('diagram-scan-start').value='-1';document.getElementById('diagram-scan-end').value='1';document.getElementById('diagram-scan-count').value='5'");
  await select('diagram-scan-metric','inputY');await click('[data-action="diagram-scan"]');
  assert.match(await evaluate('document.getElementById("diagram-scan-result").textContent'),/实际 5 个不同网格点/);
  await click('[data-action="diagram-csv"]');const csv=await evaluate('labBlobs.at(-1).text()');
  assert.equal(csv.trim().split(/\r?\n/).length,6);assert.equal(Number(csv.trim().split(/\r?\n/)[1].split(',')[0]),-1);
  await shot('diagrams-lab-scan.png','#diagram-scan-result');
  await evaluate("document.getElementById('diagram-scan-start').value='3'");await click('[data-action="diagram-scan"]');
  assert.match(await evaluate('document.getElementById("diagram-scan-result").textContent'),/须在输入范围内且递增/);
  await evaluate("document.getElementById('diagram-scan-start').value=''");await click('[data-action="diagram-scan"]');
  assert.match(await evaluate('document.getElementById("diagram-scan-result").textContent'),/空白不是 0/);
 });
 await test('fixed scale and focused markers survive valid edits and narrow layouts',async()=>{
  await click('#diagram-fixed-scale');await select('diagram-focus','P');
  const scale=await evaluate('document.querySelector(".diagram-svg").dataset.scale');await editValue(3);
  assert.equal(await evaluate('document.querySelector(".diagram-svg").dataset.scale'),scale);
  assert.ok(await evaluate('document.querySelectorAll(".diagram-focus-ring").length')>0);
  await shot('diagrams-lab-height.png');
  for(const width of [320,430]){
   await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await settle();
   assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'expanded lab overflows');
  }
  await shot('diagrams-lab-mobile.png');
 });
 await test('locked baseline stays fixed across device changes until explicitly refreshed',async()=>{
  const label=await evaluate('document.getElementById("diagram-baseline-status").textContent');
  await click('[data-action="form"]');
  assert.equal(await evaluate('document.getElementById("diagram-baseline-status").textContent'),label);
  await click('[data-action="diagram-refresh"]');
  assert.match(await evaluate('document.getElementById("diagram-baseline-status").textContent'),/锁定基准/);
 });
 await test('sandbox frame changes synchronize supported modes and reject unsupported input',async()=>{
  await select('diagram-frame','PNT');
  assert.equal(await evaluate('document.getElementById("diagram-cut-mode").value'),'FLAT');
  assert.equal(await evaluate('document.querySelector("#diagram-cut-mode option[value=AUT]").disabled'),true);
  await select('diagram-cut-mode','AUT');
  assert.equal(await evaluate('document.getElementById("diagram-cut-mode").value'),'FLAT');
  assert.match(await evaluate('document.getElementById("diagram-baseline-status").textContent'),/不支持/);
  await select('diagram-frame','MTL');
  assert.equal(await evaluate('document.getElementById("diagram-cut-mode").value'),'AUT');
  assert.equal(await evaluate('document.querySelector("#diagram-cut-mode option[value=FLAT]").disabled'),true);
 });
 await test('scan chart recommends related axes and keeps constant values legible on every theme and narrow screens',async()=>{
  await click('[data-action="reset"]');await select('diagram-mode','single');await click('[data-action="diagram-refresh"]');
  await select('diagram-topic','pd');await select('diagram-field','fpd');await select('diagram-scan-metric','auto');
  await evaluate("document.getElementById('diagram-scan-count').value='21';window.chartDeviceBefore=JSON.stringify(diagramController)");
  await click('[data-action="diagram-scan"]');
  assert.equal(await evaluate('document.querySelector(".diagram-scan-chart").dataset.metric'),'inputX');
  assert.equal(await evaluate('document.querySelector(".diagram-scan-chart").dataset.constant'),'false');
  const points=await evaluate('[...document.querySelectorAll(".diagram-scan-point")].map(p=>Number(p.getAttribute("cy")))');
  assert.equal(points.length,21);assert.ok(points[0]<points.at(-1));
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await settle();
  await shot('diagrams-scan-horizontal.png','.diagram-scan-figure');
  await select('diagram-scan-metric','inputY');
  assert.equal(await evaluate('document.querySelector(".diagram-scan-chart").dataset.constant'),'true');
  assert.match(await evaluate('document.querySelector(".diagram-scan-summary").textContent'),/均为 2 毫米/);
  const flat=await evaluate('[...document.querySelectorAll(".diagram-scan-point")].map(p=>Number(p.getAttribute("cy")))');
  assert.ok(flat.every(y=>y===118));
  await click('[data-action="diagram-scan"]');
  assert.equal(await evaluate('document.getElementById("diagram-scan-metric").value'),'inputY','manual choice survives rescan');
  for(const theme of ['warm','graphite','black']){
   await click('[data-action="settings"]');await click('[data-theme-choice="'+theme+'"]');await evaluate('document.getElementById(AfterimagePreferences.status().dirty?"desktop-apply":"desktop-revert").click()');
   for(const width of [1440,430,320]){
    await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await settle();
    const layout=await evaluate(`(()=>{const svg=document.querySelector('.diagram-scan-chart'),box=svg.getBoundingClientRect(),texts=[...svg.querySelectorAll('text')].map(e=>{const b=e.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,size:parseFloat(getComputedStyle(e).fontSize)*svg.getScreenCTM().a};});return {inside:texts.every(t=>t.left>=box.left-1&&t.right<=box.right+1&&t.top>=box.top-1&&t.bottom<=box.bottom+1),readable:texts.every(t=>t.size>=11.8),overlaps:texts.flatMap((a,i)=>texts.slice(i+1).filter(b=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)).length,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};})()`);
    assert.ok(layout.inside&&layout.readable);assert.equal(layout.overlaps,0);assert.ok(layout.overflow<=1);
    if(theme==='black'){
     await evaluate("document.querySelector('.diagram-scan-figure').scrollIntoView({block:'center',behavior:'instant'})");await settle();
     const image=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
     fs.writeFileSync(path.join(root,'test-results','diagrams-scan-constant-'+width+'.png'),Buffer.from(image.data,'base64'));
    }
   }
  }
  await select('diagram-topic','height');
  assert.equal(await evaluate('document.getElementById("diagram-scan-metric").value'),'inputY','manual choice survives parameter change');
  await select('diagram-scan-metric','auto');
  await evaluate("document.getElementById('diagram-scan-start').value='18';document.getElementById('diagram-scan-end').value='22';document.getElementById('diagram-scan-count').value='5'");
  await click('[data-action="diagram-scan"]');
  assert.equal(await evaluate('document.querySelector(".diagram-scan-chart").dataset.metric'),'inputY');
  assert.equal(await evaluate('document.querySelector(".diagram-scan-chart").dataset.constant'),'false');
  assert.equal(await evaluate('JSON.stringify(diagramController)===chartDeviceBefore'),true);
 });
 await test('actual offline release has no runtime errors or external resources',async()=>{
  assert.deepEqual(errors,[]);assert.ok(!requests.some(u=>/^https?:/.test(u)));
 });
 fs.writeFileSync(path.join(root,'test-results','diagrams-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:17,checks,layouts,errors},null,2));
};
