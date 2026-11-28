// Readability checks use rendered glyph boxes, not just declared CSS values.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,select,version,errors,requests}){
 const closeWorkspace=require('./workspace-layout-helpers.cjs')({call,evaluate}).close;
 const checks=[],sizes=[],menus=[],animations=[],action=a=>click('[data-action="'+a+'"]');
 const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await evaluate(`window.readabilityState=null;const originalDispatch=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>(readabilityState=originalDispatch(c,e));`);
 async function shot(selector,name){
  await evaluate(`LAB.application.reveal(${JSON.stringify(selector)});document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',behavior:'instant'})`);await settle();
  const clip=await evaluate(`(()=>{const b=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:b.x+scrollX,y:b.y+scrollY,width:b.width,height:b.height,scale:1}})()`);
  const image=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});
  fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(image.data,'base64'));
 }
 for(const width of [320,390,760,1000,1440,1920]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:1100,deviceScaleFactor:1,mobile:false});await settle();
  for(const theme of ['warm','graphite','black']){
   await click('[data-action="settings"]');await click('[data-theme-choice="'+theme+'"]');await evaluate('document.getElementById(AfterimagePreferences.status().dirty?"desktop-apply":"desktop-revert").click()');await settle();
   await evaluate('LAB.application.reveal(".original-keyboard")');await settle();
   const result=await evaluate(`(()=>{
    const floors={'.case-info p':14,'.case-info .micro':14,'.station-note':14,'.field-label':13,'.manual-handling-controls button':13,'.handling-message':14,'.handling-readouts':13,'.machine-feedback':14,'.help-content':15,'.original-keyboard .machine-key>span':12,'.geometry-legend':12};
    const fonts=Object.entries(floors).flatMap(([s,min])=>[...document.querySelectorAll(s)].filter(e=>e.checkVisibility()).map(e=>({selector:s,min,size:parseFloat(getComputedStyle(e).fontSize)})));
    const clipped=[...document.querySelectorAll('.original-keyboard button span,.original-keyboard button small,.manual-handling-controls button')].filter(e=>{
     if(!e.checkVisibility())return false;const p=e.closest('button').getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);
     return [...range.getClientRects()].some(b=>b.left<p.left-1||b.right>p.right+1||b.top<p.top-1||b.bottom>p.bottom+1);
    }).map(e=>e.textContent);
    const s=document.querySelector('#lcd svg'),r=s.getBoundingClientRect(),m=s.getScreenCTM();
    return {fonts,clipped,overflow:document.documentElement.scrollWidth-innerWidth,lcd:[r.width/r.height,m.a,m.d]};
   })()`);
   assert.ok(result.fonts.length>15);for(const f of result.fonts)assert.ok(f.size>=f.min,`${width}/${theme} ${JSON.stringify(f)}`);
   assert.deepEqual(result.clipped,[],`${width}/${theme} clipped control labels`);
   assert.ok(result.overflow<=1);assert.ok(Math.abs(result.lcd[0]-640/360)<.001&&Math.abs(result.lcd[1]-result.lcd[2])<.001);
   sizes.push({width,theme,...result});
  }
 }
 checks.push('Six widths and three themes: reading/control font floors, contained button glyphs, no page overflow, unchanged LCD ratio');
 // Emulate layout viewport/DPR for browser zoom; this is NOT toolbar zoom evidence.
 await click('[data-action="trace"][data-side="BOTH"]');
 await evaluate('LAB.application.reveal(".original-keyboard")');await settle();
 for(const zoom of [1,1.25,1.5]){
  await call('Emulation.setDeviceMetricsOverride',{width:Math.round(1920/zoom),height:Math.round(1080/zoom),deviceScaleFactor:zoom,mobile:false});await settle();
  assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'));
  await evaluate(`document.activeElement.blur();document.querySelector('.original-keyboard [data-action="load"]').focus()`);
  await settle();
  for(let i=0;i<80&&!await evaluate(`(()=>{const e=document.activeElement,r=e.getBoundingClientRect(),s=document.querySelector('.keyboard-scroll').getBoundingClientRect();return e.dataset.action==='load'&&r.left>=s.left-1&&r.right<=s.right+1})()`);i++)await new Promise(r=>setTimeout(r,25));
  assert.ok(await evaluate(`(()=>{const e=document.activeElement,r=e.getBoundingClientRect(),s=document.querySelector('.keyboard-scroll').getBoundingClientRect();return e.dataset.action==='load'&&r.left>=s.left-1&&r.right<=s.right+1})()`),JSON.stringify(await evaluate('({focus:document.activeElement.outerHTML,keys:document.querySelector(".keyboard-scroll").getBoundingClientRect().toJSON(),target:document.querySelector("[data-action=load]").getBoundingClientRect().toJSON()})')));
 }
 await call('Emulation.setDeviceMetricsOverride',{width:1920,height:1200,deviceScaleFactor:1,mobile:false});await settle();
 await action('load');
 await evaluate(`if(!document.querySelector('#geometry-guides').checked)document.querySelector('#geometry-guides').click()`);
 const previewLabels=await evaluate(`(()=>{
  const labels=[...document.querySelectorAll('#lab-stage svg [data-geometry-point]')].map(e=>({text:e.textContent,box:e.getBoundingClientRect().toJSON()}));
  return {labels,overlaps:labels.flatMap((a,i)=>labels.slice(i+1).filter(b=>a.box.left<b.box.right&&a.box.right>b.box.left&&a.box.top<b.box.bottom&&a.box.bottom>b.box.top).map(b=>a.text+b.text))};
 })()`);
 // Coincident physical points share a callout; all five identities must remain.
 assert.deepEqual(previewLabels.labels.flatMap(label=>label.text.split('/')).sort(),['B','C','G','P','T']);assert.deepEqual(previewLabels.overlaps,[]);
 await shot('.process-window','readability-preview.png');
 checks.push('100/125/150 percent equivalent viewport/DPR: reflow and keyboard-focus scrolling keep DATA SET reachable (not browser toolbar zoom)');
 async function menuBoxes(){
  const result=await evaluate(`(()=>{
   const s=document.querySelector('#lcd svg'),box=e=>{const b=e.getBBox();return {text:e.textContent,x:b.x,y:b.y,right:b.x+b.width,bottom:b.y+b.height}};
   const text=[...s.querySelectorAll('text')].map(box);
   const overlaps=[...s.querySelectorAll('[data-menu-item]')].flatMap(r=>{const a=[...r.querySelectorAll('text')].map(box);return a.slice(1).filter((b,i)=>a[i].right>b.x-2&&b.text&&a[i].text).map(b=>({id:r.dataset.menuItem,text:b.text}));});
   const r=s.getBoundingClientRect();return {screen:readabilityState.state.screen,text,overlaps,width:r.width,height:r.height};
  })()`);
  assert.deepEqual(result.overlaps,[],JSON.stringify(result));
  for(const b of result.text)assert.ok(b.x>=-1&&b.y>=-1&&b.right<=641&&b.bottom<=361,JSON.stringify(b));
  menus.push(result);
 }
 for(let index=0;index<7;index++){
  await action('reset');await action('screen');for(let j=0;j<index;j++)await action('down');
  await menuBoxes();await action('form');
  for(let j=0;j<12;j++){await menuBoxes();await action('down');}
  if([1,4,5,6].includes(index)){
   await evaluate('LAB.application.reveal(".maintenance-svg")');await settle();
   const result=await evaluate(`(()=>{
    const s=document.querySelector('.maintenance-svg'),r=s.getBoundingClientRect();
    return [...s.querySelectorAll('text')].filter(e=>e.checkVisibility()&&e.getBoundingClientRect().width>0&&e.textContent).map(e=>{const b=e.getBoundingClientRect();return {text:e.textContent,inside:b.left>=r.left-1&&b.right<=r.right+1&&b.top>=r.top-1&&b.bottom<=r.bottom+1}});
   })()`);
   assert.ok(result.length);assert.ok(result.every(t=>t.inside),JSON.stringify(result));animations.push(result);
  }
 }
 await action('reset');await action('screen');await action('screen');
 for(let j=0;j<24;j++){await menuBoxes();await action('down');}
 checks.push('All seven MENU entries, all parameter cursors and maintenance labels: no SVG boundary overflow or label/value overlap');
 await action('reset');await action('screen');for(let j=0;j<4;j++)await action('down');await action('form');
 await shot('#handling-display','readability-axis.png');
 await shot('.lcd-bezel','readability-lcd-axis.png');
 await action('reset');
 for(const source of ['FRAME','PATTERN','DUMMY']){
  await select('trace-source',source);await settle();
  const result=await evaluate(`(()=>{
   const note=document.querySelector('.tracing-notes'),scene=document.querySelector('.tracing-scene'),s=scene.querySelector('svg'),r=s.getBoundingClientRect();
   return {source:document.querySelector('#trace-source').value,visible:!note.hidden,legend:note.textContent,font:parseFloat(getComputedStyle(note).fontSize),labels:[...s.querySelectorAll('text')].filter(t=>t.textContent&&t.checkVisibility()&&t.getBoundingClientRect().width>0).map(t=>{const b=t.getBoundingClientRect();return {text:t.textContent,inside:b.left>=r.left-1&&b.right<=r.right+1&&b.top>=r.top-1&&b.bottom<=r.bottom+1}})};
  })()`);
  assert.ok(result.visible&&result.font>=14&&result.legend.trim());assert.ok(result.labels.every(t=>t.inside),JSON.stringify(result));animations.push(result);
 }
 await select('trace-source','FRAME');await shot('.manual-handling','readability-tracer.png');
 await action('screen');await settle();
 assert.equal(await evaluate('document.querySelector(".tracing-notes").hidden'),true);
 checks.push('Tracer descriptions remain readable outside SVG; FRAME/PATTERN/DUMMY labels fit and notes hide when returning to the machine');
 // Routine captions are removed; exercise the remaining maintenance guidance.
 await action('reset');await action('screen');await action('down');
 await evaluate('LAB.application.reveal(".maintenance-svg")');await settle();
 assert.equal(await evaluate('document.querySelector(".handling-message").checkVisibility()'),true);
 const longMessage=await evaluate(`(()=>{
  const e=document.querySelector('.handling-message'),text=e.textContent;const before=e.getBoundingClientRect().height;
  e.textContent=text.repeat(8);e.scrollTop=e.scrollHeight;const result={before,after:e.getBoundingClientRect().height,client:e.clientHeight,scroll:e.scrollHeight,reachedEnd:e.scrollTop+e.clientHeight>=e.scrollHeight-1};e.textContent=text;e.scrollTop=0;return result;
 })()`);
 assert.ok(longMessage.after>longMessage.before&&longMessage.reachedEnd,JSON.stringify(longMessage));
 await click('[data-workspace-action="open"][data-value="preview"]');await settle();
 const expandedMessage=await evaluate(`(()=>{const e=document.querySelector('.handling-message'),text=e.textContent;e.textContent=text.repeat(8);const r={client:e.clientHeight,scroll:e.scrollHeight};e.textContent=text;return r;})()`);
 assert.ok(expandedMessage.client>0&&expandedMessage.scroll<=expandedMessage.client+1,JSON.stringify(expandedMessage));
 await closeWorkspace();await settle();
 await action('reset');await select('topic-select','size');await settle();
 assert.equal(await evaluate('document.querySelector("#topic-select").value'),'size');
 await shot('.learning-card','readability-learning.png');
 await shot('.machine','readability-workbench.png');
 checks.push('Long messages scroll fully in the compact view and grow without clipping when expanded; teaching and workbench screenshots retained');
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);
 fs.writeFileSync(path.join(root,'test-results/readability.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,passed:checks.length,total:5,checks,sizes,menus,animations,previewLabels,longMessage,expandedMessage,errors},null,2));
 console.log('PASS readability',checks.length,'groups');
};
