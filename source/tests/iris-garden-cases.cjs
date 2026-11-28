'use strict';
// Current authored graph, gestures, portraits and checkpoint acceptance.
module.exports=function(G,root){
 const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
 const plain=x=>JSON.parse(JSON.stringify(x)),s=G.opening('zh-CN'),nodes=new Map(s.nodes.map(n=>[n.id,n]));
 const finish=r=>{for(let i=0;i<101;i++){const a=r.scene();r.reveal();if(a.cursor.lineIndex===a.node.lines.length-1)return;r.advance();}assert.fail('Unbounded scene');};
 assert.equal(s.character,'iris');assert.equal(s.nodes.length,81);assert.equal(s.nodes.reduce((sum,n)=>sum+n.lines.length,0),517);
 assert.equal(s.nodes.reduce((sum,n)=>sum+(n.choices?.length||0),0),41);assert.equal(s.flow.acts.length,4);
 // All of Iris's dialogue has a visible portrait, including her first greeting.
 const usedPoses=new Set();let shownLines=0;
 for(const n of s.nodes)for(const span of s.staging[n.id]){
  usedPoses.add(span.pose);if(span.pose!=='BG')shownLines+=span.end-span.start;
  for(let i=span.start;i<span.end;i++)if(n.lines[i].speaker==='iris')assert.notEqual(span.pose,'BG',n.id+'/'+i+' needs its speaker on screen');
 }
 assert.deepEqual([...usedPoses].sort(),['BG','CG01','CG02','CG03','CG04','CG05','CG06','CG07']);
 assert.deepEqual(plain(s),JSON.parse(fs.readFileSync(path.join(root,'src/media/garden/dialogue-v1.json'),'utf8')));
 const source=fs.readFileSync(path.join(root,'src/media/garden/manuscripts/iris-zh-20261110.html'));
 assert.equal(crypto.createHash('sha256').update(source).digest('hex'),'a6c398f502ca369a26a548a2c0cfa7e6cce4833fd3889ca680ed2577e7372fd5');
 const first=G.create(s);first.enter();first.reveal();
 const queue=[plain(first.snapshot())],seen=new Set(),visited=new Set(),edges=new Set();let ends=0;
 for(let i=0;i<queue.length;i++){
  assert.ok(i<50000,'Finite authored state graph');const saved=queue[i],flags={};let visit=0;
  for(const key of saved.flow.trail){Object.assign(flags,s.flow.events[key]?.flags||{});visit=s.flow.events[key]?.visit??visit;}
  const key=JSON.stringify([saved.cursor?.nodeId,visit,flags]);if(seen.has(key))continue;seen.add(key);
  const r=G.create(s);assert.equal(r.restore(saved),'ok');r.enter();const n=r.scene().node;visited.add(n.id);
  // Every final line is reachable and the exact portrait span covers it.
  for(let j=r.scene().cursor.lineIndex;j<n.lines.length;j++){
   assert.equal(r.scene().cursor.lineIndex,j);assert.equal(r.scene().node.lines[j].text,n.lines[j].text);
   assert.ok(['BG','CG01','CG02','CG03','CG04','CG05','CG06','CG07'].includes(r.scene().pose));r.reveal();
   if(j<n.lines.length-1)assert.equal(r.advance(),true);
  }
  const atEnd=plain(r.snapshot());atEnd.logs=[];
  for(const choice of n.choices||[null]){
   const c=G.create(s);assert.equal(c.restore(atEnd),'ok');c.enter();const token=c.scene().token;
   assert.equal(c.advance(choice?.id,token),true);assert.equal(c.advance(choice?.id,token),false,'Stale gesture cannot consume another beat');
   if(choice?.action==='leave'){
    assert.equal(c.scene().farewell,true);assert.deepEqual(plain(c.snapshot()),atEnd,'Departure is not a main-story choice');
    finish(c);c.advance();assert.equal(c.scene().closed,true);assert.deepEqual(plain(c.snapshot()),atEnd);continue;
   }
   if(s.flow.chapterEnds.includes(n.id)){
    assert.equal(c.scene().closed,true,'An authored visit ends at the menu: '+n.id);
    const pending=plain(c.snapshot());
    assert.equal(pending.flow.finished,false);assert.equal(pending.cursor.lineIndex,0);assert.equal(pending.cursor.phase,'typing');
    assert.equal(pending.flow.trail.at(-2),n.id);assert.equal(pending.flow.trail.at(-1),pending.cursor.nodeId);
    assert.equal(pending.logs.some(e=>e.nodeId===pending.cursor.nodeId),false,'The next visit has not been read');
    c.suspend();assert.equal(c.enter(),'restored','Re-enter a completed visit without an unfinished-conversation prompt');
    assert.equal(c.scene().node.id,pending.cursor.nodeId);assert.equal(c.scene().cursor.lineIndex,0);
    const reloaded=G.create(s);assert.equal(reloaded.restore(pending),'ok');reloaded.enter();
    assert.deepEqual(plain(reloaded.snapshot()),plain(c.snapshot()),'Saved and in-memory return follow the same authored route');
   }else if(c.scene().closed){ends++;assert.equal(n.id,'FINAL_LEAVE');assert.equal(c.snapshot().flow.finished,true);assert.equal(c.snapshot().cursor,null);continue;}
   edges.add(n.id+'>'+c.scene().node.id);queue.push(plain(c.snapshot()));
  }
 }
 assert.ok(ends>0);assert.equal(visited.size,77,'All four-visit scenes reached through authored conditions');
 for(const [from,rules] of Object.entries(s.flow.routes))for(const rule of rules)assert.ok(edges.has(from+'>'+rule.to),'Conditional recall '+from+'>'+rule.to);
 // Review is a separate reading lens: no flags, log or main cursor mutations.
 const main=G.create(s);main.enter();main.reveal();main.advance();main.reveal();const before=plain(main.snapshot());
 assert.deepEqual(plain(main.topics()).map(t=>t.id),['ENTRY_FIRST']);
 assert.equal(main.topics()[0].completed,false,'Opening a visit is not finishing it');
 for(const id of ['TOPIC_HUB','ENTRY_AFTER','REST_AFTER','EXIT'])assert.equal(main.topic(id),false,'Unread review: '+id);
 assert.equal(main.topic('ENTRY_FIRST'),true);
 for(let i=0;i<20&&!main.scene().reviewEnded;i++){main.reveal();main.advance();}
 assert.equal(main.scene().reviewEnded,true);assert.equal(main.scene().cursor.lineIndex,before.cursor.lineIndex);
 assert.deepEqual(plain(main.snapshot()),before);assert.equal(main.returnToStory(),true);assert.deepEqual(plain(main.snapshot()),before);
 main.topic('ENTRY_FIRST');assert.equal(main.leave(),'farewell');finish(main);main.advance();
 assert.equal(main.scene().closed,true);assert.deepEqual(plain(main.snapshot()),before,'Review departure preserves the live story');
 const legacy={snapshot:()=>plain(require('./fixtures/retired-garden-save.json'))};
 const bank=G.checkpoints({saveVersion:2,chapters:{[s.storyId]:before,[legacy.snapshot().storyId]:legacy.snapshot()}});
 assert.equal(bank.invalid,false);assert.deepEqual(plain(bank.chapters[s.storyId]),before);
 assert.deepEqual(plain(bank.chapters.le9000_garden),plain(legacy.snapshot()));
 const old=G.checkpoints(legacy.snapshot());assert.deepEqual(Object.keys(old.chapters),['le9000_garden']);
 assert.equal(G.checkpoints({broken:true}).invalid,true);
 for(const bad of [{...before,flow:{trail:['ENTRY_RETURN'],finished:false}},{...before,cursor:{...before.cursor,nodeId:'T8_AUTHOR'}},{...before,flow:{trail:['ENTRY_FIRST'],finished:true}},{...before,hasVisitedGarden:false,flow:{trail:[],finished:false}}]){
  const fresh=G.create(s);assert.equal(fresh.restore(bad),'invalid');fresh.enter();assert.equal(fresh.scene().node.id,'ENTRY_FIRST');
 }
 for(const mutate of [v=>v.flow.routes.RETURN_ORDER[0].to='ABSENT',v=>v.flow.guards.T1_OPEN.visit=99,v=>v.staging.ENTRY_FIRST[0].end=999]){
  const bad=plain(s);mutate(bad);assert.throws(()=>G.create(bad));
 }
 const media=G.assets('zh-CN');assert.equal(Object.keys(media).length,8);assert.ok(!media.folded&&!media.thoughtful);
 for(let i=1;i<=7;i++)assert.equal(Buffer.from(media['CG0'+i].split(',')[1],'base64').compare(fs.readFileSync(path.join(root,'src/media/garden/iris_cg0'+i+'.png'))),0);
 assert.equal(G.opening('en').contentVersion,s.contentVersion);assert.equal(G.opening('ja').contentVersion,s.contentVersion);assert.deepEqual(plain(G.opening('ja').flow.routes),plain(s.flow.routes));
 require('./iris-garden-repair-cases.cjs')(G,root);
 console.log('IRIS',JSON.stringify({conditionalStates:seen.size,mainNodes:visited.size,edges:edges.size,endings:ends,sourceLines:517,choices:41,portraits:7,shownLines}));
};
