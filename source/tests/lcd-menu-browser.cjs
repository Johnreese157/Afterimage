'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=async function({root,file,call,evaluate,click,version,errors,requests}){
 const checks=[],action=a=>click('[data-action="'+a+'"]');
 await evaluate(`(()=>{window.menuAudit={};const dispatch=LAB.session.dispatch;LAB.session.dispatch=(c,e)=>(menuAudit.last=dispatch(c,e));})()`);
 const font=await evaluate(`(()=>{const t=document.querySelector('#lcd text');return {lcd:getComputedStyle(document.querySelector('#lcd')).fontFamily,text:getComputedStyle(t).fontFamily,weight:getComputedStyle(t).fontWeight,selection:document.querySelector('#lcd [data-lcd-selection]').dataset.lcdSelection};})()`);
 assert.equal(font.text,font.lcd);assert.ok(font.text.includes('Cascadia Mono'));assert.equal(font.weight,'400');assert.equal(font.selection,'FPD');
 await call('DOM.enable');await call('CSS.enable');
 const doc=await call('DOM.getDocument'),node=await call('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#lcd text'});
 const platform=await call('CSS.getPlatformFontsForNode',{nodeId:node.nodeId});
 checks.push('SVG and layout use the original shared monospace stack; regular weight and initial FPD highlight retained');
 async function inspect(){
  const info=await evaluate(`(()=>{const svg=document.querySelector('#lcd .lcd-screen'),rows=[...svg.querySelectorAll('[data-menu-item]')],active=rows.filter(e=>e.getAttribute('aria-selected')==='true'),r=active[0],mark=r?.querySelector('[data-lcd-selection]'),box=mark?.getBBox(),s=menuAudit.last.state;return {bounds:r?[...r.querySelectorAll('text')].map(t=>{const b=t.getBBox();return [t.textContent,b.x,b.y,b.width,b.height];}):[],rect:box?[box.x,box.y,box.width,box.height]:[],count:active.length,marks:svg.querySelectorAll('[data-lcd-selection]').length,id:r?.dataset.menuItem,expected:s.screen==='MENU'?s.menuCursor:s.screen==='PARAM'?s.paramCursor:s.screen==='COUNTER'?s.counterCursor:s.simulation.cursor,ink:mark&&getComputedStyle(mark).fill,colors:r?[...r.querySelectorAll('text')].map(t=>getComputedStyle(t).fill):[],inverse:rows.filter(e=>e!==r).some(e=>e.querySelector('.lcd-inverse')),inside:!!box&&[...r.querySelectorAll('text')].every(t=>{const b=t.getBBox();return b.x>=box.x&&b.y>=box.y&&b.x+b.width<=box.x+box.width+.1&&b.y+b.height<=box.y+box.height+.1;}),finite:!(/NaN|undefined|Infinity/.test(svg.innerHTML)),overflow:document.documentElement.scrollWidth-innerWidth,font:[...svg.querySelectorAll('text')].every(t=>getComputedStyle(t).fontFamily===getComputedStyle(document.querySelector('#lcd')).fontFamily)};})()`);
  assert.equal(info.count,1);assert.equal(info.marks,1);assert.equal(info.id,info.expected);assert.ok(info.colors.length&&info.colors.every(c=>c!==info.ink&&c===info.colors[0]));assert.equal(info.inverse,false);assert.equal(info.inside,true,JSON.stringify(info));assert.ok(info.finite&&info.font);assert.ok(info.overflow<=1);
 }
 async function shot(name){await evaluate('document.querySelector("#lcd").scrollIntoView({block:"center",behavior:"instant"})');const clip=await evaluate(`(()=>{const r=document.querySelector('#lcd').getBoundingClientRect();return {x:r.left+scrollX,y:r.top+scrollY,width:r.width,height:r.height,scale:1};})()`);const shot=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(shot.data,'base64'));}
 for(const [screen,count] of [['MENU',7],['COUNTER',8],['SFB_SETTINGS',7],['PARAM',20]]){
  await action('reset');await action('screen');
  if(screen==='COUNTER')await action('form');
  if(screen==='PARAM')await action('screen');
  if(screen==='SFB_SETTINGS'){for(let i=0;i<6;i++)await action('down');await action('form');}
  assert.equal(await evaluate('menuAudit.last.state.screen'),screen);
  for(let i=0;i<count;i++){await inspect();await action('down');}await inspect();await action('up');await inspect();
  for(const width of [320,430,1000,1440,1920]){await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await inspect();}
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  if(screen==='MENU'||screen==='PARAM')await shot('lcd-'+screen.toLowerCase()+'-selection.png');
  checks.push(screen+': selected label/value inverse follows every cursor, scroll and wrap; five widths stay within viewBox');
 }
 assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);checks.push('offline release without runtime exceptions or external requests');
 fs.writeFileSync(path.join(root,'test-results/lcd-menu-browser.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version.product,passed:checks.length,total:6,checks,font,platform,errors},null,2));
 console.log('PASS LCD font/menu browser',checks.length,'groups',JSON.stringify(platform));
};
