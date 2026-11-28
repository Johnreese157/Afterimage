/* @audit
 * AUDIT:MODULE-DEMOS-ADVANCED｜六组进阶示范与三组短操作。全部经过 session，不直接改设备状态。
 * 工单、曲面与毛坯是虚构教学样本；覆盖、槽壁和去料判断不是原厂传感器或固件算法。
 * FINISH 是明确标示的教学快进，必须停在引擎的人工确认关卡；观看期间由播放器独占时钟。
 */
(function(global){
  'use strict';
  const LAB=global.LAB,E=LAB.engine;
  // #region AUDIT:DEMO-02 公共准备、面板游标与只读观察
  const ev=type=>({type}),set=(field,value)=>({type:'SET',field,value});
  const close={type:'COVER',closed:true},open={type:'COVER',closed:false};
  const load=[{type:'TRACE',source:'FRAME',side:'BOTH'},ev('DATA_SET')];
  const ready=[...load,set('height',20)];
  const mounted=[{type:'BLOCK',mode:'ACT'},ev('MOUNT'),ev('CLAMP'),close];
  const finite=v=>Number.isFinite(v)?v.toFixed(2):'未建立';
  const xy=p=>'('+finite(p.x)+', '+finite(p.y)+')';
  const geo=s=>E.geometry(['running','stopped','awaiting'].includes(s.phase)&&s.snapshot?s.snapshot:s);
  const near=(a,b)=>Math.abs(a-b)<.051;
  const ok=(label,met)=>({label,met:!!met});
  const done=s=>s.phase==='complete';
  const waiting=s=>s.phase==='awaiting'&&s.workflow?.step==='SIMULATION';
  const step=(title,text,target,events,expect)=>({title,text,target,events,expect});
  // Read-only observation of this demo's live actions. Session serialisation
  // intentionally discards complete rotations; it cannot prove visual review.
  function observeGUI(previous,before,event,after){
    const fresh=event.type==='START'&&!['running','stopped','awaiting'].includes(before.phase)&&after.phase==='running';
    const p={thin:false,thick:false,adjustedAtThin:true,travel:0,confirmed:false,...(fresh?{}:previous)};
    if(waiting(after)){
      p.thin ||= after.simulation.stopId==='THIN';p.thick ||= after.simulation.stopId==='THICK';
      if(waiting(before)&&after.settings.machining.pnt!==before.settings.machining.pnt){
        p.adjustedAtThin = before.simulation.index===E.machiningPreview(before).thinIndex;
      }
      // A changed section setting or a manual jump starts a new sweep. Repeated
      // visits to the same short arc must not count as a full-circle inspection.
      if(waiting(before)&&(JSON.stringify(before.settings.machining)!==JSON.stringify(after.settings.machining)||
        event.type!=='SECTION_TICK'&&before.simulation.index!==after.simulation.index))p.travel=0;
      if(event.type==='SECTION_TICK'&&waiting(before)&&before.simulation.rotation&&Number.isFinite(event.delta)&&event.delta>0&&event.delta<=60)p.travel+=event.delta*30*before.simulation.rotation;
    }
    if(event.type==='START'&&waiting(before)&&after.phase==='running')p.confirmed=p.thin&&p.thick&&p.adjustedAtThin&&Math.abs(p.travel)>=360-1e-8;
    return p;
  }
  function cursorEvents(s,id){
    const list=s.screen==='PARAM'?E.parameterItems.map(p=>p.id):['BEVEL','GROOVE'].includes(s.screen)?E.simulationCursors(s):['FPD','PD','HEIGHT','SIZ','LAYOUT','MEM'];
    const current=s.screen==='PARAM'?s.paramCursor:['BEVEL','GROOVE'].includes(s.screen)?s.simulation.cursor:s.cursor;
    if(!list.includes(id)||!list.includes(current))throw Error('示范游标不适用于当前画面。');
    return Array.from({length:(list.indexOf(id)-list.indexOf(current)+list.length)%list.length},()=>({type:'CURSOR',direction:1}));
  }
  const at=(id,...events)=>s=>[...cursorEvents(s,id),...events];
  const section=(field,value)=>at(field,{type:'SET_SECTION',field,value});
  const pointObservation=s=>{const g=geo(s);return '教学坐标 mm：框中心 '+xy(g.frameCenter)+'；输入定位 '+xy(g.inputReference)+'；实际参考 '+xy(g.actualReference)+'；毛坯中心 '+xy(g.blankCenter)+'；杯心 '+xy(g.cupCenter)+'。实际定位偏差 '+finite(g.positionErrorMagnitude)+' mm。';};
  const grooveModel=s=>s.phase==='complete'?s.completed?.[s.eye]?.result?.machining:E.machiningPreview(s);
  const grooveObservation=s=>{const subject=s.phase==='complete'?s.completed?.[s.eye]?.snapshot:['running','stopped','awaiting'].includes(s.phase)&&s.snapshot?s.snapshot:s,settings=subject?.settings?.machining,m=grooveModel(s),q=m?.sections?.[s.simulation.index]||m?.sections?.[m.thinIndex];return (s.phase==='complete'?'加工记录':'当前模拟')+' · 教学截面（非实物强度认证）：DEP '+finite(settings?.depth)+' / WID '+finite(settings?.width)+' / '+LAB.locale.token('groove.PNT')+' '+finite(settings?.pnt)+' mm；当前前壁 '+finite(q?.groove?.frontWall)+'、后壁 '+finite(q?.groove?.rearWall)+' mm；整圈最小余壁 '+finite(m?.minGrooveWall)+' mm。';};
  // #endregion AUDIT:DEMO-02
  // #region AUDIT:DEMO-03 六组完整工作台示范
  const definitions=[
    {id:'height-reference',title:'高度：换基准与改数值',topics:['height'],caseId:'passive-blocking',source:'中心高度采用教学坐标。切换高度形式时保持参考点，并按 0.1 mm 量化。',setup:[...load,set('height',12)],checkpoint:3,
      task:'此刻错误地把 CENTER 输入成 12。用 SELECT 切回 BT，并按工单改为 22.0 mm；保持 R 眼单眼 PD 30。',observe:s=>'R 高度 '+LAB.locale.token('height.'+s.settings.heightForm)+' '+finite(s.settings.height.R)+' mm；参考点 '+xy(geo(s).inputReference)+'；工单 BT 22.00 mm 对应中心 y = 4.00 mm。',
      steps:[
        step('先看 BT 12','为比较基准，示例暂设 BT 12 mm；此刻 y = −6 mm，还未按工单校正。','#lcd',[],s=>s.settings.heightForm==='BT'&&near(geo(s).inputReference.y,-6)),
        step('换成 CENTER','将光标移至高度并按 SELECT；数字变成 −6，图上的位置保持不变。','[data-action="form"]',at('HEIGHT',ev('SELECT')),s=>s.settings.heightForm==='CENTER'&&near(s.settings.height.R,-6)),
        step('照抄数字会移动位置','教学输入把 CENTER 改成 12，演示误把 BT 的数字照抄到中心高度。y 变成 +12，实际移动了 18 mm。','#lab-stage',[set('height',12)],s=>near(geo(s).inputReference.y,12)),
        step('换成 PD 高度','按 SELECT：{{height.PD}} 从参考点正下方的轮廓量起。它与瞳距无关，也不等同于最低点高度；此处转换后位置仍为 y≈12。','[data-action="form"]',[ev('SELECT')],s=>s.settings.heightForm==='PD'&&near(geo(s).inputReference.y,12)),
        step('换回 BT','再按 SELECT：BT 从整片最低水平线量起，当前约 30 mm；不能把 PD 高度与 BT 当成同一数值。','[data-action="form"]',[ev('SELECT')],s=>s.settings.heightForm==='BT'&&near(s.settings.height.R,30)),
        step('按工单纠正','教学输入将 BT 改为工单所需的 22 mm。位置回到 y=4 mm；形式转换和修改输入是不同操作。','#lab-stage',[set('height',22)],s=>near(geo(s).inputReference.y,4))
      ],check:s=>[ok('R 眼、单眼 PD 30',s.eye==='R'&&s.settings.pdForm==='MONO'&&s.settings.monoPD.R===30),ok('BT = 22.0 mm',s.settings.heightForm==='BT'&&s.settings.height.R===22),ok('参考位置匹配工单',geo(s).positionErrorMagnitude<.051)]},
    {id:'blocking-centers',title:'ACT / PAS：五种中心与杯方向',topics:['coordinates','act','pas','blocking'],caseId:'passive-blocking',source:'几何图使用统一定位模型；单光样本的光学点与配镜定位点重合。',setup:[...load,set('height',22),set('layout','ACT')],checkpoint:3,
      task:'当前面板已改 PAS，杯还按 ACT 制块。外部制块方式选择 PAS，偏移及旋转归零，再确认制块；不要仅修改面板。',observe:pointObservation,
      steps:[
        step('辨认中心','框中心、光学参考点、配镜定位点、毛坯中心和杯心是五种角色；本单光样本部分点重合，并非必有五个分离的点。','#lab-stage',[],s=>!s.block&&s.settings.layout==='ACT'),
        step('ACT 实际制块','外部工位按 ACT 贴杯。杯心位于光学参考点；此样本毛坯中心也在参考点上。','[data-action="block"]',[{type:'BLOCK',mode:'ACT'}],s=>s.block?.mode==='ACT'&&geo(s).positionErrorMagnitude<.001),
        step('只改面板 PAS 会怎样','教学输入将布局切到 PAS。旧杯没有移动，图中实际参考点产生偏差；面板形式无法替你重新贴杯。','#lab-stage',[set('layout','PAS')],s=>s.block?.mode==='ACT'&&geo(s).positionErrorMagnitude>5),
        step('按 PAS 重新制块','工件尚未加工或装入，改用 PAS 重新定位杯。杯心回到框几何中心，实际参考点重新匹配。','[data-action="block"]',[{type:'BLOCK',mode:'PAS'}],s=>s.block?.mode==='PAS'&&geo(s).positionErrorMagnitude<.001),
        step('方向也是条件','教学工位注入 10° 装夹旋转，观察参考点偏差。数字正确并不能抵消杯上方标记未对齐。','#lab-stage',[{type:'BLOCK',mode:'PAS',angle:10}],s=>geo(s).angle===10&&geo(s).positionErrorMagnitude>.5),
        step('恢复正确方向','重新制块，旋转设为 0°，检查杯与适配器的上方标记。这里展示几何后果，不模拟吸附强度。','[data-action="block"]',[{type:'BLOCK',mode:'PAS',angle:0}],s=>geo(s).angle===0&&geo(s).positionErrorMagnitude<.001)
      ],check:s=>[ok('面板与实物都是 PAS',s.settings.layout==='PAS'&&s.block?.mode==='PAS'),ok('杯方向 0°',!!s.block&&geo(s).angle===0),ok('实际定位匹配',!!s.block&&geo(s).positionErrorMagnitude<.051)]},
    {id:'blank-coverage',title:'毛坯：宽度够，整圈未必够',topics:['coverage'],caseId:'blank-too-small',source:'连续轮廓采样与误差界用于计算覆盖情况；结果属于教学几何分析。',setup:[...load,set('height',22)],checkpoint:3,
      task:'示例为了看似覆盖而误把 R 单眼 PD 改为 40。用 PD 光标恢复工单 27 mm，确认整圈缺料并停止准备加工。不要通过改患者 PD 来凑毛坯。',
      observe:s=>{const g=geo(s);return '框宽 '+finite(g.bounds.a)+' / 毛坯直径 '+finite(g.blankDiameter)+' mm；整圈所需保守直径 '+finite(g.coverage?.requiredDiameterUpper)+' mm；最小径向余量 '+finite(g.coverage?.conservativeRadialMargin)+' mm。'+(g.coverage?.covered?'当前输入覆盖成立；仍须核对工单。':'当前输入存在缺料或边界不确定。');},
      steps:[
        step('只比宽度会漏检','这个大框宽约 60 mm，毛坯直径更大，但参考点偏心后仍可能缺料。看完整轮廓与毛坯圆。','#lab-stage',[],s=>geo(s).bounds.a<geo(s).blankDiameter&&!geo(s).coverage.covered),
        step('找最远轮廓点','观察最小余量与所需直径。计算检查整圈顶点并加入曲线误差界，而不只看左右两端。','#lab-stage',[],s=>geo(s).coverage.radialMargin<0),
        step('错误捷径：把 PD 改大','教学输入暂把 R 单眼 PD 改成 40，让参考点接近框中心。图形可能容得下，但已偏离患者所需 27；这不是修复。','#lcd',[{type:'SET',field:'monoPD',eye:'R',value:40}],s=>geo(s).coverage.covered&&geo(s).positionErrorMagnitude>10),
        step('恢复需求，承认缺料','恢复 R 27 mm。应重新选择足够大的毛坯或合适镜框；本示例停在缺料判断，不虚构已有毛坯变大。','#lab-stage',[{type:'SET',field:'monoPD',eye:'R',value:27}],s=>!geo(s).coverage.covered&&geo(s).positionErrorMagnitude<.001)
      ],check:s=>[ok('恢复工单 R PD 27 / BT 22',s.settings.pdForm==='MONO'&&s.settings.monoPD.R===27&&s.settings.heightForm==='BT'&&s.settings.height.R===22),ok('正确识别整圈缺料',geo(s).coverage?.radialMargin<0),ok('没有启动加工',!s.snapshot&&!s.runs.length)]},
    {id:'gui-confirm',title:'GUI：测量、检查截面、确认继续',topics:['gui','sections'],caseId:'guided-bevel',source:'曲面与路径为教学近似；快进不能代替 START 确认。',setup:[...ready,...mounted],checkpoint:4,
      task:'当前停在 BEVEL 模拟。未选中参数时，用 SELECT 查看最薄和最厚点；回到最薄点观察 PNT 调整。恢复 PNT 0 后旋转检查整圈，再按 START 完成加工。',observe:s=>'阶段 '+s.phase+' / '+s.screen+'；截面角 '+finite(s.simulation.angle)+'°；'+LAB.locale.token('profile.PNT')+' '+finite(s.settings.machining.pnt)+' mm。'+(waiting(s)?'正在等待人工确认，快进无法绕过。':'加工进度 '+Math.round(s.progress*100)+'%。'),
      steps:[
        step('准备好的 GUI 示例','已载入轮廓、核对高度、制块、装夹并关罩；接下来只演示 GUI 的确认流程。','#lcd',[],s=>s.settings.mode==='GUI'&&s.clamped&&s.coverClosed),
        step('START 开始测量','按 START，设备开始按冻结的工单输入测量。观看示范的时间由播放器控制。','[data-action="start"]',[ev('START')],s=>s.phase==='running'),
        step('测量进度','教学时间推进到测量阶段的中间位置，保留同一加工快照。','#lcd',[{type:'TICK',delta:.08}],s=>s.phase==='running'&&s.progress>0),
        step('停在截面确认','教学快进至测量完成，设备停在 BEVEL；没有自动越过人工确认。','[data-action="finish"]',[ev('FINISH')],s=>waiting(s)&&s.screen==='BEVEL'),
        step('查看最厚点','未选中参数时按 SELECT，在最薄与最厚截面之间切换。局部合适并不代表整圈合适。','[data-action="form"]',[ev('SELECT')],s=>waiting(s)&&s.simulation.stopId==='THICK'),
        step("回到最薄点再调整","先在未选中参数时按 SELECT 回到最薄截面，再选择 PNT。观察最薄处调整尖边位置，不能只看最厚处。",'[data-action="form"]',[ev('SELECT')],s=>waiting(s)&&s.simulation.stopId==='THIN'),
        step('轻微调整 PNT','把光标移到 PNT，按一次 ＋，增加 0.1 mm；观察尖边前后位置变化。','[data-action="plus"]',at('PNT',{type:'ADJUST',direction:1}),s=>waiting(s)&&s.settings.machining.pnt===.1),
        step('回到本示例基准','按一次 − 恢复 PNT 0。本例用于观察调整，不把任意增加 PNT 描述为更好的装配。','[data-action="minus"]',[{type:'ADJUST',direction:-1}],s=>waiting(s)&&s.settings.machining.pnt===0),
        step("检查整个周向","恢复 PNT 0 后，移开参数光标，用加减键启动截面旋转；查看一整圈后停止，再决定是否按 START。旋转动画压缩了教学时间，不代表真机速度。",'#lcd',at('NONE',{type:'ADJUST',direction:1},{type:'SECTION_TICK',delta:12},{type:'ADJUST',direction:1}),s=>waiting(s)&&s.simulation.rotation===0&&s.simulation.stopId===null),
        step('START 明确确认','完成截面检查后按 START，继续同一工件的粗磨和精磨。','[data-action="start"]',[ev('START')],s=>s.phase==='running'),
        step('完成本次加工','教学快进剩余动画。完成记录保留已确认的 PNT；加工完成仍需检验实物。','[data-action="finish"]',[ev('FINISH')],done)
      ],observeEvent:observeGUI,check:(s,controller,proof)=>[ok('已确认并完成 GUI 加工',done(s)&&s.completed.R?.snapshot.settings.mode==='GUI'),ok('完成记录 PNT = 0',done(s)&&s.completed.R?.snapshot.settings.machining.pnt===0),ok('已查看薄厚点并在确认前检查整圈',done(s)&&controller?.state===s&&proof?.confirmed)]},
    {id:'groove-walls',title:'DEP / WID / PNT：观察槽壁余量',topics:['groove','nylor'],caseId:'guided-groove',source:'前后槽壁与槽底数值由合成曲面计算，不代表实际强度。',setup:[{type:'TRACE',source:'PATTERN',side:'R'},ev('DATA_SET'),set('height',20),{type:'FIXTURE',fixture:'HALF_EYE'},...mounted],checkpoint:4,
      task:'在 GROOVE 模拟中用上下键选 DEP / WID / PNT，再用加减调整。恢复示例目标 DEP 0.3、WID 0.6、PNT 0，检查整圈余壁后按 START 完成。',observe:grooveObservation,
      steps:[
        step('开槽准备','NYL 示例用右眼样板描形，已人工核对 FPD 与高度，并安装半眼夹具、制块和装夹。','#lcd',[],s=>s.loaded&&s.fixture==='HALF_EYE'),
        step('检查夹具提示','按 START，浅框检查提示使用半眼夹具。示例已在外部工位安装，但仍必须确认提示。','[data-action="start"]',[ev('START')],s=>s.phase==='awaiting'&&s.screen==='HALF_EYE'&&s.fixture==='HALF_EYE'),
        step('确认并完成测量','确认已安装正确夹具后按 START，再教学快进到开槽模拟；没有跳过夹具确认。','[data-action="start"]',[ev('START'),ev('FINISH')],s=>waiting(s)&&s.screen==='GROOVE'),
        step('先增大 WID','教学输入把 WID 调为 1.0 mm；槽在前后方向变宽，比较两侧余壁。原始目标为 0.6 mm。','#lcd',section('WID',1),s=>waiting(s)&&s.settings.machining.width===1),
        step('再增大 DEP','教学输入把 DEP 调为 0.5 mm；槽向镜片内部加深，槽底所在位置的曲面也会影响余壁。','#lcd',section('DEP',.5),s=>waiting(s)&&s.settings.machining.depth===.5),
        step('移动 PNT','教学输入把 PNT 调为 +0.4 mm；槽向后移动，前后余壁不是一起变大。','#lcd',section('PNT',.4),s=>waiting(s)&&s.settings.machining.pnt===.4),
        step('显示局部穿出风险','教学输入暂设 PNT +2.0，观察负余壁与截面图。此为模型分析，不能伪装成真机自动拦截。','#lcd',section('PNT',2),s=>waiting(s)&&E.machiningPreview(s).minGrooveWall<0),
        step('恢复已知示例参数','恢复 DEP 0.3、WID 0.6、PNT 0；检查整圈最小余壁。正余壁仍不等于经过实物装配或强度验证。','#lcd',[{type:'SET_SECTION',field:'DEP',value:.3},{type:'SET_SECTION',field:'WID',value:.6},{type:'SET_SECTION',field:'PNT',value:0}],s=>waiting(s)&&s.settings.machining.depth===.3&&s.settings.machining.width===.6&&s.settings.machining.pnt===0&&E.machiningPreview(s).minGrooveWall>0),
        step('确认继续并完成','按 START 确认，再教学快进剩余工序。前面的调整都发生在尚未开槽的模拟阶段。','[data-action="start"]',[ev('START'),ev('FINISH')],done)
      ],check:s=>{const m=s.completed.R?.snapshot.settings.machining;return [ok('完成 NYL GUI 工序',done(s)&&s.completed.R?.snapshot.settings.frame==='NYL'),ok('完成记录 DEP .3 / WID .6 / PNT 0',!!m&&m.depth===.3&&m.width===.6&&m.pnt===0),ok('整圈模型余壁为正',grooveModel(s)?.minGrooveWall>0)];}},
    {id:'size-retouch',title:'SIZ 与 RETOUCH：只能继续减材',topics:['size','retouch'],caseId:'first-night',source:'SIZ 是直径补偿，本版采用径向近似。',setup:[...ready,set('siz',.2),...mounted],checkpoint:4,
      task:'原加工 SIZ +0.20 已完成。保留原杯、眼别、轮廓和装夹，把 SIZ 改为 −0.20，再按 RETOUCH 完成第二次加工。',observe:s=>'当前 SIZ '+finite(s.settings.siz)+' mm；已完成 '+s.runs.length+' 次。'+(s.completed.R?'最近完成值 '+finite(s.completed.R.snapshot.settings.siz)+' mm；':'')+'SIZ 的总改变量是直径补偿量，不是每侧都去掉该数值。',
      steps:[
        step('初次加工设为 +0.20','专用样本已装夹关罩。SIZ +0.20 是直径补偿，径向约增加 0.10；不会改写镜片处方。','#lab-stage',[],s=>s.settings.siz===.2),
        step('完成初次启动','按 START 开始原始加工，锁定 SIZ +0.20。','[data-action="start"]',[ev('START')],s=>s.phase==='running'),
        step('看加工进度','教学推进部分加工时间；保留相同杯位和工件。','#lcd',[{type:'TICK',delta:.3}],s=>s.phase==='running'),
        step('首次成品','教学快进完成。接下来演示保持原杯的修边；此处不宣称虚构样本已实际试装。','[data-action="finish"]',[ev('FINISH')],s=>done(s)&&s.runs.length===1),
        step('加大尺寸不能修回来','教学输入改 SIZ +0.30 后按 RETOUCH。引擎拒绝增加已经磨掉的材料；原成品记录保持 +0.20。','[data-action="retouch"]',[set('siz',.3),ev('RETOUCH')],s=>done(s)&&s.settings.siz===.3&&s.runs.length===1&&s.completed.R.snapshot.settings.siz===.2),
        step('改为 −0.20','教学输入将 SIZ 改为 −0.20，总直径补偿比初次减少 0.40，径向约减少 0.20；仍保持原杯与装夹。','#lab-stage',[set('siz',-.2)],s=>done(s)&&s.settings.siz===-.2),
        step('RETOUCH 继续减材','按 RETOUCH。该次快照关联原加工记录，不能借修边移动杯位或补回材料。','[data-action="retouch"]',[ev('RETOUCH')],s=>s.phase==='running'&&s.snapshot.operation==='RETOUCH'),
        step('保留两次记录','教学快进完成第二次加工；原记录仍为 +0.20，新记录为 −0.20。','[data-action="finish"]',[ev('FINISH')],s=>done(s)&&s.runs.length===2)
      ],check:s=>[ok('同一工件完成两次加工',done(s)&&s.runs.length===2&&s.runs[0].workpieceId===s.runs[1].workpieceId),ok('第二次为 RETOUCH / SIZ −0.20',s.completed.R?.snapshot.operation==='RETOUCH'&&s.completed.R.snapshot.settings.siz===-.2),ok('首次 +0.20 记录保留',s.runs[0]?.snapshot.settings.siz===.2)]}
  ];
  // #endregion AUDIT:DEMO-03
  // #region AUDIT:DEMO-04 三组短操作示范
  definitions.push(
    {id:'memory-display',title:'MEM 与 MENU 长按分别保存什么',topics:['memory'],caseId:'first-night',source:'本例关闭外部接口，并启用布局记忆。',setup:[...ready,set('pdForm','BIN'),set('pd',63)],checkpoint:0,
      task:'将光标移到 MEM，按 START 保存 001。再长按 MENU 5 秒保存 BIN 等显示形式，最后重新启动面板。检查 MEM 保留 63，而启动 PD 来自 Initial PD 参数。',observe:s=>'MEM 001 '+(s.memory[1]?'已存 PD '+finite(s.memory[1].settings.pd):'未保存')+'；初始显示 '+(s.initialDisplay?s.initialDisplay.pdForm:'未保存')+'；当前 PD '+finite(s.settings.pd)+'；Initial PD 预设 '+finite(s.parameters.initialPD)+' mm。',
      steps:[
        step('示例数字 PD 63','已经载入轮廓，显示形式 BIN、PD 63。MEM 与初始显示保存在专用示例中，不覆盖原练习。','#lcd',[],s=>s.settings.pd===63&&s.parameters.layoutMemory==='Exec'),
        step('MEM 光标下 START 保存','移动光标到 MEM 001 并按 START。这里保存轮廓和布局白名单，没有启动加工。','[data-action="start"]',at('MEM',ev('START')),s=>s.memory[1]?.settings.pd===63&&s.phase!=='running'),
        step('先改当前数字','教学输入暂把 PD 改为 66，MEM 中的 63 保持不变。','#lcd',[set('pd',66)],s=>s.settings.pd===66&&s.memory[1].settings.pd===63),
        step('长按 DATA SET 调回','按住 DATA SET，听到两声提示音后松开，调出 MEM 001。模拟器用约 1 秒作为触发门槛，真机应以双响为准。Layout memory=Exec 时恢复 PD 63；None 只恢复轮廓与 FPD。','[data-action="load"]',[{type:'DATA_SET',holdMs:1000}],s=>s.settings.pd===63&&s.feedback.sound==='double-short'),
        step('MENU 长按保存形式','按住 MENU 5 秒，保存 BIN 等初始显示形式；不保存 PD 63 这个数值。','[data-action="screen"]',[{type:'MENU',holdMs:5000}],s=>s.initialDisplay?.pdForm==='BIN'&&!Object.hasOwn(s.initialDisplay,'pd')),
        step('重新启动验证区别','教学面板重启后保留 BIN，PD 数值来自 Initial PD 参数；MEM 001 仍保留原先的 63。','[data-action="power-cycle"]',[ev('POWER_CYCLE')],s=>s.settings.pdForm==='BIN'&&s.settings.pd===s.parameters.initialPD&&s.memory[1].settings.pd===63&&!s.loaded)
      ],check:s=>[ok('MEM 001 保存 PD 63',s.memory[1]?.settings.pd===63),ok('初始显示保存 BIN 且不含 PD 数值',s.initialDisplay?.pdForm==='BIN'&&!Object.hasOwn(s.initialDisplay,'pd')),ok('重启后未载入轮廓，PD 取参数初值',!s.loaded&&s.settings.pd===s.parameters.initialPD&&s.settings.pdForm==='BIN')]},
    {id:'lens-soft',title:'LENS：点按材料，长按 SOFT',topics:['soft','materials'],caseId:'first-night',source:'玻璃且非双光布局时，长按 LENS 约 1 秒切换柔和粗磨。这里只演示面板，不加工此样本。',setup:[set('material','PC')],checkpoint:0,
      task:'短按 LENS 从 PC 切到 GLS，再按住 LENS 约 1 秒开启 SOFT。保持 ACT；长按释放后不应再触发材料短按。',observe:s=>'材料 '+s.settings.material+' / 布局 '+s.settings.layout+' / SOFT '+(s.settings.soft?'ON':'OFF')+'。',
      steps:[
        step('当前 PC','先观察材料栏；短按和长按同一按键执行不同操作。','[data-action="material"]',[],s=>s.settings.material==='PC'),
        step('短按变 GLS','普通点按 LENS，材料从 PC 切到 GLS。','[data-action="material"]',[ev('MATERIAL')],s=>s.settings.material==='GLS'&&!s.settings.soft),
        step('长按开启 SOFT','按住约 1 秒，SOFT 标记出现并单响；材料仍是 GLS，不继续轮换。','[data-action="material"]',[{type:'MATERIAL',holdMs:1000}],s=>s.settings.material==='GLS'&&s.settings.soft&&s.feedback.sound==='single-short'),
        step('再次长按关闭','再长按一次关闭 SOFT，保持 GLS。','[data-action="material"]',[{type:'MATERIAL',holdMs:1000}],s=>s.settings.material==='GLS'&&!s.settings.soft),
        step('BF 的限制','教学输入切换 BF 后长按，不能开启 SOFT；该限制不能通过更长按压绕过。','[data-action="material"]',[set('layout','BF'),{type:'MATERIAL',holdMs:1000}],s=>s.settings.layout==='BF'&&!s.settings.soft&&s.settings.material==='GLS'),
        step('回到 ACT 开启','切回 ACT，再长按 LENS 开启 SOFT，观察材料与 SOFT 两个不同的状态。','[data-action="material"]',[set('layout','ACT'),{type:'MATERIAL',holdMs:1000}],s=>s.settings.layout==='ACT'&&s.settings.material==='GLS'&&s.settings.soft)
      ],check:s=>[ok('材料 GLS',s.settings.material==='GLS'),ok('ACT 下 SOFT 开启',s.settings.layout==='ACT'&&s.settings.soft),ok('未启动加工',!s.snapshot)]},
    {id:'cover-safety',title:'关罩、装夹与 STOP 后开罩',topics:['safety'],caseId:'first-night',source:'运行中开罩不会自动停止。先按 STOP，确认完全停转后再开罩；装夹前完成必要准备。',setup:ready,checkpoint:2,
      task:'当前已关罩但未装夹。先开罩，在工位制块、装入、CHUCK 夹紧并关罩，再 START。按 STOP 后保持关罩，确认砂轮完全停转再开罩；结束时关罩，保持停止。',observe:s=>'罩盖 '+(s.coverClosed?'关闭':'打开')+' / 装入 '+(s.mounted?'是':'否')+' / 夹紧 '+(s.clamped?'是':'否')+' / 阶段 '+s.phase+'。运行中开罩不会自动停机。',
      steps:[
        step('开罩时 START','轮廓已载入，但罩盖打开。按 START 不能启动；反馈区会提示先关闭隔音罩。','[data-action="start"]',[ev('START')],s=>!s.coverClosed&&s.phase!=='running'&&!s.snapshot&&s.runs.length===0),
        step('只关罩仍不够','关罩后再 START，因为还没有制块、装入及夹紧，教学流程仍拒绝启动。','[data-action="start"]',[close,ev('START')],s=>s.coverClosed&&!s.mounted&&s.phase!=='running'),
        step('先完成装夹','开罩，在外部工位按 ACT 制块、装入，再按 CHUCK 夹紧。观察操作状态。','[data-action="clamp"]',[open,{type:'BLOCK',mode:'ACT'},ev('MOUNT'),ev('CLAMP')],s=>s.mounted&&s.clamped&&!s.coverClosed),
        step('关罩后开始','先关罩再 START。罩盖与夹持都满足才开始该次加工。','[data-action="start"]',[close,ev('START')],s=>s.phase==='running'&&s.coverClosed),
        step("先按 STOP，保持罩盖关闭","先按 STOP。发出停止指令不等于砂轮已经停稳；在确认完全停止前，不要打开罩盖。",'[data-action="stop"]',[ev('STOP')],s=>s.phase==='stopped'&&s.coverClosed),
        {...step("确认完全停转后再开罩","真机必须目视确认砂轮完全停转，才能开罩。本模型不计算加工砂轮的惯性停转时间；请确认已理解这个条件，再点下一步演示开罩。",'#handling-display',[],s=>s.phase==='stopped'&&s.coverClosed),waitForContinue:true},
        step('开罩', "确认完全停转后打开罩盖。罩盖不能代替 STOP。",'[data-action="cover"]',[open],s=>s.phase==='stopped'&&!s.coverClosed),
        step('开罩不能继续','尝试 START 继续时，设备要求先关罩。原加工快照保留。','[data-action="start"]',[ev('START')],s=>s.phase==='stopped'&&!s.coverClosed&&!!s.snapshot&&s.runs.length===0),
        step('关罩恢复，最后停止','关罩后 START 可继续原快照；示例最后按 STOP，保持罩盖关闭的停止状态。','[data-action="stop"]',[close,ev('START'),ev('STOP')],s=>s.phase==='stopped'&&s.coverClosed)
      ],check:s=>[ok('原工件已装入夹紧',s.mounted&&s.clamped&&!!s.block),ok('已启动且由 STOP 停止',s.phase==='stopped'&&!!s.snapshot),ok('罩盖关闭',s.coverClosed)]}
  );
  // #region AUDIT:DEMO-05 EX 與安全倒角的工序觀察
  // 與自由操作共用 START/TICK/SECTION_TICK；播放器只控制教學時間。
  definitions.push(
    {id:'ex-rear',title:'EX：后表面曲线与台阶截面',topics:['ex','sections'],caseId:'executive-bevel',
      source:'普通全宽双光保持后表面曲线，启用倾斜时可使用球面曲线。合成台阶不代表真实光学面形。',
      setup:[...ready,{type:'BLOCK',mode:'BF',cup:'lens'},ev('MOUNT'),ev('CLAMP'),close],checkpoint:3,
      task:'在 BEVEL 页用无光标的 ＋ / − 扫查台阶两侧，保留 REAR 与 PNT 0，按 START 确认并完成加工。',
      observe:s=>'EX 工件 / 曲线 '+s.settings.machining.curveMode+' / 截面 '+finite(s.simulation.angle)+'°。先检查薄厚点和台阶两侧，再确认加工。',
      steps:[
        step('先核对 EX 与杯型','本例使用 lens cup 和 BF 制块；普通 EX 的初始路径跟随后表面。','#lcd',[],s=>s.settings.mode==='EX'&&s.block?.cup==='lens'),
        step('开始测量','启动测量；尚未开始粗磨。','[data-action="start"]',[ev('START')],s=>s.phase==='running'),
        step('停在 BEVEL','测量结束后停在截面页。播放不会替操作者越过确认关卡。','#lcd',[ev('FINISH')],s=>waiting(s)&&s.screen==='BEVEL'&&s.settings.machining.curveMode==='REAR'),
        step('沿轮廓检查台阶','无光标时启动旋转，观察截面变化，再停住。此处时间经过同一工作台引擎。','#lcd',[{type:'ADJUST',direction:1},{type:'SECTION_TICK',delta:6},{type:'ADJUST',direction:-1}],s=>waiting(s)&&s.simulation.rotation===0),
        step('复核最厚点','SELECT 跳转薄厚点；曲线仍为 REAR，不能把前表面台阶照搬到路径。','[data-action="form"]',[ev('SELECT')],s=>waiting(s)&&s.settings.machining.curveMode==='REAR'),
        step('确认后完成','START 确认后经过粗磨和精磨，最后回布局页。','[data-action="start"]',[ev('START'),ev('FINISH')],done)
      ],check:s=>[ok('EX 与 lens cup 保持',s.settings.mode==='EX'&&s.block?.cup==='lens'),ok('保留 REAR 与 PNT 0',s.settings.machining.curveMode==='REAR'&&s.settings.machining.pnt===0),ok('完成并返回布局',done(s)&&s.screen==='LAYOUT')]},
    {id:'sfb-cycle',title:'SFB：精磨后倒角，再检查实物边缘',topics:['sfb','safety'],caseId:'glass-safety-bevel',
      source:'安全倒角在精磨后执行；注意指示灯与前后缘标记。完成教学几何不等于通过实物毛刺检查。',setup:[...ready,...mounted],checkpoint:1,
      task:'本例已选 SFB 的 FR。按 START 后观察精磨和安全倒角阶段，完成后核对成品；真实镜片仍要检查毛刺。',
      observe:s=>'SFB '+(s.settings.sfb?'ON':'OFF')+' / '+s.settings.machining.sfbMode+'；'+(LAB.lcd.stageName(E.processingStage(s))||s.phase)+'。符号表示选择的前后缘，不保证实物已无毛刺。',
      steps:[
        step('先看灯和符号','FR 表示前后缘都倒角。LCD 的符号与面板 SFB 灯读取相同设置。','#lcd',[],s=>s.settings.sfb&&s.settings.machining.sfbMode==='FR'),
        step('START 测量','开始当前工件的加工循环。','[data-action="start"]',[ev('START')],s=>s.phase==='running'),
        step('测量后粗磨','自动尖边测量完成后显示截面并进行粗磨。','#lcd',[{type:'TICK',delta:.3}],s=>E.processingStage(s)==='ROUGH'),
        step('先精磨','加工先进行精磨，再执行安全倒角。观察阶段标签与机械动作的变化。','#stage-label',[{type:'TICK',delta:.5}],s=>E.processingStage(s)==='FINISH'),
        step('安全倒角','现在进入 SFB。详细材料图的倒角计算与自由操作共用。','#stage-label',[{type:'TICK',delta:.1}],s=>E.processingStage(s)==='SFB'),
        step('完成后回布局','保留 FR 选择与灯号。完成虚拟循环后，真实交付仍须检查两侧边缘。','#lcd',[ev('FINISH')],done)
      ],check:s=>[ok('SFB 开启且选择 FR',s.settings.sfb&&s.settings.machining.sfbMode==='FR'),ok('已完成包含 SFB 的循环',done(s)&&s.completed.R?.snapshot.settings.sfb),ok('回到布局画面',s.screen==='LAYOUT')]}
  );
  // #endregion AUDIT:DEMO-05
  definitions.push({id:'size-adjustment',title:'Size adjustment：试加工、测量与复测',topics:['size','limits','sizeAdjustment'],caseId:'first-night',source:'区分精磨与粗磨类别，按 SELECT 退出。虚拟卡尺、零点、范围与径向补偿均属于教学模型。',
    setup:[...ready,ev('MENU'),ev('CURSOR'),ev('CURSOR'),ev('SELECT'),...Array.from({length:6},()=>({type:'ADJUST',direction:1})),ev('SELECT'),ev('MENU'),ev('MENU'),...mounted],checkpoint:4,
    task:'当前 Finish size (PLA, bevel) 为 +0.30 mm。按六次 − 恢复 0，SELECT 保留退出，再按两次 MENU 回布局。领取新毛坯，制块、装片、夹紧、关罩并完成加工。取片后在“尺寸校正与复测”读取虚拟卡尺并记录，比较两次误差。',
    observe:s=>'SIZ '+finite(s.settings.siz)+' / Finish '+finite(LAB.sizeAdjustment.value(s,'FINISH'))+' mm；已完成 '+s.runs.length+' 次、记录 '+s.sizeMeasurements.length+' 次测量。',
    steps:[
      step('先区分两个尺寸值','SIZ 仍为 0；教学场景故意把 Finish 调为 +0.30。设备补偿会进入加工快照，不能靠偷偷改患者参数抵消。','#lcd',[],s=>s.settings.siz===0&&LAB.sizeAdjustment.value(s,'FINISH')===.3),
      step('第一次试加工','使用新毛坯按当前补偿加工；观看模式明确快进教学时间。','[data-action="start"]',[ev('START'),ev('FINISH')],s=>done(s)&&s.runs.length===1),
      step('取片并读取虚拟卡尺','开罩、手扶松夹、取片，然后记录最大水平宽度。这里的数值不是镜框接头缝隙。','#size-study',s=>[open,ev('CHUCK'),ev('MOUNT'),{type:'SIZE_MEASURE',runId:s.runs.at(-1).runId,value:+LAB.sizeAdjustment.dimensions(s.runs.at(-1)).actual.toFixed(2)}],s=>s.sizeMeasurements.length===1&&s.sizeMeasurements[0].error>.2),
      step('回到对应校正项','MENU → Size adjustment → SELECT。先核对 PLA / bevel，不能修改不相干的材质银行。','#lcd',[ev('MENU'),ev('SELECT')],s=>s.screen==='SIZE_ADJUST'&&s.sizeAdjustment.cursor==='FINISH_PLA_BEVEL'),
      step('根据测量校正 Finish','本次成品比目标大 0.30 mm，保持 SIZ、Rough 不变，减少 Finish 0.30（本例六次 −）。结果恰好为 0，是因为示例初值为 +0.30；真实校正不是一律归零。','[data-action="minus"]',Array.from({length:6},()=>({type:'ADJUST',direction:-1})),s=>LAB.sizeAdjustment.value(s,'FINISH')===0&&s.settings.siz===0),
      step('保存并准备新试片','SELECT 保留并返回；两次 MENU 回布局。领取新毛坯再制块装夹，避免把旧片当成能恢复材料的新片。','[data-action="new-blank"]',[ev('SELECT'),ev('MENU'),ev('MENU'),ev('NEW_BLANK'),...mounted],s=>s.workpieces.R.generation===2&&s.clamped),
      step('再次试加工','同一工单、同一 SIZ，仅更正设备 Finish，生成第二份独立记录。','[data-action="start"]',[ev('START'),ev('FINISH')],s=>done(s)&&s.runs.length===2),
      step('复测与对照','再次取片并记录。两次测量各自保存加工时的补偿；第一份记录不会被后来修改覆盖。','#size-study',s=>[open,ev('CHUCK'),ev('MOUNT'),{type:'SIZE_MEASURE',runId:s.runs.at(-1).runId,value:+LAB.sizeAdjustment.dimensions(s.runs.at(-1)).actual.toFixed(2)}],s=>s.sizeMeasurements.length===2&&Math.abs(s.sizeMeasurements[1].error)<.02)
    ],check:s=>[ok('Finish 恢复为 0，SIZ 保持 0',LAB.sizeAdjustment.value(s,'FINISH')===0&&s.settings.siz===0),ok('新毛坯完成第二次加工',s.runs.length>=2&&s.runs.at(-1).workpieceId!==s.runs[0].workpieceId),ok('取片并记录复测，偏差减小',!s.mounted&&s.sizeMeasurements.length>=2&&Math.abs(s.sizeMeasurements.at(-1).error)<.02)]});
  definitions.push({id:'bevel-adjustment',title:'Bevel adjustment：薄处检查与尖边复测',topics:['gui','sections','limits','bevelAdjustment'],caseId:'acrylic-outline',
    source:'用球镜 0～+1.0 D 的试片检查薄处居中，负值向前、正值向后。本例使用球镜 0 的丙烯酸树脂片与合成等厚曲面，自动路径和补偿零点为示范设置。',
    setup:[...load,set('height',22),ev('MENU'),ev('CURSOR'),ev('CURSOR'),ev('CURSOR'),ev('SELECT'),...Array.from({length:6},()=>({type:'ADJUST',direction:1})),ev('SELECT'),ev('MENU'),ev('MENU'),...mounted],checkpoint:4,
    task:'Bevel constant 为向后 +0.30 mm。六次 − 向前校正至 0，SELECT 返回、MENU 两次回布局。领取新毛坯，制块装夹关罩并加工；取片后在“尖边校正与复测”读取虚拟截面并记录。保留 PNT 0 和原曲线。',
    observe:s=>'Bevel constant '+finite(LAB.bevelAdjustment.value(s))+' mm / '+LAB.locale.token('profile.PNT')+' '+finite(s.settings.machining.pnt)+' mm；已记录 '+s.bevelMeasurements.length+' 次薄处测量。',
    steps:[
      step('试片与目标','SPH 0 单光教学片；AUTO 目标接近薄处中点，故意加入 +0.30 mm 维护偏差。PNT 保持 0；教学路径与精确中点的差值会分别显示。','#bevel-study',[],s=>LAB.bevelAdjustment.value(s)===.3&&s.settings.machining.pnt===0),
      step('第一次试加工','工作台沿相同工序加工，尖边模型应用冻结补偿。','[data-action="start"]',[ev('START'),ev('FINISH')],s=>done(s)&&s.runs.length===1),
      step('取片检查薄处','前表面至尖顶比目标大，说明尖边偏后。记录来自实际冻结成品截面。','#bevel-study',s=>[open,ev('CHUCK'),ev('MOUNT'),{type:'BEVEL_MEASURE',runId:s.runs.at(-1).runId,value:+LAB.bevelAdjustment.trial(s.runs.at(-1)).actual.toFixed(2)}],s=>s.bevelMeasurements.length===1&&s.bevelMeasurements[0].error>.2),
      step('进入 Bevel constant','MENU → Bevel adjustment → SELECT；只有一项尖边常数，不借用 PNT。','#lcd',[ev('MENU'),ev('SELECT')],s=>s.screen==='BEVEL_ADJUST'),
      step('根据偏后读数向前校正','本次距前读数比指定目标大 0.30 mm，说明偏后；减少常数 0.30（本例六次 −）使尖顶向前。结果恰好为 0，不能推广为所有机器都应归零。曲线与 PNT 不变，之后还要复测。','[data-action="minus"]',Array.from({length:6},()=>({type:'ADJUST',direction:-1})),s=>LAB.bevelAdjustment.value(s)===0&&s.settings.machining.pnt===0),
      step('保存并换新试片','SELECT 保留，MENU 两次回布局；新毛坯重新制块装夹。旧片记录不会被修改。','[data-action="new-blank"]',[ev('SELECT'),ev('MENU'),ev('MENU'),ev('NEW_BLANK'),...mounted],s=>s.workpieces.R.generation===2&&s.clamped),
      step('第二次试加工','相同工单、相同 PNT 与曲线，使用校正后的维护值。','[data-action="start"]',[ev('START'),ev('FINISH')],s=>done(s)&&s.runs.length===2),
      step('复测与比较','取片记录；核对目标偏差和居中偏差。真实试片仍需实物检查。','#bevel-study',s=>[open,ev('CHUCK'),ev('MOUNT'),{type:'BEVEL_MEASURE',runId:s.runs.at(-1).runId,value:+LAB.bevelAdjustment.trial(s.runs.at(-1)).actual.toFixed(2)}],s=>s.bevelMeasurements.length===2&&Math.abs(s.bevelMeasurements[1].centerError)<.05)
    ],check:s=>[ok('独立校正归零，PNT 与曲线保持',LAB.bevelAdjustment.value(s)===0&&s.settings.machining.pnt===0&&s.settings.machining.curveMode==='AUTO'),ok('使用不同试片完成两次加工',s.runs.length>=2&&s.runs.at(-1).workpieceId!==s.runs[0].workpieceId),ok('取片并复测薄处居中',!s.mounted&&s.bevelMeasurements.length>=2&&Math.abs(s.bevelMeasurements.at(-1).centerError)<.05)]});
  LAB.demos.definitions.push(...definitions);
  // #endregion AUDIT:DEMO-04
})(typeof globalThis!=='undefined'?globalThis:this);
