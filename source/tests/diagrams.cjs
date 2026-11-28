const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {load}=require('./load.cjs'),{createHarness}=require('./dom-harness.cjs');
const {LAB,root,html}=load(),E=LAB.engine,D=LAB.diagrams,checks=[];
const cp=x=>JSON.parse(JSON.stringify(x)),step=(s,...events)=>events.reduce(E.dispatch,s);
function test(name,fn){fn();checks.push(name);console.log('PASS',name);}
test('independent PD arithmetic and immutable trial state',()=>{
 const s=E.initial(),before=JSON.stringify(s),r=D.experiment(s,{field:'fpd',value:70},{topic:'pd'});
 assert.equal(r.before.rightX,-3);assert.equal(r.before.leftX,3);assert.equal(r.after.rightX,-4);assert.equal(r.after.leftX,4);
 assert.equal(r.diff.rightX,-1);assert.equal(r.diff.leftX,1);assert.equal(JSON.stringify(s),before);
});
test('all built-in cases accept their own baseline controls without mutating',()=>{
 let count=0;
 for(const c of LAB.data.cases){const s=E.initial(c.id),before=JSON.stringify(s);
  for(const topic of D.topics)for(const control of D.controls(s,topic)){
   const r=D.experiment(s,{field:control.field,value:control.value},{topic});assert.equal(r.available,true,c.id+'/'+control.field);count++;
  }assert.equal(JSON.stringify(s),before);
 }assert.ok(count>=136);
});
test('empty, malformed, out-of-range and off-grid values are rejected',()=>{
 const s=E.initial(),before=JSON.stringify(s);
 for(const value of ['', 'bad',1000,68.1,null,Infinity])assert.equal(D.experiment(s,{field:'fpd',value},{topic:'pd'}).available,false);
 assert.equal(JSON.stringify(s),before);assert.match(D.render(s,{topic:'pd',experiment:{field:'fpd',value:''}}),/本次输入无效/);
});
test('eye point horizontal trial uses its own definition and independent eye',()=>{
 const s=step(E.initial(),{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA_SET'},{type:'FORM'},{type:'FORM'});
 assert.equal(s.settings.fpdForm,'EYEPOINT');const c=D.controls(s,'pd')[0];assert.equal(c.field,'eyePoint');
 const before=JSON.stringify(s),r=D.experiment(s,{field:'eyePoint',value:Math.round((c.value+.1)*10)/10},{topic:'pd'});
 assert.equal(r.available,true);assert.equal(r.variant.settings.eyePoint.L,s.settings.eyePoint.L);assert.equal(JSON.stringify(s),before);
 assert.match(D.render(s,{topic:'pd'}),/眼点定位/);assert.doesNotMatch(D.render(s,{topic:'pd'}),/试验不生效/);
});
test('BF controls require the BF device baseline and single-variable isolation',()=>{
 const s=E.initial(),r=D.experiment(s,{field:'layout',value:'BF'},{topic:'blocking'});
 assert.equal(r.variant.settings.layout,'BF');assert.equal(s.settings.layout,'ACT');assert.deepEqual(cp(D.controls(s,'blocking').map(c=>c.field)),['layout']);
 const bf=cp(s);bf.settings.layout='BF';assert.deepEqual(cp(D.controls(bf,'blocking').map(c=>c.field)),['layout','bfChuckSide','bfChuckHeight']);
});
test('unavailable height and flat machining have specific causes',()=>{
 const s=E.initial();s.settings.heightForm='PD';s.settings.monoPD.R=1000;
 assert.equal(D.controls(s,'height').length,0);assert.match(D.availability(s,'height'),/未与轮廓相交/);
 s.settings.frame='PNT';assert.equal(D.controls(s,'section').length,0);assert.match(D.availability(s,'section'),/平边/);assert.doesNotMatch(D.availability(s,'section'),/先载入/);
});
test('section choices find thin thick and nearest circular angle',()=>{
 const s=E.initial(),before=JSON.stringify(s),m=D.model(s,{topic:'section'});
 assert.equal(D.model(s,{topic:'section',sectionChoice:'thin'}).sectionIndex,m.machining.thinIndex);
 assert.equal(D.model(s,{topic:'section',sectionChoice:'thick'}).sectionIndex,m.machining.thickIndex);
 const a=D.model(s,{topic:'section',sectionChoice:'angle:90'});const delta=x=>Math.abs(((x-90+540)%360)-180);
 assert.equal(delta(a.section.angle),Math.min(...m.machining.sections.map(v=>delta(v.angle))));
 assert.equal(JSON.stringify(s),before);
});
test('trial locks baseline physical section even if thin selection changes',()=>{
 const s=E.initial(),r=D.experiment(s,{field:'pnt',value:.1},{topic:'section',sectionChoice:'thin'});
 assert.equal(r.available,true);assert.equal(r.baseline.sectionIndex,r.variant.sectionIndex);assert.equal(r.baseline.section.angle,r.variant.section.angle);
 assert.match(D.render(s,{topic:'section',sectionChoice:'thin',experiment:{field:'pnt',value:.1}}),/同一截面/);
});
test('frozen cycle and mounted cup remain unchanged across a sandbox trial',()=>{
 let s=step(E.initial(),{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA_SET'},{type:'BLOCK'},{type:'MOUNT'},{type:'CLAMP'},{type:'COVER'},{type:'START'});
 assert.ok(s.snapshot);const before=JSON.stringify(s),r=D.experiment(s,{field:'fpd',value:70},{topic:'pd'});
 assert.equal(r.baseline.frozenCycle,true);assert.equal(JSON.stringify(s),before);assert.deepEqual(cp(r.baseline.geometry.physicalCup),cp(r.variant.geometry.physicalCup));
});
test('diagram labels distinguish merged points, trial lines and model precision',()=>{
 const s=E.initial(),out=D.render(s,{topic:'pd',experiment:{field:'fpd',value:70}});
 assert.match(D.render(s,{topic:'pd'}),/位置重合/);
 const codes=[...out.matchAll(/class="diagram-callout"[\s\S]*?<text[^>]*>([GTBPAC][01]?(?:\/[GTBPAC][01]?)*)<\/text>/g)].map(m=>m[1]);
 assert.ok(codes.length>=2,'letter markers retain distinct point groups');
 assert.ok(codes.some(c=>c.includes('P0'))&&codes.some(c=>c.includes('P1')),'baseline and trial keep their letter suffixes');
 for(const phrase of ['基准输入参考点','试验输入参考点','diagram-plan-grid','diagram-plan-glass','输入参考点','实际参考点','模型估算','不代表测量精度','虚线','R 输入变化 -1.00','L 输入变化 +1.00'])assert.ok(out.includes(phrase),phrase);
 assert.doesNotMatch(out,/r="14"|font-size="22"/,'no oversized center badge or scale text');
 assert.doesNotMatch(out,/#101d28|#66dbc7|#ed84bb|\?{3}|NaN|Infinity/);
});
test('DOM first and repeated input retain node and focus; reset and field switch work',()=>{
 const h=createHarness(),el=h.element('diagram-value');el.focus();
 for(const value of ['7','70','70.5']){el.value=value;el.handlers.input();assert.equal(h.element('diagram-value'),el);assert.equal(h.document.activeElement,el);}
 h.element('diagram-field').value='monoPD';h.element('diagram-field').handlers.change();
 assert.equal(h.element('diagram-value').value,31);assert.match(h.element('diagram-content').innerHTML,/与基准相同/);
 h.click('diagram-reset');assert.equal(h.element('diagram-value').value,68);
});
test('DOM section hides irrelevant layers and restores them for plan view',()=>{
 const h=createHarness(),topic=h.element('diagram-topic');topic.value='section';topic.handlers.change();
 assert.equal(h.element('diagram-layers').hidden,true);assert.equal(h.element('diagram-section-control').hidden,false);
 h.element('diagram-section').value='angle:90';h.element('diagram-section').handlers.change();assert.match(h.element('diagram-content').innerHTML,/实际采样角/);
 topic.value='pd';topic.handlers.change();assert.equal(h.element('diagram-layers').hidden,false);assert.equal(h.element('diagram-section-control').hidden,true);
});
test('combined layout and BF edits preserve the physical cup and reject inactive dependencies',()=>{
 const s=step(E.initial(),{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA_SET'},{type:'BLOCK'}),before=JSON.stringify(s);
 assert.equal(E.geometry(s).hasPhysicalBlock,true);
 const r=D.experiment(s,[{field:'layout',value:'BF'},{field:'bfChuckSide',value:2},{field:'bfChuckHeight',value:1}],{topic:'blocking'});
 assert.equal(r.available,true);assert.equal(r.candidate.parameters.bfChuckSide,2);assert.equal(r.candidate.parameters.bfChuckHeight,1);
 assert.deepEqual(cp(r.baseline.geometry.physicalCup),cp(r.variant.geometry.physicalCup));assert.equal(JSON.stringify(s),before);
 assert.equal(D.experiment(s,[{field:'bfChuckSide',value:2},{field:'layout',value:'BF'}],{topic:'blocking'}).available,false);
});
test('reference conversion preserves position within the stated grid while retained values move it',()=>{
 const s=E.initial(),before=JSON.stringify(s);
 const equivalent=D.configure(s,'heightForm','PD','position');assert.equal(equivalent.available,true);assert.ok(Math.abs(equivalent.shift)<=.05000001);
 const retained=D.configure(s,'heightForm','PD','value');assert.equal(retained.available,true);assert.equal(retained.state.settings.height.R,s.settings.height.R);
 const m=D.model(retained.state,{topic:'height'});assert.ok(Math.abs(m.geometry.inputReference.y-(m.height.lowerAtPD+s.settings.height.R))<1e-8);
 assert.equal(JSON.stringify(s),before);
 assert.equal(D.configure(s,'heightForm','CENTER','value').available,false);
});
test('capturing another eye uses its own workpiece rather than the active eye cup',()=>{
 let s=step(E.initial(),{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA_SET'},{type:'BLOCK'});const before=JSON.stringify(s),r=D.capture(s,'R'),l=D.capture(s,'L');
 assert.equal(r.eye,'R');assert.equal(l.eye,'L');assert.equal(r.workpieceId,s.workpieces.R.id);assert.equal(l.workpieceId,s.workpieces.L.id);
 assert.deepEqual(cp(l.block),cp(s.workpieces.L.block));assert.equal(JSON.stringify(s),before);
 s=step(s,{type:'MOUNT'},{type:'CLAMP'},{type:'COVER'},{type:'START'});
 assert.ok(s.snapshot);assert.equal(D.model(D.capture(s),{}).frozenCycle,true);
});
test('coverage distinguishes independently constructed certain and uncertain boundaries',()=>{
 const points=[{x:3,y:4},{x:-3,y:4},{x:0,y:-5}];
 for(const [diameter,status] of [[9,'insufficient'],[10.1,'uncertain'],[10.3,'covered']]){
  const coverage=E.coverage(points,{x:0,y:0},diameter,.1),info=D.coverageInfo({geometry:{valid:true,coverage}});
  assert.equal(info.status,status);assert.equal(info.lower,10);assert.equal(info.upper,10.2);
 }
 assert.equal(D.coverageInfo({geometry:{valid:false}}).status,'undefined');
});
test('parameter scan matches independent height arithmetic and samples decimal grids only',()=>{
 const s=E.initial();s.settings.heightForm='CENTER';s.settings.height.R=0;const before=JSON.stringify(s);
 const scan=D.scan(s,[],'height',-1,1,5,{topic:'height'});assert.equal(scan.available,true);assert.equal(scan.rows.length,5);
 for(const r of scan.rows){assert.ok(Math.abs(r.metrics.inputY-r.value)<1e-8);assert.equal(r.available,true);}
 assert.equal(JSON.stringify(s),before);
 assert.equal(D.scan(s,[],'height',0,1,42,{topic:'height'}).available,false);
 assert.equal(D.scan(s,[],'height',.05,1,5,{topic:'height'}).available,false);
 assert.equal(D.scan(s,[],'height',0,.2,41,{topic:'height'}).rows.length,3);
});
test('notebook exports reconstruct the same combined result and lock the physical section',()=>{
 const s=E.initial(),changes=[{field:'pnt',value:.2}],options={topic:'section',sectionChoice:'thin'};
 const scan=D.scan(s,changes,'pnt',-.2,.2,5,options),record=JSON.parse(JSON.stringify(D.record(D.capture(s),changes,options,scan)));
 const replay=D.experiment(record.snapshot,record.changes,record.options);
 assert.equal(record.available,true);assert.deepEqual(cp(D.metrics(replay.variant)),record.after);
 assert.equal(scan.sectionIndex,replay.baseline.sectionIndex);assert.equal(record.scan.rows.length,5);
 assert.match(record.limits.join(' '),/不是测量不确定度/);
});
test('sandbox PD form and binocular editing match device semantics for asymmetric eyes',()=>{
 const s=step(E.initial(),{type:'SET',field:'monoPD',value:34}),before=JSON.stringify(s);
 const lab=D.configure(s,'pdForm','BIN'),device=E.dispatch(s,{type:'SET',field:'pdForm',value:'BIN'});
 assert.equal(lab.available,true);assert.equal(lab.state.settings.pd,65);assert.equal(lab.state.settings.pd,device.settings.pd);
 assert.deepEqual(cp(lab.state.settings.monoPD),cp(s.settings.monoPD));
 const edit=D.experiment(lab.state,{field:'pd',value:66},{topic:'pd'});
 assert.deepEqual(cp(edit.candidate.settings.monoPD),{R:33,L:33});
 const mono=D.configure(edit.candidate,'pdForm','MONO');assert.equal(D.model(mono.state).inputReferences.R.x,edit.after.rightX);
 assert.equal(JSON.stringify(s),before);
});
test('sandbox conditions permit only engine-supported frame and mode combinations',()=>{
 for(const c of LAB.data.cases){const s=E.initial(c.id),before=JSON.stringify(s);
  for(const frame of E.frames){const changed=D.configure(s,'frame',frame);assert.equal(changed.available,true,c.id+'/'+frame);
   assert.equal(E.support(changed.state.settings).allowed,true,c.id+'/'+frame);
   for(const mode of ['AUT','GUI','EX','FLAT']){const r=D.configure(changed.state,'mode',mode);
    assert.equal(r.available,E.support({...changed.state.settings,mode}).allowed,c.id+'/'+frame+'/'+mode);
   }
  }assert.equal(JSON.stringify(s),before);
 }
 assert.equal(D.configure(E.initial(),'mode','FLAT').available,false);
 const p=D.configure(E.initial(),'frame','PNT');assert.equal(p.state.settings.mode,'FLAT');assert.match(p.reason,/同步为 FLAT/);
});
test('scan rejects omitted or coerced inputs and keeps explicit zero valid',()=>{
 const s=D.configure(E.initial(),'heightForm','CENTER').state;
 for(const input of ['', '  ',null,false,[],{},Infinity,'0x0']){
  assert.equal(D.scan(s,[],'height',input,1,5,{topic:'height'}).available,false);
 }
 assert.equal(D.scan(s,[],'height','0','1','5',{topic:'height'}).available,true);
 assert.equal(D.scan(s,[],'height',-1,'',5,{topic:'height'}).available,false);
 assert.equal(D.scan(s,[],'height',-1,1,'',{topic:'height'}).available,false);
});
test('invalid edits in the middle of a combined trial retain the dependent input and focus',()=>{
 const h=createHarness(),select=(id,v)=>{const e=h.element(id);e.value=v;e.handlers.change();},edit=v=>{const e=h.element('diagram-value');e.value=v;e.handlers.input();};
 select('diagram-mode','combined');select('diagram-topic','blocking');select('diagram-value','BF');
 select('diagram-field','bfChuckSide');edit(2);select('diagram-field','bfChuckHeight');edit(1);
 select('diagram-field','bfChuckSide');const input=h.element('diagram-value');input.focus();edit('');
 assert.equal(h.element('diagram-field').value,'bfChuckSide');assert.equal(h.element('diagram-value'),input);assert.equal(h.document.activeElement,input);
 assert.match(h.element('diagram-content').innerHTML,/本次输入无效/);edit(-2);
 assert.match(h.element('diagram-change-list').innerHTML,/bfChuckHeight|BF 机器垂直偏移/);assert.doesNotMatch(h.element('diagram-content').innerHTML,/本次输入无效/);
});
test('FPD scan recommends horizontal output and constant nonzero height stays centered with honest ticks',()=>{
 const s=E.initial(),before=JSON.stringify(s),scan=D.scan(s,[],'fpd',30,99.5,21,{topic:'pd'}),saved=JSON.stringify(scan);
 assert.equal(D.recommendedScanMetric('fpd'),'inputX');assert.equal(D.recommendedScanMetric('height'),'inputY');
 assert.equal(D.recommendedScanMetric('bfChuckSide'),'actualX');assert.equal(D.recommendedScanMetric('bfChuckHeight'),'actualY');
 assert.equal(D.recommendedScanMetric('pnt'),'apex');assert.equal(D.recommendedScanMetric('width'),'frontWall');
 const flat=D.scanPlot(scan,'inputY',600),slope=D.scanPlot(scan,'inputX',600);
 assert.equal(flat.low,2);assert.equal(flat.high,2);assert.ok(flat.constant);assert.equal(flat.validCount,21);
 assert.ok(flat.yMin<2&&flat.yMax>2&&flat.yMin>0);assert.equal(flat.zeroY,null);
 assert.ok(flat.points.every(p=>p.y===(flat.top+flat.bottom)/2));
 assert.equal(slope.low,-18.75);assert.equal(slope.high,16);assert.ok(!slope.constant);
 assert.ok(slope.points[0].y<slope.points.at(-1).y);assert.ok(slope.zeroY>slope.top&&slope.zeroY<slope.bottom);
 assert.match(D.renderScan(scan,{metric:'auto'}),/data-metric="inputX"/);
 assert.match(D.renderScan(scan,{metric:'auto'}),/>99\.5<\/text>/,'axis endpoint must retain the actual 99.5 limit');
 assert.match(D.renderScan(scan,{metric:'inputY'}),/所有有效样本均为 2 mm/);
 assert.equal(JSON.stringify(s),before);assert.equal(JSON.stringify(scan),saved);
});
test('scan plots preserve missing samples and real zero, negative and small constant values',()=>{
 for(const value of [0,-2,1e-8]){
  const scan={available:true,field:'height',label:'height',range:[0,4],transitions:[],rows:[{value:0,available:true,metrics:{inputY:value}},{value:1,available:false,metrics:{inputY:999}},{value:2,available:true,metrics:{inputY:value}},{value:3,available:true,metrics:{inputY:null}},{value:4,available:true,metrics:{inputY:value}}]};
  const plot=D.scanPlot(scan,'inputY',240),markup=D.renderScan(scan,{metric:'auto',viewportWidth:240});
  assert.equal(plot.low,value);assert.equal(plot.high,value);assert.equal(plot.validCount,3);
  assert.equal(plot.points[1],null);assert.equal(plot.points[3],null);assert.ok(plot.yTicks.every(t=>Number.isFinite(t.value)));
  assert.equal((markup.match(/class="diagram-scan-point"/g)||[]).length,3);
  const path=markup.match(/class="diagram-scan-series" d="([^"]*)"/)[1];assert.equal((path.match(/M/g)||[]).length,3);assert.ok(!path.includes('L'));
  if(value===0)assert.equal(plot.zeroY,(plot.top+plot.bottom)/2);
  if(value===1e-8)assert.match(markup,/均为 1e-8 mm/);
  assert.doesNotMatch(markup,/NaN|Infinity/);
 }
 const none={available:true,field:'pnt',range:[0,1],rows:[{value:0,available:true,metrics:{apex:null}}]};
 assert.equal(D.scanPlot(none,'apex',600),null);assert.match(D.renderScan(none,{metric:'auto'}),/未定义/);
});
fs.writeFileSync(path.join(root,'test-results','diagrams.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(html).digest('hex'),passed:checks.length,total:24,checks},null,2));
