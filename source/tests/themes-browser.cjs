// Real release, same case and viewport: theme selection must affect appearance only.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests,skipBoot,enterPractice}){
 const closeWorkspace=require('./workspace-layout-helpers.cjs')({call,evaluate}).close;
 const checks=[],contrast=[];
 const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
 const theme=async (t,save=true)=>{
  await click('[data-action="settings"]');
  assert.equal(await evaluate("document.querySelector('#settings-dialog').open"),true);
  await click('[data-settings-tab=display]');await click('[data-theme-choice="'+t+'"]');
  for(const tab of await evaluate('[...document.querySelectorAll("[data-settings-tab]")].map(e=>e.dataset.settingsTab)')){
   await click('[data-settings-tab="'+tab+'"]');
   assert.equal(await evaluate(`(()=>{const d=document.querySelector('#settings-dialog'),r=d.getBoundingClientRect(),panel=d.querySelector('[data-settings-panel]:not([hidden])');return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&[...panel.querySelectorAll('button'),d.querySelector('.dialog-close')].filter(e=>e.checkVisibility()).every(e=>{e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});const b=e.getBoundingClientRect();return b.left>=r.left&&b.right<=r.right&&b.top>=r.top&&b.bottom<=r.bottom;});})()`),true,'Settings options fit viewport after opening each tab: '+tab);
  }
  await click('[data-settings-tab=display]');
  if(save)await evaluate('document.getElementById(AfterimagePreferences.status().dirty?"desktop-apply":"desktop-revert").click()');
 };
 assert.equal(await evaluate("!!document.querySelector('.offline-status,.theme-preview-note,.top-nav [data-action=learn]')"),false,'Removed header content stays removed');
 assert.equal(await evaluate("document.querySelector('.theme-preview').closest('dialog').id"),'settings-dialog');
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 async function geometry(){
  const boxes=[];
  // A reader page or narrow-screen pane can be intentionally hidden. Visit
  // each existing destination before comparing theme geometry and fonts.
  for(const selector of ['.machine','.process-window','.manual-handling','.lcd-bezel','.original-keyboard','#work-order','.learning-card']){
   const destination=selector==='.machine'?'.control-console':selector;
   await evaluate(`LAB.application.reveal(${JSON.stringify(destination)})`);await settle();
   const box=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)}),r=e.getBoundingClientRect(),c=getComputedStyle(e);return {selector:${JSON.stringify(selector)},x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,font:c.font,visible:e.checkVisibility()};})()`);
   assert.ok(box.visible&&box.width>0&&box.height>0,'Theme geometry samples a visible surface: '+selector);boxes.push(box);
   if(await evaluate('document.getElementById("workspace-layer").open')){
    await closeWorkspace();
    for(let i=0;i<60&&await evaluate('document.getElementById("workspace-layer").open');i++)await new Promise(r=>setTimeout(r,20));
    assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false,'Measurement closes the full reference layer');await settle();
   }
  }
  await evaluate('LAB.application.reveal(".process-window")');await settle();
  return boxes;
 }
 const unchanged=()=>evaluate("JSON.stringify({lcd:document.querySelector('#lcd').innerHTML,case:document.querySelector('#case-select').value,dx:document.querySelector('#block-dx').value,topic:document.querySelector('#topic-select').value})");
 await evaluate("document.querySelector('#block-dx').value='1.7'");
 for(const width of [320,430,760,1000,1440,1920]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:1200,deviceScaleFactor:1,mobile:false});await settle();
  assert.equal(await evaluate(`(()=>{const h=document.querySelector('.site-header'),r=h.getBoundingClientRect(),n=document.querySelector('.top-nav').getBoundingClientRect();return Math.abs(n.right-(r.right-parseFloat(getComputedStyle(h).paddingRight)))<1;})()`),true,'Navigation aligns with header right edge');
  const baseline=await unchanged();let first;
  for(const t of ['warm','graphite','black']){
   await theme(t);await settle();
   assert.equal(await unchanged(),baseline,'Theme must not change exercise or LCD');
   const boxes=await geometry();if(first)assert.deepEqual(boxes,first,'Themes share exact dimensions and fonts');else first=boxes;
   assert.equal(await unchanged(),baseline,'Visiting theme surfaces does not change exercise, LCD or reading topic');
   const m=await evaluate(`(()=>{const t=document.querySelector('.theme-preview').getBoundingClientRect();return {theme:document.documentElement.dataset.theme,overflow:document.documentElement.scrollWidth-innerWidth,barWidth:t.width,barRight:t.right,pressed:[...document.querySelectorAll('[data-theme-choice]')].filter(e=>e.getAttribute('aria-pressed')==='true').map(e=>e.dataset.themeChoice)};})()`);
   assert.equal(m.theme,t);assert.deepEqual(m.pressed,[t]);assert.ok(m.overflow<=1&&m.barRight<=width);
   const palette=await evaluate(`(()=>{const lcd=document.querySelector('#lcd'),handling=document.querySelector('#handling-display'),ink=document.querySelector('#lcd text:not(.lcd-inverse)'),inverse=document.querySelector('#lcd .lcd-inverse'),mark=document.querySelector('#lcd [data-lcd-selection]');return {lcd:getComputedStyle(lcd).backgroundColor,handling:getComputedStyle(handling).backgroundColor,ink:getComputedStyle(ink).fill,handlingInk:getComputedStyle(handling).color,inverse:getComputedStyle(inverse).fill,mark:getComputedStyle(mark).fill,scan:getComputedStyle(lcd,'::after').backgroundImage,handlingScan:getComputedStyle(handling,'::after').backgroundImage};})()`);
   assert.equal(palette.lcd,palette.handling);assert.equal(palette.ink,palette.handlingInk);
   assert.equal(palette.inverse,palette.lcd);assert.equal(palette.mark,palette.ink);assert.notEqual(palette.inverse,palette.ink);
   assert.equal(palette.scan,palette.handlingScan);
   checks.push({width,theme:t,geometry:boxes,palette});console.log('PASS theme dimensions, font, state and shared LCD palette',width,t);
   if(width===1920||width===430){
    await evaluate("window.scrollTo({top:0,behavior:'instant'})");await settle();
    const clip=width===1920?await evaluate("({x:0,y:0,width:innerWidth-15,height:Math.min(2400,document.querySelector('.machine').getBoundingClientRect().bottom+30),scale:1})"):null;
    const shot=await call('Page.captureScreenshot',{format:'png',...(clip?{clip,captureBeyondViewport:true}:{})});
    fs.writeFileSync(path.join(root,`test-results/theme-${t}-${width}.png`),Buffer.from(shot.data,'base64'));
    if(t==='black'){
     await click('[data-action="settings"]');await settle();
     const settingsShot=await call('Page.captureScreenshot',{format:'png'});
     fs.writeFileSync(path.join(root,`test-results/settings-${width}.png`),Buffer.from(settingsShot.data,'base64'));
     await evaluate('document.getElementById(AfterimagePreferences.status().dirty?"desktop-apply":"desktop-revert").click()');
    }
   }
  }
 }
 // Text pairs on representative reading surfaces and instrument readouts.
 for(const t of ['warm','graphite','black']){
  await theme(t);await settle();
  const pairs=await evaluate(`(()=>{
   const rgb=s=>{const c=(s.match(/[0-9.]+/g)||[]).map(Number);if(c.length<3)throw Error('Unparsed color '+s);return c;};
   const bg=e=>{for(let n=e;n;n=n.parentElement){const c=rgb(getComputedStyle(n).backgroundColor);if(c.length===3||c[3]===1)return c.slice(0,3);}return [255,255,255];};
   const luminance=c=>c.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
   return ['.workflow-section .minor-heading','.external-station .field-label','.external-station .station-note','#work-order .case-info h3','#work-order .case-info p','#work-order .field-label','#case-select','#work-order>.section-heading .eyebrow','#work-order .reset-note','#save-status','#work-order .session-controls button','.learning-title h2','.learning-title p','.help-content h3','.help-content p','.help-content .context-card p','.help-content > p.micro','.window-toolbar','.geometry-stats strong','.handling-message','.panel-mode-note'].map(s=>{
    const e=document.querySelector(s),c=getComputedStyle(e),f=rgb(c.color),b=bg(e),a=luminance(f),z=luminance(b);return {selector:s,foreground:f,background:b,ratio:(Math.max(a,z)+.05)/(Math.min(a,z)+.05)};
   });
  })()`);
  contrast.push({theme:t,pairs});
  for(const p of pairs)assert.ok(p.ratio>=4.5,t+' contrast '+JSON.stringify(p));
 }
 const lightThemes=await require('./light-themes-browser.cjs')({root,call,evaluate,click,select,theme,settle});
 const completeThemes=await require('./complete-themes-browser.cjs')({root,call,evaluate,click,theme,settle,skipBoot,enterPractice});
 await theme('black');
 const reloadBefore=await evaluate("({origin:performance.timeOrigin,stored:localStorage.getItem('le9000-color-study')})");
 assert.equal(reloadBefore.stored,'black','Theme was persisted before reload');
 await call('Page.reload');
 let reloadReady=false,reloadPolls=0;
 for(;reloadPolls<100;reloadPolls++){
  try{reloadReady=await evaluate(`performance.timeOrigin!==${reloadBefore.origin}&&document.readyState==='complete'&&!!document.querySelector('#lcd .lcd-screen')&&!!globalThis.LAB?.shell?.status().ready`);}
  catch(error){if(!/navigated|Cannot find context|Execution context was destroyed/.test(error.message))throw error;}
  if(reloadReady)break;await new Promise(r=>setTimeout(r,30));
 }
 assert.equal(reloadReady,true,'A new document must finish initialization; old LCD is not a readiness signal');
 await skipBoot();
 await enterPractice();
 const reloadAfter=await evaluate("({origin:performance.timeOrigin,stored:localStorage.getItem('le9000-color-study')})");
 assert.notEqual(reloadAfter.origin,reloadBefore.origin);assert.equal(reloadAfter.stored,'black');
 assert.equal(await evaluate("document.documentElement.dataset.theme"),'black','Black theme survives reload');
 await evaluate("document.querySelector('[data-action=settings]').focus()");
 await click('[data-action="settings"]');
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 assert.equal(await evaluate("document.querySelector('#settings-dialog').open"),false,'Escape closes settings');
 assert.equal(await evaluate("document.activeElement.dataset.action"),'settings','Closing restores focus');
 await select('topic-select','tracing');await click('#help-content [data-action="demo-start"]');await click('[data-action="demo-pause"]');
 const before=await unchanged();await theme('warm');assert.equal(await unchanged(),before,'Theme switch does not alter paused demonstration');
 assert.equal(await evaluate("document.documentElement.dataset.theme"),'warm');await click('[data-action="demo-exit"]');
 // Theme choice remains usable when privacy settings deny storage.
 await evaluate("window.savedStorage=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('Denied','SecurityError')}");
 await theme('black');assert.equal(await evaluate("document.documentElement.dataset.theme"),'black');
 await evaluate("Storage.prototype.setItem=window.savedStorage");await theme('warm');
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);
 fs.writeFileSync(path.join(root,'test-results/themes-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:18,checks,contrast,lightThemes,completeThemes,reload:{before:reloadBefore,after:reloadAfter,polls:reloadPolls},persistence:true,pausedDemo:true,storageDenied:true,errors},null,2));
 console.log('PASS theme contrast, persistence, paused demonstration, unavailable storage and offline load');
};
