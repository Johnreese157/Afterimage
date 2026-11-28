const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors}){
 const checks=[],sleep=ms=>new Promise(r=>setTimeout(r,ms)),action=a=>click('[data-action="'+a+'"]');
 await evaluate(`window.evidenceAudit={};const old=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>(evidenceAudit.last=old(c,e));const style=document.createElement('style');style.textContent='*{scroll-behavior:auto!important}';document.head.append(style);`);
 const state=()=>evaluate('JSON.parse(JSON.stringify(evidenceAudit.last.state))'),text=()=>evaluate('document.querySelector("#section-content").textContent');
 const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
 const measure=selector=>evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)}),r=e.getBoundingClientRect();return {visible:e.checkVisibility(),size:[r.width,r.height]};})()`);
 async function size(mode='machine'){
  await evaluate('LAB.application.reveal(".lcd-bezel")');await settle();const lcd=await measure('.lcd-bezel');
  await evaluate('LAB.application.reveal("#handling-display")');await action('view-'+mode);await settle();const handling=await measure('#handling-display');
  for(const [surface,box] of [['instrument',lcd],['observation',handling]])assert.ok(box.visible&&box.size.every(n=>n>0),surface+' must be shown before comparing its actual dimensions: '+JSON.stringify(box));
  return [handling.size,lcd.size];
 }
 async function test(name,f){await f();checks.push(name);console.log('PASS',name);}
 async function shot(selector,name){await evaluate(`LAB.application.reveal(${JSON.stringify(selector)})`);await settle();const metrics=await evaluate(`({width:innerWidth,height:innerHeight,target:document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect().height})`);await call('Emulation.setDeviceMetricsOverride',{width:metrics.width,height:Math.max(metrics.height,Math.ceil(metrics.target+90)),deviceScaleFactor:1,mobile:false});await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'start',behavior:'instant'});new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`);const image=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(image.data,'base64'));await call('Emulation.setDeviceMetricsOverride',{width:metrics.width,height:metrics.height,deviceScaleFactor:1,mobile:false});await settle();}
 await test('unloaded and 2D evidence is accessible outside both unchanged screens',async()=>{
  await action('reset');const dims=await size();assert.match(await text(),/先完成描形/);await click('#section-content .geometry-evidence summary');await click('[data-action="trace"][data-side="BOTH"]');await action('load');assert.match(await text(),/本眼没有 三维坐标/);assert.equal(await evaluate('document.querySelector("#section-content .geometry-evidence").open'),true);assert.deepEqual(await size(),dims);assert.match(await text(),/布局范围直径.*未验证/);
 });
 await test('actual XYZ acquisition exposes separate lengths and supported fit without altering MENU Length',async()=>{
  await select('case-select',await evaluate('LAB.data.cases.find(c=>c.frame.curve3D).id'));await click('[data-action="trace"][data-side="BOTH"]');await action('load');const expected=await evaluate('LAB.assessment.traceGeometry(evidenceAudit.last.state)');assert.equal(expected.xyz.available,true);assert.match(await text(),/三维坐标 投影周长/);assert.ok((await text()).includes(expected.xyz.spatialPerimeterMm.toFixed(3)));assert.ok((await text()).includes('镜框弯度 '+expected.frameCurve.curve.toFixed(1)));await evaluate('document.querySelector("#section-content .geometry-evidence").open=true');await shot('#section-content','geometry-evidence-xyz.png');
 });
 await test('height profile has a closed seam and synchronized moving probe in the fixed analog display',async()=>{
  await action('reset');await select('tracing-mount','goggle');await action('trace-install');await action('trace-finish');await action('trace-support');const dims=await size('tracer');await evaluate('document.querySelector("[data-action=trace][data-side=R]").click()');
  for(let i=0;i<80;i++){if(await evaluate('LAB.tracing.phase(evidenceAudit.last.state).kind === "sweep"'))break;await sleep(50);}
  assert.equal(await evaluate('document.querySelector("[data-tv=z-probe]").style.display'),'');const x=await evaluate('Number(document.querySelector("[data-tv=z-probe]").getAttribute("cx"))');await sleep(140);assert.ok(await evaluate('Number(document.querySelector("[data-tv=z-probe]").getAttribute("cx"))')>x);assert.match(await evaluate('document.querySelector("[data-tv=detail-note]").textContent'),/高度独立缩放/);
  const current=await size('tracer');assert.ok(current.every((box,i)=>box.every((n,j)=>Math.abs(n-dims[i][j])<=1)),JSON.stringify({dims,current})); // Fractional flex rounding may differ by one CSS pixel.
  await shot('#handling-display','geometry-evidence-height.png');await action('trace-finish');assert.equal(await evaluate('document.querySelector("[data-tv=z-probe]").style.display'),'none');
 });
 await test('completed record and exported report retain their evidence when current controls change',async()=>{
  await select('case-select',await evaluate('LAB.data.cases[0].id'));await click('[data-action="trace"][data-side="BOTH"]');await action('load');for(const a of ['block','mount','clamp','cover','start','finish'])await action(a);assert.equal((await state()).phase,'complete');const before=await evaluate('document.querySelector("#assessment-content").innerHTML');assert.match(before,/哪些仍未建模/);await action('material');assert.equal(await evaluate('document.querySelector("#assessment-content").innerHTML'),before);
  await evaluate(`const original=URL.createObjectURL;URL.createObjectURL=b=>{evidenceAudit.blob=b;return original(b)};`);await action('export-report');const report=await evaluate('evidenceAudit.blob.text().then(JSON.parse)'),a=report.processedRuns[0].teachingAnalysis.assessment;assert.equal(a.processingRange.fullyVerified,false);assert.equal(a.physicalEvidence.physicalQualityPredicted,false);assert.equal(a.traceGeometry.source,'FRAME');
  await evaluate('LAB.application.reveal("#assessment-content .physical-evidence");document.querySelector("#assessment-content .physical-evidence").open=true');
  assert.equal(await evaluate('document.getElementById("workspace-layer").open&&document.getElementById("workspace-layer").dataset.panel==="assessment"&&document.querySelector("#assessment-content .physical-evidence").checkVisibility()'),true);
  await shot('#assessment-content','geometry-evidence-result.png');
 });
 await test('section locator and smooth curves stay synchronized across theme-specific screen textures',async()=>{
  await select('case-select','guided-bevel');for(let i=0;i<5&&(await state()).settings.mode!=='GUI';i++)await action('mode');
  await click('[data-action="trace"][data-side="BOTH"]');for(const a of ['load','block','mount','clamp','cover','start','finish'])await action(a);
  assert.equal((await state()).phase,'awaiting');
  const read=()=>evaluate(`(()=>{const host=document.querySelector('#section-content'),loc=host.querySelector('[data-section-locator]'),line=host.querySelector('[data-section-current]');return {index:+loc.dataset.sectionLocator,chart:+line.dataset.sectionCurrent,point:host.querySelector('[data-section-position]').outerHTML,curves:[...host.querySelectorAll('[data-section-curve]')].map(p=>p.getAttribute('d')),scan:getComputedStyle(host.querySelector('.section-screen'),'::after').backgroundImage,opacity:getComputedStyle(host.querySelector('.section-screen'),'::after').opacity};})()`);
  const a=await read();assert.equal(a.index,a.chart);await action('form');const b=await read();assert.notEqual(a.index,b.index);assert.equal(b.index,b.chart);assert.notEqual(a.point,b.point);
  assert.ok(b.curves.every(d=>d.includes(' C ')&&!/NaN|Infinity/.test(d)));
  for(const theme of ['warm','graphite','black']){
   await click('[data-action="settings"]');await click('[data-theme-choice="'+theme+'"]');await evaluate('document.getElementById(AfterimagePreferences.status().dirty?"desktop-apply":"desktop-revert").click()');
   const themed=await read();
   if(theme==='black')assert.match(themed.scan,/repeating-linear-gradient/);
   else assert.equal(themed.scan,'none','Light optical surfaces have no dark CRT scanlines');
   assert.ok(+themed.opacity>0&&+themed.opacity<=.5);
   assert.deepEqual(themed.curves,b.curves,'Theme must preserve exact section curves');
   assert.equal(themed.point,b.point);assert.equal(themed.index,b.index);assert.equal(themed.index,themed.chart);
  }
  assert.match(await text(),/长度占整圈的比例/);assert.match(await text(),/间距才是厚度/);
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await shot('#section-panel','section-study-desktop.png');
  for(const width of [1000,600,375,320]){
   await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
   const layout=await evaluate(`(()=>{const h=document.querySelector('#section-panel');return {overflow:document.documentElement.scrollWidth-innerWidth,local:h.scrollWidth-h.clientWidth,screens:[...h.querySelectorAll('.section-screen svg')].map(e=>{const m=e.getScreenCTM(),r=e.getBoundingClientRect();return {equal:Math.abs(m.a-m.d)<.001,inside:[...e.querySelectorAll('text')].every(t=>{const b=t.getBoundingClientRect();return b.left>=r.left-1&&b.right<=r.right+1&&b.top>=r.top-1&&b.bottom<=r.bottom+1})}})};})()`);
   assert.ok(layout.overflow<=1&&layout.local<=1,JSON.stringify({width,layout}));assert.ok(layout.screens.every(s=>s.equal&&s.inside),JSON.stringify({width,layout}));
  }
  await shot('#section-panel','section-study-mobile.png');await action('stop');
 });
 await test('expanded evidence wraps at narrow widths and independent practice still hides answers',async()=>{
  await evaluate('document.querySelector("#section-content .geometry-evidence").open=true');for(const width of [1500,1000,600,375]){await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');const b=await evaluate(`(()=>{const e=document.querySelector('#section-content .geometry-evidence'),r=e.getBoundingClientRect();return {width:r.width,scroll:e.scrollWidth,client:e.clientWidth,page:document.documentElement.scrollWidth,viewport:innerWidth};})()`);assert.ok(b.scroll<=b.client+1,JSON.stringify(b));assert.ok(b.page<=b.viewport+1,JSON.stringify(b));}await shot('#section-content .geometry-evidence','geometry-evidence-mobile.png');await select('practice-mode','independent');assert.equal(await evaluate('document.querySelector("#section-panel").hidden'),true);assert.equal(await evaluate('document.querySelector("#assessment-content").textContent'),'');assert.deepEqual(errors,[]);
 });
 fs.writeFileSync(path.join(root,'test-results/geometry-evidence-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:6,checks,errors},null,2));
};
