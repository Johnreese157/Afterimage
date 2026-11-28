/* @audit
 * AUDIT:MODULE-PRACTICE｜步驟指導與加工復盤
 * 維護來源：source/src/practice.js；單檔 HTML 由 build.py 產生，應在來源修改後重新構建。
 * 依賴已完成的 engine 記錄；輸出 LAB.practice。只讀取狀態和歷史，不 dispatch，不改機器，不把教學評分偽裝成設備報警。
 * 導覽：搜尋 AUDIT:TEACH-；各區可用 VS Code 的 region 摺疊。
 * 註解標籤：[手冊]=文件明定行為；[近似]=軟體教學約定；[契約]=資料和函式責任。
 */
/* Offline, deterministic teaching. Reads immutable completed runs; never
 * dispatches machine events or writes case truth. No network, AI, DOM or timer.
 * Recovery describes conservative model evidence, not an assembly certificate.
 */
(function (global) {
  'use strict';
  var LAB = global.LAB = global.LAB || {};
  var finite = function (n) { return typeof n === 'number' && Number.isFinite(n); };
  var copy = function (v) { return v == null ? v : JSON.parse(JSON.stringify(v)); };
  var mode = function (s) { return ['guided','independent','explore'].indexOf(s.practiceMode) >= 0 ? s.practiceMode : 'guided'; };
  var num = function (n, digits) { return finite(n) ? n.toFixed(digits == null ? 2 : digits) : '未计算'; };
  // #region AUDIT:TEACH-01 操作階段指導
  /* @audit
   * guide 根據現在的工件與加工階段提出下一步；這是教學提示，不是設備檢測。
   */
  function recovery(kind, detail) {
    return {kind:kind, label:({'continue-subtract':'可继续减材（限所列条件）','new-workpiece':'当前目标需要新工件','unknown':'修正可行性尚未确定','not-needed':'本项没有已确认的修正需求'})[kind], detail:detail};
  }
  function readiness(s) {
    const processing=['running','awaiting','stopped'].includes(s.phase),run=s.completed?.[s.eye],piece=s.workpieces?.[s.eye];
    const traceReady=!!(s.loaded&&s.trace?.completed&&s.trace.eyes.includes(s.eye));
    const blockReady=LAB.engine.blockMatches(s),edgeReady=!processing&&!!run?.result?.complete&&run.workpieceId===piece?.id&&piece?.status==='processed';
    const incoming=s.pendingTrace||s.trace,tracing=LAB.tracing.busy(s);
    const step=processing?'edge':edgeReady?'inspect':!traceReady?'trace':!blockReady?'block':'edge';
    return {step,traceReady,blockReady,edgeReady,tracing,
      needsLoad:step==='trace'&&!!incoming?.completed&&(!s.loaded||incoming.eyes.includes(s.eye))&&!tracing,
      mounted:!!s.mounted&&s.mountedEye===s.eye};
  }
  // Shared, read-only operation resolver. Dialogue never completes device work.
  function procedure(s) {
    const f=readiness(s),rig=s.traceRig;
    let id,action;
    if(s.phase==='running')id='processing';
    else if(s.phase==='awaiting')id='confirm';
    else if(s.phase==='stopped')id=s.service?.timeout?'timeout':'stopped';
    else if(f.edgeReady)id='review';
    else if(f.tracing){
      id='scanning';
      action=rig?.status==='installing'?'trace-positioning':rig?.status==='removing'?'trace-removing':
        s.tracer?.pendingPlacement&&!LAB.tracing.active(s)?(s.tracer.placed?'trace-resume':'trace-place'):'scanning';
    }
    else if(!f.traceReady){
      if(f.needsLoad)id='load';
      else {id='trace';action=rig?.status==='held'?'trace-remove':!rig||rig.status==='empty'?'trace-setup':rig.source==='FRAME'&&rig.mount==='goggle'&&!rig.handSupported?'trace-support':'trace-run';}
    }
    else if(!f.blockReady)id='block';
    else if(!f.mounted)id=s.coverClosed?'open':LAB.engine.isChuckClosed(s)?'release':'mount';
    else if(!s.clamped)id=s.coverClosed?'open':'clamp';
    else id=s.coverClosed?'start':'cover';
    return Object.freeze({id,action:action||id,flow:Object.freeze(f)});
  }
  function guide(state) {
    var s = state || {}, next=procedure(s), ready=next.flow, conditions = [
      {label:'已取得轮廓',met:ready.traceReady||ready.needsLoad}, {label:'已按 DATA SET 载入',met:ready.traceReady},
      {label:'当前眼已制块',met:ready.blockReady}, {label:'已装入当前工件',met:ready.mounted},
      {label:'夹紧完成',met:!!s.clamped}, {label:'护罩已关闭',met:!!s.coverClosed}
    ];
    var step;
    if (next.id === 'timeout') step = ['service-timeout','砂轮堵塞超时','当前为教学堵塞超时停机，START 不能继续。请在维护提醒中结束本次试片，再取片修整；换新毛坯试加工检查。','停止不等于回到未加工毛坯，不能借停止恢复材料。','超时后结束本次试片','结束本次试片、取片修整后换新片检查。',['wheelDressing','maintenance']];
    else if (next.id === 'review') step = ['review','检查本次结果','把机器完成、几何检查与实物未验证分开看。','结束动画只表示已执行本次工序；已磨掉的材料不会因改设置恢复。','查看复盘','检查定位、覆盖、截面、夹具和待办工序，再决定下一步。',['results','reviewComparison']];
    else if (next.id === 'confirm') step = ['confirm','处理当前确认','阅读 LCD 提示，检查当前参数后再决定 START 或 STOP。','确认属于操作步骤；加速或跳过动画不能代替确认。','检查后确认','START 继续；STOP 的材料保留情况取决于此前是否已发生粗磨。',['workflow','sections']];
    else if (next.id === 'processing') step = ['processing','观察当前工序','加工使用启动时的快照；动画速度不会改变本次计算结果。','面板及结果读取同一状态，下一副轮廓不改变已经启动的工件。','观察或停止','需要暂停时使用 STOP，恢复使用 START。',['workflow']];
    else if (next.id === 'stopped') step = ['resume','暂停后的继续','核对当前工件后按 START 继续。','停止不等于回到未加工毛坯，不能借停止恢复材料。','继续本次加工','START 恢复；重置练习会建立新的练习状态。',['workflow','errors']];
    else if (['trace','scanning'].includes(next.id)) step = ['trace','先取得轮廓','在描形教学区选择实际轮廓来源和眼别，再操作描形。','描形负责形状采集；它不会测得配镜 PD 或改变镜片处方。','取得轮廓','核对镜框、衬片或模板的职责。',['tracing','workOrder']];
    else if (next.id === 'load') step = ['load','载入轮廓','描形完成后按 DATA SET，把轮廓送入布局页面。','取得轮廓和载入当前加工任务是两个动作。','载入当前工单','检查 R/L 与轮廓来源。',['tracing','workflow']];
    else if (next.id === 'block') step = ['layout','读工单、设布局并制块','核对左右眼 PD、高度参考、材料、边型与 ACT / PAS / BF，再制块。','机器输入和实物制块分别保存；后来修改输入不会移动已贴杯子。','核对并制块','高度数值必须与所选 BT / PD / CENTER 参考对应，非对称 PD 分眼输入。',['workOrder','pd','height','blocking']];
    else if (['mount','open','release'].includes(next.id)) step = ['mount','装入当前眼工件','确认杯型、杯体标记、装夹方向与所选夹具，再装片。','选择半眼夹具属于外部装夹准备，机器提示不能证明实际已经换好夹具。','装入工件','先核对左右眼和当前工件身份。',['blocking','halfeye']];
    else if (next.id === 'clamp') step = ['clamp','夹紧工件','按 CHUCK 夹紧已装入的镜片。','装入与夹紧是不同状态；护罩和启动条件另行检查。','夹紧','确认后再关闭护罩。',['workflow','safety']];
    else if (next.id === 'cover') step = ['cover','关闭护罩','在启动前关闭护罩。','这是当前操作直接相关的必要安全条件。','关闭护罩','之后才启动本次加工。',['safety']];
    else step = ['start','核对后启动','确认工单、眼别、布局和工序，再按 START。','模拟器允许真机能够接收的错误设置；未弹出提示不等于输入正确。','开始加工','根据实际出现的 LCD 提示处理后续确认。',['workflow','errors']];
    return {id:step[0],title:step[1],summary:step[2],reason:step[3],actions:[{label:step[4],detail:step[5]}],conditions:conditions,topicIds:step[6],mode:mode(s),answerFree:true};
  }
  // #endregion AUDIT:TEACH-01
  // #region AUDIT:TEACH-02 凍結記錄與相關事件擷取
  /* @audit
   * 從已完成 run 找到加工時的輸入與事件；不以當前面板值代替當時值。
   */
  function selectRun(state, id) {
    var runs = state.runs || [];
    if (id != null) return runs.find(function (r) { return r.runId === id; }) || null;
    for (var i=runs.length-1;i>=0;i--) if (runs[i].eye === state.eye) return runs[i];
    return null;
  }
  function recordedEvents(state, run) {
    var history=state.history || [], start=run.snapshot.sequence || 0;
    var end=history.find(function (h) { return h.n > start && /虚拟加工结束/.test(h.text || '') && h.eye===run.eye; });
    // Snapshot is the authority for settings. This retained log may contain
    // invalid button attempts, and must not be presented as a successful edit.
    var prior=(state.runs || []).filter(function (r) { return r.snapshot.sequence < start; }).slice(-1)[0];
    var priorEnd=prior&&history.find(function(h){return h.n>prior.snapshot.sequence&&h.n<=start&&/虚拟加工结束/.test(h.text||'');});
    var lower=priorEnd ? priorEnd.n : prior ? prior.snapshot.sequence : 0;
    var events=history.filter(function (h) { return h.n > lower && (!end ? h.n <= start : h.n <= end.n) && h.eye===run.eye; });
    var full=(!history.length ? false : history[0].n <= lower+1) && !!end;
    return {events:events,complete:full,detail:full?'以下为仍保留的相关操作记录，含可能无效的按键尝试；实际生效值以加工快照为准。':'操作历史最多保留 120 条，或本次完成事件已不在保留区间；仅展示实际存在的记录，不据缺失记录推断操作。'};
  }
  function relatedEvents(history, types) { return history.events.filter(function (h) { return types.indexOf(h.type)>=0; }).slice(-6).map(function (h) { return {n:h.n,type:h.type,text:h.text}; }); }
  function parameter(label, value, expected, unit) { var p={label:label,value:copy(value)};if(expected!==undefined)p.expected=copy(expected);if(unit)p.unit=unit;return p; }
  function inputRows(snap) {
    var st=snap.settings || {}, m=st.machining || {}, p=snap.parameters || {}, rows=[];
    function row(key,label,value,unit){if(value!==undefined)rows.push({key:key,label:label,value:copy(value),unit:unit || ''});}
    row('pdForm','PD 输入形式',st.pdForm);row('pd','双眼 PD（BIN 时生效）',st.pd,'mm');
    ['R','L'].forEach(function (eye) {row('monoPD.'+eye,eye+' 单眼 PD（MONO 时生效）',st.monoPD&&st.monoPD[eye],'mm');row('height.'+eye,eye+' 高度',st.height&&st.height[eye],'mm');row('eyePoint.'+eye,eye+' 鼻侧眼点距离',st.eyePoint&&st.eyePoint[eye],'mm');});
    [['fpd','FPD','mm'],['fpdForm','FPD 形式',''],['heightForm','高度参考',''],['layout','布局模式',''],['siz','SIZ','mm'],['material','面板材料',''],['frame','框类别',''],['mode','加工模式',''],['sfb','SFB 启用',''],['fc','FC',''],['soft','SOFT','']].forEach(function(x){row(x[0],x[1],st[x[0]],x[2]);});
    [['curveMode','CRV 方式',''],['curve','CRV 数值','D（教学换算）'],['ratio','RATIO',''],['pnt','{{section.PNT}}','mm'],['depth','DEP','mm'],['width','WID','mm'],['tilt','TILT','mm'],['tiltBaseAngle','TILT 基准角','°'],['sfbMode','SFB 面',''],['sfbFront','SFB 前侧','mm'],['sfbRear','SFB 后侧','mm'],['sfbBevelFront','尖边 SFB 前初值','mm'],['sfbBevelRear','尖边 SFB 后初值','mm'],['sfbFlatFront','平边 SFB 前初值','mm'],['sfbFlatRear','平边 SFB 后初值','mm']].forEach(function(x){row('machining.'+x[0],x[1],m[x[0]],x[2]);});
    Object.keys(p).sort().forEach(function(k){row('parameters.'+k,({bfChuckSide:'BF Side',bfChuckHeight:'BF Height',reversePC:'Reverse PC',reverseGLS:'Reverse GLS',halfEyeCheck:'Half eye check'})[k] || k,p[k],/^bfChuck/.test(k)?'mm':'');});
    row('fixture','实物夹具选择',snap.fixture);row('mountAngle','装夹转角',snap.mountAngle,'°');
    if(snap.block){row('block.mode','实际制块方式',snap.block.mode);row('block.cup','杯型',snap.block.cup);row('block.angle','制块转角',snap.block.angle,'°');row('block.x','参考点至杯心 x',snap.block.referenceToCup&&snap.block.referenceToCup.x,'mm');row('block.y','参考点至杯心 y',snap.block.referenceToCup&&snap.block.referenceToCup.y,'mm');}
    // The acquired outline keeps its own mirror reference. A later parameter
    // edit applies to the next DATA SET and must not replace this snapshot.
    if(snap.trace){row('trace.source','轮廓来源',snap.trace.source);row('trace.eyes','描形眼别',snap.trace.eyes);row('trace.mirrorEye','描形镜像基准眼',snap.trace.mirrorEye??null);}
    row('deviceType','设备型号',snap.deviceType||'PC');row('polish','抛光启用',st.polish===true);
    // Compare the recorded constants themselves, including inactive banks. An
    // input difference is evidence of a changed setting, not proof of causation.
    function constants(prefix,label,values,unit){Object.keys(values||{}).sort().forEach(function(k){if(finite(values[k]))row(prefix+'.'+k,label+' · '+k,values[k],unit);});}
    constants('sizeAdjustment','尺寸校准',snap.sizeAdjustment&&snap.sizeAdjustment.values,'mm');
    row('bevelAdjustment','尖边位置校准',snap.bevelAdjustment&&snap.bevelAdjustment.value,'mm');
    var maintenance=snap.maintenance||{},rig=maintenance.rig||{},pol=snap.polishing||{};
    constants('maintenance.axis','轴位校准',maintenance.axis,'°');
    row('maintenance.pd','瞳距校准',maintenance.pd,'mm');row('maintenance.tilt','平磨倾角',maintenance.tilt,'°');
    constants('maintenance.secondary','沟槽与倒角校准',maintenance.secondary,'mm');
    constants('rig.axis','教学轴位偏差',rig.axis,'°');constants('rig.secondary','教学沟槽与倒角偏差',rig.secondary,'mm');
    row('rig.pd','教学瞳距偏差',rig.pd,'mm');row('rig.tilt','教学镜框倾角',rig.tilt,'°');
    Object.keys(pol.values||{}).sort().forEach(function(k){row('polishing.'+k,'抛光校准 · '+k,pol.values[k],k.startsWith('POL_AXIS_')?'°':'mm');});
    Object.keys(pol.rig||{}).sort().forEach(function(k){row('polishing.rig.'+k,'教学抛光偏差 · '+k,pol.rig[k],k==='axis'?'°':'mm');});
    if(snap.trace)row('trace.acquisitionSetup','采集时的误差设置',snap.trace.acquisitionSetup);
    row('operation','执行工序类型',snap.operation || 'INITIAL');row('executedStages','已执行阶段',snap.executedStages || []);
    return rows;
  }
  // #endregion AUDIT:TEACH-02
  // #region AUDIT:TEACH-03 錯因證據與修正說明
  /* @audit
   * 把工件差異、參數和有限歷史分開呈現；歷史不足時標示缺口，不補寫操作。
   */
  function repairEvidence(snap, result) {
    var g=result.geometry, c=snap.caseData, E=LAB.engine, M=LAB.machining;
    if(!g || !g.valid || !E || !M || !M.containsOutline) return recovery('unknown','缺少有效几何或材料包含关系，不能判断已加工镜片能否修正。');
    if(Object.prototype.hasOwnProperty.call(result,'opticalOrientationMatches') && result.opticalOrientationMatches===null) return recovery('unknown','镜片方向属性未充分声明，不能选择一个未证实的目标方向推断是否缺料或能否修正；先补足方向依据。');
    if(result.knownChecksPassed && !(result.pendingOperations || []).length) return recovery('not-needed','所选工序的已建模项目没有新增修正需求；真实装配、光学验收及加工质量仍未验证。');
    var acceptedAngle=result.orientationMatches?g.angle:0;
    var target=E.contour(c.frame,snap.eye).map(function(p){return E.rotate({x:p.x-g.target.x,y:p.y-g.target.y},-acceptedAngle);});
    var stock=g.outputPoints.map(function(p){return E.rotate({x:p.x-g.actualReference.x,y:p.y-g.actualReference.y},-g.angle);});
    var inside=M.containsOutline(target,stock);
    var offset=(c.truth.blankCenterOffset || c.lens.blankCenterOffset || {})[snap.eye] || {x:0,y:0};
    var blank=E.coverage(target,offset,g.blankDiameter,g.contourSamplingError || 0);
    var existing=c.lens.existingContour&&c.lens.existingContour[snap.eye], sourceFits=existing?M.containsOutline(target,existing):null;
    // A near-boundary sampled failure is uncertain, not evidence for scrapping.
    var curveError=g.contourSamplingError || 0, definiteMissing=inside.valid&&!inside.covered&&finite(inside.minimumMargin)&&inside.minimumMargin < -Math.max(.000001,2*curveError);
    if(definiteMissing || !blank.covered&&!blank.boundaryUncertain || sourceFits&&sourceFits.valid&&!sourceFits.covered)
      return recovery('new-workpiece','病例目标在正确定位下超出已剩余轮廓或原始可用材料；减材不能补回缺失部分。须换新工件并重新核对设置，改变 PD / 高度不会恢复材料。');
    if(!inside.valid || !inside.covered || blank.boundaryUncertain) return recovery('unknown','目标接近采样边界或缺少可靠包含关系；不能据此承诺可继续减材，也不能仅据边界误差判断报废。');
    var section=result.machining, residual=section&&section.residual;
    if(result.positioned&&result.orientationMatches&&finite(snap.settings.siz)&&snap.settings.siz>0&&result.materialMatches&&result.structureMatches&&result.layoutSuitable && (!section || section.valid) && !(residual&&residual.supported===false))
      return recovery('continue-subtract','在保留本次定位及装夹的前提下，目标轮廓位于现有轮廓内，可把过大的 SIZ 减小；这只确认轮廓减材方向可行。旧尖边、沟槽、倒角及侧壁须重新检查，不能承诺修小后整副合格。');
    if(result.knownChecksPassed && !(result.pendingOperations || []).length) return recovery('not-needed','所选工序的已建模项目没有新增修正需求；真实装配、光学验收及加工质量仍未验证。');
    return recovery('unknown','二维轮廓包含关系不足以证明可修复定位、方向、槽壁或材料工艺问题。先核对具体失败项；当前未证明重新装夹或追加切削能够满足病例要求。');
  }
  /* @audit
   * [只讀證據] 以指定完成 run 的凍結資料和可用事件解釋錯因；歷史已截短時明確標示資料不足。
   */
  function review(state, runId) {
    var run=selectRun(state,runId);
    if(!run || !run.snapshot || !run.result || !run.result.complete) return {available:false,reason:'尚无所选眼的已完成加工记录。先完成本次加工，再提交复盘。'};
    var s=run.snapshot, r=run.result, g=r.geometry || {}, c=s.caseData, st=s.settings, eye=s.eye, log=recordedEvents(state,run), base=repairEvidence(s,r), dimensions=[];
    var truthPD=(c.truth.monoPD || c.truth.pd || {})[eye], items=r.items || r.checks || [];
    function add(id,label,status,summary,details,params,types,rec) {dimensions.push({id:id,label:label,status:status,summary:summary,details:details || [],parameters:params || [],eventRefs:relatedEvents(log,types || []),recovery:rec || base});}
    function item(id) {return items.find(function(x){return x.id===id;});}
    var positionParams=[parameter(eye+' 单眼 PD',st.pdForm==='BIN'?st.pd/2:st.monoPD&&st.monoPD[eye],truthPD,'mm'),parameter('PD 形式',st.pdForm),parameter('高度输入',st.height&&st.height[eye],undefined,'mm'),parameter('高度参考',st.heightForm),parameter('布局',st.layout),parameter('输入参考点',g.inputReference),parameter('实际参考点',g.actualReference),parameter('病例参考点',g.target)];
    if(st.layout==='BF') positionParams.push(parameter('设备 BF Side',s.parameters&&s.parameters.bfChuckSide,undefined,'mm'),parameter('设备 BF Height',s.parameters&&s.parameters.bfChuckHeight,undefined,'mm'),parameter('实物参考点至杯心',s.block&&s.block.referenceToCup));
    add('position','定位参考点',r.positioned?'pass':'fail','水平误差 '+num(g.positionError&&g.positionError.x)+' mm，垂直误差 '+num(g.positionError&&g.positionError.y)+' mm。',[
      '采用该眼加工快照，病例参考点保持独立；0.10 mm 为教学判定阈值。',
      '实际参考点 = 输入参考点 + 设备假定杯偏移 − 旋转后的实物杯偏移；单独改机器设置不会移动已经贴好的杯子。',
      st.pdForm==='BIN'?'本次按双眼 PD 平分计算；总数相同不代表非对称单眼 PD 正确。':'本次保留左右眼独立 PD，不默认平均分配。'
    ],positionParams,['SET','ADJUST','FORM','BLOCK','MOUNT','DATA']);
    add('outline','轮廓与尺寸',r.outlineMatches?'pass':'fail','目标轮廓最大采样偏差 '+num(r.outlineDeviation,3)+' mm。',[item('outline')?item('outline').detail:'未记录轮廓判定细节。','SIZ 采用已说明的径向补偿近似；不是制造或装框松紧验收。'],[parameter('SIZ',st.siz,0,'mm'),parameter('轮廓来源',s.trace&&s.trace.source),parameter('镜像近似',!!(s.trace&&s.trace.mirrorApproximate))],['TRACE','DATA','SET','ADJUST','RETOUCH']);
    var cv=r.coverage;
    add('coverage','可用材料覆盖',cv&&cv.covered?'pass':cv&&cv.boundaryUncertain?'risk':'fail',cv?'采样径向余量 '+num(cv.radialMargin,3)+' mm。':'覆盖无法计算。',[item('coverage')?item('coverage').detail:'缺少覆盖记录。','修改输入只能改变切削位置，不能让毛坯或旧镜片长出材料。'],[parameter('毛坯直径',g.blankDiameter,undefined,'mm'),parameter('本次所需直径',g.actualRequiredDiameter,undefined,'mm')],['BLOCK','MOUNT','SET','ADJUST']);
    add('material','材料与工艺选择',r.materialMatches?'pass':'risk',r.materialMatches?'面板材料与实物材料一致。':'面板 '+st.material+'，实际 '+c.lens.material+'。',[item('material')?item('material').detail:'','改材料按钮不改变镜片的既有材料和处方；崩边、温升或滑片程度不由此模型预测。'],[parameter('面板材料',st.material,c.lens.material),parameter('杯型',s.block&&s.block.cup)],['MATERIAL','SET','BLOCK'],r.materialMatches?recovery('not-needed','材料选择本身没有已确认偏差。'):recovery('unknown','本次已使用错误工艺；改回标签不能撤销潜在损伤，模型无法验证实物是否可继续使用。'));
    add('frame','框类别与定位方式',r.structureMatches&&r.layoutSuitable?'pass':'risk','框类别 '+st.frame+'；布局 '+st.layout+'。',[(item('frame') || {}).detail || '',(item('reference') || {}).detail || ''],[parameter('框类别',st.frame,c.frame.type || c.frame.structure),parameter('布局',st.layout),parameter('镜片类型',c.lens.type)],['FRAME','SET','BLOCK']);
    var directionPass=Object.prototype.hasOwnProperty.call(r,'opticalOrientationMatches')?r.opticalOrientationMatches:r.orientationMatches;
    var markPass=typeof r.markAlignmentMatches==='boolean'?r.markAlignmentMatches:Math.abs(((g.angle+180)%360+360)%360-180)<=.1;
    var blockingPass=typeof r.blockingOrientationMatches==='boolean'?r.blockingOrientationMatches:Math.abs((((s.block&&s.block.angle || 0)+180)%360+360)%360-180)<=.1;
    add('orientation','方向影响与标记遵从',directionPass===true?(markPass&&blockingPass?'pass':'risk'):directionPass===false?'fail':'risk','合计装夹转角 '+num(g.angle,1)+'°；'+(markPass?'装夹标记方向一致。':'装夹标记方向不一致。')+(blockingPass?'制块标记方向一致。':'制块标记方向不一致。'),[(item('orientation') || {}).detail || '',directionPass===true?'当前模型未因此确认光学定位方向失败；这与是否按杯体标记操作分开评价。':directionPass===false?'该镜片模型存在受方向影响的参考；磨边不改变原处方。':'方向属性未充分声明，当前不能确认是否造成光学影响，不把未知记为确定失败。','制块角与装夹角即使相互抵消，也不能证明两个步骤都遵守了标记要求。'],[parameter('制块角',s.block&&s.block.angle,undefined,'°'),parameter('装夹角',s.mountAngle,undefined,'°'),parameter('标记遵从',markPass),parameter('制块标记遵从',blockingPass),parameter('模型方向要求满足',directionPass)],['BLOCK','MOUNT'],directionPass==null?recovery('unknown','缺少充分的方向属性，不能判定光学方向错误或据此判断可修复；仍需分别检查制块和装夹标记。'):undefined);
    if(r.fixture&&r.fixture.available) add('fixture','夹具与加工范围',r.fixture.selectedFits?'approximation':'risk','所选 '+r.fixture.fixture+'，合成外廓余量 '+num(r.fixture.selectedMargin,3)+' mm。',[r.fixture.detail,'关闭半眼检查只会隐藏提示，不会改变实际夹具；本模型未验证完整的三维碰撞范围。'],[parameter('实物夹具',s.fixture),parameter('Half eye check',s.parameters&&s.parameters.halfEyeCheck)],['FIXTURE','ADJUST','START'],r.fixture.selectedFits?recovery('not-needed','合成外廓项目未发现干涉；这不验证真实夹具碰撞。'):recovery('unknown','需先释放并核对夹具、工件与定位。已加工工件是否受损以及是否可继续，不能从提示是否消失判断。'));
    var sec=r.machining;
    if(sec) add('section','截面与旧切口',sec.valid&&sec.geometryFits&&sec.geometricRequirementsMet!==false?'approximation':'fail','最小合成边厚 '+num(sec.minThickness,3)+' mm；'+(sec.residual?'已计算已有切口与剩余材料。':'本次没有已记录的先前切口。'),(sec.issues || []).map(function(x){return x.message;}).concat(['槽宽、槽深及侧壁要求来自病例；合成截面不等于真实绳槽张力、尖边适配或强度验证。']),[parameter(sec.kind==='groove'?'{{groove.PNT}}':sec.kind==='bevel'?'{{profile.PNT}}':'{{section.PNT}}',st.machining&&st.machining.pnt,undefined,'mm'),parameter('DEP',st.machining&&st.machining.depth,undefined,'mm'),parameter('WID',st.machining&&st.machining.width,undefined,'mm'),parameter('前侧 SFB',st.machining&&st.machining.sfbFront,undefined,'mm'),parameter('后侧 SFB',st.machining&&st.machining.sfbRear,undefined,'mm'),parameter('本次执行阶段',s.executedStages || [])],['SET_SECTION','ADJUST','FORM','SFB','START','RETOUCH']);
    ['cup','ex-mode','ex-cup','workpiece'].forEach(function(id){var x=item(id);if(x&&x.status!=='pass')add(id,x.label,x.status,x.detail,[],[],['BLOCK','MOUNT','MODE','START'],recovery('unknown','先核对该操作或工件条件；当前模型不能保证后续操作可以撤销已经发生的结果。'));});
    (r.pendingOperations || []).forEach(function(x){add(x.id,x.label,'pending',x.detail,[],[],['SFB','START','RETOUCH'],recovery('unknown','本项仍需指定后续工序或实物检查。追加减材须验证当前边厚和既有切口，不能仅以原工序结束判定完成。'));});
    var later=(state.runs || []).some(function(x){return x.workpieceId===run.workpieceId&&x.eye===run.eye&&x.snapshot.sequence>s.sequence;});
    var current=state.workpieces&&state.workpieces[run.eye], inProcess=state.snapshot&&state.snapshot.workpieceId===run.workpieceId&&['running','awaiting','stopped'].indexOf(state.phase)>=0;
    var currentStock=current&&current.id===run.workpieceId&&current.status==='processed'&&!later&&!inProcess;
    if(!currentStock) {
      base=recovery('unknown',later?'所选记录之后，同一工件已有后续加工；这是历史截面的复盘。请选该工件最新记录判断现在能否继续减材。':current&&current.id===run.workpieceId?'同一工件已有进行中或未完成的加工；旧记录不表示此刻剩余材料，需先处理当前工序。':'当前已不是所选记录的工件；下面解释历史结果，不把它当作当前毛坯的剩余材料。');
      dimensions.forEach(function(d){d.recovery=copy(base);});
    }
    return {available:true,runId:run.runId,eye:run.eye,workpieceId:run.workpieceId,headline:r.knownChecksPassed?'已建模几何项目通过；仍需检查操作风险及实物结果。':'加工已完成；逐项检查偏差、风险与待办工序。',process:{complete:!!r.complete,stages:copy(s.executedStages || []),operation:s.operation || 'INITIAL'},dimensions:dimensions,recovery:base,recoveryScope:'所选加工记录结束时；当前建议另受后续加工限制',appliesToCurrentStock:!!currentStock,unknown:copy(r.unknown || []),historyCoverage:{complete:log.complete,detail:log.detail},source:'加工快照与结果记录；定位为公开刚体几何，修正分类为保守教学推断。'};
  }
  // #endregion AUDIT:TEACH-03
  // #region AUDIT:TEACH-04 兩次加工比較與公開介面
  /* @audit
   * 比較兩份已完成記錄的輸入和結果；顯示差異不表示已重新執行加工。
   */
  function outputRows(r) {
    var g=r.geometry || {}, m=r.machining || {}, cv=r.coverage || {}, rows=[];
    function add(key,label,value,unit){if(finite(value))rows.push({key:key,label:label,value:value,unit:unit || 'mm'});}
    add('error.x','水平定位误差',g.positionError&&g.positionError.x);add('error.y','垂直定位误差',g.positionError&&g.positionError.y);add('error.magnitude','定位误差长度',g.positionErrorMagnitude);
    add('outlineDeviation','轮廓最大采样偏差',r.outlineDeviation);add('requiredDiameter','实际所需直径',g.actualRequiredDiameter);add('coverageMargin','采样径向余量',cv.radialMargin);
    add('minThickness','最小合成边厚',m.minThickness);add('maxThickness','最大合成边厚',m.maxThickness);add('minGrooveWall','最小槽壁',m.minGrooveWall);
    add('angle','成品方向偏差',g.angle,'°');
    var thin=m.sections&&m.sections[m.thinIndex];
    if(thin&&m.kind==='bevel'){add('bevel.frontMargin','薄处尖边距前面',thin.frontMargin);add('bevel.rearMargin','薄处尖边距后面',thin.rearMargin);}
    if(thin&&thin.groove){add('groove.depth','薄处沟深',thin.groove.depth);add('groove.width','薄处沟宽',thin.groove.width);}
    var pol=r.polishing;
    if(pol){add('polish.size','抛光尺寸偏差',pol.sizeError);add('polish.bevel','抛光尖边偏差',pol.bevelError);add('polish.axis','抛光轴差',pol.axisError,'°');add('polish.coverage','教学接触覆盖率',pol.coverage*100,'%');}
    return rows;
  }
  /* @audit
   * [比較前提] 兩次完成記錄需是可比較的病例／眼別；差異僅供復盤，不會重新產生物件材料。
   */
  function compareRuns(state, firstRunId, secondRunId) {
    var a=selectRun(state,firstRunId), b=selectRun(state,secondRunId);
    if(!a||!b||!a.result||!b.result) return {available:false,reason:'请选择两条已完成的加工记录。'};
    if(a.runId===b.runId) return {available:false,reason:'需要两次不同的加工记录。'};
    if(a.eye!==b.eye || a.snapshot.caseId!==b.snapshot.caseId) return {available:false,reason:'仅能比较同一病例、同一眼的两次加工；左右眼或不同病例不是同一个目标。'};
    var rowsA=inputRows(a.snapshot), rowsB=inputRows(b.snapshot), byKey={},firstByKey={};rowsB.forEach(function(x){byKey[x.key]=x;});rowsA.forEach(function(x){firstByKey[x.key]=x;});
    var inputs=[];Array.from(new Set(rowsA.concat(rowsB).map(function(x){return x.key;}))).forEach(function(key){var x=firstByKey[key],y=byKey[key],ref=x||y;if(JSON.stringify(x&&x.value)!==JSON.stringify(y&&y.value))inputs.push({key:key,label:ref.label,first:x?copy(x.value):null,second:y?copy(y.value):null,unit:ref.unit});});
    var oA=outputRows(a.result), oB=outputRows(b.result), outMap={},oldMap={};oB.forEach(function(x){outMap[x.key]=x;});oA.forEach(function(x){oldMap[x.key]=x;});
    var outputs=Array.from(new Set(oA.concat(oB).map(function(x){return x.key;}))).map(function(key){var x=oldMap[key],y=outMap[key],ref=x||y;return {key:key,label:ref.label,first:x?x.value:null,second:y?y.value:null,delta:x&&y?y.value-x.value:null,unit:ref.unit};});
    var same=a.workpieceId===b.workpieceId, historyChanged=JSON.stringify(a.snapshot.materialHistory || [])!==JSON.stringify(b.snapshot.materialHistory || []), changed=inputs.filter(function(x){return x.key!=='executedStages'&&x.key!=='operation';}).length;
    var attribution={kind:changed>1?'multiple-changes':historyChanged?'stock-history-changed':changed===1?'single-recorded-change':'no-recorded-input-change',detail:changed>1?'多项输入同时变化，只能比较结果差异，不能把变化单独归因于一个参数。':historyChanged?'本次可用材料含有不同的既有切口；即使只改一个参数，也不能把结果全部归因于该参数。':changed===1?'仅发现一项记录输入不同；这是两次结果对照，不替代控制其他未建模因素的因果实验。':'记录输入没有差异；检查执行工序、既有材料和模型范围，不虚构参数原因。'};
    return {available:true,first:{runId:a.runId,eye:a.eye,workpieceId:a.workpieceId},second:{runId:b.runId,eye:b.eye,workpieceId:b.workpieceId},stock:{kind:same?'same-workpiece':'new-workpiece',label:same?'同一工件，后续加工继承之前已失去的材料。':'不同工件；换新工件不等于修复了旧片。',historyChanged:historyChanged},inputs:inputs,outputs:outputs,attribution:attribution,scope:'只比较已记录的输入和模型数值；不推断真实加工质量。'};
  }
  LAB.practice={guide:guide,readiness:readiness,procedure:procedure,review:review,compareRuns:compareRuns};
  if(typeof module!=='undefined'&&module.exports)module.exports=LAB.practice;
})(typeof globalThis!=='undefined'?globalThis:this);

// #endregion AUDIT:TEACH-04
