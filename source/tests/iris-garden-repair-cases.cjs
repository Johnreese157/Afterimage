'use strict';
module.exports=(G,root)=>{
 const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
 const copy=v=>JSON.parse(JSON.stringify(v)),s=G.opening('zh-CN'),nodes=new Map(s.nodes.map(n=>[n.id,n]));
 const finish=r=>{for(let i=0;i<100;i++){r.reveal();if(r.scene().cursor.lineIndex===r.scene().node.lines.length-1)return;r.advance();}assert.fail('Unbounded beat');};
 // Follow the interpreter, including its real visit exits, to obtain legal saves.
 function checkpoints(story){
  const result={},q=[],seen=new Set(),r=G.create(story);r.enter();r.reveal();q.push(copy(r.snapshot()));
  for(let i=0;i<q.length;i++){
   assert.ok(i<50000);const saved=q[i],flags={};let visit=0;
   for(const id of saved.flow.trail){Object.assign(flags,story.flow.events[id]?.flags);visit=story.flow.events[id]?.visit??visit;}
   const key=JSON.stringify([saved.cursor.nodeId,visit,flags]);if(seen.has(key))continue;seen.add(key);
   result[saved.cursor.nodeId]??=saved;
   const a=G.create(story);assert.equal(a.restore(saved),'ok');a.enter();finish(a);
   for(const c of a.scene().node.choices||[null]){
    if(c?.action==='leave')continue;
    const b=G.create(story);assert.equal(b.restore(a.snapshot()),'ok');b.enter();b.advance(c?.id);
    if(b.snapshot().cursor)q.push(copy(b.snapshot()));
   }
  }return result;
 }
 const saves=checkpoints(s),at=(id,line=0)=>{const r=G.create(s),save=copy(saves[id]);save.cursor.lineIndex=line;save.cursor.phase='lineReady';assert.equal(r.restore(save),'ok');r.enter();return r;};
 for(const [id,line] of [['ENTRY_FIRST',1],['ENTRY_FIRST',nodes.get('ENTRY_FIRST').lines.length-1],['T8_AUTHOR',4]]){
  const r=at(id,line),before=copy(r.snapshot());assert.equal(r.leave(),'farewell');assert.equal(r.scene().node.id,'EXIT');
  for(let i=0;i<4;i++){
   assert.equal(r.scene().cursor.lineIndex,i);r.reveal();assert.deepEqual(copy(r.snapshot()),before);
   assert.equal(r.scene().pose,'CG02');const token=r.scene().token;r.advance(undefined,token);assert.equal(r.advance(undefined,token),false);
  }
  assert.equal(r.scene().closed,true);assert.deepEqual(copy(r.snapshot()),before);r.enter();assert.deepEqual(copy(r.scene().cursor),before.cursor);
  r.leave();assert.equal(r.leave(),'home');assert.deepEqual(copy(r.snapshot()),before);
  r.enter();r.leave();r.suspend();assert.deepEqual(copy(r.snapshot()),before);
  const reload=G.create(s);assert.equal(reload.restore(r.snapshot()),'ok');reload.enter();assert.equal(reload.scene().node.id,id);
 }
 const quiet=at('ENTRY_FIRST');finish(quiet);quiet.advance('B');assert.equal(quiet.scene().node.id,'FIRST_REST');finish(quiet);
 assert.equal(quiet.scene().node.choices.length,2);const quietSave=copy(quiet.snapshot());quiet.advance('B');assert.equal(quiet.scene().farewell,true);
 quiet.leave();quiet.enter();assert.deepEqual(copy(quiet.snapshot()),quietSave);quiet.advance('A');assert.equal(quiet.scene().node.id,'I_ORDER');
 const pause=at('L_PAUSE');finish(pause);const pauseSave=copy(pause.snapshot());pause.advance('D');assert.equal(pause.scene().farewell,true);pause.leave();assert.deepEqual(copy(pause.snapshot()),pauseSave);
 pause.enter();pause.advance('C');assert.equal(pause.scene().node.id,'REST');
 for(const [choice,next] of [['A','L_RETURN_BOOK'],['B','BOOK_LATER']]){
  const book=at('RETURN_BOOK');finish(book);assert.equal(book.advance(),false);book.advance(choice);assert.equal(book.scene().node.id,next);
  finish(book);book.advance();assert.equal(book.scene().node.id,'AFTER_WINDOW');book.reveal();
  const before=copy(book.snapshot());assert.equal(book.topic('ENTRY_AFTER'),true);
  const reviewed=[];for(let i=0;i<150&&!book.scene().reviewEnded;i++){book.reveal();reviewed.push(book.scene().node.id);assert.equal(book.scene().node.choices,undefined);book.advance();}
  assert.ok(book.scene().reviewEnded);assert.ok(reviewed.includes(next));assert.ok(!reviewed.includes(choice==='A'?'BOOK_LATER':'L_RETURN_BOOK'));assert.deepEqual(copy(book.snapshot()),before);
 }
 // Verify every legal old node and every old sentence, not just the opening.
 const old=copy(s.checkpointUpgrade.source);
 const oldSaves=checkpoints(old);let migrated=0;
 for(const [id,base] of Object.entries(oldSaves))for(let i=0;i<old.nodes.find(n=>n.id===id).lines.length;i++)for(const phase of ['typing','lineReady']){
  const input=copy(base);input.cursor={nodeId:id,lineIndex:i,phase};input.logs=phase==='typing'?[]:[{kind:'line',nodeId:id,lineIndex:i}];
  const r=G.create(s);assert.equal(r.restore(input),'ok',id+'/'+i+'/'+phase);const upgraded=copy(r.snapshot()),range=s.checkpointUpgrade.lineMap[id]?.[i]||[i,i];
  assert.equal(upgraded.cursor.lineIndex,range[phase==='typing'?0:1]);assert.deepEqual(upgraded.flow,input.flow);assert.deepEqual(upgraded.readNodeIds,input.readNodeIds);
  assert.equal(upgraded.logs.length,phase==='typing'?0:range[1]-range[0]+1);assert.equal(r.restore(upgraded),'ok');assert.deepEqual(copy(r.snapshot()),upgraded);migrated++;
 }
 const damaged=copy(oldSaves.I_OPEN);damaged.flow.trail=['ENTRY_FIRST','I_OPEN'];assert.equal(G.create(s).restore(damaged),'invalid');
 const legacy={snapshot:()=>copy(require('./fixtures/retired-garden-save.json'))};const oldBank={saveVersion:2,chapters:{[s.storyId]:oldSaves.I_OPEN,le9000_garden:legacy.snapshot()}},bank=G.checkpoints(oldBank);
 assert.equal(bank.invalid,false);assert.equal(bank.chapters[s.storyId].contentVersion,s.contentVersion);assert.deepEqual(copy(bank.chapters.le9000_garden),copy(oldBank.chapters.le9000_garden));
 console.log('IRIS-REPAIR',JSON.stringify({migratedCursors:migrated,legalNodes:Object.keys(saves).length,departure:true,quietChoice:true,spoilerConsent:true,reviewHistory:true}));
};
