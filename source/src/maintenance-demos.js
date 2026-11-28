/* @audit AUDIT:MODULE-MAINTENANCE-DEMOS｜同一引擎的校正、复测和维护示范；不直接改状态。 */
(function(global){
  'use strict';const LAB=global.LAB,E=LAB.engine,A=LAB.maintenance,ev=type=>({type}),set=(field,value)=>({type:'SET',field,value});
  const load=[{type:'TRACE',source:'FRAME',side:'BOTH'},ev('DATA_SET'),set('height',20)];
  const mounted=[{type:'BLOCK',mode:'ACT'},ev('MOUNT'),ev('CHUCK'),{type:'COVER',closed:true}];
  const remove=[{type:'COVER',closed:false},ev('CHUCK'),ev('MOUNT')];
  const done=s=>s.phase==='complete',step=(title,text,events,expect,target='#maintenance-study')=>({title,text,events,expect,target});
  const ok=(label,met)=>({label,met:!!met});
  function enter(s,id){const out=[];let v=s;for(let i=0;v.screen!=='MENU'&&i<3;i++){out.push(ev('MENU'));v=E.dispatch(v,ev('MENU'));}for(let i=0;v.menuCursor!==id&&i<8;i++){out.push(ev('CURSOR'));v=E.dispatch(v,ev('CURSOR'));}return [...out,ev('SELECT')];}

  function evidence(s,kind){
    const first=s.runs[0],last=s.runs.at(-1),a=A.trial(first,kind),b=A.trial(last,kind);
    if(!a||!b||a.workpieceId===b.workpieceId||a.eye!==b.eye||a.bank!==b.bank)return null;
    if(JSON.stringify(first.snapshot.settings)!==JSON.stringify(last.snapshot.settings))return null;
    const readings=[a,b].map(t=>s.maintenance.measurements.find(m=>m.runId===t.runId&&m.workpieceId===t.workpieceId&&m.eye===t.eye&&m.kind===kind&&m.bank===t.bank));
    if(readings.some(m=>!m||!Number.isFinite(m.error)))return null;
    return {before:a,after:b,readings};
  }
  function improved(proof){
    return !!proof&&Math.abs(proof.after.error)<.02&&Math.abs(proof.after.error)<Math.abs(proof.before.error)&&Math.abs(proof.readings[1].error)<.02&&Math.abs(proof.readings[1].error)<Math.abs(proof.readings[0].error);
  }
  const adjust=(count,direction)=>Array.from({length:count},()=>({type:'ADJUST',direction}));
  for(const [kind,id,title,field,bias,count] of [['AXIS','axis-adjustment','轴位校正','axis',1,20],['PD','pd-adjustment','定位校正','pd',-.5,10]]){
    const screen=kind==='AXIS'?'AXIS_ADJUST':'PD_ADJUST';
    const measurement=s=>[...remove,{type:'MAINT_MEASURE',kind,runId:s.runs.at(-1).runId,value:+A.trial(s.runs.at(-1),kind).actual.toFixed(2)}];
    LAB.demos.definitions.push({id,title:title+'：独立设备偏差、试片与复测',topics:[kind==='AXIS'?'axisAdjustment':'pdAdjustment','maintenance'],caseId:'first-night',
      source:'已知设备误差与补偿分开，几何和读数是教学模型。PD 示例两眼等分总距误差。',
      setup:[...load,{type:'MAINT_SETUP',field,value:bias},...mounted],checkpoint:3,
      task:'已测得试片偏差。按 '+count+' 次 ＋，SELECT 保留、MENU 两次回布局。领取新毛坯，制块装夹关罩并加工，取片后在维护复测区记录。病例目标保持不变。',
      observe:s=>'设备补偿 '+(kind==='AXIS'?s.maintenance.axis[A.bank(s.settings)]:s.maintenance.pd).toFixed(2)+'；已记录 '+s.maintenance.measurements.length+' 次测量。',
      steps:[
        step('先试加工','教学设备有独立已知偏差，常数仍为零。按正常加工流程生成试片。',[ev('START'),ev('FINISH')],done,'[data-action="start"]'),
        step('取片测量','先排除输入和装夹错误。'+(kind==='AXIS'?'180° 周期：成品偏正 1°，应增加常数 1°。':'本例 R 眼小 0.25 mm；已知两眼共同总距偏差 −0.50 mm，应加总距常数 0.50 mm。单眼测量本身不能证明误差对称。'),measurement,s=>s.maintenance.measurements.length===1),
        step('进入对应维护页','SELECT 进入后，当前选中项决定 ＋／− 改什么。上方屏幕显示维护示意；尚未重新加工。',s=>enter(s,screen),s=>s.screen===screen,'#lcd'),
        step('根据测量增加常数','只改设备补偿，不改处方或患者 PD。结果是非零补偿，示范不以归零作为成功。',adjust(count,1),s=>Math.abs((kind==='AXIS'?s.maintenance.axis[A.bank(s.settings)]:s.maintenance.pd)-(kind==='AXIS'?1:.5))<1e-8,'[data-action="plus"]'),
        step('保存并换新试片','旧成品与测量记录冻结，不能用旧片模拟增加材料。',[ev('SELECT'),ev('MENU'),ev('MENU'),ev('NEW_BLANK'),...mounted],s=>s.clamped&&s.workpieces.R.generation===2),
        step('再次加工','同一设备偏差保持，使用更新后的常数。',[ev('START'),ev('FINISH')],s=>done(s)&&s.runs.length===2,'[data-action="start"]'),
        step('取片复测','两次独立加工与读数对照，检查残余误差。',measurement,s=>s.maintenance.measurements.length===2&&Math.abs(s.maintenance.measurements[1].error)<.02)
      ],check:s=>[ok('新试片完成复测',!!evidence(s,kind)),ok('偏差减小',improved(evidence(s,kind))),ok('原设备误差未被清零',kind==='AXIS'?s.maintenance.rig.axis[A.bank(s.settings)]===1:s.maintenance.rig.pd===-.5)]});
  }
  // 每个独立补偿均走真实事件、完成两块试片并记录冻结读数。
  const secondary=LAB.secondaryCalibration;
  const scenarios=[...secondary.items.map(i=>({id:i.id,kind:i.id,field:i.id,title:i.label,frame:i.id.startsWith('sfbBVL')?'MTL':i.id.startsWith('sfbFLT')?'PNT':'NYL',material:'PLA',axis:false})),...secondary.axes.map(i=>({id:i.id,kind:i.id.split('_')[1],field:i.id.endsWith('GROOVE')?'grooveAxis':'sfbAxis',title:i.label,frame:i.id.endsWith('GROOVE')?'NYL':'PNT',material:i.id.startsWith('PC')?'PC':'PLA',axis:true}))];
  const process=s=>{const events=[];let v=s;for(let n=0;v.phase!=='complete'&&n<12;n++){if(v.phase==='awaiting'&&v.screen==='GROOVE'&&v.settings.machining.curveMode!=='RATIO'){for(let j=0;v.simulation.cursor!=='CRV'&&j<10;j++){events.push(ev('CURSOR'));v=E.dispatch(v,ev('CURSOR'));}for(let j=0;v.settings.machining.curveMode!=='RATIO'&&j<4;j++){events.push(ev('SELECT'));v=E.dispatch(v,ev('SELECT'));}}const e=ev(v.phase==='running'?'FINISH':'START');events.push(e);v=E.dispatch(v,e);}return events;};
  for(const x of scenarios){
    const screen=x.axis?'AXIS_ADJUST':'SFB_SETTINGS',measure=s=>[...remove,{type:'MAINT_MEASURE',kind:x.kind,runId:s.runs.at(-1).runId,value:+A.trial(s.runs.at(-1),x.kind).actual.toFixed(3)}];
    const guidance=x.axis?"周向深浅不一致时检查专用轴位，不能只改整圈深度。前视与后视的轴位偏差符号相反。本例以前视 +0.10° 的教学轴差示范：常数增加 0.10° 后，用新试片复测。":x.id==='groovePosition'?"槽位置检查使用 G CRV 5:5、PNT 0 的试片，比较前后槽壁。此例已预设这些条件；正的槽位偏差用减值修正，换新片复测。":x.id==='wheelHeight'?"开槽深度补偿与 DEP 加工设定分开。此例整圈一致偏深，应减少轮高补偿；若深浅随周向变化，应另查专用轴位，不能混为一项。":"本例将待校正一侧的 SFB Width 预设为 0，用试加工检查轮与边缘的接触。零宽度是校准条件，不是正常生产的倒角要求。过量切入时减少对应侧补偿。";
    LAB.demos.definitions.push({id:'calibrate-'+x.id.toLowerCase(),title:x.title+'：试片与校正复测',topics:['sfb','groove','axisAdjustment'],caseId:'first-night',source:'设备误差、虚拟测量与周向深度变化均采用教学模型。',checkpoint:3,
      setup:[...load,set('material',x.material),set('frame',x.frame),set('mode',x.frame==='PNT'?'FLAT':x.frame==='NYL'?'GUI':'AUT'),ev('MENU'),...Array.from({length:6},()=>ev('CURSOR')),ev('SELECT'),ev('CURSOR'),ev('CURSOR'),{type:'ADJUST',direction:1},...(x.id.startsWith('sfb')?[{type:'SET_SECTION',field:'SFB_'+(x.id.includes('BVL')?'BVL':'FLAT')+'_'+(x.id.endsWith('F')?'FRONT':'REAR'),value:0}]:[]),ev('SELECT'),ev('MENU'),ev('MENU'),{type:'MAINT_SETUP',field:x.field,value:.1},ev('SFB'),...mounted],
      task:guidance+' '+"按上述试片条件检查，再进入对应补偿项。调整后保存，换新毛坯重新加工，并记录同一项目的读数。",observe:s=>'已记录 '+s.maintenance.measurements.length+' 次冻结读数。',
      steps:[step('加工第一块试片',(x.frame==='NYL'?"本例使用引导加工：测量后进入截面确认，确认后才继续加工。设备偏差为独立教学设定。":x.frame==='PNT'?"本例使用平边加工，流程中没有人工截面确认停点。设备偏差为独立教学设定。":"本例使用自动尖边加工，流程中没有人工截面确认停点。设备偏差为独立教学设定。"),process,done),step('取片检查偏差',guidance,measure,s=>s.maintenance.measurements.length===1),step('进入对应补偿项','初值、维护补偿和专用轴位常数分别保存。',s=>{let es=enter(s,screen),v=es.reduce(E.dispatch,s);for(let n=0;(x.axis?v.maintenance.cursor:v.simulation.cursor)!==x.id&&n<20;n++){es.push(ev('CURSOR'));v=E.dispatch(v,ev('CURSOR'));}return es;},s=>(x.axis?s.maintenance.cursor:s.simulation.cursor)===x.id),step('根据实测补偿','此示范用已知偏差说明补偿方向。',adjust(2,x.axis?1:-1),s=>Math.abs((x.axis?s.maintenance.axis[x.id]:s.maintenance.secondary[x.id])-(x.axis?.1:-.1))<1e-8),step('保存并更换新片','旧成品不被改写；补偿值不能让已去除的材料恢复。',[ev('SELECT'),ev('MENU'),ev('MENU'),ev('NEW_BLANK'),...mounted],s=>s.clamped),step('复测新试片','用同样的加工要求完成第二块试片。',process,done),step('比较两次测量','检查目标偏差为零，同时核对周向一致性与实际装配。',measure,s=>s.maintenance.measurements.length===2&&Math.abs(s.maintenance.measurements.at(-1).error)<.02)],
      check:s=>[ok('独立两块试片',!!evidence(s,x.kind)),ok('复测偏差减小',improved(evidence(s,x.kind))),ok('原设备误差未被清零',(x.axis?s.maintenance.rig.axis[x.id]:s.maintenance.rig.secondary[x.id])===.1)]});
  }
  for(const sfb of [false,true]){
    const wheel=sfb?'SFB':'FINISH',id=sfb?'sfb-dressing':'wheel-dressing';
    const contact=[ev('DRESS_WET'),ev('START'),ev('DRESS_CONTACT'),{type:'DRESS_TICK',delta:5},ev('DRESS_CONTACT'),ev('START')];
    LAB.demos.definitions.push({id,title:sfb?'安全倒角轮：伸出、修整与收回':'砂轮修整：供水、端面接触与冲洗',topics:['wheelDressing','maintenance'],caseId:'first-night',source:'旋转与接触时间为教学时序。',setup:[],checkpoint:1,
      task:'保持空载开罩，确认白色 WA320K。'+(sfb?'按 SFB 伸出。':'按 START。')+'润湿修整棒，START 停水。'+LAB.maintenance.dressingContactHint(wheel)+' 撤棒、START 冲洗；重复后 STOP，SELECT 退出。',
      observe:s=>'维护 '+(s.maintenance.dressing.running?'运行':'停止')+' · 已冲洗 '+s.maintenance.dressing.washed+' 轮；不等于真实砂轮质量已恢复。',
      steps:[
        step('空载进入','夹具张开、没有镜片。选中菜单仅预览，SELECT 才进入维护。',s=>enter(s,'DRESSING'),s=>s.screen==='DRESSING'),
        step('核对工具再启动',sfb?'选择倒角轮和白色 WA320K，SFB 伸出并启动供水。':'选择精磨轮和白色 WA320K，START 启动转动与供水。',[{type:'DRESS_SELECT',wheel,tool:'WA320K'},{type:'COVER',closed:false},ev(sfb?'SFB':'START')],s=>s.maintenance.dressing.running&&s.maintenance.dressing.water,'#handling-display'),
        step('第一轮接触与冲洗','润湿后停水。'+(sfb?LAB.maintenance.dressingContactHint(wheel):"本例仅演示精磨轮，使用白色 WA320K；湿棒端面稍加压力接触约 5 秒。玻璃粗磨轮另用橙色 WA80K，不能混用。")+' 再撤棒供水。动画读取相同维护事件；可暂停观看。',contact,s=>s.maintenance.dressing.washed===1,'#handling-display'),
        step('重复维护循环','重复润湿、停水、接触、撤棒及冲洗。本例两轮仅用于练习顺序，不是规定的真实修整次数。',contact,s=>s.maintenance.dressing.washed===2,'#handling-display'),
        step('STOP 后退出','停止供水和旋转；倒角轮收回。SELECT 返回后仍应试加工检查，不自动修改任何校正常数。',[ev('STOP'),ev('SELECT')],s=>s.screen==='MENU'&&!s.maintenance.dressing.running&&!s.maintenance.dressing.extended)
      ],check:s=>[ok('完成并记录两轮流程',s.maintenance.dressing.log.at(-1)?.passes===2),ok('停水停转并收回',!s.maintenance.dressing.running&&!s.maintenance.dressing.water&&!s.maintenance.dressing.extended),ok('空载保持',!s.mounted&&!E.isChuckClosed(s))]});
  }
  LAB.demos.definitions.push({id:'flat-tilt',title:'平磨倾角：输入、作用与恢复',topics:['pdAdjustment'],caseId:'first-night',source:'倾角作用采用余弦投影近似。',setup:[...load,set('frame','PNT')],checkpoint:1,
    task:'选择 Frame Tilt Angle(flat)，用 ＋ 调到 10°，观察上方俯视示意。特殊镜框结束后恢复 5°。这个小示范只解释设置，不伪造已完成的加工验证。',observe:s=>'平磨镜框倾角 '+s.maintenance.tilt.toFixed(1)+'°；当前没有试片测量。',
    steps:[step('进入定位校正','该角用于平磨镜框，和 PD constant 分开。',s=>enter(s,'PD_ADJUST'),s=>s.screen==='PD_ADJUST'),step('选中平磨倾角','↑／↓ 切换选项，上方改为俯视示意。',[ev('CURSOR')],s=>s.maintenance.cursor==='tilt'),step('输入 10°','每次调整 0.5°，图形随设置更新。',adjust(10,1),s=>s.maintenance.tilt===10),step('恢复初始值并返回','特殊镜框使用后恢复原值。', [...adjust(10,-1),ev('SELECT')],s=>s.screen==='MENU'&&s.maintenance.tilt===5)],
    check:s=>[ok('试设 10° 后恢复 5°并返回',s.maintenance.tilt===5&&s.screen==='MENU'&&s.history.some(h=>h.type==='ADJUST'&&h.text.includes('10.00'))),ok('PD 常数没有改变',s.maintenance.pd===0),ok('未伪造加工记录',s.runs.length===0)]});
})(typeof globalThis!=='undefined'?globalThis:this);
