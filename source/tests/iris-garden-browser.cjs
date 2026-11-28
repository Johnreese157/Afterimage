'use strict';
// Chinese, English and Japanese acceptance using legal four-visit checkpoints.
module.exports=async args=>{
 const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
 const {evaluate,call}=args,h=require('./workspace-layout-helpers.cjs')(args);
 const s=JSON.parse(fs.readFileSync(path.join(__dirname,'../src/media/garden/dialogue-v1.json'),'utf8'));
 const nodes=new Map(s.nodes.map(n=>[n.id,n])),paths={},seen=new Set(),queue=[{id:s.flow.start,visit:0,flags:{paperPromise:false,archivePhase:'unseen'},trail:[]}];
 const matches=(a,b={})=>Object.entries(b).every(([k,v])=>k==='flags'?Object.entries(v).every(([x,y])=>a.flags[x]===y):a[k]===v);
 for(let i=0;i<queue.length;i++){
   assert.ok(i<50000);const item=queue[i],key=JSON.stringify([item.id,item.visit,item.flags]);if(seen.has(key))continue;seen.add(key);
   const n=nodes.get(item.id),event=s.flow.events[n.id]||{},state={visit:event.visit??item.visit,flags:{...item.flags,...event.flags}},trail=[...item.trail,n.id];
   paths[n.id]??=trail;if(n.end)continue;
   for(const next of n.choices?.filter(c=>c.action!=='leave').map(c=>c.next)||[s.flow.routes[n.id]?.find(r=>matches(state,r.when))?.to||n.next])queue.push({id:next,...state,trail});
 }
 assert.equal(Object.keys(paths).length,77);
 const beforeReading=await evaluate('LAB.application.garden.snapshot()'),beforeDirty=await evaluate('LAB.shell.dirty()');
 for(const language of ['en','ja','zh-CN'])await evaluate('LAB.locale.set('+JSON.stringify(language)+')');
 assert.deepEqual(await evaluate('LAB.application.garden.snapshot()'),beforeReading,'Changing settings outside the Garden must not create unread checkpoints');
 assert.equal(await evaluate('LAB.shell.dirty()'),beforeDirty,'Language selection must not falsely mark an archive as unsaved');
 await evaluate('LAB.locale.set("zh-CN");LAB.application.garden.load(LAB.garden.opening("zh-CN"));LAB.application.navigate("garden-page")');
 await evaluate('window.irisTestPaths='+JSON.stringify(paths));
 const current=()=>evaluate('LAB.application.garden.snapshot().chapters[LAB.garden.opening(LAB.locale.get()).storyId]'),bank=()=>evaluate('LAB.application.garden.snapshot()');
 const node=()=>evaluate('document.getElementById("garden-page").dataset.node');
 const wait=async expr=>{for(let i=0;i<120;i++){if(await evaluate(expr))return;await h.sleep(40);}throw Error('Iris timeout: '+expr);};
 const position=async(id,line=0)=>evaluate(`(()=>{const data=LAB.garden.opening('zh-CN'),base=LAB.garden.create(data).snapshot();base.hasVisitedGarden=true;base.cursor={nodeId:${JSON.stringify(id)},lineIndex:${line},phase:'lineReady'};base.flow={trail:irisTestPaths[${JSON.stringify(id)}],finished:false};base.readNodeIds=base.flow.trail.slice(0,-1);LAB.application.garden.restore({saveVersion:2,chapters:{...LAB.application.garden.snapshot().chapters,[data.storyId]:base}});})()`);
 const device=await h.capture();
 assert.equal((await current()).storyId,s.storyId);assert.equal(await node(),'ENTRY_FIRST');
 assert.equal(await evaluate('document.getElementById("garden-actor-center").hidden'),true,'The first environment shot is background-only');
 await h.pointer('#garden-text');
 await wait('!document.getElementById("garden-actor-center").hidden&&document.getElementById("garden-actor-center").dataset.displayedPose==="CG06"');
 const greeting=await evaluate('document.getElementById("garden-actor-center").getAttribute("src")');
 for(let i=0;i<2;i++){
   await h.pointer('#garden-text');
   assert.equal(await evaluate('document.getElementById("garden-actor-center").hidden'),false,'Iris remains visible during her greeting and the following narration');
   assert.equal(await evaluate('document.getElementById("garden-actor-center").getAttribute("src")'),greeting);
   if(i===0)await h.shot('garden-iris-first-greeting.png');
 }
 await h.pointer('#garden-text');
 await wait('document.getElementById("garden-actor-center").dataset.displayedPose==="CG05"');
 await wait('document.getElementById("garden-actor-center").naturalWidth===793&&!document.getElementById("garden-actor-center").hidden');
 assert.equal(await evaluate('document.getElementById("garden-speaker").textContent'),'伊莉丝');
 assert.equal(await evaluate('document.getElementById("garden-actor-center").dataset.pose'),'CG05');
 const welcoming=await evaluate('document.getElementById("garden-actor-center").getAttribute("src")');
 await h.pointer('#garden-text');assert.equal(await evaluate('document.getElementById("garden-actor-center").getAttribute("src")'),welcoming,'A pose holds across consecutive beats');
 await h.shot('garden-iris-welcome.png');
 // Switching editions never interprets the other character's node IDs.
 const legacyBefore=(await bank()).chapters.le9000_garden;const chinese=await current();await evaluate('LAB.locale.set("en")');
 assert.deepEqual(await current(),chinese,'English resumes the identical Iris beat');
 assert.equal(await evaluate('document.getElementById("garden-actor-center").alt'),'Iris');
 assert.equal(await evaluate('document.getElementById("garden-text").textContent'),await evaluate('LAB.garden.opening("en").nodes[0].lines['+chinese.cursor.lineIndex+'].text'));
 await h.pointer('#garden-text');const english=await current();await evaluate('LAB.locale.set("ja")');
 assert.deepEqual(await current(),english,'Japanese resumes the identical Iris beat');assert.equal(await evaluate('document.getElementById("garden-actor-center").alt'),'イリス');
 await evaluate('LAB.locale.set("zh-CN")');assert.deepEqual(await current(),english);
 assert.deepEqual((await bank()).chapters.le9000_garden,legacyBefore);
 // Passage review cannot overwrite a live four-visit route, including choices.
 await position('T4_OPEN',2);const bookmark=await current();await h.pointer('#garden-topics');
 assert.equal(await evaluate('document.querySelectorAll("#garden-drawer [data-topic]").length'),2,'Only the two visited chapters are offered');
 await h.pointer('[data-topic="ENTRY_RETURN"]');
 for(let i=0;i<100&&!await evaluate('document.getElementById("garden-notice").textContent.includes("已到这次")');i++)await h.pointer('#garden-text');
 assert.equal(await node(),'T4_OPEN');assert.deepEqual(await current(),bookmark);
 assert.equal(await evaluate('document.querySelectorAll("#garden-choices button").length'),0,'Review cannot make new choices');
 await h.pointer('#garden-return-story');assert.equal(await node(),'T4_OPEN');assert.deepEqual(await current(),bookmark);
 // Load all seven original RGBA pictures in the real browser.
 const images=await evaluate(`Promise.all(Object.entries(LAB.garden.assets('zh-CN')).map(([id,src])=>new Promise(resolve=>{const img=new Image();img.onload=()=>resolve([id,img.naturalWidth,img.naturalHeight]);img.onerror=()=>resolve([id,0,0]);img.src=src;})))`);
 assert.equal(images.length,8);assert.ok(images.every(([id,w,hh])=>id==='greenhouse'?w===1672&&hh===941:w===793&&hh>=1983));
 // Actual emotional beats show their assigned portraits; a narration beat
 // holds the expression rather than hiding the speaker or replaying a fade.
 const visible=pose=>wait(`(()=>{const a=document.getElementById('garden-actor-center');return !a.hidden&&a.dataset.displayedPose===${JSON.stringify(pose)}&&+getComputedStyle(a).opacity>.99&&document.getElementById('garden-actor-outgoing').hidden;})()`);
 for(const [id,line,pose] of [['I_OPEN',7,'CG01'],['READ_TOGETHER',3,'CG02'],['T8_AUTHOR',4,'CG04'],['ENTRY_RETURN',1,'CG05'],['T1_OPEN',2,'CG06'],['T7_OPEN',2,'CG07']]){
   await position(id,line);await visible(pose);
   assert.equal(await evaluate('document.getElementById("garden-actor-center").getAttribute("src")===LAB.garden.assets("zh-CN").'+pose),true);
 }
 const gentle=s.nodes.find(n=>paths[n.id]&&s.staging[n.id].some(p=>p.pose==='CG03'));
 await position(gentle.id,s.staging[gentle.id].find(p=>p.pose==='CG03').start);await visible('CG03');
 await position('READ_TOGETHER',2);await visible('CG02');const held=await evaluate('document.getElementById("garden-actor-center").src');
 await h.pointer('#garden-text');assert.equal(await evaluate('document.getElementById("garden-actor-center").src'),held);
 assert.equal(await evaluate('document.getElementById("garden-actor-outgoing").hidden'),true);
 // Slow image decoding must neither blank the current speaker nor block
 // advancing text. Late results cannot leak across an edition switch.
 await position('T1_OPEN',2);await visible('CG06');
 await evaluate(`(()=>{window.irisOriginalDecode=HTMLImageElement.prototype.decode;window.irisRelease=[];
   HTMLImageElement.prototype.decode=function(){const src=this.src;return irisOriginalDecode.call(this).then(()=>new Promise(resolve=>irisRelease.push({src,resolve})));};
   LAB.application.garden.media(LAB.garden.assets('zh-CN'));})()`);
 await wait('irisRelease.length===7');
 await evaluate('irisRelease.find(r=>r.src===LAB.garden.assets("zh-CN").CG06).resolve()');await visible('CG06');
 await position('I_OPEN',7);await position('T7_OPEN',2);await h.pointer('#garden-text');
 assert.equal((await current()).cursor.lineIndex,3,'Portrait loading does not block dialogue');
 assert.equal(await evaluate('!document.getElementById("garden-actor-center").hidden&&document.getElementById("garden-actor-center").dataset.displayedPose==="CG06"'),true,'Keep the visible character until the replacement has decoded');
 await evaluate('irisRelease.find(r=>r.src===LAB.garden.assets("zh-CN").CG01).resolve()');await h.sleep(30);
 assert.equal(await evaluate('document.getElementById("garden-actor-center").dataset.displayedPose'),'CG06','An older request cannot replace the pending latest expression');
 await evaluate('irisRelease.find(r=>r.src===LAB.garden.assets("zh-CN").CG07).resolve()');await visible('CG07');
 await position('T8_AUTHOR',4);await evaluate('LAB.locale.set("ja")');
 await evaluate('irisRelease.forEach(r=>r.resolve());HTMLImageElement.prototype.decode=irisOriginalDecode;delete window.irisOriginalDecode;delete window.irisRelease');
 await h.sleep(240);assert.equal(await evaluate('document.getElementById("garden-actor-center").alt'),'イリス');
 assert.equal(await evaluate('document.getElementById("garden-actor-outgoing").hidden'),true);
 await evaluate('LAB.locale.set("zh-CN")');await visible('CG04');
 await position('T8_AUTHOR',4);await position('ENTRY_RETURN',1);await position('READ_TOGETHER',3);await visible('CG02');
 await h.sleep(240);assert.equal(await evaluate('document.getElementById("garden-actor-outgoing").hidden'),true);
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await position('T8_AUTHOR',4);await visible('CG04');
 assert.equal(await evaluate('getComputedStyle(document.getElementById("garden-actor-center")).transitionDuration'),'0s');
 assert.equal(await evaluate('document.getElementById("garden-actor-outgoing").hidden'),true);
 await call('Emulation.setEmulatedMedia',{features:[]});
 // Every main-story beat, option, long paragraph and fixed dialogue frame.
 let inspected=0;
 for(const language of ['zh-CN','en','ja']){
 await evaluate('LAB.locale.set('+JSON.stringify(language)+')');
 const local=await evaluate('LAB.garden.opening(LAB.locale.get())');
 for(const [width,height] of [[1440,900],[390,844],[844,390]]){
   await h.viewport(width,height);
   const result=await evaluate(`(()=>{const data=LAB.garden.opening(LAB.locale.get()),base=LAB.garden.create(data).snapshot(),issues=[];let count=0,scrolling=0,box=null;
    for(const n of data.nodes.filter(n=>irisTestPaths[n.id]))for(let i=0;i<n.lines.length;i++){
      const checkpoint={...base,hasVisitedGarden:true,cursor:{nodeId:n.id,lineIndex:i,phase:'lineReady'},flow:{trail:irisTestPaths[n.id],finished:false}};
      LAB.application.garden.restore({saveVersion:2,chapters:{[data.storyId]:checkpoint}});count++;
      const text=document.getElementById('garden-text'),dialogue=document.getElementById('garden-dialogue'),choices=document.getElementById('garden-choices'),r=dialogue.getBoundingClientRect();
      if(text.textContent!==n.lines[i].text||document.getElementById('garden-speaker').hidden!==(n.lines[i].speaker==='narrator'))issues.push('copy:'+n.id+'/'+i);
      const bounds=[r.x,r.y,r.width,r.height];if(box&&bounds.some((v,j)=>Math.abs(v-box[j])>0.5))issues.push('resize:'+n.id+'/'+i);box??=bounds;
      if(document.documentElement.scrollWidth>innerWidth||r.left<0||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1||text.scrollWidth>text.clientWidth+1||text.clientHeight<28||text.scrollTop!==0)issues.push('layout:'+n.id+'/'+i);
      if(text.scrollHeight>text.clientHeight+1){scrolling++;text.scrollTop=text.scrollHeight;if(text.scrollTop+text.clientHeight<text.scrollHeight-1)issues.push('text-unreachable:'+n.id+'/'+i);}
      if(i===n.lines.length-1&&n.choices){for(const [j,b] of [...choices.querySelectorAll('button')].entries()){if(b.textContent!==n.choices[j].label)issues.push('choice-copy:'+n.id);b.scrollIntoView({block:'nearest'});const br=b.getBoundingClientRect();if(br.left<0||br.right>innerWidth+1||br.top<0||br.bottom>innerHeight+1||b.scrollWidth>b.clientWidth+1)issues.push('choice-unreachable:'+n.id);}}
    }return {count,scrolling,issues};})()`);
   assert.equal(result.count,s.nodes.filter(n=>paths[n.id]).reduce((sum,n)=>sum+n.lines.length,0));assert.deepEqual(result.issues,[],JSON.stringify({width,height,result}));inspected+=result.count;
   // Unvisited standalone passages remain in the source manuscript, but can
   // no longer fabricate memories through the reading menu. Temporary exit
   // is reached through its actual control and tested at every viewport.
   await position('L_PAUSE',nodes.get('L_PAUSE').lines.length-1);const exitBookmark=await current();
   await h.pointer('#garden-choices [data-choice="D"]');assert.equal(await node(),'EXIT');
   for(let line=0;line<nodes.get('EXIT').lines.length;line++){
     assert.equal(await evaluate('document.getElementById("garden-text").textContent'),local.nodes.find(n=>n.id==='EXIT').lines[line].text);
     assert.deepEqual(await current(),exitBookmark);inspected++;
     if(line===1)await h.shot('garden-iris-farewell-'+language+'-'+width+'.png');
     await h.pointer('#garden-text');
   }
   assert.equal(await evaluate('LAB.application.status().page'),'menu-page');
   await h.pointer('#section-garden');assert.equal(await node(),'L_PAUSE');
   await position('ENTRY_FIRST',0);await h.shot('garden-iris-long-narration-'+language+'-'+width+'.png');
   await position('READ_TOGETHER',3);await visible('CG02');
   const framing=await evaluate(`(()=>{const a=document.getElementById('garden-actor-center'),r=a.getBoundingClientRect(),d=document.getElementById('garden-dialogue').getBoundingClientRect();
    return {opacity:getComputedStyle(a.parentElement).opacity,faceTop:r.top+r.height*.02,faceBottom:r.top+r.height*.17,faceLeft:r.left+r.width*.27,faceRight:r.left+r.width*.75,dialogueTop:d.top};})()`);
   assert.equal(+framing.opacity,1,'Short viewports do not turn Iris transparent');
   assert.ok(framing.faceTop>=45&&framing.faceBottom<framing.dialogueTop&&framing.faceLeft>=0&&framing.faceRight<=width,'The face remains above the dialogue and inside the viewport: '+JSON.stringify(framing));
   await h.shot('garden-iris-portrait-'+language+'-'+width+'.png');
 }
 }
 assert.equal(inspected,(s.nodes.filter(n=>paths[n.id]).reduce((a,n)=>a+n.lines.length,0)+nodes.get('EXIT').lines.length)*9);
 await evaluate('LAB.locale.set("zh-CN")');
 for(const theme of ['black','warm','graphite']){
   await evaluate('document.documentElement.dataset.theme='+JSON.stringify(theme));await h.viewport(1440,900);await position('ENTRY_FIRST',4);
   assert.match(await evaluate('getComputedStyle(document.getElementById("garden-dialogue")).backgroundColor'),/(?:\/\s*0\.5|,\s*0\.5)\)/);
   await h.shot('garden-iris-'+theme+'.png');
 }
 await h.viewport(1280,800);await evaluate('document.getElementById("garden-page").style.zoom="1.5"');await position('ENTRY_FIRST',0);
 assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth&&["garden-dialogue","garden-text"].every(id=>{const r=document.getElementById(id).getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1})'),true);
 await evaluate('document.getElementById("garden-page").style.zoom=""');await h.viewport(1440,900);
 // A bad new portrait can fall back only to Iris, never Paulette.
 await position('ENTRY_FIRST',4);await evaluate('LAB.application.garden.media({...LAB.garden.assets("zh-CN"),CG05:"missing-iris.png"})');
 await wait('!document.getElementById("garden-actor-center").hidden&&document.getElementById("garden-actor-center").getAttribute("src")===LAB.garden.assets("zh-CN").CG06');
 await evaluate('LAB.application.garden.media(LAB.garden.assets("zh-CN"))');
 // Farewell choices finish the current visit, not an immediate new arrival.
 // Exercise actual pointer input through every remaining authored farewell.
 const finishScene=async()=>{const id=await node(),n=nodes.get(id);for(let i=0;i<n.lines.length;i++){
   if(await evaluate('Number(document.getElementById("garden-page").dataset.line)')===n.lines.length-1)return;
   await h.pointer('#garden-text');
 }assert.fail('Unbounded farewell: '+id);};
 await position('L_PAUSE',nodes.get('L_PAUSE').lines.length-1);
 await h.pointer('#garden-choices [data-choice="C"]');
 for(const id of ['REST','REST_STAY','REST_WIND','VISIT_ONE_END']){
   assert.equal(await node(),id);await finishScene();await h.pointer('#garden-text');
 }
 assert.equal(await evaluate('LAB.application.status().page'),'menu-page');
 let pending=await current();assert.equal(pending.cursor.nodeId,'ENTRY_RETURN');assert.equal(pending.cursor.lineIndex,0);assert.equal(pending.flow.finished,false);
 assert.equal(pending.logs.some(e=>e.nodeId==='ENTRY_RETURN'),false);
 await h.pointer('#section-garden');
 assert.equal(await node(),'ENTRY_RETURN');assert.equal(await evaluate('LAB.application.garden.status().drawer'),'');
 assert.equal((await current()).cursor.lineIndex,0);
 for(const [end,next] of [['VISIT_TWO_END','RETURN_ARCHIVE_READY'],['VISIT_THREE_END','ENTRY_AFTER']]){
   await position(end,nodes.get(end).lines.length-1);await h.pointer('#garden-text');
   assert.equal(await evaluate('LAB.application.status().page'),'menu-page');
   pending=await current();assert.equal(pending.cursor.nodeId,next);assert.equal(pending.flow.finished,false);
   const bank=await evaluate('LAB.application.garden.snapshot()');
   await evaluate('LAB.application.garden.restore('+JSON.stringify(bank)+')');
   await h.pointer('#section-garden');assert.equal(await node(),next);
   assert.equal((await current()).cursor.lineIndex,0);assert.equal(await evaluate('LAB.application.garden.status().drawer'),'');
 }
 // Manual departure while reviewing preserves the live bookmark and plays
 // the same short, context-neutral farewell. Escape can skip it immediately.
 await position('T4_OPEN',2);
 const mainBookmark=await current();await h.pointer('#garden-topics');await h.pointer('[data-topic="ENTRY_FIRST"]');
 await h.pointer('#garden-back');
 assert.equal(await node(),'EXIT');await finishScene();await h.pointer('#garden-text');
 assert.equal(await evaluate('LAB.application.status().page'),'menu-page');assert.deepEqual(await current(),mainBookmark);
 await h.pointer('#section-garden');assert.deepEqual(await current(),mainBookmark);
 await h.key('Escape',27);
 assert.equal(await evaluate('LAB.application.garden.status().drawer'),'exit',JSON.stringify(await evaluate('({garden:LAB.application.garden.status(),page:LAB.application.status().page,focus:document.activeElement.id,open:document.getElementById("garden-drawer").open})')));
 await h.pointer('#garden-drawer-body button:first-of-type');
 assert.equal(await node(),'EXIT');await h.key('Escape',27);
 assert.equal(await evaluate('LAB.application.status().page'),'menu-page');assert.deepEqual(await current(),mainBookmark);
 await h.pointer('#section-garden');
 // Complete the actual authored ending; re-entry reviews without restarting.
 await position('FINAL_LEAVE',nodes.get('FINAL_LEAVE').lines.length-1);await h.pointer('#garden-text');
 assert.equal(await evaluate('LAB.application.status().page'),'menu-page');assert.equal((await current()).flow.finished,true);
 const final=await current();await evaluate('LAB.application.navigate("garden-page")');assert.equal(await node(),'ENTRY_FIRST');assert.deepEqual(await current(),final);
 assert.equal(await evaluate('LAB.application.garden.status().drawer'),'topics');await h.pointer('#garden-drawer-close');
 await h.pointer('#garden-return-story');assert.equal(await evaluate('LAB.application.status().page'),'menu-page');assert.deepEqual(await current(),final);
 assert.equal(await h.capture(),device,'Chinese story does not change device, work order or processing state');
 await evaluate('LAB.application.garden.restore(null);LAB.locale.set("zh-CN");document.documentElement.dataset.theme="black";delete window.irisTestPaths');
 console.log('IRIS-BROWSER',JSON.stringify({nodes:81,lines:517,choices:41,renderedBeats:inspected,portraits:7,editionIsolation:true,reviewIsolation:true}));
};
