const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {load,root}=require('./load.cjs'),{createHarness}=require('./dom-harness.cjs');
const {LAB}=load(),E=LAB.engine,G=LAB.guidance,checks=[];
const json=x=>JSON.stringify(x),step=(s,...events)=>events.reduce(E.dispatch,s);
async function check(name,fn){await fn();checks.push(name);console.log('PASS',name);}
(async()=>{
await check('all 24 parameter entries have distinct actionable explanations and valid references',()=>{
 assert.equal(E.parameterItems.length,24);assert.equal(LAB.data.topics.length,51);
 for(const p of E.parameterItems){const d=G.parameter(p.id);assert.ok(d&&d[1].length>50,p.id);assert.ok(LAB.data.topics.some(t=>t.id===d[2]));assert.ok(d[3]);}
 for(const t of LAB.data.topics){for(const id of t.sourceIds||[])assert.ok(LAB.data.sources[id],t.id+':'+id);for(const id of t.followups||[])assert.ok(LAB.data.topics.some(x=>x.id===id),id);}
});
await check('FRAME MODE FC and maintenance SELECT route by exact action and active screen',()=>{
 const s=E.initial();for(const [a,id] of [['frame','materials'],['mode','processModes'],['fc','frameChanging'],['sfb','sfb']])assert.equal(G.actionTopic(s,a),id);
 for(const [screen,id] of [['SIZE_ADJUST','sizeAdjustment'],['BEVEL_ADJUST','bevelAdjustment']])for(const cursor of ['PD','FPD','MEM'])assert.equal(G.actionTopic({...s,screen,cursor},'form'),id);
 const h=createHarness();for(const [a,id] of [['frame','materials'],['mode','processModes'],['fc','frameChanging']]){h.click(a);assert.equal(h.element('topic-select').value,id);}
});
await check('help mode on calibration explains return and leaves complete machine state unchanged',async()=>{
 const h=createHarness();h.click('screen');for(let i=0;i<3;i++)h.click('down');h.click('form');assert.equal(h.element('topic-select').value,'bevelAdjustment');
 const before=json(await h.snapshot());h.click('panel-help');for(const a of ['form','minus','plus','screen','start'])h.click(a);
 assert.match(h.element('key-help').innerHTML,/保留返回/);assert.equal(json(await h.snapshot()),before);
});
await check('all parameter descriptions survive independent mode without revealing case evaluations',()=>{
 const h=createHarness(),node=h.element('practice-mode');node.value='independent';node.handlers.change();h.click('screen');h.click('screen');
 for(let i=0;i<24;i++){const content=h.element('help-context').innerHTML;assert.match(content,/当前机器参数/);assert.doesNotMatch(content,/毛坯直径|当前几何满足|目标 <b>/);assert.doesNotMatch(content,/只影响本参数定义/);h.click('down');}
});
await check('rough comparison and explicit study navigation never dispatch machine events',async()=>{
 const h=createHarness(),before=json(await h.snapshot());h.click('rough-compare');assert.match(h.element('rough-comparison').textContent,/0.70/);h.click('rough-compare');assert.match(h.element('rough-comparison').textContent,/0.50/);assert.equal(json(await h.snapshot()),before);
 h.click('screen');h.click('down');h.click('down');h.click('form');const opened=json(await h.snapshot());h.click('study-jump');assert.equal(h.element('size-study').open,true);assert.equal(json(await h.snapshot()),opened);
});
await check('parameter explanations match actual remeasurement exclusions and persistence behavior',()=>{
 assert.match(G.parameter('REMEASURE')[1],/全部：除玻璃外均复测/);assert.match(G.parameter('REMEASURE')[1],/普通塑料：只对普通／高折射率塑料复测/);
 let s=E.initial();s=step(s,{type:'MENU'},{type:'MENU'});for(let i=0;s.paramCursor!=='INITIAL_PD'&&i<24;i++)s=step(s,{type:'CURSOR'});
 const old=s.settings.pd;s=step(s,{type:'ADJUST',direction:1});assert.equal(s.settings.pd,old);const value=s.parameters.initialPD;s=step(s,{type:'POWER_CYCLE'});assert.equal(s.settings.pd,value);
});
await check('menu range descriptions and section cursor explanations differ by real context',()=>{
 const s=E.initial();for(const menuCursor of ['DRESSING','AXIS_ADJUST','PD_ADJUST'])assert.ok(G.current({...s,screen:'MENU',menuCursor})[1].includes('SELECT'));
 assert.match(G.current({...s,screen:'BEVEL',simulation:{cursor:'NONE'}})[1],/巡览/);
 assert.match(G.current({...s,screen:'BEVEL',simulation:{cursor:'PNT'}})[1],/不改变厚度/);
 assert.match(G.current({...s,screen:'LAYOUT',cursor:'MEM'})[1],/覆盖/);
});
await check('both maintenance lessons and demos explain measured error instead of universal zero',()=>{
 for(const id of ['sizeAdjustment','bevelAdjustment']){const t=LAB.data.topics.find(t=>t.id===id);assert.equal(t.procedure.length,5);assert.ok(t.errors.length);assert.ok(LAB.demos.definitions.some(d=>d.topics.includes(id)));}
 const t=LAB.data.topics.find(t=>t.id==='bevelAdjustment');assert.match(t.procedure.join(' '),/目标偏差.*居中偏差/);
});
await check('wheel-specific teaching follows confirmed tool changes through wetting and contact without changing the cycle',()=>{
 for(const [wheel,tool,meaning] of [['GLASS','WA80K',/稍加压力.*约 5 秒/],['FINISH','WA320K',/稍加压力.*约 5 秒/],['SFB','WA320K',/轻触倒角刃，不可用力压.*本版接触计时为 5 秒/],['POLISH','WA4000',/轻触，避免划伤工作面.*本版接触计时为 5 秒/]]){
  let s=step(E.initial('first-night','guided','PLB-2R'),{type:'MENU'});
  for(let i=0;s.menuCursor!=='DRESSING'&&i<8;i++)s=step(s,{type:'CURSOR'});
  s=step(s,{type:'SELECT'},{type:'COVER',closed:false},{type:'DRESS_SELECT',wheel,tool});
  if(wheel==='POLISH')s=step(s,{type:'DRESS_SOAK'});
  const before=json(s);assert.match(G.current(s)[1],meaning);assert.equal(json(s),before);
  s=step(s,{type:wheel==='SFB'?'SFB':'START'},{type:'DRESS_WET'});
  assert.match(s.feedback.text,meaning);
  s=step(s,{type:'START'},{type:'DRESS_CONTACT'});assert.equal(s.maintenance.dressing.contact,true);assert.match(s.feedback.text,meaning);
  s=step(s,{type:'DRESS_TICK',delta:5},{type:'DRESS_CONTACT'},{type:'START'});assert.equal(s.maintenance.dressing.washed,1);
 }
});
await check('published teaching examples agree with independent arithmetic and preserve model boundaries',()=>{
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`),s=E.initial(),c=E.activeCase(s);
 s.settings.fpd=70;s.settings.pdForm='MONO';s.settings.monoPD={R:29,L:34};
 near(E.inputReference(c,s.settings,'R').x,-6);near(E.inputReference(c,s.settings,'L').x,1);
 const o=LAB.assessment.optics({lensType:'SV',eye:'R',rx:{sphere:6,cylinder:0,axis:0},positionError:{x:-3,y:0},rotationDegrees:0});
 near(o.prism.magnitude,1.8);assert.equal(o.prism.horizontalBase,'BI');
 assert.equal(LAB.assessment.optics({lensType:'PAL',eye:'R',rx:{sphere:6,cylinder:0,axis:0},positionError:{x:-3,y:0},rotationDegrees:0}).available,false);
 for(const heightForm of ['BT','CENTER']){
  s.settings.heightForm=heightForm;s.settings.height.R=heightForm==='CENTER'?2:20;const y=E.inputReference(c,s.settings,'R').y;s.settings.fpd=80;
  near(E.inputReference(c,s.settings,'R').y,y);near(E.inputReference(c,s.settings,'R').x,-11);s.settings.fpd=70;
 }
});
fs.writeFileSync(path.join(root,'test-results/guidance.json'),JSON.stringify({releaseSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'release/FE-100-LAB-v1.0.0.html'))).digest('hex'),passed:checks.length,total:10,checks},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
