'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {load,root}=require('./load.cjs'),{processPair}=require('./player-progress.cjs');
const {LAB,context,html}=load();context.crypto=crypto.webcrypto;
const {session:S,playerProgress:P,practice:T,stepGuide:G}=LAB,checks=[];
const test=(name,fn)=>{fn();checks.push(name);console.log('PASS',name);};
const copy=v=>JSON.parse(JSON.stringify(v));
const ready=()=>S.create('first-night','guided','PLB-2R');
const progress=c=>P.create(P.observe(c.state),S.export(c));
const publicContext=c=>({procedure:T.procedure(c.state),flow:T.readiness(c.state),phase:c.state.phase,eye:c.state.eye,mode:c.state.practiceMode,coverClosed:c.state.coverClosed,clamped:c.state.clamped,screen:c.state.screen});
const id=(c,p)=>G.select(publicContext(c),p.guide).id;
test('New saves invite; legacy progress migrates without an invitation',()=>{
 const p=progress(ready());assert.equal(p.guide.choice,'pending');
 const old=copy(p);old.schemaVersion=1;delete old.guide;delete old.playerName;delete old.notebook;
 const migrated=P.validate(old);assert.equal(migrated.schemaVersion,P.schemaVersion);assert.equal(migrated.guide.choice,'off');assert.deepEqual(copy(migrated.current),old.current);assert.equal(old.schemaVersion,1);assert.equal(migrated.playerName,null);
 const v2=copy(p);v2.schemaVersion=2;delete v2.playerName;delete v2.notebook;v2.guide.choice='on';assert.equal(P.validate(v2).playerName,null);assert.equal(P.validate(v2).guide.choice,'on');
 assert.equal(P.create(P.observe(ready().state),S.export(ready()),{origin:'legacy'}).guide.choice,'off');
});
test('Guide metadata is bounded, closed and bound to the current attempt',()=>{
 const p=progress(ready());for(const mutate of [p=>p.guide.choice='yes',p=>p.guide.orderRead=1,p=>p.guide.version=2,p=>p.guide.attemptId='stale',p=>p.guide.secret=true]){const bad=copy(p);mutate(bad);assert.throws(()=>P.validate(bad));}
 assert.throws(()=>P.setGuide(p,{device:true}));
 for(const value of ['',' '.repeat(5),'a'.repeat(61),{},null])assert.throws(()=>P.setPlayerName(p,value));
 assert.equal(P.setPlayerName(p,'  mika   <R>  ').playerName,'mika <R>');assert.equal(p.playerName,'');
 for(const value of [{},' bad ','a'.repeat(61),'a\u0000b'])assert.throws(()=>P.validate({...p,playerName:value}));
});
test('Preference and reading acknowledgement never change a device payload or score',()=>{
 const c=ready(),before=S.export(c),p=progress(c),next=P.setGuide(p,{choice:'on',orderRead:true});
 assert.equal(next.current.payload,before);assert.equal(S.export(c),before);assert.equal(p.guide.choice,'pending');assert.equal(next.current.result,null);assert.equal(id(c,next),'trace');
});
test('Same-slot workorder rotation preserves choice and resets only reading acknowledgement',()=>{
 let c=ready(),p=P.setPlayerName(P.setGuide(progress(c),{choice:'on',orderRead:true}),'mika <R>');c=S.create('asymmetric-pd','explore','PLB-2R');
 const next=P.rotate(p,P.observe(c.state),S.export(c));assert.equal(next.guide.choice,'on');assert.equal(next.guide.orderRead,false);assert.equal(next.guide.attemptId,next.current.attemptId);assert.notEqual(next.current.attemptId,p.current.attemptId);
 assert.equal(next.playerName,'mika <R>');assert.equal(P.validate(JSON.parse(JSON.stringify(next))).playerName,'mika <R>');
});
test('Trace completion, DATA SET and current-eye blocking are separate authoritative gates',()=>{
 let c=ready(),p=P.setGuide(progress(c),{choice:'on',orderRead:true});assert.equal(id(c,p),'trace');
 assert.equal(G.select(publicContext(c),p.guide).cue,'trace-setup');
 assert.equal(G.select(publicContext(c),p.guide,{trace:true}).cue,'trace-install');
 c=S.dispatch(c,{type:'TRACE',source:'FRAME',side:'BOTH'});assert.equal(id(c,p),'load');
 c=S.dispatch(c,{type:'DATA_SET'});assert.equal(id(c,p),'block');
 const before=S.export(c);
 assert.equal(G.select(publicContext(c),p.guide).cue,'layout-check');
 const reference=G.select({...publicContext(c),panelReference:{topic:'height',demo:'height-reference'}},p.guide);
 assert.equal(reference.topic,'height');assert.equal(reference.demo,'height-reference');
 assert.equal(G.select(publicContext(c),p.guide,{layout:true}).cue,'mark-check');
 assert.equal(G.select(publicContext(c),p.guide,{layout:true,mark:true}).cue,'block-commit');assert.equal(S.export(c),before);
 c=S.dispatch(c,{type:'BLOCK',mode:'ACT'});assert.equal(id(c,p),'mount');
 c=S.dispatch(c,{type:'EYE',eye:'L'});assert.equal(id(c,p),'block');assert.equal(T.guide(c.state).id,'layout');
});
test('Mount, chuck and cover steps track real events without next-button shortcuts',()=>{
 let c=ready(),p=P.setGuide(progress(c),{orderRead:true});for(const e of [{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA_SET'},{type:'BLOCK',mode:'ACT'}])c=S.dispatch(c,e);
 for(const [event,expected] of [[{type:'MOUNT'},'clamp'],[{type:'CHUCK'},'cover'],[{type:'COVER',closed:true},'start'],[{type:'START'},'processing']]){c=S.dispatch(c,event);assert.equal(id(c,p),expected);}
 let empty=ready();for(const e of [{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA_SET'},{type:'BLOCK',mode:'ACT'},{type:'CHUCK'}])empty=S.dispatch(empty,e);
 assert.equal(id(empty,p),'release');assert.equal(T.guide(empty.state).id,'mount');
});
test('Wrong-eye and replaced-workpiece blocks cannot advance the guide',()=>{
 let c=ready();for(const e of [{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA_SET'},{type:'BLOCK',mode:'ACT'}])c=S.dispatch(c,e);
 const s=copy(c.state);s.block.workpieceId='obsolete';assert.equal(T.readiness(s).blockReady,false);assert.equal(T.guide(s).id,'layout');
 s.block.eye='L';assert.equal(T.readiness(s).blockReady,false);
});
test('Live actions and interlocks override an unread introduction',()=>{
 const p={orderRead:false},context=extra=>publicContext({state:{...ready().state,...extra}});
 assert.equal(G.select(context({phase:'running'}),p).id,'processing');
 assert.equal(G.select(context({phase:'awaiting',screen:'HALF_EYE'}),p).topic,'halfeye');
 assert.equal(G.select(context({phase:'stopped',service:{timeout:true}}),p).id,'timeout');
 for(const placed of [false,true]){
  const c=context({tracer:{pendingPlacement:true,placed}}),step=G.select(c,p);
  assert.equal(step.id,'scanning');assert.equal(step.cue,placed?'trace-resume':'trace-place');
 }
 for(const status of ['installing','removing']){
  const step=G.select(context({traceRig:{status}}),p);assert.equal(step.id,'scanning');assert.equal(step.cue,status==='installing'?'trace-positioning':'trace-removing');
 }
});
test('Both-eye completion and independent submission keep existing settlement boundaries',()=>{
 for(const mode of ['guided','independent','explore']){
  const c=processPair(S,mode),o=P.observe(c.state),s=G.select({...publicContext(c),complete:o.complete,readyForReview:o.readyForReview},{orderRead:true});
  assert.equal(s.id,'settlement');assert.equal(o.complete,mode!=='independent');
  const p=progress(c);if(mode==='explore')assert.equal(p.current.result.score,null);
 }
});
test('Every step has authored three-language dialogue and an existing manual topic',()=>{
 const topics=new Set(LAB.data.topics.map(t=>t.id));
 for(const id of G.ids){assert.equal(G.words[id].length,3);assert.equal(G.words[id+'Text'].length,3);for(const t of G.words[id+'Text'])assert.ok(t.length>10);assert.doesNotMatch(G.words[id+'Text'][1],/[\u3400-\u9fff\u3040-\u30ff]/);}
 const contexts=[{phase:'idle'},{phase:'awaiting',screen:'HALF_EYE'},{phase:'stopped',timeout:true},{phase:'complete',complete:true}];
 for(const extra of contexts)assert.ok(topics.has(G.select({...publicContext(ready()),...extra},{orderRead:true}).topic));
 for(const [key,values] of Object.entries(G.words)){assert.equal(values.length,3,key);assert.ok(values.every(v=>typeof v==='string'&&v.length),key);assert.doesNotMatch(values[1],/[\u3400-\u9fff\u3040-\u30ff]/,key);}
 for(const read of [{},{trace:true},{layout:true},{layout:true,mark:true}])for(const c of [ready(),S.dispatch(S.dispatch(ready(),{type:'TRACE',source:'FRAME',side:'BOTH'}),{type:'DATA_SET'})]){
  const step=G.select(publicContext(c),{orderRead:true},read);assert.ok(G.words[step.cue+'Text']);if(step.demo)assert.ok(LAB.demos.definitions.some(d=>d.id===step.demo));
 }
});
fs.writeFileSync(path.join(root,'test-results/step-guide.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(html).digest('hex'),passed:checks.length,total:10,checks},null,2));
