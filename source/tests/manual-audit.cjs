'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {load, render, root} = require('./load.cjs');
const lab = load(), {LAB} = lab, E = LAB.engine, S = LAB.session, results = [];
const clean = value => JSON.parse(JSON.stringify(value));
const step = (s, ...events) => events.reduce((state, event) => E.dispatch(state, event), s);
function test(name, run) {
  try { run(); results.push({name, passed:true}); console.log('PASS', name); }
  catch (error) { results.push({name, passed:false, error:error.stack}); console.error('FAIL', name, error.message); }
}
function layoutCursor(s, id) {
  for (let i = 0; s.cursor !== id && i < 8; i++) s = step(s, {type:'CURSOR', direction:1});
  assert.equal(s.cursor, id); return s;
}
function parameter(s, id) {
  s = step(s, {type:'MENU'}, {type:'MENU'});
  for (let i = 0; s.paramCursor !== id && i < 30; i++) s = step(s, {type:'CURSOR', direction:1});
  assert.equal(s.paramCursor, id);
  return step(s, {type:'ADJUST', direction:1}, {type:'MENU'});
}
function loaded() { return step(E.initial(), {type:'TRACE', source:'FRAME', side:'BOTH'}, {type:'DATA'}); }
function saved() { return step(layoutCursor(loaded(), 'MEM'), {type:'START'}); }
function guided() {
  let s = step(loaded(), {type:'SET', field:'mode', value:'GUI'}, {type:'BLOCK'}, {type:'MOUNT'}, {type:'CHUCK'}, {type:'COVER', closed:true}, {type:'START'}, {type:'TICK', delta:.25});
  assert.equal(s.phase, 'awaiting'); return s;
}
test('manual 5-4: MEM Exec restores numeric layout and listed processing conditions only', () => {
  let s = saved(), original = clean(s.memory[1].settings);
  s = step(s, {type:'SET', field:'layout', value:'PAS'}, {type:'SFB'}, {type:'SET', field:'pd', value:65}, {type:'SET', field:'material', value:'PC'});
  // Change a real operator preset through the documented menu, not by injecting state.
  s = step(s, {type:'MENU'});
  for (let i = 0; s.menuCursor !== 'SFB_SETTINGS' && i < 8; i++) s = step(s, {type:'CURSOR', direction:1});
  s = step(s, {type:'SELECT'}, {type:'ADJUST', direction:1}, {type:'SELECT'}, {type:'MENU'}, {type:'MENU'});
  assert.equal(s.screen, 'LAYOUT');
  const machining = clean(s.settings.machining);
  s = step(s, {type:'DATA', longPress:true});
  assert.equal(s.settings.pd, original.pd);
  assert.equal(s.settings.material, original.material);
  assert.equal(s.settings.layout, 'PAS');
  assert.equal(s.settings.sfb, true);
  assert.deepEqual(clean(s.settings.machining), machining);
});
test('manual 5-4: MEM None recalls FPD and contour while retaining other settings', () => {
  let s = parameter(saved(), 'LAYOUT_MEMORY');
  s = step(s, {type:'SET', field:'fpd', value:80}, {type:'SET', field:'pd', value:65}, {type:'SET', field:'material', value:'PC'}, {type:'DATA', longPress:true});
  assert.equal(s.settings.fpd, s.memory[1].settings.fpd);
  assert.equal(s.settings.pd, 65); assert.equal(s.settings.material, 'PC');
  assert.equal(s.feedback.sound, 'double-short');
});
test('manual 3-10: MEM reversal belongs to the displayed address after leaving MEM', () => {
  let s = step(saved(), {type:'ADJUST', direction:1});
  assert.equal(s.memoryDisplayAddress, 2); assert.doesNotMatch(render(lab, s).html, /data-lcd-mark="occupied-memory"/);
  s = step(s, {type:'CURSOR', direction:1});
  assert.equal(s.memoryDisplayAddress, 1); assert.equal(s.memoryAddress, 2);
  assert.match(render(lab, s).html, /data-lcd-mark="occupied-memory"/);
});
test('section helper outside a simulation cannot adjust an unrelated layout or parameter field', () => {
  for (let s of [E.initial(), step(E.initial(), {type:'MENU'}, {type:'MENU'})]) {
    const settings = clean(s.settings), parameters = clean(s.parameters);
    s = step(s, {type:'SET_SECTION', field:'PNT', value:1});
    assert.deepEqual(clean(s.settings), settings); assert.deepEqual(clean(s.parameters), parameters);
  }
});
test('manual 3-9 / 9-2: total PD keeps its own range regardless of the displayed form', () => {
  for (const pdForm of ['MONO','BIN']) for (const value of [30,65,99.5]) {
    let s = step(E.initial(), {type:'SET', field:'pdForm', value:pdForm}, {type:'SET', field:'pd', value});
    assert.equal(s.settings.pd, value);
    assert.equal(E.parameterSpec(s, 'monoPD').max, 49.75);
    assert.equal(E.parameterSpec(s, 'PD').max, pdForm === 'MONO' ? 49.75 : 99.5);
  }
});
test('manual 3-11: unavailable groove and TILT fields cannot change a bevel simulation', () => {
  let s = guided(); const before = clean(s.settings.machining);
  for (const [field,value] of [['DEP',.8], ['WID',1.2], ['TILT',2]]) s = step(s, {type:'SET_SECTION', field, value});
  assert.deepEqual(clean(s.settings.machining), before);
});
test('manual 4-38: an appended groove accepts AUT or GUI, not EX', () => {
  for (const mode of ['AUT','GUI','EX']) {
    let s = parameter(loaded(), 'ADD_SFB');
    s = step(s, {type:'SET', field:'frame', value:'NYL'}, {type:'SET', field:'mode', value:'FLAT'}, {type:'BLOCK'}, {type:'MOUNT'}, {type:'CHUCK'}, {type:'COVER', closed:true}, {type:'START'}, {type:'FINISH'});
    assert.equal(s.phase, 'complete');
    s = step(s, {type:'SET', field:'mode', value:mode}, {type:'START'});
    assert.equal(s.phase, mode === 'EX' ? 'complete' : 'running', mode);
  }
});
test('rotating a fixed section reuses angles; an edit invalidates them', () => {
  let s = step(guided(), {type:'ADJUST', direction:1});
  let calls = 0; const evaluate = LAB.machining.evaluate;
  LAB.machining.evaluate = function (...args) { calls++; return evaluate(...args); };
  try {
    const snapshot = clean(s.snapshot);
    for (let i=0; i<120; i++) s = step(s, {type:'SECTION_TICK', delta:1/60});
    assert.equal(calls, 0, 'unchanged animation must not solve machining each frame');
    assert.deepEqual(clean(s.snapshot), snapshot);
    s = step(s, {type:'SET_SECTION', field:'PNT', value:.1}); calls = 0;
    s = step(s, {type:'SECTION_TICK', delta:.1});
    const afterFirst = calls;
    s = step(s, {type:'SECTION_TICK', delta:.1});
    assert.equal(calls, afterFirst, 'recomputed angles should be reused');
    const model = E.machiningPreview(s), p = model.sections[s.simulation.index].outlinePoint;
    const nearest = model.sections.reduce((best,q,i) => {
      const point=q.outlinePoint, a=(Math.atan2(point.y,point.x)*180/Math.PI+360)%360;
      const distance=Math.abs(((a-s.simulation.angle+540)%360)-180);
      return distance<best.distance?{distance,index:i}:best;
    }, {distance:Infinity,index:0});
    assert.ok(p); assert.equal(s.simulation.index, nearest.index);
  } finally { LAB.machining.evaluate = evaluate; }
});
test('old v0.7 practice requires explicit migration, then saves with the current rules', () => {
  const fixture = fs.readFileSync(path.join(__dirname, 'fixtures', 'v070-memory.json'), 'utf8');
  assert.throws(() => S.import(fixture), error => error.code === 'LEGACY_CONFIRMATION_REQUIRED');
  const c = S.import(fixture, {allowLegacyReplay:true});
  assert.equal(c.migration.fromReplay, 8); assert.equal(c.migration.toReplay, S.replayVersion);
  assert.equal(c.state.settings.layout, 'PAS'); assert.equal(c.state.settings.sfb, true);
  const json = S.export(c); assert.equal(JSON.parse(json).replayVersion, S.replayVersion);
  assert.deepEqual(clean(S.import(json).state), clean(c.state));
});
test('compacted session rotation after an edit solves its snapshot once, across many frames', () => {
  let c = {...S.create('first-night'), state:guided()};
  c = S.dispatch(c, {type:'SET_SECTION', field:'PNT', value:.1});
  c = S.dispatch(c, {type:'ADJUST', direction:1});
  let calls = 0; const evaluate = LAB.machining.evaluate;
  LAB.machining.evaluate = function (...args) { calls++; return evaluate(...args); };
  try {
    for (let i=0; i<120; i++) c = S.dispatch(c, {type:'SECTION_TICK', delta:1/60});
    assert.equal(calls, 1);
  } finally { LAB.machining.evaluate = evaluate; }
});
test('edited binocular PD survives SELECT round trips without moving either reference', () => {
  let s=layoutCursor(step(E.initial(undefined,'independent'),{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA'}),'PD');
  for(let i=0;i<8;i++)s=step(s,{type:'ADJUST',direction:1});
  assert.equal(s.settings.pd,66);
  const ref=clean(E.geometry(s).inputReference);
  s=step(s,{type:'FORM'});assert.deepEqual(clean(s.settings.monoPD),{R:33,L:33});
  assert.deepEqual(clean(E.geometry(s).inputReference),ref);
  s=step(s,{type:'FORM'});assert.equal(s.settings.pd,66);
  assert.deepEqual(clean(E.geometry(s).inputReference),ref);
});
test('direct PD edits share synchronization while untouched asymmetric inputs survive display changes', () => {
  let s=step(E.initial(),{type:'SET',field:'pdForm',value:'MONO'},{type:'SET',field:'monoPD',eye:'R',value:30},{type:'SET',field:'monoPD',eye:'L',value:33});
  const truth=clean(s.caseData.truth);
  s=step(s,{type:'SET',field:'pdForm',value:'BIN'});assert.equal(s.settings.pd,63);
  s=step(s,{type:'SET',field:'pdForm',value:'MONO'});assert.deepEqual(clean(s.settings.monoPD),{R:30,L:33});
  for(const value of [30,66,99.5]){
    s=step(s,{type:'SET',field:'pdForm',value:'BIN'},{type:'SET',field:'pd',value},{type:'SET',field:'pdForm',value:'MONO'});
    assert.deepEqual(clean(s.settings.monoPD),{R:value/2,L:value/2});
    s=step(s,{type:'SET',field:'pdForm',value:'BIN'});assert.equal(s.settings.pd,value);
  }
  assert.deepEqual(clean(s.caseData.truth),truth);
});
test('manual 5-3: DATA applies center-height preset in every practice mode and height form', () => {
  for(const mode of ['guided','independent','explore'])for(const form of ['CENTER','BT','PD']){
    let s=parameter(E.initial(undefined,mode),'LAYOUT_PRESET');
    s=step(s,{type:'SET',field:'heightForm',value:'CENTER'},{type:'SET',field:'height',eye:'R',value:8},{type:'SET',field:'heightForm',value:form});
    const truth=clean(s.caseData.truth),workpieces=clean(s.workpieces);
    s=step(s,{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA'});
    assert.equal(s.settings.heightForm,form);
    for(const eye of ['R','L']){
      const view=step(s,{type:'EYE',eye});
      assert.ok(Math.abs(E.geometry(view).inputReference.y-2.1)<=.050001,mode+' / '+form+' / '+eye);
    }
    assert.deepEqual(clean(s.caseData.truth),truth);assert.deepEqual(clean(s.workpieces),workpieces);
  }
});
test('manual 5-3: eye-point DATA and both MEM recall modes retain their own height semantics', () => {
  let s=parameter(E.initial(undefined,'independent'),'LAYOUT_PRESET');
  s=step(s,{type:'FORM'},{type:'FORM'});assert.equal(s.settings.fpdForm,'EYEPOINT');
  const eyePoint=clean(s.settings.eyePoint),height=clean(s.settings.height);
  s=step(s,{type:'TRACE',source:'FRAME',side:'BOTH'},{type:'DATA'});
  assert.deepEqual(clean(s.settings.eyePoint),eyePoint);assert.deepEqual(clean(s.settings.height),height);
  for(const mode of ['Exec','None']){
    s=step(loaded(),{type:'SET',field:'heightForm',value:'CENTER'},{type:'SET',field:'height',eye:'R',value:8});
    s=step(layoutCursor(s,'MEM'),{type:'START'});
    if(mode==='None')s=parameter(s,'LAYOUT_MEMORY');
    s=step(s,{type:'SET',field:'height',eye:'R',value:9},{type:'DATA',longPress:true});
    assert.equal(s.settings.height.R,mode==='Exec'?8:9);
  }
});
test('invalid PD-height conversion falls back explicitly; DATA without a trace cannot reset height', () => {
  let s=step(E.initial(undefined,'independent'),{type:'SET',field:'height',value:8},{type:'DATA'});
  assert.equal(s.settings.height.R,8);
  s=step(s,{type:'SET',field:'heightForm',value:'PD'},{type:'SET',field:'fpd',value:30},{type:'SET',field:'pd',value:99.5},{type:'TRACE',source:'FRAME',side:'R'},{type:'DATA'});
  assert.equal(s.settings.heightForm,'CENTER');assert.deepEqual(clean(s.settings.height),{R:2,L:2});
  assert.match(s.feedback.text,/原高度参考无法有效换算/);
});
test('manual 5-7 and 4-58: successful holds signal once; rejected or short holds do not', () => {
  let s=step(E.initial(),{type:'SCREEN',holdMs:5000});assert.equal(s.feedback.sound,'single-short');
  s=step(s,{type:'CURSOR',direction:1});assert.equal(s.feedback.sound,undefined);
  s=step(s,{type:'SET',field:'material',value:'GLS'},{type:'MATERIAL',holdMs:1000});
  assert.equal(s.settings.soft,true);assert.equal(s.feedback.sound,'single-short');
  s=step(s,{type:'MATERIAL',holdMs:1000});assert.equal(s.settings.soft,false);assert.equal(s.feedback.sound,'single-short');
  s=step(s,{type:'SET',field:'layout',value:'BF'},{type:'MATERIAL',holdMs:1000});assert.equal(s.feedback.sound,undefined);
  s=step(E.initial(),{type:'SCREEN',holdMs:4999});assert.equal(s.initialDisplay,null);assert.equal(s.feedback.sound,undefined);
});
test('real rule 9 PD fixture requires migration and round-trips under rule 16', () => {
  const fixture=fs.readFileSync(path.join(__dirname,'fixtures/v070-rule9-pd.json'),'utf8');
  assert.throws(()=>S.import(fixture),e=>e.code==='LEGACY_CONFIRMATION_REQUIRED');
  const c=S.import(fixture,{allowLegacyReplay:true});assert.equal(c.migration.fromReplay,9);assert.equal(c.migration.toReplay,23);
  assert.equal(c.state.settings.pd,66);
  assert.deepEqual(clean(S.import(S.export(c)).state),clean(c.state));
});
fs.writeFileSync(path.join(root, 'test-results', 'manual-audit.json'), JSON.stringify({releaseSha256:require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,'release','FE-100-LAB-v1.0.0.html'))).digest('hex'),passed:results.filter(r=>r.passed).length,total:results.length,results}, null, 2));
if (results.some(r=>!r.passed)) process.exitCode=1;
