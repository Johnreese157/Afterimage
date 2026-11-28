// Real SVG glyph measurements: fitting must not widen short device codes.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
module.exports=async args=>{
 const {root,call,evaluate}=args,h=require('./workspace-layout-helpers.cjs')(args),matrix=[],screens=[];
 const saved=await evaluate('({payload:LAB.application.capture().payload,dirty:LAB.application.status().dirty,page:LAB.application.status().page,language:LAB.locale.get(),theme:document.documentElement.dataset.theme,width:innerWidth,height:innerHeight})');
 const measure=`e=>{
   const clone=e.cloneNode(true);clone.setAttribute('data-locale-ignore','');clone.removeAttribute('textLength');clone.removeAttribute('lengthAdjust');e.parentNode.appendChild(clone);
   const native=clone.getSubStringLength(0,3);clone.remove();
   const box=e.getBBox(),eye=e.ownerSVGElement.lastElementChild.getBBox();
   return {text:e.textContent,fontSize:getComputedStyle(e).fontSize,ratio:e.getSubStringLength(0,3)/native,right:box.x+box.width,eyeLeft:eye.x};
 }`;
 try{
  await evaluate("LAB.application.navigate('main')");
  await h.viewport(1440,1000);
  for(const language of ['zh-CN','en','ja'])for(const theme of ['warm','graphite','black']){
   const result=await evaluate(`(()=>{
    LAB.locale.set(${JSON.stringify(language)},{remember:false});document.documentElement.dataset.theme=${JSON.stringify(theme)};
    const root=document.createElement('div');root.id='lcd-condition-fixture';root.className='lcd';root.style.cssText='position:fixed;left:0;top:0;width:480px;height:1px;overflow:hidden;visibility:hidden';root.inert=true;
    const E=LAB.engine,base=E.initial('first-night','guided','PLB-2R'),g=E.geometry(base),parts=[];
    for(const material of ['PLA','HPL','PC','GLS','ACR','TRX'])for(const frame of ['MTL','CEL','PNT','NYL'])for(const mode of E.modesFor(frame))for(const polish of [false,true])for(const fc of [false,true]){
     const settings={...base.settings,material,frame,mode,polish,fc};if(!E.support(settings).allowed)continue;
     parts.push(LAB.lcd.layout({state:{...base,settings},g,E,outline:''}));
    }
    root.innerHTML=parts.join('');document.body.append(root);LAB.localeView.refresh();
    const rows=[...root.querySelectorAll('[data-lcd-conditions]')].map(${measure});root.remove();return rows;
   })()`);
   assert.ok(result.some(r=>r.text.trim()==='PLA NYL')&&result.some(r=>r.text.trim()==='HPL PNT'),'Include both reported flat-edging failures');
   const failures=result.filter(r=>Math.abs(r.ratio-1)>.005||r.fontSize!=='30px'||r.right>r.eyeLeft-20||r.text!==r.text.trim()||/ {2,}/.test(r.text));
   assert.deepEqual(failures,[],language+'/'+theme+' must retain native glyph proportions: '+JSON.stringify(failures.slice(0,3)));
   matrix.push({language,theme,conditions:result.length,maxWidthRatio:Math.max(...result.map(r=>r.ratio))});
  }
  for(const width of [430,1440])for(const language of ['zh-CN','en','ja'])for(const [material,frame,clicks] of [['PLA','NYL',3],['HPL','PNT',2]]){
   await h.viewport(width,1000);
   await evaluate(`LAB.application.prepare(LAB.session.export(LAB.session.create('first-night','guided','PLB-2R'))).commit(false);LAB.application.navigate('main');LAB.locale.set(${JSON.stringify(language)},{remember:false});document.documentElement.dataset.theme='warm';`);
   await h.show('.original-keyboard');
   if(material==='HPL')await h.pointer('.original-keyboard [data-action="material"]');
   for(let i=0;i<clicks;i++)await h.pointer('.original-keyboard [data-action="frame"]');
   await evaluate('LAB.localeView.refresh()');await h.settle();
   const row=await evaluate(`(${measure})(document.querySelector('#lcd [data-lcd-conditions]'))`);
   assert.equal(row.text,material+' '+frame);assert.equal(row.fontSize,'30px');assert.ok(Math.abs(row.ratio-1)<.005,JSON.stringify(row));
   await evaluate('document.getElementById("lcd").scrollIntoView({block:"center",behavior:"instant"})');await h.settle();
   const clip=await evaluate('(()=>{const r=document.getElementById("lcd").getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height,scale:1}})()');
   const shot=await call('Page.captureScreenshot',{format:'png',clip,captureBeyondViewport:true});
   const filename='lcd-conditions-'+material+'-'+frame+'-'+language+'-'+width+'.png';fs.writeFileSync(path.join(root,'test-results',filename),Buffer.from(shot.data,'base64'));
   screens.push({width,language,material,frame,filename,...row});
  }
 }finally{
  await evaluate(`document.getElementById('lcd-condition-fixture')?.remove();LAB.application.prepare(${JSON.stringify(saved.payload)}).commit(${!saved.dirty});LAB.locale.set(${JSON.stringify(saved.language)},{remember:false});document.documentElement.dataset.theme=${JSON.stringify(saved.theme)};LAB.application.navigate(${JSON.stringify(saved.page)});`);
  await h.viewport(saved.width,saved.height);
 }
 assert.equal(await evaluate('LAB.application.capture().payload'),saved.payload,'Typography checks preserve the original practice');
 const report={releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(args.file||path.join(root,'release/FE-100-LAB-v1.0.0.html'))).digest('hex'),matrix,screens,practicePreserved:true};
 fs.writeFileSync(path.join(root,'test-results/lcd-conditions.json'),JSON.stringify(report,null,2));
 console.log('PASS LCD condition glyphs',matrix.reduce((n,r)=>n+r.conditions,0),'combinations and',screens.length,'native-key scenes');
 return report;
};
