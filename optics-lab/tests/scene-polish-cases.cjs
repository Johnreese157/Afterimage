'use strict';
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process'),root=path.resolve(__dirname,'..'),out=path.join(root,'audits/20261101-scene-polish');
module.exports=async({check,assert,evaluate,input,click,viewport,shot,ready,call,sleep})=>{
 // This historical suite specifically exercises v2. The default v3 and its
 // migration are covered by scene-art-cases; do not reinterpret v2 coordinates.
 const reset=async()=>{await evaluate('OpticsLab.debug.factory()');await evaluate('OpticsLab.debug.loadScene(OpticsLab.scene.builtin("office","2.0"))');await ready();};
 const writePng=(name,data)=>fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(data.split(',')[1],'base64'));
 const sceneShot=async name=>{await evaluate('document.getElementById("scene-stage").scrollIntoView({block:"center"})');const png=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(png.data,'base64'));};
 await check('scene-artwork-and-shared-mask',async()=>{
  await reset();assert.deepEqual(await evaluate('[OpticsLab.debug.resource.width,OpticsLab.debug.resource.height]'),[1440,900]);
  writePng('workshop-original',await evaluate('OpticsLab.scene.artwork(OpticsLab.debug.scene).toDataURL()'));
  const r=await evaluate(`(()=>{const O=OpticsLab,s=O.debug.scene,r=O.debug.resource,targets=s.targets.map(t=>({id:t.id,depth:O.scene.depthAt(s,...t.uv),expected:t.distanceM,owner:O.office.owner(t.uv[0]*960,t.uv[1]*600)}));let bad=0;for(let y=0;y<900;y+=17)for(let x=0;x<1440;x+=19){const direct=O.scene.depthAt(s,(x+.5)/1440,(y+.5)/900);if(Math.abs(r.depth[y*1440+x]-direct)>1e-6)bad++;}return {targets,bad,version:s.sceneVersion,rawBlur:s.rawBlur};})()`);
  assert.equal(r.version,'2.0');assert.equal(r.rawBlur,'none');assert.equal(r.bad,0);for(const t of r.targets){assert.equal(t.depth,t.expected);assert.equal(t.id,t.owner);}await click('#original');await ready();await evaluate('document.querySelector(".right").scrollTop=0');await shot('workshop-interface');return r;
 });
 await check('legacy-render-and-depth-remain-exact',async()=>{
  const code=execFileSync('git',['show','refs/backup/20261101-before-optics-scene-polish:optics-lab/src/scene.js'],{cwd:path.dirname(root),encoding:'utf8'});
  await evaluate(`window.sceneLegacy=(()=>{const globalThis={OpticsLab:{...window.OpticsLab}};${code};return globalThis.OpticsLab.scene;})()`);
  const r=await evaluate(`(async()=>{const S=OpticsLab.scene,records=[];for(const id of ['office','chart']){const old=sceneLegacy.builtin(id),legacy=S.builtin(id,'1.0'),before=JSON.stringify(old),a=await sceneLegacy.prepare(old),b=await S.prepare(old);let pixels=true,depth=true;for(let i=0;i<a.pixels.data.length;i++)if(a.pixels.data[i]!==b.pixels.data[i]){pixels=false;break;}for(let i=0;i<a.depth.length;i++)if(a.depth[i]!==b.depth[i]){depth=false;break;}records.push({id,pixels,depth,description:JSON.stringify(legacy)===before,unchanged:JSON.stringify(old)===before,hash:await S.hashScene(old)===await sceneLegacy.hashScene(old)});}return records;})()`);
  for(const row of r)for(const k of ['pixels','depth','description','unchanged','hash'])assert.equal(row[k],true,JSON.stringify(row));writePng('workshop-legacy',await evaluate('sceneLegacy.artwork(sceneLegacy.builtin()).toDataURL()'));return r;
 });
 await check('markers-hover-keyboard-touch-and-locales',async()=>{
  await reset();const rows=[];
  for(const [lang,theme] of [['zh','warm'],['en','black'],['ja','graphite']]){
   await input('language',lang);await input('theme',theme);
   for(const width of [390,1440]){await viewport(width);await evaluate('OpticsLab.debug.update({infinity:true});document.activeElement.blur()');await ready();await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:1,y:1});
    assert.ok(await evaluate('[...document.querySelectorAll(".target-label")].every(e=>getComputedStyle(e).display==="none")'));
    await evaluate('document.querySelector("[data-target=clock]").focus()');assert.equal(await evaluate('getComputedStyle(document.querySelector("[data-target=clock] .target-label")).display'),'block');
    for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,...(type==='keyDown'?{text:'\r'}:{})});await sleep(40);await ready();assert.equal(await evaluate('OpticsLab.debug.store.state.distanceM'),9.5);assert.equal(await evaluate('document.activeElement.dataset.target'),'clock');
    await evaluate('document.activeElement.blur();document.querySelector("[data-target=reading]").scrollIntoView({block:"center"})');const touch=await evaluate('(()=>{const r=document.querySelector("[data-target=reading]").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',...touch});assert.equal(await evaluate('getComputedStyle(document.querySelector("[data-target=reading] .target-label")).display'),'block');
    await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch]});await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await sleep(70);await ready();assert.equal(await evaluate('OpticsLab.debug.store.state.distanceM'),.3);
    const boxes=await evaluate(`(()=>{const s=document.getElementById('scene-stage').getBoundingClientRect();return [...document.querySelectorAll('.target-label')].filter(e=>getComputedStyle(e).display!=='none').map(e=>{const r=e.getBoundingClientRect();return {inside:r.left>=s.left&&r.right<=s.right&&r.top>=s.top&&r.bottom<=s.bottom,width:r.width};});})()`);assert.ok(boxes.length>0&&boxes.every(b=>b.inside),JSON.stringify({lang,width,boxes}));
    assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth+1'),false);rows.push({lang,width});await sceneShot('targets-'+lang+'-'+width);
   }
  }return rows;
 });
 await check('scene-images-independent-of-language-theme-and-eye',async()=>{
  await reset();const r=await evaluate(`(async()=>{const O=OpticsLab,base=O.scene.artwork(O.debug.scene).toDataURL(),state=JSON.stringify(O.debug.store.state);for(const version of ['1.0','2.0'])await O.debug.loadScene(O.scene.builtin('office',version));return {eyeUnchanged:state===JSON.stringify(O.debug.store.state),same:base===O.scene.artwork(O.debug.scene).toDataURL()};})()`);assert.ok(r.eyeUnchanged&&r.same);const png=await evaluate('OpticsLab.scene.artwork(OpticsLab.debug.scene).toDataURL()');for(const lang of ['zh','en','ja']){await input('language',lang);for(const theme of ['warm','graphite','black']){await input('theme',theme);assert.equal(await evaluate('OpticsLab.scene.artwork(OpticsLab.debug.scene).toDataURL()'),png);}}return r;
 });
 await check('old-and-new-snapshots-export-import-and-AB',async()=>{
  // Different scene versions require the existing explicit scene-lock override.
  await evaluate('OpticsLab.debug.view.locks=false');
  await reset();const r=await evaluate(`(async()=>{const O=OpticsLab;await O.debug.loadScene(sceneLegacy.builtin());await O.debug.capture('A');await O.debug.loadScene(O.scene.builtin("office","2.0"));await O.debug.capture('B');const raw={model:O.data.models.id,version:O.data.models.version,state:O.debug.store.state,scene:O.debug.scene,snapshots:O.debug.store.snapshots},text=O.files.pack(raw),expected=JSON.stringify(raw.snapshots);await O.debug.factory();await O.debug.importJSON(new File([text],'scene-version-test.json'),'experiment');const same=JSON.stringify(O.debug.store.snapshots)===expected;await O.debug.restore('A');const old=O.debug.scene.sceneVersion;await O.debug.restore('B');const current=O.debug.scene.sceneVersion;await O.debug.compare();return {same,old,current,comparison:!!O.debug.comparison};})()`);assert.deepEqual(r,{same:true,old:'1.0',current:'2.0',comparison:true});await shot('legacy-modern-AB');await click('[data-action=close-compare]');await reset();await evaluate('OpticsLab.debug.update({eyeSphereD:-3,sphereD:-3,corrected:true});');await ready();await evaluate('OpticsLab.debug.compareCorrection()');await shot('naked-corrected-AB');return r;
 });
 await check('native-resolution-rendering-and-performance',async()=>{
  await reset();await viewport(1440);const result=await evaluate(`(async()=>{const O=OpticsLab,rows=[];for(const version of ['1.0','2.0']){const start=performance.now(),r=await O.scene.prepare(O.scene.builtin('office',version)),prepareMs=performance.now()-start,c=document.createElement('canvas'),renderer=new O.render.Renderer(c);renderer.upload(r);const s=O.domain.make({eyeSphereD:-3,infinity:false,distanceM:.7,responseMode:'relaxed'}),solved=O.optics.solve(s),table=O.render.lut(s,solved.responseD),frames=[];for(let i=0;i<6;i++){const t=performance.now();renderer.draw(s,solved,table);renderer.gl?.finish();frames.push(performance.now()-t);}const gpu=renderer.canvas.toDataURL(),raw=O.scene.artwork(r.scene).toDataURL(),dims=[c.width,c.height];renderer.dispose();const fallback=new O.render.Renderer(document.createElement('canvas'));fallback.dispose();fallback.canvas=document.createElement('canvas');fallback.mode='cpu';fallback.gl=null;fallback.upload(r);const cpuStart=performance.now();const cpuOk=fallback.draw(s,solved,table),cpuMs=performance.now()-cpuStart;rows.push({version,prepareMs,drawMs:frames,dims,processed:gpu!==raw,cpuOk,cpuMs,cpuDims:[fallback.canvas.width,fallback.canvas.height]});}return rows;})()`);
  for(const row of result){assert.equal(row.processed,true);assert.equal(row.cpuOk,true);assert.deepEqual(row.dims,row.version==='2.0'?[1440,900]:[960,600]);assert.deepEqual(row.cpuDims,[480,300]);}return result;
 });
 await check('comparison-complete-bounds-and-equal-columns',async()=>{
  await reset();await evaluate('OpticsLab.debug.compareCorrection()');const rows=[];
  for(const width of [390,768,1440,1920]){await viewport(width);for(const expanded of [false,true]){
   if(expanded)await click('[data-action=expand-scene]');
   const r=await evaluate(`(()=>{const stage=document.getElementById('scene-stage'),s=stage.getBoundingClientRect(),p=stage.parentElement.getBoundingClientRect(),boxes=['scene-canvas','compare-canvas'].map(id=>{const b=document.getElementById(id).getBoundingClientRect();return {width:b.width,height:b.height,x:b.x-s.x,y:b.y-s.y,right:b.right-s.x,bottom:b.bottom-s.y};});return {width:innerWidth,parentWidth:p.width,insidePanel:s.left>=p.left-.5&&s.right<=p.right+.5,stage:[s.width,s.height],columns:getComputedStyle(stage).gridTemplateColumns,boxes};})()`);
   assert.equal(r.insidePanel,true,JSON.stringify(r));assert.ok(r.boxes.every(b=>b.x>=-.5&&b.y>=-.5&&b.right<=r.stage[0]+.5&&b.bottom<=r.stage[1]+.5),JSON.stringify(r));assert.ok(Math.abs(r.boxes[0].width-r.boxes[1].width)<.5&&Math.abs(r.boxes[0].height-r.boxes[1].height)<.5);rows.push({expanded,...r});
   if(expanded)await click('[data-action=expand-scene]');
  }}await sceneShot('comparison-complete-final');return rows;
 });
};
