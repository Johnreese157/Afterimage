// Shared native interaction helpers. No simulated device events are dispatched here.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
module.exports=({root,file,call,evaluate,click,select,version,errors,requests=[]})=>{
 const checks=[],sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const settle=()=>evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
 const capture=()=>evaluate('JSON.stringify(LAB.application.capture())');
 async function show(selector){await evaluate(`LAB.application.reveal(${JSON.stringify(selector)})`);await settle();}
 async function viewport(width,height=1000){await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await settle();}
 // Document coordinates distinguish reflow from the scrolling needed to reach a control.
 const box=selector=>evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,right:r.right+scrollX,bottom:r.bottom+scrollY,width:r.width,height:r.height};})()`);
 async function pointer(selector){
  await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})`);await settle();
  let p;
  for(let i=0;i<30;i++){
   p=await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)}),r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,hit:e.contains(document.elementFromPoint(x,y))};})()`);
   if(p.hit)break;await sleep(25);
  }
  assert.ok(p.hit,'Pointer reaches '+selector+': '+JSON.stringify(p));
  const {x,y}=p;await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,x,y});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x,y});await settle();
 }
 async function close(){
  for(let i=0;i<64&&await evaluate('document.getElementById("workspace-layer").open');i++){
   const visit=await evaluate('history.state?.workspaceVisit');await key('Escape',27);
   for(let j=0;j<60&&await evaluate('document.getElementById("workspace-layer").open&&history.state?.workspaceVisit==='+JSON.stringify(visit));j++)await sleep(20);
  }
  assert.equal(await evaluate('document.getElementById("workspace-layer").open'),false);await settle();
 }
 async function open(key){
  const selector='[data-workspace-action="open"][data-value="'+key+'"]';
  const current=await evaluate('(()=>{const d=document.getElementById("workspace-layer");return d.open?d.dataset.panel:null})()');
  if(current===key)return;
  if(current&&!await evaluate(`document.querySelector(${JSON.stringify(selector)}).closest('#workspace-layer')!==null`))await close();
  await pointer(selector);
 }
 async function key(value,code){await call('Input.dispatchKeyEvent',{type:'keyDown',key:value,code:value,windowsVirtualKeyCode:code,...(value==='Enter'?{text:'\r'}:{})});await call('Input.dispatchKeyEvent',{type:'keyUp',key:value,code:value,windowsVirtualKeyCode:code});await settle();}
 async function shot(name){await settle();const data=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(root,'test-results',name),Buffer.from(data.data,'base64'));}
 function report(name,extra={}){assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);fs.writeFileSync(path.join(root,'test-results',name+'.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),browser:version,checks,passed:checks.length,total:checks.length,errors,...extra},null,2));}
 return {checks,sleep,settle,capture,show,viewport,box,pointer,close,open,key,shot,report,call,evaluate,click,select};
};
