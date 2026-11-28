'use strict';
module.exports=(G,root,language='en')=>{
 const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
 const plain=v=>JSON.parse(JSON.stringify(v)),cn=plain(G.opening('zh-CN')),en=plain(G.opening(language));
 const catalog=JSON.parse(fs.readFileSync(path.join(root,'src/media/garden/dialogue-'+language+'-v1.json'),'utf8'));
 assert.equal(catalog.sourceSha256,crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'src/media/garden/dialogue-v1.json'))).digest('hex'));
 assert.equal(en.character,'iris');assert.equal(en.storyId,cn.storyId);assert.equal(en.nodes.length,81);
 assert.equal(en.nodes.reduce((a,n)=>a+n.lines.length,0),517);assert.equal(en.nodes.reduce((a,n)=>a+(n.choices?.length||0),0),41);
 const normalised=plain(en);normalised.language=cn.language;
 for(let i=0;i<en.nodes.length;i++){
  const a=en.nodes[i],b=cn.nodes[i],t=catalog.nodes[a.id];assert.equal(a.id,b.id);assert.equal(a.title,t.title);
  assert.deepEqual(a.lines.map(l=>l.text),t.lines);assert.deepEqual(Object.fromEntries((a.choices||[]).map(c=>[c.id,c.label])),t.choices||{});
  for(const text of [a.title,...t.lines,...Object.values(t.choices||{})]){assert.ok(text.trim());if(language==='en')assert.doesNotMatch(text,/[\u3400-\u9fff\u3040-\u30ff]|Paulette|Pollet|ポーレット/);else {assert.doesNotMatch(text,/Paulette|Pollet|ポーレット|波莱特|伊莉丝|[“”]/);assert.match(text,/[\u3040-\u30ff]/);}}
  normalised.nodes[i].title=b.title;
  normalised.nodes[i].lines.forEach((l,j)=>l.text=b.lines[j].text);
  normalised.nodes[i].choices?.forEach((c,j)=>c.label=b.choices[j].label);
 }
 for(let i=0;i<en.topics.length;i++){
  assert.deepEqual({title:en.topics[i].title,group:en.topics[i].group},catalog.topics[en.topics[i].id]);
  normalised.topics[i].title=cn.topics[i].title;normalised.topics[i].group=cn.topics[i].group;
 }
 normalised.flow.acts.forEach((a,i)=>{assert.equal(en.flow.acts[i].title,catalog.topics[a.entry].title);a.title=cn.flow.acts[i].title;});
 assert.deepEqual(normalised,cn,'Only language and authored text differ: all guards, routes, events, speakers, staging and migrations are identical');
 assert.deepEqual(plain(G.assets(language)),plain(G.assets('zh-CN')),'English uses all seven Iris portraits, never the old heroine');
 assert.equal(G.opening('ja').character,'iris');assert.equal(G.opening('ja').contentVersion,cn.contentVersion);
 const retired=require('./fixtures/retired-garden-save.json');assert.deepEqual(plain(G.checkpoints(retired).chapters.le9000_garden),retired,'Retired data is preserved without loading its former translations');
 // Every line can be reconstructed in English without moving a Chinese cursor.
 const nodes=new Map(cn.nodes.map(n=>[n.id,n])),paths=new Map(),seen=new Set(),queue=[{id:cn.flow.start,visit:0,flags:{paperPromise:false,archivePhase:'unseen'},trail:[]}];
 const matches=(a,b={})=>Object.entries(b).every(([k,v])=>k==='flags'?Object.entries(v).every(([x,y])=>a.flags[x]===y):a[k]===v);
 for(let i=0;i<queue.length;i++){
  const item=queue[i],key=JSON.stringify([item.id,item.visit,item.flags]);if(seen.has(key))continue;seen.add(key);
  const n=nodes.get(item.id),e=cn.flow.events[n.id]||{},state={visit:e.visit??item.visit,flags:{...item.flags,...e.flags}},trail=[...item.trail,n.id];paths.set(n.id,trail);
  if(n.end)continue;for(const next of n.choices?.filter(c=>c.action!=='leave').map(c=>c.next)||[cn.flow.routes[n.id]?.find(r=>matches(state,r.when))?.to||n.next])queue.push({id:next,...state,trail});
 }
 assert.equal(paths.size,77);let beats=0;
 for(const [id,trail] of paths)for(let i=0;i<nodes.get(id).lines.length;i++){
  const a=G.create(cn),checkpoint=plain(a.snapshot());Object.assign(checkpoint,{hasVisitedGarden:true,cursor:{nodeId:id,lineIndex:i,phase:'lineReady'},flow:{trail,finished:false}});
  assert.equal(a.restore(checkpoint),'ok');a.enter();const saved=plain(a.snapshot()),b=G.create(en);assert.equal(b.restore(saved),'ok');b.enter();
  assert.deepEqual(plain(b.snapshot()),saved);assert.equal(b.scene().node.lines[i].text,catalog.nodes[id].lines[i]);beats++;
 }
 const dates=catalog.nodes.T4_OPEN.lines.join(' ');if(language==='en'){assert.match(dates,/17 October.*5 November 2026/);assert.match(dates,/twenty days/);assert.match(dates,/5\.5 billion/);}else{assert.match(dates,/2026年10月17日から11月5日/);assert.match(dates,/二十日/);assert.match(dates,/五十五億/);assert.match(catalog.nodes.T1_OPEN.lines[4],/三百二十五元/);}
 console.log('IRIS-'+language.toUpperCase(),JSON.stringify({nodes:81,beats:517,choices:41,sharedCursorChecks:beats,retiredSavePreserved:true}));
};
