const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {LAB,root,html}=require('./load.cjs').load(),E=LAB.engine,S=LAB.session,C=LAB.secondaryCalibration,checks=[];
const clone=x=>JSON.parse(JSON.stringify(x)),ev=type=>({type}),step=(s,...es)=>es.reduce(E.dispatch,s),near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
function test(name,f){f();checks.push(name);console.log('PASS',name);}
function open(s,id){while(s.screen!=='MENU')s=step(s,ev('MENU'));while(s.menuCursor!==id)s=step(s,ev('CURSOR'));return step(s,ev('SELECT'));}
function prepared(frame='NYL'){let s=step(E.initial(),{type:'TRACE',source:'FRAME',side:'BOTH'},ev('DATA_SET'),{type:'SET',field:'height',value:20},{type:'SET',field:'frame',value:frame},{type:'SET',field:'mode',value:frame==='PNT'?'FLAT':'AUT'});s.settings.sfb=true;s.settings.machining.sfbMode='FR';return s;}
const mount=s=>step(s,{type:'BLOCK',mode:'ACT'},ev('MOUNT'),ev('CHUCK'),{type:'COVER',closed:true});
function finish(s){for(let i=0;s.phase!=='complete'&&i<12;i++)s=step(s,ev(s.phase==='running'?'FINISH':'START'));assert.equal(s.phase,'complete');return s;}
test('all ten missing constants are reachable; compensation cancel is atomic and does not edit presets',()=>{
 assert.equal(C.items.length,6);assert.equal(LAB.maintenance.axisItems.length,10);
 let s=open(E.initial(),'SFB_SETTINGS'),before=clone(s.settings);for(const item of C.items){while(s.simulation.cursor!==item.id)s=step(s,ev('CURSOR'));s=step(s,{type:'ADJUST',direction:1});near(s.maintenance.secondary[item.id],.05);}assert.deepEqual(clone(s.settings),before);s=step(s,ev('SECONDARY_CANCEL'));assert.deepEqual(clone(s.maintenance.secondary),clone(C.defaults()));
});
test('groove position moves actual cut axially; wheel height moves radial root independently',()=>{
 const s=prepared(),a=E.machiningPreview(s);s.maintenance.secondary.groovePosition=.15;s.maintenance.secondary.wheelHeight=.1;const b=E.machiningPreview(s);assert.ok(a.valid&&b.valid);b.sections.forEach((r,i)=>{near(r.apex-a.sections[i].apex,.15);near(r.groove.depth-a.sections[i].groove.depth,.1);});near(s.settings.machining.depth,.3);near(s.settings.machining.pnt,0);
});
test('all four SFB wheel positions affect only their bank and side',()=>{
 for(const frame of ['MTL','PNT'])for(const side of ['F','R']){const s=prepared(frame),a=E.machiningPreview(s),id='sfb'+(frame==='MTL'?'BVL':'FLT')+side;s.maintenance.secondary[id]=.1;const b=E.machiningPreview(s);b.sections.forEach((r,i)=>{near(r.sfb[side==='F'?'front':'rear']-a.sections[i].sfb[side==='F'?'front':'rear'],.1);near(r.sfb[side==='F'?'rear':'front'],a.sections[i].sfb[side==='F'?'rear':'front']);});}
});
test('special axis alters perimeter depth not prescription angle; correct bank cancels independent bias',()=>{
 for(const mat of ['PLA','PC','TRX','GLS'])for(const op of ['GROOVE','SFB']){const s=prepared(op==='GROOVE'?'NYL':'PNT');s.settings.material=mat;const b=C.bank(s.settings)+'_'+op,g=clone(E.geometry(s));s.maintenance.rig.axis[b]=.1;const a=E.machiningPreview(s);s.maintenance.axis[b]=.1;const z=E.machiningPreview(s);assert.deepEqual(clone(E.geometry(s)),g);assert.ok(a.sections.some((r,i)=>Math.abs((op==='GROOVE'?r.groove.depth:r.sfb.rear)-(op==='GROOVE'?z.sections[i].groove.depth:z.sections[i].sfb.rear))>.001));z.sections.forEach(r=>near(op==='GROOVE'?r.groove.depth:r.sfb.rear,.3));}
});
test('negative contact clips to no removal and excessive cuts retain physical failure',()=>{
 require('./calibration-evidence-cases.cjs').trials(LAB);
 const flat=prepared('PNT');flat.settings.machining.sfbFront=0;flat.maintenance.secondary.sfbFLTF=-.1;const gap=E.machiningPreview(flat);near(gap.sections[0].sfb.front,0);near(gap.sections[0].sfb.frontContact,-.1);
 const s=prepared();s.maintenance.secondary.wheelHeight=-1;let r=E.machiningPreview(s);assert.ok(r.sections.every(x=>x.groove.depth===0));assert.equal(r.geometryFits,false);s.maintenance.secondary.groovePosition=1;s.maintenance.rig.secondary.groovePosition=1;r=E.machiningPreview(s);assert.equal(r.geometryFits,false);
});
test('each new demo completes frozen before and after measurements and replays exactly',()=>{
 require('./trace-comparison-cases.cjs')(LAB);
 for(const d of LAB.demos.definitions.filter(d=>d.id.startsWith('calibrate-'))){const run=LAB.demoPlayer.create(d.id);for(let n=0;run.status!=='complete'&&n<20;n++)assert.ok(LAB.demoPlayer.next(run),d.id+': '+run.error);assert.equal(run.status,'complete',d.id+': '+run.error);const m=run.controller.state.maintenance.measurements;assert.ok(Math.abs(m[0].error)>.05);assert.ok(Math.abs(m[1].error)<.02);assert.deepEqual(clone(S.import(S.export(run.controller)).state),clone(run.controller.state));}
});
test('70 and 2000 boundary reminders honor mode without resetting lifetime counts',()=>{
 let s=prepared('MTL');s=step(s,{type:'SERVICE_SETUP',tank:69,wheel:1999,fault:null});s=finish(mount(s));assert.equal(s.service.reminders.length,2);assert.equal(E.processCounts(s).TOTAL,1);const before=clone(s.service);LAB.service.complete(s,s.runs[0]);assert.deepEqual(clone(s.service),before);
 s.parameters.maintenanceMessage='None';LAB.service.refresh(s);assert.equal(s.service.reminders.length,0);s.parameters.maintenanceMessage='Both';LAB.service.refresh(s);assert.equal(s.service.reminders.length,2);
 s=step(s,{type:'COVER',closed:false},ev('CHUCK'),ev('MOUNT'),ev('TANK_CLEAN'),ev('POWER_CYCLE'));assert.equal(s.service.tank,0);assert.equal(s.service.counts.TOTAL,1);assert.equal(s.service.reminders.length,1);
});
test('timeout cannot finish or restart; abort preserves partial stock and successful matching dressing clears fault',()=>{
 let s=prepared('MTL');s=step(s,{type:'SERVICE_SETUP',tank:0,wheel:0,fault:'FINISH'});s=step(mount(s),ev('START'),ev('FINISH'));assert.equal(s.phase,'stopped');assert.equal(s.runs.length,0);
 const before=clone(s);assert.equal(LAB.practice.guide(s).id,'service-timeout');assert.match(LAB.practice.guide(s).summary,/START 不能继续/);assert.match(LAB.guidance.current(s)[1],/结束本次试片.*取片修整/);assert.deepEqual(clone(s),before);
 assert.equal(LAB.practice.guide({...s,service:{...s.service,timeout:false}}).id,'resume');assert.match(LAB.guidance.current({...s,screen:'LAYOUT',service:{...s.service,timeout:false}})[1],/START 继续/);
 s=step(s,ev('START'));assert.equal(s.phase,'stopped');s=step(s,ev('SERVICE_ABORT'));assert.equal(s.workpieces[s.eye].status,'partial');assert.ok(s.workpieces[s.eye].materialHistory.length);
 s=step(s,{type:'COVER',closed:false},ev('CHUCK'),ev('MOUNT'));s=open(s,'DRESSING');s=step(s,ev('START'),ev('STOP'));assert.equal(s.service.fault,'FINISH');s=step(s,ev('START'),ev('DRESS_WET'),ev('START'),ev('DRESS_CONTACT'),{type:'DRESS_TICK',delta:5},ev('DRESS_CONTACT'),ev('START'),ev('STOP'));assert.equal(s.service.fault,null);assert.equal(s.service.counts.TOTAL,0);
});
test('new events validate imports; rule 16 requires explicit migration and cannot forge new events',()=>{
 const fixture=fs.readFileSync(path.join(root,'tests/fixtures/v080-rule16-menu-navigation.json'),'utf8');const migrated=S.import(fixture,{allowLegacyReplay:true});assert.equal(migrated.state.parameters.tiltEnabled,'Exec');near(migrated.state.maintenance.axis.PLA_bevel,.05);near(migrated.state.settings.machining.sfbFlatRear,.4);assert.deepEqual(clone(S.import(S.export(migrated)).state),clone(migrated.state));
 let c=S.create('first-night');c=S.dispatch(c,{type:'MAINT_SETUP',field:'grooveAxis',value:.1});c=S.dispatch(c,{type:'SERVICE_SETUP',tank:69,wheel:1999,fault:null});assert.deepEqual(clone(S.import(S.export(c)).state),clone(c.state));const p=JSON.parse(S.export(c));p.replayVersion=16;assert.throws(()=>S.import(JSON.stringify(p),{allowLegacyReplay:true}),/旧规则/);
 const old=JSON.parse(S.export(S.create('first-night')));old.replayVersion=16;assert.throws(()=>S.import(JSON.stringify(old)),e=>e.code==='LEGACY_CONFIRMATION_REQUIRED');assert.equal(S.import(JSON.stringify(old),{allowLegacyReplay:true}).migration.toReplay,23);
});
test('all parameters have guidance and unsupported hardware is visibly readonly',()=>{
 assert.equal(E.parameterItems.length,24);for(const id of ['LANGUAGE','BARCODE','DATA_TRANSFER','EXT_INTERFACE']){assert.equal(E.parameterItems.find(x=>x.id===id).readonly,true);assert.ok(LAB.guidance.parameter(id));}assert.ok(LAB.guidance.parameter('MAINTENANCE_MESSAGE'));
});
fs.writeFileSync(path.join(root,'test-results/menu-completion.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(html).digest('hex'),passed:checks.length,total:10,checks},null,2));
