// Guard theme coverage beyond the workbench: overlays, shell and live devices.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async({root,call,evaluate,click,theme,settle,skipBoot,enterPractice})=>{
 const closeWorkspace=require('./workspace-layout-helpers.cjs')({call,evaluate}).close;
 const records=[],boot=[],running=[];
 const payload=()=>evaluate('JSON.stringify(LAB.application.capture().payload)');
 const sample=()=>evaluate(`(()=>{
  const visible=e=>e.checkVisibility()&&e.getBoundingClientRect().width>0;
  const color=e=>{for(let n=e;n;n=n.parentElement){const c=getComputedStyle(n).backgroundColor;if(c!=='rgba(0, 0, 0, 0)')return c;}return '';};
  const hosts=[...document.querySelectorAll('.machine,.machine-top,.handling-display,.manual-handling,#lcd,.workspace-layer-panel,.workspace-reader-tabs,.workspace-left-pages,.workspace-left-page,.polish-figure,.system-page,.system-console,dialog[open],.system-fields input,.system-fields select')].filter(visible);
  return {theme:document.documentElement.dataset.theme,page:LAB.application.status().page,hosts:hosts.map(e=>({selector:e.id||e.className,background:color(e),color:getComputedStyle(e).color})),overflow:document.documentElement.scrollWidth-innerWidth};
 })()`);
 function validate(s){
  assert.ok(s.hosts.length,'At least one tested surface must be visible');
  assert.ok(s.overflow<=1,'Page must not overflow: '+JSON.stringify(s));
  for(const h of s.hosts){
   const rgb=(h.background.match(/[\d.]+/g)||[]).slice(0,3).map(Number);
   assert.equal(rgb.length,3,h.selector+' has a real background');
   if(s.theme!=='black')assert.ok(Math.min(...rgb)>160,'Light surface retained a dark island: '+JSON.stringify(h));
   else assert.ok(Math.max(...rgb)<100,'Black surface lost its dark material: '+JSON.stringify(h));
  }
 }
 async function record(name){await settle();const s=await sample();validate(s);records.push({name,...s});}
 async function shot(name){await evaluate('document.activeElement.blur();scrollTo(0,0)');await settle();const r=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(r.data,'base64'));}
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 for(const language of ['zh-CN','en','ja']){
  await evaluate(`LAB.locale.set(${JSON.stringify(language)});LAB.application.navigate('main')`);
  const before=await payload();
  for(const t of ['warm','graphite','black']){
   await theme(t);await evaluate('LAB.application.navigate("main")');
   for(const station of ['trace','block','edge','inspect']){
    await click(`[data-workspace-action="station"][data-value="${station}"]`);
    await click('[data-workspace-action="view"][data-value="mechanism"]');await record(language+'-'+t+'-'+station);
   }
   for(const panel of ['order','tools','teach','coach','library','context','motion','traceError','calibration','polishing','maintenance','size','bevel','daily','faults','section','assessment','review','history']){
    const inline=['teach','coach','library','context','motion'].includes(panel);
    const page=panel==='motion'?'observation':panel==='library'?'manual':'guide';
    const entry=inline?`[data-workspace-action="page"][data-value="${page}"]`:`[data-workspace-action="open"][data-value="${panel}"]`;
    await click(entry);
    if(panel==='coach'||panel==='context')await click(`[data-workspace-action="guide-section"][data-value="${panel}"]`);
    assert.equal(await evaluate('document.getElementById("workspace-layer").open'),!inline,'Only deep references use a modal layer: '+panel);
    if(inline)assert.equal(await evaluate('document.getElementById("main").dataset.leftPage'),page,'Inline destinations use their corresponding nonmodal page');
    if(panel==='motion')assert.equal(await evaluate('document.querySelector(".workspace-observation-foot #speed-select").checkVisibility()'),true,'Animation controls are directly visible in the observation footer');
    await record(language+'-'+t+'-'+panel);
    if(inline)await click('[data-workspace-action="page"][data-value="observation"]');
    else await closeWorkspace();
   }
   for(const page of ['new-page','saves-page','menu-page']){
    await evaluate(`LAB.application.navigate(${JSON.stringify(page)})`);await record(language+'-'+t+'-'+page);
    if(language==='en'&&page==='menu-page')await shot(`theme-${t}-terminal.png`);
   }
   await click('[data-action="settings"]');await record(language+'-'+t+'-settings');await click('#settings-dialog .dialog-close');
   await evaluate('LAB.application.navigate("saves-page");document.querySelector("#saves-page [data-shell=profile-create]").click()');
   await record(language+'-'+t+'-dialog');await click('#shell-cancel');
   assert.equal(await payload(),before,'Menus, theme and language must preserve the full device session');
  }
 }
 // Exercise the current controller while its animation is active, never a replacement device.
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 await evaluate(`LAB.locale.set('zh-CN');LAB.application.navigate('main');window.themeClock={advance:0};const originalThemeDispatch=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>{if(e.type==='TICK'){if(!themeClock.advance)return c;e={...e,delta:themeClock.advance};themeClock.advance=0;}themeClock.last=originalThemeDispatch(c,e);return themeClock.last;};`);
 const action=a=>click(`[data-action="${a}"]`);
 await action('reset');await click('[data-action="trace"][data-side="BOTH"]');await action('load');
 for(const a of ['block','mount','clamp','cover','start'])await action(a);
 await evaluate('themeClock.advance=.3');
 for(let i=0;i<100&&await evaluate('themeClock.advance!==0');i++)await new Promise(r=>setTimeout(r,20));
 assert.equal(await evaluate('themeClock.last.state.phase'),'running');
 assert.equal(await evaluate('document.querySelector("#handling-display").dataset.stage'),'ROUGH');
 const before=await payload();
 for(const t of ['warm','graphite','black']){
  await theme(t);await new Promise(r=>setTimeout(r,220));await evaluate('LAB.application.navigate("main")');
  await click('[data-workspace-action="station"][data-value="edge"]');
  await click('[data-workspace-action="view"][data-value="mechanism"]');await record(t+'-running-mechanism');
  const colors=await evaluate(`(()=>{const n=document.querySelector('#process-tool circle');return {fill:getComputedStyle(n).fill,stroke:getComputedStyle(n).stroke,stage:document.querySelector('#handling-display').dataset.stage}})()`);
  assert.equal(colors.stage,'ROUGH');assert.equal(await payload(),before,'Theme must not reset running progress, history or operation');running.push({theme:t,...colors});
  await shot(`theme-${t}-running.png`);
 }
 assert.equal(new Set(running.map(r=>r.fill)).size,3,'Moving tool follows all three palettes');
 assert.equal(new Set(running.map(r=>r.stroke)).size,3,'Moving tool edge follows all three palettes');
 const position=await evaluate('document.querySelector("#process-tool").getAttribute("transform")');
 await evaluate('themeClock.advance=.04');await new Promise(r=>setTimeout(r,100));
 assert.notEqual(await evaluate('document.querySelector("#process-tool").getAttribute("transform")'),position,'The process animation still advances after theme changes');
 await action('stop');await action('reset');
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 // Verify the first visible boot frames after a reload use the persisted palette.
 const observer=await call('Page.addScriptToEvaluateOnNewDocument',{source:`window.themeFrames=[];function themeFrame(){const e=document.getElementById('boot-page');if(e&&!e.hidden&&themeFrames.length<12)themeFrames.push({theme:document.documentElement.dataset.theme,background:getComputedStyle(e).backgroundColor});if(themeFrames.length<12)requestAnimationFrame(themeFrame);}requestAnimationFrame(themeFrame);`});
 const reload=async()=>{
  const previous=await evaluate('performance.timeOrigin');await call('Page.reload');
  let ready=false;
  for(let i=0;i<200;i++){
   try{ready=await evaluate(`performance.timeOrigin!==${previous}&&!!globalThis.LAB?.shell?.status().ready&&themeFrames.length>=2`);}catch(e){if(!/navigated|context|destroyed/.test(e.message))throw e;}
   if(ready)break;await new Promise(r=>setTimeout(r,20));
  }
  assert.ok(ready,'Reload must reach a new document and capture boot frames');
 };
 for(const t of ['warm','graphite','black']){
  await theme(t);await reload();
  const frames=await evaluate('themeFrames');assert.ok(frames.every(f=>f.theme===t),'Every captured boot frame uses the persisted theme');
  await record(t+'-boot');await shot(`theme-${t}-boot.png`);boot.push({theme:t,frames});
  await skipBoot();await enterPractice();
 }
 const denied=await call('Page.addScriptToEvaluateOnNewDocument',{source:`window.nativeThemeGet=Storage.prototype.getItem;Storage.prototype.getItem=function(key){if(key==='le9000-color-study')throw new DOMException('Denied','SecurityError');return nativeThemeGet.call(this,key);};`});
 await reload();assert.ok((await evaluate('themeFrames')).every(f=>f.theme==='black'),'Denied preference read falls back to black before paint');
 await skipBoot();await evaluate('LAB.application.navigate("main")');await theme('graphite');
 assert.equal(await evaluate('document.documentElement.dataset.theme'),'graphite','A denied read does not disable appearance controls');
 await evaluate('Storage.prototype.getItem=window.nativeThemeGet');
 await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:denied.identifier});
 await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:observer.identifier});
 console.log('PASS complete themes: '+records.length+' surface/language states, live processing and first boot frames');
 return {records,boot,running,deniedPreferenceRead:true};
};
