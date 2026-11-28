// Additional scope/contrast coverage within the theme suite, using the real offline UI.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async({root,call,evaluate,click,select,theme,settle})=>{
 const closeWorkspace=require('./workspace-layout-helpers.cjs')({call,evaluate}).close;
 const evidence=[];
 const payload=()=>evaluate('JSON.stringify(LAB.application.capture().payload)');
 const instrument=()=>evaluate(`(()=>{
  const selectors=['#lcd','#handling-display','.machine-top','.machine-key','#boot-page','#boot-brand','#menu-page'];
  return selectors.map(s=>{const e=document.querySelector(s);return [s,...[e,...e.querySelectorAll('svg path,svg circle,svg text')].map(n=>({font:getComputedStyle(n).font,geometry:['d','cx','cy','r','x','y','viewBox'].map(a=>n.getAttribute(a))}))]});
 })()`);
 async function shot(name,selector){
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'start',behavior:'instant'});document.activeElement.blur()`);await settle();
  const clip=await evaluate(`(()=>{const b=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:b.x+scrollX,y:b.y+scrollY,width:b.width,height:b.height,scale:1}})()`);
  const result=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});
  fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(result.data,'base64'));
 }
 const readability=selector=>evaluate(`(()=>{
  const host=document.querySelector(${JSON.stringify(selector)}),rgb=s=>(s.match(/[0-9.]+/g)||[]).map(Number);
  const background=e=>{for(let n=e;n;n=n.parentElement){const c=rgb(getComputedStyle(n).backgroundColor);if(c.length===3||c[3]===1)return c.slice(0,3);}throw Error('No opaque background');};
  const lum=c=>c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
  const elements=[...host.querySelectorAll('svg text,.geometry-legend>span,[data-section-curve]')].filter(e=>e.checkVisibility()&&(e.textContent.trim()||e.hasAttribute('data-section-curve')));
  return {background:getComputedStyle(host).backgroundColor,pairs:elements.map(e=>{const c=getComputedStyle(e),f=rgb(e.localName==='path'?c.stroke:e.localName==='text'?c.fill:c.color),b=background(e),a=lum(f),z=lum(b);return {label:e.textContent||e.dataset.sectionCurve,minimum:e.localName==='path'?3:4.5,foreground:f,background:b,ratio:(Math.max(a,z)+.05)/(Math.min(a,z)+.05)};})};
 })()`);
 await click('[data-action="trace"][data-side="BOTH"]');await click('[data-action="load"]');
 for(const language of ['zh-CN','en','ja']){
  await evaluate(`LAB.locale.set(${JSON.stringify(language)})`);await theme('black');await settle();
  const original=await instrument(),before=await payload();
  for(const t of ['warm','graphite']){
   await theme(t);await settle();assert.deepEqual(await instrument(),original,'Theme changes preserve device/terminal typography and geometry');
   const logo=await evaluate("getComputedStyle(document.querySelector('.site-header .brand')).backgroundColor");
   assert.equal(logo,'rgba(0, 0, 0, 0)','Header logo has no dark tile');
   await evaluate('LAB.application.navigate("main")');await settle();
   const preview=await readability('.process-window');assert.ok(preview.pairs.length>2);
   assert.equal(preview.background,await evaluate("getComputedStyle(document.querySelector('#lcd')).backgroundColor"),'LCD and teaching preview now share the active optical theme');
   for(const p of preview.pairs)assert.ok(p.ratio>=4.5,t+' preview '+JSON.stringify(p));
   await evaluate('LAB.application.reveal("#section-panel")');await settle();
   const perimeter=await readability('#section-content .section-chart .section-screen');assert.equal(perimeter.background,preview.background);
   for(const p of perimeter.pairs)assert.ok(p.ratio>=p.minimum,t+' perimeter '+JSON.stringify(p));
   if(language==='en')await shot(`theme-${t}-en-perimeter.png`,'#section-content .section-chart');
   await closeWorkspace();
   await evaluate('LAB.application.navigate("experiment-page")');await select('diagram-topic','pd');await settle();
   const plan=await readability('.diagram-screen');assert.equal(plan.background,preview.background);
   for(const p of plan.pairs)assert.ok(p.ratio>=4.5,t+' diagram '+JSON.stringify(p));
   await shot(`theme-${t}-${language}-plan.png`,'.diagram-screen');
   await select('diagram-topic','section');await settle();
   const section=await readability('.diagram-screen');assert.equal(section.background,preview.background);
   for(const p of section.pairs)assert.ok(p.ratio>=4.5,t+' section '+JSON.stringify(p));
   await shot(`theme-${t}-${language}-section.png`,'.diagram-screen');
   await select('diagram-topic','pd');await click('[data-action="diagram-scan"]');await settle();
   const scan=await readability('.diagram-scan-figure');assert.equal(scan.background,preview.background);
   for(const p of scan.pairs)assert.ok(p.ratio>=4.5,t+' scan '+JSON.stringify(p));
   await shot(`theme-${t}-${language}-scan.png`,'.diagram-scan-figure');
   assert.equal(await payload(),before,'Appearance and read-only studies must preserve the complete device session');
   for(const width of [430,1440]){
    await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await settle();
    assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),`${language} ${t} ${width}: no page overflow`);
   }
   evidence.push({language,theme:t,preview,perimeter,plan,section,scan});
  }
 }
 await evaluate('LAB.locale.set("zh-CN");LAB.application.navigate("main")');
 await theme('warm');
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});await settle();
 const transition=await evaluate("(()=>{const c=getComputedStyle(document.querySelector('.process-window'));return {property:c.transitionProperty,duration:c.transitionDuration}})()");
 assert.equal(transition.property,'background-color, color, border-color, box-shadow');assert.ok(transition.duration.split(',').every(v=>v.trim()==='0.18s'));
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await settle();
 assert.equal(await evaluate("getComputedStyle(document.querySelector('.process-window')).transitionDuration"),'0s');
 console.log('PASS light-theme study surfaces, text contrast, three languages, device geometry and reduced motion');
 return {evidence,transition,deviceGeometryUnchanged:true,sessionUnchanged:true,reducedMotion:true};
};
