// Real pointer/keyboard checks: do not use the harness's reveal-before-click helper.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async({root,call,evaluate,click})=>{
 const closeWorkspace=require('./workspace-layout-helpers.cjs')({call,evaluate}).close;
 const samples=[],keys=[];
 const wait=async expression=>{for(let i=0;i<150;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,20));}throw Error('Timed out: '+expression+' '+JSON.stringify(await evaluate('({active:document.activeElement?.outerHTML.slice(0,500),leftPage:document.querySelector(".workspace-shell").dataset.leftPage,mobilePane:document.querySelector(".workspace-shell").dataset.mobilePane,dialogs:[...document.querySelectorAll("dialog[open]")].map(e=>e.id),viewport:[innerWidth,innerHeight],language:LAB.locale.get(),helpVisible:document.getElementById("key-help").checkVisibility()})')));};
 const payload=()=>evaluate('JSON.stringify(LAB.application.capture().payload)');
 const pointer=async selector=>{
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',inline:'center',behavior:'instant'})`);
  await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const p=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)}),r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,hit:e.contains(document.elementFromPoint(x,y)),disabled:e.disabled};})()`);
  assert.ok(p.hit&&!p.disabled,'Visible usable pointer target '+selector+' '+JSON.stringify(p));
  for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,x:p.x,y:p.y,button:'left',clickCount:1});
 };
 const key=async(name,code=name)=>{for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:name,code,windowsVirtualKeyCode:name==='Escape'?27:name==='Enter'?13:32,...(type==='keyDown'&&name==='Enter'?{text:'\r'}:{})});};
 async function dismiss(selector,method){
  const returnControl=await evaluate('innerWidth<1180')?'[data-workspace-action="mobile-pane"][data-value="operation"]':'.workspace-stations .workspace-step[aria-pressed="true"]';
  if(method==='escape')await key('Escape');
  else if(method==='keyboard'){await evaluate(`document.querySelector(${JSON.stringify(returnControl)}).focus()`);await key('Enter');}
  else await pointer(returnControl);
  await wait(`!document.querySelector('#workspace-layer').open&&document.activeElement===document.querySelector(${JSON.stringify(selector)})`);
  // Returning from the nonmodal reader restores the originating physical key.
  await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  assert.ok(await evaluate(`document.activeElement===document.querySelector(${JSON.stringify(selector)})`));
 }
 async function inspect(selector,method='button',hold=0){
  const before=await payload(),historyBefore=await evaluate('JSON.stringify({length:history.length,state:history.state,hash:location.hash})');
  if(hold){
   await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
   await call('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});
   await new Promise(r=>setTimeout(r,hold));
   await call('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
  }else await pointer(selector);
  await wait('!document.querySelector("#workspace-layer").open&&document.querySelector("#key-help").checkVisibility()&&document.activeElement.id==="key-help"');
  const s=await evaluate(`(()=>{const e=document.querySelector('#key-help'),h=e.querySelector('h3'),b=e.getBoundingClientRect(),v=document.querySelector('.workspace-left-page[data-reader-page=manual]').getBoundingClientRect();return {title:h.textContent,text:e.textContent,inside:b.left>=v.left-1&&b.right<=v.right+1&&h.getBoundingClientRect().top>=v.top-1&&h.getBoundingClientRect().bottom<=v.bottom+1,overflow:document.documentElement.scrollWidth-innerWidth,pressed:document.querySelector('#panel-help-toggle').getAttribute('aria-pressed')};})()`);
  assert.ok(s.inside&&s.overflow<=1,JSON.stringify(s));assert.ok(s.text.length>40);assert.equal(s.pressed,'true');assert.equal(await payload(),before,'Reading a key must not operate the machine or append session events');
  await dismiss(selector,method);assert.equal(await payload(),before);
  assert.equal(await evaluate('JSON.stringify({length:history.length,state:history.state,hash:location.hash})'),historyBefore,'Ordinary key reading does not add or replace application history');return s;
 }
 await click('[data-action="reset"]');
 if(await evaluate('document.querySelector("#workspace-layer").open')){
  await closeWorkspace();await wait('!document.querySelector("#workspace-layer").open');
 }
 await pointer('[data-workspace-action="station"][data-value="edge"]');
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 for(const width of [1440,430])for(const language of ['zh-CN','en','ja'])for(const theme of ['warm','graphite','black']){
  await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
  await evaluate(`LAB.locale.set(${JSON.stringify(language)});document.querySelector('[data-theme-choice="${theme}"]').click()`);
  const before=await payload(),feedback=await evaluate('document.querySelector("#teaching-feedback").textContent');
  await pointer('#panel-help-toggle');
  assert.equal(await evaluate('document.querySelector("#panel-help-toggle").getAttribute("aria-pressed")'),'true');
  assert.notEqual(await evaluate('document.querySelector("#teaching-feedback").textContent'),feedback,'Entering guide mode announces how to use it');
  const selector='.original-keyboard [data-action="material"]',method=language==='zh-CN'?'button':language==='en'?'escape':'keyboard';
  const result=await inspect(selector,method);samples.push({width,language,theme,...result});
  if(width===430&&theme==='graphite'){
   await pointer(selector);await wait('document.activeElement.id==="key-help"');
   const shot=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(root,'test-results',`key-guide-${language}-430.png`),Buffer.from(shot.data,'base64'));
   await dismiss(selector,'button');
  }
  await pointer('#panel-help-toggle');
  assert.equal(await evaluate('document.querySelector("#panel-help-toggle").getAttribute("aria-pressed")'),'false');
  assert.equal(await evaluate('document.querySelector("#key-help").hidden'),true);
  assert.equal(await evaluate('document.querySelector("#teaching-feedback").textContent'),feedback,'Exiting restores live feedback, not the old guide message');
  assert.equal(await payload(),before);
 }
 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await evaluate('LAB.locale.set("zh-CN");document.querySelector("[data-theme-choice=warm]").click()');
 await pointer('#panel-help-toggle');
 const actions=await evaluate('[...document.querySelectorAll(".original-keyboard [data-device-key]")].map(e=>e.dataset.action)');
 for(const action of actions){await inspect(`.original-keyboard [data-action="${action}"]`);keys.push(action);}
 await inspect('.original-keyboard [data-action="material"]','escape',1150);
 await pointer('[data-workspace-action="station"][data-value="trace"]');
 for(const side of ['L','BOTH','R']){await inspect(`.tracer-panel [data-side="${side}"]`);keys.push('trace-'+side);}
 await pointer('[data-workspace-action="station"][data-value="edge"]');
 await pointer('#panel-help-toggle');const before=await payload();
 await pointer('.original-keyboard [data-action="material"]');
 assert.notEqual(await payload(),before,'Normal controls really operate again after leaving guide mode');
 assert.equal(await evaluate('document.querySelector("#workspace-layer").open'),false);
 await click('[data-action="reset"]');
 if(await evaluate('document.querySelector("#workspace-layer").open')){
  await closeWorkspace();await wait('!document.querySelector("#workspace-layer").open');
 }
 await call('Emulation.setEmulatedMedia',{features:[]});
 console.log('PASS key guide: 18 language/theme/viewport combinations, '+keys.length+' physical keys, actual pointer reachability, nonmodal focus return, Escape, unchanged history and restored operation');
 return {samples,keys,longPressReadOnly:true,restoredOperation:true};
};
