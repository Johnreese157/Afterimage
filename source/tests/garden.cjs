'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {load,root}=require('./load.cjs'),{LAB,html,context}=load(),G=LAB.garden,checks=[];context.crypto=crypto.webcrypto;
const copy=v=>JSON.parse(JSON.stringify(v)),retired=require('./fixtures/retired-garden-save.json');
const test=(name,fn)=>{fn();checks.push(name);console.log('PASS',name);};
const finish=r=>{const id=r.scene().node.id;for(let i=0;i<101;i++){const s=r.scene();assert.equal(s.node.id,id);r.reveal();if(s.cursor.lineIndex===s.node.lines.length-1)return;r.advance();}assert.fail('Unbounded scene');};
test('Authored graph, every conditional route, exact translations and prior Iris migrations remain intact',()=>{
 require('./iris-garden-cases.cjs')(G,root);require('./iris-english-cases.cjs')(G,root);require('./iris-english-cases.cjs')(G,root,'ja');
 for(const lang of ['zh-CN','en','ja','legacy-zh','unknown'])assert.equal(G.opening(lang).character,'iris');
});
test('Invalid graphs, retired playable chapters and invalid speakers are rejected before use',()=>{
 const s=G.opening();
 for(const mutate of [s=>s.character='retired',s=>s.storyId='le9000_garden',s=>delete s.flow,s=>s.nodes.push(s.nodes[0]),s=>s.entry.first='ABSENT',s=>s.nodes[0].choices[0].next='ABSENT',s=>s.nodes[0].choices.push(s.nodes[0].choices[0]),s=>s.nodes[0].next='EXIT',s=>s.nodes.at(-1).end='unsafe',s=>s.nodes[0].completeTopic='absent',s=>s.topics[0].startNode='ABSENT',s=>s.nodes[0].lines[0].speaker='retired',s=>s.entry.recalls={},s=>s.entry.recalls=[{after:'ABSENT',node:'EXIT'}],s=>s.entry.recalls=[{after:'EXIT',node:'EXIT'}]]){
  const bad=copy(s);mutate(bad);assert.throws(()=>G.create(bad));
 }
 assert.throws(()=>G.create(retired),'A checkpoint is not executable narrative data');
});
test('Whole-line gestures, early farewell, resume and review preserve unfinished progress',()=>{
 const r=G.create();r.enter();const token=r.scene().token;r.advance(undefined,token);assert.equal(r.scene().cursor.lineIndex,0,'First action reveals only');
 assert.equal(r.history().length,1);assert.equal(r.reveal(),false);assert.equal(r.history().length,1);
 r.advance();r.reveal();const before=copy(r.snapshot());assert.equal(r.leave(),'farewell');assert.equal(r.scene().node.id,'EXIT');assert.deepEqual(copy(r.snapshot()),before);
 finish(r);r.advance();assert.equal(r.scene().closed,true);r.enter();assert.deepEqual(copy(r.snapshot()),before);
 r.suspend();assert.equal(r.enter(),'resume');r.resume();assert.deepEqual(copy(r.snapshot()),before);
 assert.equal(r.topic('ENTRY_FIRST'),true);while(!r.scene().reviewEnded){r.reveal();r.advance();}
 assert.deepEqual(copy(r.snapshot()),before);r.returnToStory();assert.deepEqual(copy(r.snapshot()),before);assert.equal(r.topic('ENTRY_AFTER'),false);
});
test('Current and damaged checkpoints restore safely without inventing an old character',()=>{
 const r=G.create();r.enter();r.reveal();r.advance();r.reveal();const saved=copy(r.snapshot()),restored=G.create();
 assert.equal(restored.restore(saved),'ok');assert.equal(restored.enter(),'restored');assert.deepEqual(copy(restored.snapshot()),saved);assert.equal(restored.history().length,2);
 for(const mutate of [s=>s.saveVersion=90,s=>s.storyId='other',s=>s.cursor.nodeId='EXIT',s=>s.cursor.lineIndex=-1,s=>s.logs=[{kind:'choice',nodeId:'ENTRY_FIRST',choiceId:'Z'}],s=>s.preferences.volume=2,s=>s.completedTopicIds=['unknown'],s=>s.flow={trail:['ENTRY_RETURN'],finished:false}]){
  const bad=copy(saved);mutate(bad);assert.equal(restored.restore(bad),'invalid');assert.equal(restored.snapshot().hasVisitedGarden,false);
 }
 assert.equal(restored.restore({...saved,contentVersion:'unknown-old-version'}),'updated');assert.equal(restored.snapshot().cursor,null);assert.equal(restored.restore(retired),'invalid');
 assert.equal(restored.restore(undefined),'ok');assert.equal(restored.snapshot().cursor,null);
});
test('Logs remain bounded, returned values isolated and portraits follow current staging',()=>{
 const r=G.create();r.enter();let finished=false;
 for(let i=0;i<4000;i++){
  const s=r.scene();if(s.closed){if(r.snapshot().flow.finished){finished=true;break;}r.enter();continue;}
  assert.ok(['BG','CG01','CG02','CG03','CG04','CG05','CG06','CG07'].includes(s.pose));r.reveal();const n=r.scene().node;
  r.advance(r.scene().cursor.lineIndex===n.lines.length-1?n.choices?.find(c=>c.action!=='leave')?.id:undefined);
 }
 assert.ok(finished);assert.equal(r.history().length,300);const s=r.snapshot();s.logs.length=0;s.preferences.typing=false;assert.equal(r.history().length,300);assert.equal(r.scene().preferences.typing,true);
 r.enter();const node=r.scene().node;node.lines[0].text='mutated';assert.notEqual(r.scene().node.lines[0].text,'mutated');r.returnToStory();r.preference('typing',false);assert.equal(r.snapshot().preferences.typing,false);r.preference('volume',3);assert.equal(r.snapshot().preferences.volume,.35);
});
test('Only current PNGs are embedded, retired resources are absent and dialogue remains inert',()=>{
 const assets=G.assets();assert.deepEqual(Object.keys(assets).sort(),['CG01','CG02','CG03','CG04','CG05','CG06','CG07','greenhouse']);
 for(const [key,file] of [['greenhouse','sunlit_greenhouse'],...Array.from({length:7},(_,i)=>['CG0'+(i+1),'iris_cg0'+(i+1)])]){
  assert.match(assets[key],/^data:image\/png;base64,/);assert.deepEqual(Buffer.from(assets[key].split(',')[1],'base64'),fs.readFileSync(path.join(root,'src/media/garden',file+'.png')));
 }
 assert.doesNotMatch(html,/paulette|ポーレット|波莱特|sner2510c|sner2411c|legacy-zh/i);assert.doesNotMatch(html,/<script[^>]+src=/i);
 const s=G.opening();s.nodes[0].lines[0].text='<img onerror="alert(1)">';const r=G.create(s);r.enter();assert.equal(r.scene().node.lines[0].text,s.nodes[0].lines[0].text);
 assert.doesNotThrow(()=>G.validateMedia({greenhouse:null,CG01:'media/garden/npc.png'}));
 for(const src of ['https://example.com/npc.png','../npc.png','C:/npc.png','/npc.png','image.svg','data:image/svg+xml;base64,AAAA','a'.repeat(8000001)])assert.throws(()=>G.validateMedia({CG01:src}));
 assert.throws(()=>G.validateMedia({folded:'npc.png'}));assert.throws(()=>G.validateMedia({unexpected:'npc.png'}));
});
test('Retired saves remain opaque across languages, corruption and repeated round trips',()=>{
 const inactive={...copy(retired),cursor:{nodeId:'REMOVED',lineIndex:999},extra:{text:'<script>throw Error()</script>'}};
 for(const old of [retired,inactive])for(const lang of ['zh-CN','en','ja']){
  const r=G.create(G.opening(lang));r.enter();r.reveal();const current=copy(r.snapshot());
  const bank=G.checkpoints({saveVersion:2,chapters:{[current.storyId]:current,le9000_garden:old}});assert.equal(bank.invalid,false);assert.equal(bank.statuses.le9000_garden,'retired');
  assert.deepEqual(copy(bank.chapters.le9000_garden),old);assert.deepEqual(copy(bank.chapters[current.storyId]),current);
  assert.deepEqual(copy(G.checkpoints({saveVersion:2,chapters:bank.chapters}).chapters),copy(bank.chapters));bank.chapters.le9000_garden.cursor.lineIndex=-5;assert.notEqual(old.cursor.lineIndex,-5);
 }
 assert.deepEqual(copy(G.checkpoints(retired).chapters.le9000_garden),retired);assert.equal(G.checkpoints({saveVersion:2,chapters:{unknown:retired}}).invalid,true);
 assert.equal(G.checkpoints({saveVersion:2,chapters:{le9000_garden:null}}).invalid,true);assert.equal(G.checkpoints({saveVersion:2,chapters:{a:{},b:{},c:{}}}).invalid,true);
});
test('Optional current and retired chapters never alter machine serialization or scoring',()=>{
 const device=LAB.session.create('first-night','guided','PLB-2R'),payload=LAB.session.export(device),progress=LAB.playerProgress.create(LAB.playerProgress.observe(device.state),payload),before=JSON.stringify(progress);
 const r=G.create();r.enter();finish(r);r.advance('A');r.leave();assert.equal(LAB.session.export(device),payload);assert.equal(JSON.stringify(progress),before);
 const stamp=new Date().toISOString(),base={format:LAB.saves.format,schemaVersion:2,slotId:'slot-'+crypto.randomUUID(),operatorId:'operator-'+crypto.randomUUID(),storageRevision:'revision-'+crypto.randomUUID(),displayName:'Garden test',mode:'training',createdAt:stamp,updatedAt:stamp,payload,progress};
 for(const garden of [undefined,r.snapshot(),retired,{saveVersion:2,chapters:{le9000_garden:retired,[r.snapshot().storyId]:r.snapshot()}},{broken:true},null]){
  const saved={...base,...(garden!==undefined?{garden}:{})};assert.doesNotThrow(()=>LAB.saves.envelope(saved));assert.equal(LAB.session.export(LAB.session.import(saved.payload)),payload);
 }
});
fs.mkdirSync(path.join(root,'test-results'),{recursive:true});fs.writeFileSync(path.join(root,'test-results/garden.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(html).digest('hex'),passed:checks.length,total:8,checks},null,2));
