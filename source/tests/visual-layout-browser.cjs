// Visual regressions: a reachable control does not prove the complete scene fits.
const assert=require('node:assert/strict');
module.exports=async args=>{
 const h=require('./workspace-layout-helpers.cjs')(args),{evaluate,click,select}=h;
 const desktop=[],layers=[],boundaries=[],settingsAlignment=[],screenshots=[],stationSelector=key=>'[data-workspace-action="station"][data-value="'+key+'"]';
 await h.call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 async function check(name,fn){await fn();h.checks.push(name);console.log('PASS',name);}
 async function station(key){await h.pointer('.workspace-stations '+stationSelector(key));assert.equal(await evaluate('document.querySelector(".workspace-shell").dataset.station'),key);await h.pointer('[data-workspace-action="page"][data-value="observation"]');await h.settle();}
 async function pageFits(label){
  const nav=await evaluate(`(()=>{const h=document.querySelector('.site-header').getBoundingClientRect(),items=[...document.querySelectorAll('.top-nav>a,.top-nav>button')].filter(e=>e.checkVisibility()).map(e=>{const b=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);return {id:e.id,text:e.textContent,left:b.left,right:b.right,top:b.top,bottom:b.bottom,inside:b.left>=h.left-1&&b.right<=h.right+1&&b.top>=h.top-1&&b.bottom<=h.bottom+1,glyphs:[...range.getClientRects()].every(t=>t.left>=b.left-1&&t.right<=b.right+1&&t.top>=b.top-1&&t.bottom<=b.bottom+1)};});return {items,overlap:items.some((a,i)=>items.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1))};})()`);
  assert.ok(nav.items.some(e=>e.id==='workspace-tools-link')&&nav.items.every(e=>e.inside&&e.glyphs)&&!nav.overlap,label+' top navigation clips or overlaps: '+JSON.stringify(nav));
  const size=await evaluate('({width:innerWidth,documentWidth:document.documentElement.scrollWidth,height:innerHeight,documentHeight:document.documentElement.scrollHeight})');
  assert.ok(size.documentWidth<=size.width+1,label+' document horizontal overflow: '+JSON.stringify(size));return size;
 }
 async function sceneFits(label,minGeometryHeight=0){
  const footer=await evaluate(`(()=>{
   const f=document.querySelector('.workspace-observation-foot'),b=f.getBoundingClientRect(),page=f.closest('.workspace-left-page'),p=page.getBoundingClientRect();
   const nodes=[...f.querySelectorAll('button,select,label,.machine-foot>span')].filter(e=>e.checkVisibility());
   const boxes=nodes.map(e=>{const r=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);return {text:e.textContent,left:r.left,right:r.right,top:r.top,bottom:r.bottom,inside:r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1,glyphs:e.tagName==='SELECT'||[...range.getClientRects()].every(t=>t.left>=r.left-1&&t.right<=r.right+1&&t.top>=r.top-1&&t.bottom<=r.bottom+1)};});
   return {visible:f.checkVisibility(),pageInside:b.top>=p.top-1&&b.bottom<=p.bottom-1,boxes,overlap:boxes.some((a,i)=>boxes.slice(i+1).some(z=>Math.min(a.right,z.right)-Math.max(a.left,z.left)>1&&Math.min(a.bottom,z.bottom)-Math.max(a.top,z.top)>1))};
  })()`);
  assert.ok(footer.visible&&footer.pageInside&&footer.boxes.length>=5&&footer.boxes.every(b=>b.inside&&b.glyphs)&&!footer.overlap,label+' inline footer clips or overlaps: '+JSON.stringify(footer));
  const result=await evaluate(`(()=>{
   const v=document.querySelector('.workspace-viewport'),r=v.getBoundingClientRect();
   const geometry=document.querySelector('.process-window').checkVisibility(),content=v.querySelector(geometry?'.process-window':'.handling-display'),c=content.getBoundingClientRect();
   const svgs=[...v.querySelectorAll(geometry?'#lab-stage svg':'.handling-viewport svg')].filter(e=>e.checkVisibility());
   const scenes=svgs.map(e=>{const b=e.getBoundingClientRect(),m=e.getScreenCTM();return {width:b.width,height:b.height,inside:b.left>=r.left-1&&b.right<=r.right+1&&b.top>=r.top-1&&b.bottom<=r.bottom+1,uniform:m?Math.abs(m.a-m.d)<.001:false};});
   const measure=e=>{const b=e.getBoundingClientRect(),s=getComputedStyle(e);return {selector:e.className,top:b.top,bottom:b.bottom,height:b.height,clientHeight:e.clientHeight,scrollHeight:e.scrollHeight,minHeight:s.minHeight,flexShrink:s.flexShrink,overflow:s.overflow};};
   const readouts=geometry?[]:[...content.querySelectorAll('.handling-display-heading,.handling-readouts,.handling-message')].filter(e=>e.checkVisibility()&&e.textContent.trim()).map(e=>{const b=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);const text=[...range.getClientRects()].filter(t=>t.width&&t.height);return {...measure(e),inside:b.top>=c.top-1&&b.bottom<=c.bottom+1,textInside:text.every(t=>t.top>=b.top-1&&t.bottom<=b.bottom+1&&t.left>=b.left-1&&t.right<=b.right+1)};});
   const controls=document.querySelector('.handling-view-controls'),controlBox=controls.getBoundingClientRect();
   const controlsInside=!controls.checkVisibility()||[...controls.children].filter(e=>e.checkVisibility()).every(e=>{const b=e.getBoundingClientRect();return b.top>=controlBox.top-1&&b.bottom<=controlBox.bottom+1;});
   const sections=[...document.querySelector('.workspace-observation').children].filter(e=>e.checkVisibility()).map(e=>measure(e));
   return {geometry,scenes,readouts,controlsInside,sections,contentInside:c.left>=r.left-1&&c.right<=r.right+1&&c.top>=r.top-1&&c.bottom<=r.bottom+1,scrollHeight:v.scrollHeight,clientHeight:v.clientHeight,scrollWidth:v.scrollWidth,clientWidth:v.clientWidth,viewport:{top:r.top,bottom:r.bottom,height:r.height}};
  })()`);
  assert.ok(result.scenes.length>0,label+' must show a real rendered diagram');
  assert.ok(result.scenes.every(s=>s.inside&&s.uniform&&s.width>100&&s.height>100),label+' clipped or distorted diagram: '+JSON.stringify(result));
  assert.ok(result.contentInside,label+' scene heading or readouts extend beyond the observation window: '+JSON.stringify(result));
  assert.ok(result.readouts.every(t=>t.inside&&t.textInside&&t.scrollHeight<=t.clientHeight+1),label+' clipped heading/readout/message despite a contained outer box: '+JSON.stringify(result));
  assert.ok(result.controlsInside,label+' view controls shrink below their labels and overlap nearby content: '+JSON.stringify(result));
  for(let i=1;i<result.sections.length;i++)assert.ok(result.sections[i-1].bottom<=result.sections[i].top+1,label+' observation sections overlap: '+JSON.stringify(result.sections));
  assert.ok(result.scrollHeight<=result.clientHeight+1,label+' observation must not have a vertical scroll area: '+JSON.stringify(result));
  assert.ok(result.scrollWidth<=result.clientWidth+1,label+' observation horizontal overflow: '+JSON.stringify(result));
  if(minGeometryHeight){assert.equal(result.geometry,true,label+' expected geometry preview');assert.ok(result.scenes[0].height>=minGeometryHeight,label+' diagram is too small to read: '+JSON.stringify(result));}
  return result;
 }
 async function shot(name,panel){
  if(panel)await assertPanel(panel);
  else assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false,'workstation screenshot must not capture a leftover layer');
  const filename='visual-layout-'+name+'.png';await h.shot(filename);screenshots.push({file:filename,panel:panel||null});
 }
 async function assertPanel(key){
  if(key==='library'){
   assert.equal(await evaluate('document.querySelector(".workspace-shell").dataset.leftPage'),'manual');
   assert.equal(await evaluate('document.querySelector(".workspace-left-page[data-reader-page=manual]").checkVisibility()'),true);
   assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false);return;
  }
  const p=await evaluate(`(()=>{const d=document.getElementById('workspace-layer'),p=d.querySelector('.workspace-layer-panel[data-panel="'+${JSON.stringify(key)}+'"]');return {open:d.open,key:d.dataset.panel,visible:!!p&&p.checkVisibility(),active:[...d.querySelectorAll('.workspace-layer-panel')].filter(n=>n.checkVisibility()).map(n=>n.dataset.panel)};})()`);
  assert.deepEqual(p,{open:true,key,visible:true,active:[key]},'Expected actual '+key+' layer, not its menu or a hidden panel');
 }
 async function openPanel(key){
  await h.close();
  if(key==='library'){
   if(await evaluate('innerWidth<1180'))await h.pointer('[data-workspace-action="mobile-pane"][data-value="reference"]');
   await h.pointer('[data-workspace-action="page"][data-value="manual"]');
   await assertPanel(key);await evaluate('document.querySelector(".workspace-left-page[data-reader-page=manual]").scrollTop=0');await h.settle();return;
  }
  if(key==='tools')await h.pointer('#workspace-tools-link');
  else if(key==='order')await h.pointer('.workspace-toolbar .workspace-menus [data-workspace-action="open"][data-value="order"]');
  else{
   const parent='tools';
   await h.pointer('#workspace-tools-link');
   await assertPanel(parent);
   await h.pointer('#workspace-layer .workspace-layer-panel[data-panel="'+parent+'"] [data-workspace-action="open"][data-value="'+key+'"]');
  }
  await assertPanel(key);
  await evaluate('document.querySelector(".workspace-layer-body").scrollTop=0');await h.settle();
 }
 async function consoleBoundaries(){
  const inside=(a,b)=>a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1;
  try{
   for(const [width,height] of [[360,900],[700,900],[701,900],[760,900],[761,900],[1179,900],[1180,720],[1280,720]]){
    await h.viewport(width,height);if(width<1180)await h.pointer('[data-workspace-action="mobile-pane"][data-value="operation"]');await evaluate('document.activeElement?.blur();window.scrollTo({top:0,left:0,behavior:"instant"});document.querySelector(".workspace-station-body").scrollTop=0;document.querySelector(".keyboard-scroll").scrollLeft=0');await h.settle();
    const boxes=await evaluate(`(()=>{const r=s=>document.querySelector(s).getBoundingClientRect().toJSON();return {console:r('.control-console'),body:r('.workspace-station-body'),lcd:r('.lcd-bezel'),keys:r('.keyboard-scroll'),handling:r('.manual-handling-controls'),mode:r('.original-mode-row'),input:r('.original-input-row'),documentWidth:document.documentElement.scrollWidth};})()`);
    assert.ok(boxes.documentWidth<=width+1,'Console breakpoint causes document horizontal overflow: '+JSON.stringify({width,height,boxes}));
    assert.ok(inside(boxes.console,boxes.body)&&inside(boxes.handling,boxes.console),'Console and manual controls stay inside the station at breakpoint: '+JSON.stringify({width,height,boxes}));
    if(width<=760)assert.ok(boxes.lcd.bottom<=boxes.keys.top+1&&boxes.keys.bottom<=boxes.handling.top+1,'Narrow console stacks LCD, keyboard and manual controls: '+JSON.stringify({width,height,boxes}));
    else {const beside=boxes.handling.right+12<=boxes.lcd.left+1,above=boxes.handling.bottom<=boxes.lcd.top+1&&boxes.lcd.top-boxes.handling.bottom<=16;assert.ok((beside||above)&&Math.abs(boxes.lcd.right-boxes.mode.right)<=2&&Math.abs(boxes.lcd.right-boxes.input.right)<=2,'Manual controls stay beside or immediately above the LCD while the right key bank remains aligned: '+JSON.stringify({width,height,boxes}));}
    if(width>=1180)assert.ok(boxes.keys.bottom<=height+1,'Compact desktop keeps all keys on screen: '+JSON.stringify({width,height,boxes}));
    let focus=null;
    if(width<1180){
     await evaluate('document.querySelector(".original-keyboard [data-action=load]").focus()');await h.settle();
     focus=await evaluate(`(()=>{const e=document.activeElement,r=e.getBoundingClientRect(),k=document.querySelector('.keyboard-scroll').getBoundingClientRect();return {action:e.dataset.action,left:r.left,right:r.right,viewportLeft:k.left,viewportRight:k.right,scrollLeft:document.querySelector('.keyboard-scroll').scrollLeft};})()`);
     assert.ok(focus.action==='load'&&focus.left>=focus.viewportLeft-1&&focus.right<=focus.viewportRight+1,'Keyboard focus scrolls DATA SET into its local viewport: '+JSON.stringify({width,focus}));
    }
    boundaries.push({width,height,...boxes,focus});
    if(width===360||width===761){
     await evaluate('document.querySelector(".machine").scrollIntoView({block:"start",behavior:"instant"});window.scrollBy({top:-document.querySelector(".site-header").getBoundingClientRect().height-8,behavior:"instant"})');await h.settle();
     await shot('console-boundary-'+width);
    }
   }
  }finally{
   await h.viewport(1366,768);await evaluate('document.activeElement?.blur();window.scrollTo({top:0,left:0,behavior:"instant"});document.querySelector(".workspace-station-body").scrollTop=0;document.querySelector(".keyboard-scroll").scrollLeft=0');await h.settle();
  }
 }
 for(const [width,height] of [[1366,768],[1920,1080]])for(const lang of ['zh-CN','en','ja']){
  await check(width+' '+lang+': full observation scenes in all four stations; readable preview and intact original device panel',async()=>{
   await h.close();await h.viewport(width,height);await evaluate('LAB.locale.set('+JSON.stringify(lang)+')');await h.settle();await station('edge');
   await h.pointer('.workspace-observation-bar [data-workspace-action="view"][data-value="geometry"]');
   const before=await h.capture(),size=await pageFits(width+'/'+lang),initial=await sceneFits(width+'/'+lang+'/initial',210);
   assert.ok(size.documentHeight<=height+1,'desktop workstation fits without page scrolling: '+JSON.stringify(size));
   const device=await evaluate(`(()=>{
    const r=s=>document.querySelector(s).getBoundingClientRect().toJSON(),s=document.querySelector('#lcd svg'),m=s.getScreenCTM(),body=document.querySelector('.workspace-station-body'),bodyStyle=getComputedStyle(body);
    const displayChain=[];for(let e=s;e&&!e.matches('.workspace-shell');e=e.parentElement){const style=getComputedStyle(e);displayChain.push({tag:e.tagName,transform:style.transform,zoom:Number(style.zoom)});}
    const nativeDisplay=s instanceof SVGSVGElement&&!document.querySelector('.lcd-bezel img,.lcd-bezel image,.lcd-bezel canvas')&&displayChain.every(e=>e.transform==='none'&&e.zoom===1);
    const keyGlyphs=[...document.querySelectorAll('.original-keyboard button')].map(button=>{
     const b=button.getBoundingClientRect(),walker=document.createTreeWalker(button,NodeFilter.SHOW_TEXT),glyphs=[];
     while(walker.nextNode()){
      if(!walker.currentNode.textContent.trim())continue;
      const range=document.createRange();range.selectNodeContents(walker.currentNode);
      for(const box of range.getClientRects())if(box.width&&box.height)glyphs.push(box.toJSON());
     }
     return {text:button.textContent.trim(),box:b.toJSON(),glyphs,contained:glyphs.every(g=>g.left>=b.left-1&&g.right<=b.right+1&&g.top>=b.top-1&&g.bottom<=b.bottom+1)};
    });
    return {console:r('.control-console'),lcd:r('.lcd-bezel'),keys:r('.keyboard-scroll'),mode:r('.original-mode-row'),input:r('.original-input-row'),handling:r('.manual-handling-controls'),body:r('.workspace-station-body'),machine:r('.machine'),operation:r('.workspace-operation'),observation:r('.workspace-observation'),bodyContentWidth:body.clientWidth-parseFloat(bodyStyle.paddingLeft)-parseFloat(bodyStyle.paddingRight),bodyContentHeight:body.clientHeight-parseFloat(bodyStyle.paddingTop)-parseFloat(bodyStyle.paddingBottom),svg:r('#lcd svg'),viewBox:[s.viewBox.baseVal.width,s.viewBox.baseVal.height],uniform:Math.abs(m.a-m.d)<.001,nativeDisplay,displayChain,keyGlyphs};
   })()`);
   assert.ok(device.lcd.width>=420&&device.lcd.bottom<=device.keys.top+1&&device.keys.bottom<=height+1&&device.keys.right<=width+1,'LCD and keys stay visible: '+JSON.stringify(device));
   assert.ok(device.uniform&&Math.abs(device.svg.width/device.svg.height-640/360)<.001,'Original LCD aspect ratio remains intact');
   assert.deepEqual(device.viewBox,[640,360],'LCD retains its authored vector coordinate system');
   assert.ok(device.nativeDisplay,'Panel enlargement uses native vector and text layout, without raster replacement or CSS zoom/transform: '+JSON.stringify(device.displayChain));
   assert.ok(Math.abs(device.machine.bottom-device.operation.bottom)<=2&&Math.abs(device.machine.bottom-device.observation.bottom)<=2,'The machine uses its desktop column height and aligns with the observation window: '+JSON.stringify(device));
   const inside=(a,b)=>a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1;
   assert.ok(device.console.width<=device.bodyContentWidth+1&&device.keys.width/device.lcd.width<=1.8,'Console enlargement stays inside available width and scales the LCD with its key bank: '+JSON.stringify(device));
   if(width>=1920)assert.ok(device.console.width>=device.bodyContentWidth*.97,'A wide desktop uses available console width instead of retaining the old blank margins: '+JSON.stringify(device));
   assert.ok(Math.abs(device.lcd.right-device.mode.right)<=2&&Math.abs(device.lcd.right-device.input.right)<=2,'LCD right edge aligns with both original right-hand key rows: '+JSON.stringify(device));
   const screenKeyGap=device.keys.top-device.lcd.bottom;
   assert.ok(screenKeyGap>=-1&&screenKeyGap<=16,'LCD and keyboard remain one compact control surface: '+JSON.stringify(device));
   const manualBeside=device.handling.right+12<=device.lcd.left+1,manualAbove=device.handling.bottom<=device.lcd.top+1&&device.lcd.top-device.handling.bottom<=16;
   assert.ok((manualBeside||manualAbove)&&inside(device.handling,device.console)&&inside(device.handling,device.body),'Manual controls occupy a clear side gutter or a compact strip above the LCD without overlap: '+JSON.stringify(device));
   const leftKeys=await evaluate(`(()=>{const r=s=>document.querySelector(s).getBoundingClientRect().toJSON();return {process:r('.original-process-row'),help:r('.console-title'),group:r('.manual-action-group')};})()`);
   if(manualBeside){
    assert.ok(Math.abs(leftKeys.group.top+leftKeys.group.height/2-device.lcd.top-device.lcd.height/2)<=1,'Manual controls and key-guide entry are centered as one group beside the LCD');
    assert.ok(leftKeys.help.top>=device.handling.bottom+8&&leftKeys.help.top<=device.handling.bottom+12,'Key-guide entry stays immediately below the manual actions');
   }
   assert.ok(Math.abs((leftKeys.process.top+leftKeys.process.bottom-device.mode.top-device.input.bottom)/2)<=1,'Left process keys are centered against the complete two-row right bank');
   assert.ok(leftKeys.help.bottom+4<=leftKeys.process.top,'The raised process keys leave a clear gap below the key-guide entry');
   if(width===1920)assert.ok(manualAbove,'The tall desktop uses the compact manual strip above the enlarged LCD');
   if(manualAbove){
    const bezelInset=device.lcd.width-device.svg.width,nonDisplayHeight=device.console.height-device.svg.height;
    const usableHeight=Math.min(device.bodyContentHeight,(device.bodyContentWidth-bezelInset)*360/640+nonDisplayHeight);
    assert.ok(device.console.height>=usableHeight*.9,'A tall console uses available height up to the limit of its native display aspect ratio: '+JSON.stringify({usableHeight,device}));
   }
   assert.ok(inside(device.console,device.body)&&inside(device.lcd,device.console)&&inside(device.keys,device.console),'Console, display and keyboard stay inside the station body: '+JSON.stringify(device));
   assert.ok(device.keyGlyphs.length>0&&device.keyGlyphs.every(k=>k.contained&&inside(k.box,device.keys)),'Original key legends remain unclipped and every key is visible on desktop: '+JSON.stringify(device.keyGlyphs.filter(k=>!k.contained||!inside(k.box,device.keys))));
   assert.equal(await evaluate('document.querySelector("[data-action=screen] span").textContent'),'MENU');
   const originalTheme=await evaluate('document.documentElement.dataset.theme'),themes=[];
   for(const theme of ['warm','graphite','black']){
    await evaluate(`document.querySelector('[data-theme-choice="${theme}"]').click()`);await h.settle();
    const themed=await evaluate(`(()=>{const r=s=>document.querySelector(s).getBoundingClientRect().toJSON();return {machine:r('.machine'),observation:r('.workspace-observation'),console:r('.control-console'),lcd:r('.lcd-bezel'),keys:r('.keyboard-scroll')};})()`);
    for(const part of ['machine','console','lcd','keys'])assert.deepEqual(themed[part],device[part],theme+' preserves enlarged '+part+' geometry');
    assert.ok(Math.abs(themed.machine.bottom-themed.observation.bottom)<=2,theme+' keeps both workspace columns aligned');
    themes.push({theme,...themed});await shot(width+'-'+lang+'-'+theme);
   }
   await evaluate(`document.querySelector('[data-theme-choice="${originalTheme}"]').click()`);await h.settle();
   await shot(width+'-'+lang);
   if(width===1366&&lang==='en')await consoleBoundaries();
   const stations=[];
   for(const key of ['trace','block','inspect','edge']){
    await station(key);const scene=await sceneFits(width+'/'+lang+'/'+key);stations.push({key,...scene});await pageFits(width+'/'+lang+'/'+key);
    if(width===1366&&lang==='en'&&key==='trace')await shot('1366-en-tracer');
    if(width===1920&&lang==='en'&&key==='inspect')await shot('1920-en-inspection');
   }
   await h.pointer('.workspace-observation-bar [data-workspace-action="view"][data-value="mechanism"]');
   stations.push({key:'edge-machine-view',...await sceneFits(width+'/'+lang+'/edge-machine-view')});
   if(await evaluate('document.querySelector("[data-workspace-action=pin]").getAttribute("aria-pressed")==="true"'))await h.pointer('[data-workspace-action="pin"]');
   assert.equal(await h.capture(),before,'Visual navigation must not mutate the practice');desktop.push({width,height,lang,initial,device,themes,stations});
   if(width===1366){
    for(const settingsWidth of [1366,360]){
     await h.viewport(settingsWidth,768);await h.pointer('.top-nav [data-action="settings"]');
     await h.pointer('[data-settings-tab=saves]');
     await evaluate('document.querySelector(".archive-settings").scrollIntoView({block:"center",behavior:"instant"})');await h.settle();
     const entries=await evaluate(`Array.from(document.querySelectorAll('.archive-settings > *')).map(e=>{const b=e.getBoundingClientRect(),r=document.createRange();r.selectNodeContents(e);const t=r.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;return {text:e.textContent,box:b.toJSON(),textCenterOffset:t.y+t.height/2-y,inside:b.left>=0&&b.right<=innerWidth,reachable:e.contains(document.elementFromPoint(x,y))};})`);
     assert.equal(entries.length,2);assert.ok(entries.every(e=>e.inside&&e.reachable&&Math.abs(e.textCenterOffset)<=3),'Settings archive entry text is centered and reachable: '+JSON.stringify(entries));
     if(settingsWidth===1366)assert.ok(Math.abs(entries[0].box.top-entries[1].box.top)<=1&&Math.abs(entries[0].box.bottom-entries[1].box.bottom)<=1,'Both settings entries share aligned top and bottom edges');
     settingsAlignment.push({lang,width:settingsWidth,entries});await h.shot('visual-layout-settings-alignment-'+lang+'-'+settingsWidth+'.png');
     await h.pointer('#settings-dialog .dialog-close');
    }
    await h.viewport(width,height);await h.settle();assert.equal(await h.capture(),before,'Inspecting settings alignment does not change the practice');
   }
  });
 }
 await check('Each station restores its own reading position instead of inheriting another station scroll offset',async()=>{
  await h.viewport(1366,768);await evaluate('LAB.locale.set("en")');await station('trace');
  const trace=await evaluate('(()=>{const s=document.querySelector(".workspace-station-body"),max=s.scrollHeight-s.clientHeight;s.scrollTop=Math.min(120,max);return {max,top:s.scrollTop};})()');
  assert.ok(trace.max>40&&trace.top>40,'Use a genuinely scrollable tracing form, not an artificial spacer: '+JSON.stringify(trace));
  await station('block');
  assert.equal(await evaluate('document.querySelector(".workspace-station-body").scrollTop'),0,'Unscrolled blocking station starts at its own top');
  const block=await evaluate('(()=>{const s=document.querySelector(".workspace-station-body");s.scrollTop=40;return s.scrollTop;})()');
  await station('edge');assert.equal(await evaluate('document.querySelector(".workspace-station-body").scrollTop'),0,'Edging must not inherit tracing scroll');
  await station('trace');assert.ok(Math.abs(await evaluate('document.querySelector(".workspace-station-body").scrollTop')-trace.top)<=1,'Tracing restores its prior position');
  await station('block');assert.ok(Math.abs(await evaluate('document.querySelector(".workspace-station-body").scrollTop')-block)<=1,'Blocking restores its own position');
  await station('edge');
  // Local help must not leak edger feedback into the tracer animation.
  const beforeHelp=await h.capture();
  await click('#panel-help-toggle');await click('[data-action="material"]');await h.close();await station('trace');
  assert.equal(await evaluate('document.querySelector(".manual-handling").dataset.duplicateNote'),'false');
  assert.equal(await evaluate('document.querySelector(".handling-message").checkVisibility()'),false);
  assert.equal(await evaluate('document.querySelector(".handling-message").textContent'),'');
  await sceneFits('distinct local help and tracer feedback');
  assert.ok(await evaluate('document.documentElement.scrollHeight<=innerHeight+1'),'Long help feedback does not displace the workstation');
  assert.equal(await h.capture(),beforeHelp);
  await click('#panel-help-toggle');await h.close();await station('edge');
 });
 // Acquire real outline data so the section check covers an actual rendered
 // section, not the empty-state message or the tool index.
 await click('[data-action="trace"][data-side="BOTH"]');await click('[data-action="load"]');await h.close();
 const readOnly=await h.capture();
 for(const width of [360,600,910])await check(width+': real work order, tool index, nonmodal library, maintenance and section remain contained',async()=>{
  await h.viewport(width,900);await evaluate('LAB.locale.set("en")');
  for(const key of ['order','tools','library','maintenance','section']){
   await openPanel(key);
   if(key==='library'){
    await select('topic-select','pd');await assertPanel(key);assert.ok(await evaluate('document.querySelector("#help-content").checkVisibility()&&document.querySelector("#help-content").innerText.length>50'));
    assert.equal(await evaluate('getComputedStyle(document.querySelector("#learning-panel .learning-card")).position'),'relative','Library decoration stays anchored to its card');
    await evaluate('document.querySelector(".workspace-left-page[data-reader-page=manual]").scrollTop=0');await h.settle();
   }
   if(key==='maintenance')assert.equal(await evaluate('document.querySelector("#maintenance-study").open&&document.querySelector("#maintenance-measuring").checkVisibility()'),true,'Actual expanded maintenance content is visible');
   if(key==='section')assert.ok(await evaluate('[...document.querySelectorAll("#section-content svg")].some(s=>s.checkVisibility()&&s.getBoundingClientRect().height>100)'),'Actual section geometry must be rendered');
   const boxes=await evaluate(`(()=>{const library=${JSON.stringify(key)}==='library',d=library?document.querySelector('.workspace-observation'):document.getElementById('workspace-layer'),b=library?d.querySelector('.workspace-left-page[data-reader-page=manual]'):d.querySelector('.workspace-layer-body'),p=library?document.getElementById('learning-panel'):d.querySelector('.workspace-layer-panel[data-panel="'+${JSON.stringify(key)}+'"]'),r=d.getBoundingClientRect();return {left:r.left,right:r.right,bottom:r.bottom,width:innerWidth,height:innerHeight,bodyWidth:b.clientWidth,bodyScroll:b.scrollWidth,panelWidth:p.clientWidth,panelScroll:p.scrollWidth};})()`);
   assert.ok(boxes.left>=-1&&boxes.right<=boxes.width+1&&(key==='library'||boxes.bottom<=boxes.height+1),'Reader or layer fits available width; modal also fits screen height: '+JSON.stringify({width,key,boxes}));
   assert.ok(boxes.bodyScroll<=boxes.bodyWidth+1&&boxes.panelScroll<=boxes.panelWidth+1,'Reading content has no horizontal overflow: '+JSON.stringify({width,key,boxes}));
   if(key==='library')assert.equal(await evaluate('document.querySelector(".workspace-operation").checkVisibility()'),false,'Narrow layout explicitly selects the reading pane');
   await pageFits(width+'/'+key);assert.equal(await h.capture(),readOnly,'Reading '+key+' must not mutate the practice');
   layers.push({width,key,...boxes});
   if((width===360&&['tools','library'].includes(key))||(width===600&&key==='maintenance')||(width===910&&['library','section'].includes(key)))await shot(width+'-'+key,key);
  }
  await h.close();
 });
 h.report('visual-layout',{desktop,layers,boundaries,settingsAlignment,screenshots,evidenceBoundary:'Windows Edge file URL, emulated layout viewports; screenshots require the intended visible panel. Does not certify other browsers or native browser zoom.'});
};
