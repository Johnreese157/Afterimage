/* @audit
 * AUDIT:MODULE-DIAGRAMS｜不影響設備的教學實驗
 * 維護來源：source/src/diagrams.js；單檔 HTML 由 build.py 產生，應在來源修改後重新構建。
 * 依賴 LAB.engine；輸出 LAB.diagrams。圖解在副本上改變條件，只產生模型與 SVG，不能回寫機器 state。
 * 導覽：搜尋 AUDIT:DIAGRAM-；各區可用 VS Code 的 region 摺疊。
 * 註解標籤：[手冊]=文件明定行為；[近似]=軟體教學約定；[契約]=資料和函式責任。
 */
/* Offline teaching diagrams. These functions never dispatch a device action.
 * All positions and sections come from the device's geometry/machining model.
 * Single and combined experiments change settings in a private copy; they preserve the case,
 * attached cup, prescription and irreversible material history. Units: mm.
 */
(function (global) {
  'use strict';
  var LAB = global.LAB = global.LAB || {}, E = LAB.engine;
  var topics = ['pd', 'height', 'blocking', 'section'];
  var copy = function (v) { return JSON.parse(JSON.stringify(v)); };
  var finite = function (v) { return typeof v === 'number' && Number.isFinite(v); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]; }); };
  var fmt = function (v) { return finite(v) ? (Math.abs(v) < .0005 ? 0 : v).toFixed(2) : '未定义'; };
  var signed = function (v) { return finite(v) ? (v > .0005 ? '+' : '') + fmt(v) : '不可比较'; };
  // #region AUDIT:DIAGRAM-01 圖解資料來源與模型
  /* @audit
   * 加工中使用凍結 snapshot；其餘讀目前輸入，並標明當前高度參考與杯位。
   */
  function subject(state) {
    // During an actual cycle the diagrams explain that cycle's frozen inputs.
    return state && ['running', 'stopped', 'awaiting'].indexOf(state.phase) >= 0 && state.snapshot ? state.snapshot : state;
  }
  function topicOf(options) { return options && topics.indexOf(options.topic) >= 0 ? options.topic : 'pd'; }
  function model(state, options) {
    options = options || {};
    var s = subject(state), g = E.geometry(s), settings = copy(s.settings), mp = null;
    if (topicOf(options) === 'section') mp = E.machiningPreview(s);
    var index = mp && mp.sections.length ? Math.max(0, Math.min(mp.sections.length - 1, Math.floor(Number(options.sectionIndex) || 0))) : 0;
    if (mp && mp.sections.length && options.sectionChoice) {
      if (options.sectionChoice === 'thin') index = mp.thinIndex;
      else if (options.sectionChoice === 'thick') index = mp.thickIndex;
      else if (/^angle:\d+$/.test(options.sectionChoice)) {
        var angle = Number(options.sectionChoice.slice(6)) % 360, nearest = Infinity;
        mp.sections.forEach(function (section, i) {
          var distance = Math.abs(((section.angle - angle + 540) % 360) - 180);
          if (distance < nearest) { nearest = distance; index = i; }
        });
      }
    }
    var section = mp && mp.sections[index] || null, pair = {}, active = E.activeCase(s);
    ['R', 'L'].forEach(function (eye) {
      try { pair[eye] = E.inputReference(active, s.settings, eye); } catch (ignore) { pair[eye] = null; }
    });
    var lower = E.lowerBoundary(g.points, g.inputReference.x, g.curve), h = s.settings.height[s.eye];
    var base = s.settings.fpdForm === 'EYEPOINT' ? lower : s.settings.heightForm === 'BT' ? g.bounds.minY : s.settings.heightForm === 'PD' ? lower : 0;
    var history = s.materialHistory || (s.workpieces && s.workpieces[s.eye] && s.workpieces[s.eye].materialHistory) || [];
    return { topic: topicOf(options), eye: s.eye, geometry: g, settings: settings, parameters: copy(s.parameters || {}),
      inputReferences: pair, height: { value: h, form: s.settings.heightForm, base: base, lowerAtPD: lower,
        bottom: g.bounds.minY, centerOffset: g.inputReference.y, eyePoint: s.settings.fpdForm === 'EYEPOINT' },
      machining: mp, section: section, sectionIndex: index, historyCount: history.length,
      frozenCycle: s !== state||!!s.diagramFrozen, units: 'mm', coordinate: '镜框几何中心为原点；+x 为佩戴者右侧，+y 向上；截面 +z 向后表面。',
      referenceName: ({ optical:'光学参考点', segment:'子片顶线中心', fitting:'渐进配镜定位点' })[g.referenceKind] || '病例定位参考点' };
  }
  // #endregion AUDIT:DIAGRAM-01
  // #region AUDIT:DIAGRAM-02 圖解控制與副本實驗
  /* @audit
   * controls 提供可調域；experiment 複製設定，與機器事件分派保持隔離。
   */
  function controls(state, topic) {
    var s = subject(state), result = [];
    function add(field, label, value, spec) {
      if (!spec || spec.unavailable) return;
      result.push(Object.assign(copy(spec), { field: field, label: label, value: value }));
    }
    if (topic === 'pd' && s.settings.fpdForm === 'EYEPOINT') {
      add('eyePoint', s.eye + ' 眼点鼻侧水平距离', s.settings.eyePoint[s.eye], E.parameterSpec(s, 'eyePoint'));
    } else if (topic === 'pd') {
      add('fpd', 'FPD 镜框中心距', s.settings.fpd, E.parameterSpec(s, 'fpd'));
      var mono = s.settings.pdForm === 'MONO', field = mono ? 'monoPD' : 'pd';
      add(field, mono ? s.eye + ' 单眼 PD' : '双眼 PD（机器等分）', mono ? s.settings.monoPD[s.eye] : s.settings.pd, E.parameterSpec(s, field));
    } else if (topic === 'height') {
      add('height', s.eye + ' 定位高度 · ' + (s.settings.fpdForm === 'EYEPOINT' ? '眼点' : s.settings.heightForm), s.settings.height[s.eye], E.parameterSpec(s, 'height'));
    } else if (topic === 'blocking') {
      add('layout', '机器布局（保持已贴杯不动）', s.settings.layout, { options: ['ACT', 'PAS', 'BF'] });
      if (s.settings.layout === 'BF') ['bfChuckSide', 'bfChuckHeight'].forEach(function (field) {
        var spec = E.parameterItems.find(function (p) { return p.key === field; });
        add(field, field === 'bfChuckSide' ? 'BF 机器水平偏移' : 'BF 机器垂直偏移', s.parameters[field], spec);
      });
    } else if (topic === 'section') {
      var groove = s.settings.frame === 'NYL' && s.settings.mode !== 'FLAT', bevel = ['MTL','CEL'].indexOf(s.settings.frame) >= 0;
      if (groove) { add('depth', 'DEP 沟槽深度', s.settings.machining.depth, LAB.machining.specs.depth); add('width', 'WID 沟槽宽度', s.settings.machining.width, LAB.machining.specs.width); }
      if (groove || bevel) add('pnt', groove ? '{{groove.PNT}}' : '{{profile.PNT}}', s.settings.machining.pnt, LAB.machining.specs.pnt);
    }
    return result;
  }
  function availability(state, topic) {
    var s = subject(state);
    if (topic === 'height') return '当前 PD 竖线未与轮廓相交，高度参考不存在。可在瞳距主题修正定位输入，再进行高度试验。';
    if (topic === 'section') return '当前是平边模式，没有可调整的尖边或沟槽参数；仍可查看截面。可在独立实验条件中选择相应框型／加工模式后再试验。';
    return '当前主题没有可用的试验参数，请检查设备的定位形式与输入。';
  }
  function metrics(m) {
    var g = m.geometry, s = m.section, mp = m.machining;
    return { inputX:g.inputReference.x, inputY:g.inputReference.y, actualX:g.actualReference.x, actualY:g.actualReference.y,
      rightX:m.inputReferences.R && m.inputReferences.R.x, leftX:m.inputReferences.L && m.inputReferences.L.x,
      cupX:g.cupCenter.x, cupY:g.cupCenter.y, expectedCupX:g.expectedCup.x, expectedCupY:g.expectedCup.y,
      physicalCupX:g.physicalCup.x, physicalCupY:g.physicalCup.y, requiredDiameter:g.actualRequiredDiameter,
      requiredDiameterUpper:g.coverage&&g.coverage.requiredDiameterUpper, margin:g.coverage&&g.coverage.conservativeRadialMargin,
      positionError:g.positionErrorMagnitude, thickness:s && s.thickness, apex:s && mp.kind !== 'flat' ? s.apex : null,
      depth:s && s.groove && mp.settings.depth, width:s && s.groove && mp.settings.width,
      frontWall:s && s.groove && s.groove.frontWall, rearWall:s && s.groove && s.groove.rearWall,
      sectionArea:s && s.profileArea, residualArea:s && (s.residualRemovedArea || 0) };
  }
  /* @audit
   * [副本隔離] 改動前先複製設定；只回傳前後模型和差值，不執行 engine.dispatch，也不移動真實杯位。
   */
  function experiment(state, change, options) {
    options = options || {}; change = change || {};
    var original = subject(state), baseline = model(state, options), s = copy(original), changes=Array.isArray(change)?change:[change];
    // Validate only the relevant control family; no need to calculate height
    // bounds and every other topic again on each keystroke.
    var families={fpd:'pd',pd:'pd',monoPD:'pd',eyePoint:'pd',height:'height',layout:'blocking',bfChuckSide:'blocking',bfChuckHeight:'blocking',depth:'section',width:'section',pnt:'section'};
    // The validated prefix is only for choosing editable controls. It is not
    // a successful result and must never be rendered/exported as the trial.
    function unavailable(reason) { return { available:false, reason:reason, baseline:baseline, variant:null, controlState:s, diff:{}, notApplied:true }; }
    for(var ci=0;ci<changes.length;ci++){
    change=changes[ci];var requestedEye=change.eye||s.eye;
    var control = controls(s, families[change.field]).find(function (c) { return c.field === change.field; });
    if (requestedEye !== s.eye) return unavailable('教学试验只改变当前眼；请先在面板选择需要观察的眼别。');
    if (!control) return unavailable('当前设置下该参数不生效，或相应高度参考不存在。');
    var value = change.value;
    if (control.options) {
      if (control.options.indexOf(value) < 0) return unavailable('该选项不在当前支持范围内。');
    } else {
      if (typeof value === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value.trim())) value = Number(value);
      if (!finite(value) || value < control.min - 1e-8 || value > control.max + 1e-8) return unavailable('数值超出当前输入范围：' + fmt(control.min) + ' 至 ' + fmt(control.max) + ' mm。');
      if (Math.abs(value / control.step - Math.round(value / control.step)) > 1e-7) return unavailable('数值必须按 ' + control.step + ' mm 步长输入；教学试验没有自动改正输入。');
    }
    if (['monoPD','height','eyePoint'].indexOf(change.field) >= 0) s.settings[change.field][s.eye] = value;
    else if (['depth','width','pnt'].indexOf(change.field) >= 0) s.settings.machining[change.field] = value;
    else if (['bfChuckSide','bfChuckHeight'].indexOf(change.field) >= 0) s.parameters[change.field] = value;
    else if(change.field==='pd') { var previousPD=s.settings.pd;s.settings.pd=value;E.syncEditedPD(s,previousPD); }
    else s.settings[change.field] = value;
    }
    // A copied running-state snapshot has no phase; a complete state retains its
    // workpiece stock. Do not reset it to a pristine blank for the experiment.
    var hypotheticalCut = changes.some(function(c){return ['depth','width','pnt'].indexOf(c.field)>=0;});
    var previewInput = hypotheticalCut && s.workpieces ? E.makeSnapshot(s) : s;
    // Compare the same physical section; "thinnest" may move after a trial.
    var comparisonOptions = Object.assign({}, options, { sectionChoice: null, sectionIndex: baseline.sectionIndex });
    var variant = model(previewInput, comparisonOptions), a = metrics(baseline), b = metrics(variant), diff = {};
    variant.hypotheticalCut = hypotheticalCut;
    Object.keys(a).forEach(function (key) { diff[key] = finite(a[key]) && finite(b[key]) ? b[key] - a[key] : null; });
    return { available:true, baseline:baseline, variant:variant, before:a, after:b, diff:diff,
      field:change.field, value:value, changes:copy(changes), candidate:s, notApplied:true, reason:'教学试验，未写入设备；工单、处方、实体杯及旧切口保持不变。' };
  }
  // Captured snapshots include the selected eye's actual cup and material history.
  // Never reuse the other eye's block when changing a sandbox observation eye.
  function capture(state,eye){
    eye=eye||state.eye;
    if(eye===state.eye&&subject(state)!==state)return Object.assign(copy(subject(state)),{diagramFrozen:true});
    var s=copy(state);s.eye=eye;
    if(s.workpieces){s.block=copy(s.workpieces[eye].block);return copy(E.makeSnapshot(s));}
    if(eye!==state.eye)throw Error('当前冻结记录只包含一眼工件，不能借用另一眼杯位。');
    return s;
  }
  function configure(state,field,value,policy){
    var s=copy(subject(state)),before=model(s,{topic:'height'}),allowed={heightForm:['BT','PD','CENTER'],pdForm:['MONO','BIN'],frame:['MTL','CEL','NYL','PNT'],mode:['AUT','GUI','EX','FLAT']};
    if(!allowed[field]||allowed[field].indexOf(value)<0)return {available:false,reason:'不支持的实验条件。'};
    if(field==='heightForm'&&s.settings.fpdForm==='EYEPOINT')return {available:false,reason:'眼点模式采用专用下缘参考，不能换成 BT／PD／CENTER。'};
    if(field==='heightForm'&&policy!=='value'){
      var y=before.geometry.inputReference.y,base=value==='BT'?before.height.bottom:value==='PD'?before.height.lowerAtPD:0;
      if(!finite(y)||!finite(base))return {available:false,reason:'该位置没有可定义的高度参考，不能换算。'};
      s.settings.height[s.eye]=Math.round((y-base)*10)/10;
      if(Math.abs(s.settings.height[s.eye]+base)>15+1e-8)return {available:false,reason:'换算量化后超出中心高度 ±15 mm 的模型范围。'};
    }
    // Use the device's display-form contract on this isolated copy, including
    // the current sum of asymmetric eyes when entering binocular PD.
    if(field==='pdForm')E.setPDForm(s,value);else s.settings[field]=value;
    var adjustedMode=false;
    if(field==='frame'&&!E.support(s.settings).allowed){
      var validMode=E.modesFor(value).find(function(mode){return E.support(Object.assign({},s.settings,{mode:mode})).allowed;});
      if(validMode){s.settings.mode=validMode;adjustedMode=true;}
    }
    if(field==='frame'||field==='mode'){
      var supported=E.support(s.settings);
      if(!supported.allowed)return {available:false,reason:supported.reason+' 实验条件未改变。'};
    }
    if(field==='heightForm'){
      var spec=E.parameterSpec(s,'height'),h=s.settings.height[s.eye];
      if(spec.unavailable||h<spec.min-1e-8||h>spec.max+1e-8)return {available:false,reason:'该参考下的读数超出当前高度输入范围，未改变实验条件。'};
    }
    var after=model(s,{topic:'height'}),shift=after.geometry.inputReference.y-before.geometry.inputReference.y;
    return {available:true,state:s,shift:shift,reason:field==='heightForm'?(policy==='value'?'保留高度数值，参考基准改变，定位点随之改变。':'等效换算采用 0.1 mm 网格，量化会产生小幅位置变化。')+' 本次 Δy = '+signed(shift)+' mm。':(adjustedMode?'该框型不支持原模式，实验模式已同步为 '+s.settings.mode+'。':'')+'实验条件已更新；已有实体杯和材料历史保持不变。'};
  }
  function coverageInfo(m){
    var g=m.geometry,c=g.coverage;
    if(!g.valid||!c)return {status:'undefined',label:'无法判定',detail:'定位或毛坯数据不足。'};
    var status=c.covered?'covered':c.boundaryUncertain?'uncertain':'insufficient';
    if(c.existingOutlineCovered===false)status='insufficient';
    return {status:status,label:({covered:'确定覆盖',uncertain:'边界不确定',insufficient:'确定不足'})[status],lower:c.requiredDiameter,upper:c.requiredDiameterUpper,margin:c.conservativeRadialMargin,error:c.approximationError,
      detail:c.materialSource==='existing-lens'?'还需满足已有镜片外形覆盖；圆毛坯直径不能单独证明可加工。':'仅判定当前二维轮廓的几何覆盖，不代表夹具、切削或装框合格。'};
  }
  function scan(state,changes,field,start,end,count,options){
    options=options||{};changes=changes||[];
    var rest=changes.filter(function(c){return c.field!==field;}),context=rest.length?experiment(state,rest,options):null;
    if(context&&!context.available)return {available:false,reason:context.reason};
    var s=context?context.candidate:state,control=controls(s,topicOf(options)).find(function(c){return c.field===field;});
    if(!control||control.options)return {available:false,reason:'请选择可连续取值的数值参数。'};
    var numeric=function(v){return finite(v)||typeof v==='string'&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v.trim());};
    if(![start,end,count].every(numeric))return {available:false,reason:'请完整填写扫描起止值和采样数；空白不是 0。'};
    start=Number(start);end=Number(end);count=Number(count);
    if(!finite(start)||!finite(end)||start>=end||start<control.min-1e-8||end>control.max+1e-8||!Number.isInteger(count)||count<2||count>41)return {available:false,reason:'扫描起止值须在输入范围内且递增，采样数为 2–41。'};
    if([start,end].some(function(v){return Math.abs(v/control.step-Math.round(v/control.step))>1e-7;}))return {available:false,reason:'扫描端点须符合 '+control.step+' mm 输入步长。'};
    var base=model(state,options),fixed=Object.assign({},options,{sectionChoice:null,sectionIndex:base.sectionIndex}),rows=[],seen=new Set();
    for(var i=0;i<count;i++){
      var v=Number((Math.round((start+(end-start)*i/(count-1))/control.step)*control.step).toFixed(8));
      if(seen.has(v))continue;seen.add(v);
      var trial=experiment(state,rest.concat([{field:field,value:v}]),fixed);
      rows.push({value:v,available:trial.available,reason:trial.reason,metrics:trial.available?metrics(trial.variant):null,coverage:trial.available?coverageInfo(trial.variant):null});
    }
    var transitions=[];rows.forEach(function(r,i){if(i&&r.coverage&&rows[i-1].coverage&&r.coverage.status!==rows[i-1].coverage.status)transitions.push([rows[i-1].value,r.value]);});
    return {available:true,field:field,label:control.label,step:control.step,rows:rows,transitions:transitions,sectionIndex:base.sectionIndex,changes:copy(rest),range:[start,end],requestedCount:count};
  }
  function record(state,changes,options,scanResult){
    var trial=changes.length?experiment(state,changes,options):null;
    if(trial&&!trial.available)return {available:false,reason:trial.reason};
    var baseline=trial?trial.baseline:model(state,options),variant=trial?trial.variant:baseline;
    return {available:true,format:'LE9000-diagram-experiment',version:1,identity:copy(LAB.identity||{}),snapshot:copy(subject(state)),changes:copy(changes),options:copy(options),before:metrics(baseline),after:metrics(variant),coverage:coverageInfo(variant),scan:scanResult&&scanResult.available?copy(scanResult):null,
      limits:['教学几何模型，不代表实物加工结果','曲线采样误差界不是测量不确定度','保留实体杯和既有切口；试验未写入设备'],sources:[]};
  }
  // 扫描图仅投影现有采样值。推荐量按参数含义选择，不以曲线是否起伏来挑结果。
  var scanMetricLabels={inputX:'输入参考点 x',inputY:'输入参考点 y',actualX:'实际参考点 x',actualY:'实际参考点 y',requiredDiameter:'所需毛坯直径下界',margin:'保守径向覆盖余量',apex:'尖边／槽中心 z',frontWall:'前槽壁',rearWall:'后槽壁'};
  function recommendedScanMetric(field){
    return ({fpd:'inputX',pd:'inputX',monoPD:'inputX',eyePoint:'inputX',height:'inputY',bfChuckSide:'actualX',bfChuckHeight:'actualY',pnt:'apex',depth:'frontWall',width:'frontWall'})[field]||'requiredDiameter';
  }
  function scanPlot(scan,key,viewportWidth){
    var values=scan.rows.filter(function(r){return r.available&&finite(r.metrics&&r.metrics[key]);}).map(function(r){return r.metrics[key];});
    if(!values.length)return null;
    var low=Math.min.apply(null,values),high=Math.max.apply(null,values),constant=low===high;
    var pad=constant?Math.max(.1,Math.abs(low)*.05):(high-low)*.1;
    var yMin=low-pad,yMax=high+pad,width=Math.max(200,Math.round(viewportWidth||600));
    var left=70,right=width-22,top=24,bottom=212,height=250,lo=scan.range[0],hi=scan.range[1];
    var x=function(v){return left+(v-lo)/(hi-lo)*(right-left);};
    var y=function(v){return bottom-(v-yMin)/(yMax-yMin)*(bottom-top);};
    var xCount=width<480?3:5;
    var xTicks=Array.from({length:xCount},function(_,i){var value=lo+(hi-lo)*i/(xCount-1);return {value:value,x:x(value)};});
    var yTicks=Array.from({length:5},function(_,i){var value=yMin+(yMax-yMin)*i/4;return {value:value,y:y(value)};});
    return {low:low,high:high,constant:constant,yMin:yMin,yMax:yMax,width:width,height:height,left:left,right:right,top:top,bottom:bottom,xTicks:xTicks,yTicks:yTicks,
      zeroY:yMin<=0&&yMax>=0?y(0):null,validCount:values.length,
      points:scan.rows.map(function(r){return r.available&&finite(r.metrics&&r.metrics[key])?{input:r.value,value:r.metrics[key],x:x(r.value),y:y(r.metrics[key])}:null;})};
  }
  function scanNumber(value,step){
    if(!step)return String(Number(value.toPrecision(8)));
    if(value===0||Math.abs(value)<Math.abs(step||0)*1e-9)return '0';
    if(Math.abs(value)>=1e6||(step&&Math.abs(step)<1e-5))return value.toExponential(3);
    var decimals=step?Math.max(3,Math.min(8,1-Math.floor(Math.log10(Math.abs(step))))):6;
    return String(Number(value.toFixed(decimals)));
  }
  function renderScan(scan,options){
    options=options||{};
    if(!scan)return '';
    if(!scan.available)return '<p>'+esc(scan.reason)+'</p>';
    var automatic=!options.metric||options.metric==='auto',key=automatic?recommendedScanMetric(scan.field):options.metric;
    var label=scanMetricLabels[key],p=label&&scanPlot(scan,key,options.viewportWidth);
    if(!p)return '<p>当前结果量在这些样本中未定义，请选择自动推荐或另一纵轴。</p>';
    var xStep=(scan.range[1]-scan.range[0])/(p.xTicks.length-1),yStep=(p.yMax-p.yMin)/4;
    var out='<p class="diagram-scan-summary">'+esc(scan.label)+'：'+scan.range[0]+' → '+scan.range[1]+' mm，实际 '+scan.rows.length+' 个不同网格点；有效结果 '+p.validCount+' 个。'+(automatic?'自动推荐':'手动选择')+'：'+esc(label)+'（mm）。';
    out+=p.constant?'所有有效样本均为 '+scanNumber(p.low)+' mm，水平线表示数值不变。':'最小值 '+scanNumber(p.low)+' mm，最大值 '+scanNumber(p.high)+' mm。';
    out+='</p>';
    if(p.constant&&['fpd','pd','monoPD','eyePoint'].indexOf(scan.field)>=0&&['inputY','actualY'].indexOf(key)>=0)out+='<p>本次改变的是水平参数；当前条件下，所选垂直结果未随之变化。可选择自动推荐，查看输入参考点 x。</p>';
    out+='<figure class="diagram-scan-figure"><div class="diagram-scan-axis-title">纵轴 · '+esc(label)+'（mm）</div><svg class="diagram-scan-chart" viewBox="0 0 '+p.width+' '+p.height+'" role="img" aria-label="'+esc(scan.label)+'与'+esc(label)+'的参数扫描图；'+(p.constant?'恒定 '+scanNumber(p.low)+' mm':'精确数值见下方表格')+'" data-metric="'+esc(key)+'" data-constant="'+p.constant+'">';
    p.yTicks.forEach(function(t){out+='<path class="diagram-scan-grid" d="M'+p.left+' '+t.y+'H'+p.right+'"/><text class="diagram-scan-tick" x="'+(p.left-9)+'" y="'+(t.y+4)+'" text-anchor="end">'+scanNumber(t.value,yStep)+'</text>';});
    p.xTicks.forEach(function(t){out+='<path class="diagram-scan-grid" d="M'+t.x+' '+p.top+'V'+p.bottom+'"/><text class="diagram-scan-tick" x="'+t.x+'" y="'+(p.bottom+23)+'" text-anchor="middle">'+scanNumber(t.value,xStep)+'</text>';});
    if(p.zeroY!==null)out+='<path class="diagram-scan-zero" d="M'+p.left+' '+p.zeroY+'H'+p.right+'"/>';
    out+='<path class="diagram-scan-axis" d="M'+p.left+' '+p.top+'V'+p.bottom+'H'+p.right+'"/>';
    var d='',open=false;
    p.points.forEach(function(point){if(!point){open=false;return;}d+=(open?'L':'M')+point.x.toFixed(3)+' '+point.y.toFixed(3)+' ';open=true;});
    out+='<path class="diagram-scan-series" d="'+d+'"/>';
    p.points.forEach(function(point){if(point)out+='<circle class="diagram-scan-point" cx="'+point.x+'" cy="'+point.y+'" r="2.5"><title>'+esc(scan.label)+' '+scanNumber(point.input)+' mm；'+esc(label)+' '+scanNumber(point.value)+' mm</title></circle>';});
    out+='</svg><figcaption class="diagram-scan-axis-title">横轴 · '+esc(scan.label)+'（mm）</figcaption></figure><p>纵轴按当前结果范围缩放；刻度表示实际数值，底边不一定为 0。'+(p.zeroY!==null?'虚线标出 0 mm。':'')+'圆点为有效采样，连线仅帮助阅读；无效或未定义样本处断开。';
    if(p.validCount<scan.rows.length)out+='本次有 '+(scan.rows.length-p.validCount)+' 个样本无有效结果。';
    out+='</p><p>相邻样本覆盖状态变化区间：'+(scan.transitions.length?scan.transitions.map(function(t){return '['+t.join(', ')+'] mm';}).join('、'):'未观察到')+'。这只是取样区间，不能当作精确临界值或连续区间认证。</p><details><summary>全部采样数据</summary><div class="table-scroll"><table><thead><tr><th>'+esc(scan.label)+'（mm）</th><th>'+esc(label)+'（mm）</th><th>覆盖</th></tr></thead><tbody>';
    out+=scan.rows.map(function(r){return '<tr><td>'+r.value+'</td><td>'+(r.available&&finite(r.metrics&&r.metrics[key])?r.metrics[key]:'未定义')+'</td><td>'+esc(r.coverage&&r.coverage.label||r.reason)+'</td></tr>';}).join('');
    return out+'</tbody></table></div></details>';
  }
  // #endregion AUDIT:DIAGRAM-02
  // #region AUDIT:DIAGRAM-03 有限座標與 SVG 基礎圖元
  /* @audit
   * 所有外部文字先跳脫，座標先檢查有限值，再輸出教學圖形。
   */
  function validPoint(p) { return p && finite(p.x) && finite(p.y); }
  function text(x,y,value,color,size) { return finite(x)&&finite(y)?'<text x="'+fmt(x)+'" y="'+fmt(y)+'" fill="'+(color || 'var(--screen-ink,#dce5eb)')+'" font-size="'+(size || 12)+'">'+esc(value)+'</text>':''; }
  function line(a,b,color,width) { return validPoint(a)&&validPoint(b)?'<path d="M '+fmt(a.x)+' '+fmt(a.y)+' L '+fmt(b.x)+' '+fmt(b.y)+'" fill="none" stroke="'+(color || 'var(--screen-line,#546d7c)')+'" stroke-width="'+(width || 1.4)+'"/>':''; }
  function dot(p,color,shape) {
    if(!validPoint(p))return '';
    return shape === 'cup' ? '<rect x="'+fmt(p.x-4)+'" y="'+fmt(p.y-4)+'" width="8" height="8" fill="none" stroke="'+color+'" stroke-width="2"/>' : line({x:p.x-5,y:p.y},{x:p.x+5,y:p.y},color,2)+line({x:p.x,y:p.y-5},{x:p.x,y:p.y+5},color,2);
  }
  function contourPath(g, map) {
    if (g.outputCurve && LAB.curves) return LAB.curves.path(g.outputCurve, map);
    if(!g.outputPoints.every(validPoint))return '';
    return g.outputPoints.map(function (p,i) { var q=map(p); return (i ? 'L ' : 'M ')+fmt(q.x)+' '+fmt(q.y); }).join(' ')+' Z';
  }
  // #endregion AUDIT:DIAGRAM-03
  // #region AUDIT:DIAGRAM-04 平面與截面對照
  /* @audit
   * 顏色及圖層比較實驗前後參數；圖解比例不等於實體加工精度。
   */
  function opticalDefs(id,step,origin) {
    return '<defs><pattern id="'+id+'-grid" x="'+fmt(origin.x)+'" y="'+fmt(origin.y)+'" width="'+fmt(step)+'" height="'+fmt(step)+'" patternUnits="userSpaceOnUse"><path d="M '+fmt(step)+' 0 H 0 V '+fmt(step)+'" fill="none" stroke="var(--screen-ink)" stroke-opacity=".07" stroke-width=".65"/></pattern><linearGradient id="'+id+'-glass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="var(--lens-glass-a,#f7d6a3)" stop-opacity=".25"/><stop offset=".5" stop-color="var(--lens-glass-b,#c48c4b)" stop-opacity=".07"/><stop offset="1" stop-color="var(--lens-glass-c,#be8b57)" stop-opacity=".19"/></linearGradient><linearGradient id="'+id+'-edge" x1="0" y1="0" x2="1" y2="1"><stop stop-color="var(--lens-edge-a,#ffe8bd)"/><stop offset=".5" stop-color="var(--lens-edge-b,#c6975b)"/><stop offset="1" stop-color="var(--lens-edge-c,#ead3af)"/></linearGradient><linearGradient id="'+id+'-shine" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="var(--lens-glass-a,#f7d6a3)" stop-opacity=".035"/><stop offset=".45" stop-color="#fff3d6" stop-opacity="0"/><stop offset="1" stop-color="var(--lens-glass-a,#f7d6a3)" stop-opacity=".01"/></linearGradient></defs>';
  }
  function planSVG(a,b,topic,layers,options) {
    var models=b?[a,b]:[a],points=[],marks=[],ink='var(--screen-ink)',trial='var(--geometry-reference)';
    (options.fixedScale?[a]:models).forEach(function(m){var g=m.geometry;points=points.concat(g.outputPoints,[g.actualReference,g.inputReference,g.target,g.cupCenter]);
      points.push({x:g.blankCenter.x-g.blankDiameter/2,y:g.blankCenter.y-g.blankDiameter/2},{x:g.blankCenter.x+g.blankDiameter/2,y:g.blankCenter.y+g.blankDiameter/2});});
    points=points.filter(validPoint);
    var bound=E.bounds(points),scale=Math.min(460/Math.max(bound.a,1),242/Math.max(bound.b,1));
    var map=function(p){return{x:300+(p.x-bound.center.x)*scale,y:158-(p.y-bound.center.y)*scale};},g=a.geometry,origin=map({x:0,y:0});
    // Font size is a screen-space reading size, not a geometric measurement.
    var font=Math.ceil(1200*600/Math.max(238,Math.min(680,options.viewportWidth||600)-2))/100,out=opticalDefs('diagram-plan',scale*5,origin);
    out+='<rect width="600" height="360" fill="url(#diagram-plan-grid)"/>';
    out+='<g class="diagram-axis">'+line({x:20,y:origin.y},{x:580,y:origin.y},'var(--screen-muted)',.55)+line({x:origin.x,y:18},{x:origin.x,y:308},'var(--screen-muted)',.55)+'</g>';
    if(topic==='height'){
      [a.height.bottom,a.height.lowerAtPD,0].filter(finite).forEach(function(y){out+='<path d="M 30 '+fmt(map({x:0,y:y}).y)+' H 570" stroke="var(--geometry-center)" stroke-width=".6" stroke-dasharray="5 5" opacity=".45"/>';});
      var hm=b||a,hx=hm.geometry.inputReference.x,hp=map(hm.geometry.inputReference),hb=map({x:hx,y:hm.height.base}),dx=hp.x+24;
      if(validPoint(hp)&&validPoint(hb))out+='<path d="M '+fmt(dx)+' '+fmt(hb.y)+' V '+fmt(hp.y)+' M '+fmt(dx-4)+' '+fmt(hb.y)+' h 8 M '+fmt(dx-4)+' '+fmt(hp.y)+' h 8" fill="none" stroke="var(--geometry-reference)" stroke-width="1.5"/>';
      out+=text(20,14+font,(hm.height.eyePoint?'眼点':hm.height.form)+' 高度 '+fmt(hm.height.value)+' mm','var(--screen-ink)',font);
    }
    function mark(p,label,color,code){if(validPoint(p))marks.push({p:map(p),value:p,label:label,color:color,code:code});}
    mark(g.frameCenter,'框几何中心','var(--geometry-center)','G');
    models.forEach(function(m,i){var q=m.geometry,c=i?trial:ink,prefix=i?'试验':'基准',suffix=b?String(i):'';
      out+='<g class="diagram-optics '+(i?'diagram-trial':'diagram-baseline')+'">';
      if(layers.blank&&validPoint(q.blankCenter)&&finite(q.blankDiameter)){
        var center=map(q.blankCenter),radius=q.blankDiameter/2*scale;
        out+='<circle cx="'+fmt(center.x)+'" cy="'+fmt(center.y)+'" r="'+fmt(radius)+'" fill="url(#diagram-plan-glass)" fill-opacity="'+(i?'.30':'1')+'" stroke="'+(i?c:'var(--geometry-blank)')+'" stroke-width="1.15"/>';
        if(!i)out+='<circle cx="'+fmt(center.x)+'" cy="'+fmt(center.y)+'" r="'+fmt(Math.max(0,radius-2))+'" fill="url(#diagram-plan-shine)" stroke="var(--geometry-target)" stroke-opacity=".18" stroke-width=".5"/>';
        mark(q.blankCenter,prefix+'毛坯中心','var(--geometry-blank)','B'+suffix);
      }
      out+='<path d="'+contourPath(q,map)+'" fill="url(#diagram-plan-glass)" fill-opacity="'+(i?'.2':'.55')+'" stroke="'+(i?c:'var(--geometry-target)')+'" stroke-width="1.25"/>';
      mark(q.inputReference,prefix+'输入参考点',c,'P'+suffix);mark(q.actualReference,prefix+'实际参考点',c,'A'+suffix);
      if(layers.cup){var cup=map(q.cupCenter);out+='<circle cx="'+fmt(cup.x)+'" cy="'+fmt(cup.y)+'" r="'+fmt(6*scale)+'" fill="none" stroke="var(--geometry-cup)" stroke-opacity=".6" stroke-width=".7"/>';mark(q.cupCenter,prefix+'杯中心'+(q.hasPhysicalBlock?'':'（尚未制块，布局假设）'),'var(--geometry-cup)','C'+suffix);out+=line(map(q.actualReference),cup,'var(--geometry-cup)',.7);}
      if(topic==='pd')out+=line(map({x:0,y:q.inputReference.y}),map(q.inputReference),c,1.15);
      if(topic==='height'&&finite(m.height.base)){out+=line(map({x:q.inputReference.x,y:m.height.base}),map(q.inputReference),c,1.15);out+=line(map({x:q.inputReference.x-3,y:m.height.base}),map({x:q.inputReference.x+3,y:m.height.base}),c,.8);}
      out+='</g>';
    });
    if(layers.target)mark(g.target,'工单目标','var(--geometry-target)','T');
    var groups=[];
    marks.forEach(function(m){var group=groups.find(function(v){return Math.hypot(v.items[0].value.x-m.value.x,v.items[0].value.y-m.value.y)<.0005;});if(!group){group={p:m.p,items:[]};groups.push(group);}group.items.push(m);});
    var occupied=topic==='height'?[{x:14,y:8,w:570,h:font*1.6}]:[],legend=[];
    groups.forEach(function(group){
      // Keep stable letter codes; the localized meanings belong in the legend.
      var code=group.items.map(function(m){return m.code;}).join('/'),color=group.items[0].color;
      var w=code.length*font*.62,h=font*1.35,chosen=null;
      // Try nearby labels first; leaders keep coincident reference points precise.
      for(var radius=font*1.9;radius<600&&!chosen;radius+=font*1.8){
        for(var k=0;k<12&&!chosen;k++){
          var theta=(-135+k*30)*Math.PI/180,x=group.p.x+Math.cos(theta)*radius-w/2,y=group.p.y+Math.sin(theta)*radius-h/2;
          var box={x:x,y:y,w:w,h:h};
          if(x<14||x+w>586||y<14||y+h>301)continue;
          if(occupied.some(function(r){return x<r.x+r.w+font*.35&&x+w+font*.35>r.x&&y<r.y+r.h+font*.25&&y+h+font*.25>r.y;}))continue;
          chosen=box;
        }
      }
      if(chosen){occupied.push(chosen);out+='<g class="diagram-callout" data-locale-verbatim>'+line(group.p,{x:chosen.x+w/2,y:chosen.y+h/2},color,.5)+text(chosen.x,chosen.y+font,code,color,font)+'</g>';}
      out+='<g class="diagram-reference">'+line({x:group.p.x-3,y:group.p.y},{x:group.p.x+3,y:group.p.y},color,1)+line({x:group.p.x,y:group.p.y-3},{x:group.p.x,y:group.p.y+3},color,1)+'</g>';
      var focused=options.focus&&group.items.some(function(m){return m.code.charAt(0)===options.focus;});
      if(focused)out+='<circle class="diagram-focus-ring" cx="'+fmt(group.p.x)+'" cy="'+fmt(group.p.y)+'" r="9" fill="none" stroke="var(--geometry-reference)" stroke-width="2"/>';
      legend.push('<li'+(focused?' class="is-focused"':'')+'><strong><span data-locale-verbatim>'+esc(code)+'</span> · '+(group.items.length>1?'位置重合':'参考点')+'</strong> '+group.items.map(function(m){return '<button type="button" class="diagram-point-button" data-action="diagram-point" data-point="'+esc(m.code.charAt(0))+'">'+esc(m.label)+'</button>';}).join(' / ')+' ('+fmt(group.items[0].value.x)+', '+fmt(group.items[0].value.y)+') mm</li>');
    });
    var rulerX=550-scale*10;
    out+='<g class="diagram-ruler" data-locale-verbatim><path d="M '+fmt(rulerX)+' 322 h '+fmt(scale*10)+' m 0 -3 v 6 m '+fmt(-scale*10)+' 0 v -6" fill="none" stroke="var(--screen-muted)" stroke-width=".8"/>'+text(550-font*3.1,344,'10 mm','var(--screen-muted)',font)+'</g>';
    return '<div class="diagram-screen"><svg class="diagram-svg" data-scale="'+scale+'" viewBox="0 0 600 360" role="img" aria-label="'+esc(a.eye+' 眼定位对照；字母对应下方坐标说明')+'">'+out+'</svg></div><p class="diagram-legend">实线：基准 · 虚线：试验 · 网格 5 mm。图中字母对应下方参考点说明；后缀 0 表示基准，1 表示试验。+x 向佩戴者右侧，+y 向上。'+(options.fixedScale?'比例锁定在基准；超出视窗的部分会裁切，可关闭固定比例查看全貌。':'')+'</p><ul class="diagram-points">'+legend.join('')+'</ul>';
  }
  function sectionSVG(a,b,options) {
    var sections = [a.section,b&&b.section].filter(Boolean);
    if(!sections.length)return '<p>当前工件没有有效表面或截面数据，无法绘制 DEP／WID／PNT 图解。</p>';
    var vertices=[];sections.forEach(function(s){vertices=vertices.concat(s.requestedProfile||s.profile);(s.profilePieces||[]).forEach(function(p){vertices=vertices.concat(p);});});
    var zs=vertices.map(function(p){return p.z;}),xs=vertices.map(function(p){return p.x;}),minZ=Math.min.apply(null,zs),maxZ=Math.max.apply(null,zs),maxX=Math.max.apply(null,xs),scale=Math.min(200/Math.max(maxZ-minZ,1),360/Math.max(maxX,1)),out='';
    var map=function(p){return{x:110+p.x*scale,y:55+(p.z-minZ)*scale};};
    out+=opticalDefs('diagram-section',scale,{x:110,y:55-minZ*scale})+'<rect width="560" height="320" fill="url(#diagram-section-grid)"/>'; 
    [a,b].filter(Boolean).forEach(function(m,i){
      if(!m.section)return;var s=m.section,color=i?'var(--geometry-reference)':'var(--screen-ink)',pieces=s.profilePieces||[s.profile];out+='<g class="diagram-optics '+(i?'diagram-trial':'diagram-baseline')+'">';
      pieces.forEach(function(piece){if(!piece.length)return;out+='<path d="'+piece.map(function(p,j){var q=map(p);return(j?'L ':'M ')+fmt(q.x)+' '+fmt(q.y);}).join(' ')+' Z" fill="url(#diagram-section-glass)" stroke="'+(i?color:'url(#diagram-section-edge)')+'" stroke-width="1.25"/>';});
      if(m.machining.kind!=='flat'){out+=line(map({x:0,z:s.apex}),map({x:maxX,z:s.apex}),color);}
      if(s.groove&&m.machining.kind==='groove'){
        var dep=m.machining.settings.depth,wid=m.machining.settings.width;
        out+=line(map({x:0,z:s.apex}),map({x:dep,z:s.apex}),color,4);
        out+=line(map({x:dep,z:s.apex-wid/2}),map({x:dep,z:s.apex+wid/2}),color,3);
      }
      out+='</g>';
    });
    return '<p class="diagram-legend">上方：前表面 · 下方：后表面（+z） · 向右：材料内部。</p><div class="diagram-screen"><svg class="diagram-svg" viewBox="0 0 560 320" role="img" aria-label="沟槽深度宽度与前后位置截面">'+out+'</svg></div><p class="diagram-legend">实线：基准剩余材料 · 虚线：试验后剩余材料。旧切口不会恢复。</p>';
  }

  // #endregion AUDIT:DIAGRAM-04
  // #region AUDIT:DIAGRAM-05 量化差異說明與公開介面
  /* @audit
   * render 匯集圖形、數值與限制，仍不修改設備控制器。
   */
  var rowsByTopic = {
    pd:[['rightX','R 输入水平坐标'],['leftX','L 输入水平坐标'],['actualX','当前眼实际参考点 x'],['requiredDiameter','模型估算的所需毛坯直径']],
    height:[['inputY','输入参考点 y'],['actualY','实际参考点 y'],['requiredDiameter','模型估算的所需毛坯直径'],['margin','保守径向覆盖余量']],
    blocking:[['expectedCupX','设备预期：参考点→杯 x'],['expectedCupY','设备预期：参考点→杯 y'],['physicalCupX','实体杯：参考点→杯 x'],['physicalCupY','实体杯：参考点→杯 y'],['actualX','实际参考点 x'],['actualY','实际参考点 y']],
    section:[['thickness','截面原始边厚'],['apex','尖边／槽中心 z'],['depth','DEP 槽深'],['width','WID 槽宽'],['frontWall','前槽壁'],['rearWall','后槽壁'],['sectionArea','剩余截面积（mm²）'],['residualArea','旧切口额外缺失面积（mm²）']]
  };
  function outcome(a,b,trial) {
    var message='尚未试验。选择参数并修改数值，下方显示基准、试验和变化。单变量模式切换参数从基准重新开始；组合模式保留各项改动。';
    if(trial&&!trial.available)message='本次输入无效，当前显示基准；没有把无效数值用于计算。';
    else if(b){
      var differences=trial.diff,changed=Object.keys(differences).some(function(k){return finite(differences[k])&&fmt(trial.before[k])!==fmt(trial.after[k]);});
      if(!changed)message='本次试验的显示指标与基准相同（两位小数精度下）。';
      else if(a.topic==='pd')message='水平定位：R 输入变化 '+signed(differences.rightX)+' mm，L 输入变化 '+signed(differences.leftX)+' mm；当前眼实际参考点变化 '+signed(differences.actualX)+' mm。';
      else if(a.topic==='height')message='输入高度使参考点 y 变化 '+signed(differences.inputY)+' mm；实际参考点 y 变化 '+signed(differences.actualY)+' mm。正值向上，负值向下。';
      else if(a.topic==='blocking')message='机器预期杯偏移变化 ('+signed(differences.expectedCupX)+', '+signed(differences.expectedCupY)+') mm；实际参考点变化 ('+signed(differences.actualX)+', '+signed(differences.actualY)+') mm。已贴实体杯相对镜片的位置保持不变。';
      else message='同一截面比较：尖边／槽中心变化 '+signed(differences.apex)+' mm，剩余截面积变化 '+signed(differences.sectionArea)+' mm²。+z 向后表面；旧切口不会因改小参数而恢复。';
      if(trial.changes&&trial.changes.length>1)message='组合试验共 '+trial.changes.length+' 项改动；以下差值是联合结果，不能归因于单个参数。'+message;
      if(finite(differences.requiredDiameter)&&a.topic!=='section')message+=' 模型所需毛坯直径变化 '+signed(differences.requiredDiameter)+' mm。';
      if(!a.geometry.hasPhysicalBlock)message+=' 尚未制块：杯位和实际定位是布局假设。';
      message+=' 以上仅为沙盘结果，设备输入和工件没有改变。';
    }
    return '<p class="diagram-outcome" role="status" aria-live="polite">'+esc(message)+'</p>';
  }
  function render(state, options) {
    options=options||{};var topic=topicOf(options),trial=options.experiment?experiment(state,options.experiment,options):null;
    var a=trial?trial.baseline:model(state,options),b=trial&&trial.available?trial.variant:null,am=metrics(a),bm=b?metrics(b):null;
    var layers=Object.assign({target:true,blank:true,cup:true},options.layers||{}),out='<div class="teaching-diagram"><p><strong>'+(b?'教学试验，未写入设备':'同源几何图解')+'</strong> · '+a.eye+' 眼 · '+esc(a.referenceName)+' · 单位 mm</p>';
    if(trial&&!trial.available)out+='<p role="status">'+esc(trial.reason)+'</p>';
    if(!a.geometry.valid||(b&&!b.geometry.valid))out+='<p role="status">定位几何未定义：当前 PD 竖线可能不与轮廓相交，或其他输入无效。只绘制可定义的轮廓及参考，不猜测缺失位置。</p>';
    out+=outcome(a,b,trial);
    if(topic==='section'&&a.section)out+='<p class="diagram-section-note">截面 '+(a.sectionIndex+1)+' · 实际采样角 '+fmt(a.section.angle)+'° · 基准最薄 '+fmt(a.machining.sections[a.machining.thinIndex].angle)+'° / 最厚 '+fmt(a.machining.sections[a.machining.thickIndex].angle)+'°。前后比较锁定同一截面；角度从 +x 轴向 +y 增加，选择角度时使用最近采样截面。</p>';
    out+=topic==='section'?sectionSVG(a,b,options):planSVG(a,b,topic,layers,options);
    out+='<table><thead><tr><th>量</th><th>当前</th>'+(b?'<th>试验</th><th>变化</th>':'')+'</tr></thead><tbody>';
    rowsByTopic[topic].forEach(function(row){var key=row[0];if(!finite(am[key])&&(!bm||!finite(bm[key])))return;out+='<tr><td>'+row[1]+'</td><td>'+fmt(am[key])+'</td>'+(b?'<td>'+fmt(bm[key])+'</td><td>'+signed(trial.diff[key])+'</td>':'')+'</tr>';});
    out+='</tbody></table>';
    if(topic==='height'){
      var current=b||a,y=current.geometry.inputReference.y;
      out+='<div class="diagram-evidence"><strong>同一定位点的三种读数 · y = '+fmt(y)+' mm</strong><table><thead><tr><th>参考</th><th>基准 y</th><th>等效高度</th></tr></thead><tbody>';
      [['BT 全轮廓最低点',current.height.bottom],['PD 竖线处下缘',current.height.lowerAtPD],['CENTER 几何中心',0]].forEach(function(row){out+='<tr><td>'+row[0]+'</td><td>'+fmt(row[1])+'</td><td>'+fmt(finite(row[1])?y-row[1]:null)+'</td></tr>';});
      out+='</tbody></table><p>高度 = 定位点 y − 基准 y。三行描述同一位置；仅切换表示方式不应被解释成主动移动定位点。输入网格量化造成的位置差另行显示。'+(current.height.eyePoint?'当前眼点读数使用专用下缘求解，表格仅作坐标对照。':'')+'</p></div>';
    }
    out+='<div class="diagram-evidence"><strong>二维覆盖判定与数值边界</strong>';
    [a,b].filter(Boolean).forEach(function(m,i){var c=coverageInfo(m);out+='<p data-coverage="'+c.status+'"><b>'+(i?'试验':'基准')+'：'+c.label+'</b> · '+esc(c.detail)+'</p>';if(finite(c.lower)&&finite(c.upper))out+='<p>所需圆毛坯直径区间 ['+c.lower.toFixed(4)+', '+c.upper.toFixed(4)+'] mm；保守径向余量 '+signed(c.margin)+' mm。曲线采样径向误差界 '+Number(c.error).toPrecision(3)+' mm。</p>';});
    out+='<p>上面的区间仅包含曲线离散计算误差，不包含测量误差、杯位误差或真实加工公差；没有实测依据时不生成虚构的 ± 精度。</p></div>';
    var explanation='';
    if(topic==='pd')explanation=a.settings.fpdForm==='EYEPOINT'?'当前使用眼点定位：试验值是从鼻侧边缘到眼点的水平距离，不是 FPD／PD；输入网格为教学约定。':'R：x = 单眼 PD − 右框中心坐标；L：x = −单眼 PD − 左框中心坐标。左右单眼 PD 分别保存；双眼 PD 模式按机器设置等分。';
    if(topic==='height')explanation=a.height.eyePoint?'当前为眼点正下方高度；机器通过轮廓求定位点，不能直接当作中心高度。':'y = 高度输入 + 参考基准。当前 '+a.height.form+' 基准 y = '+fmt(a.height.base)+'；BT 从全轮廓最低点算，PD 从当前 PD 竖线下边缘算，CENTER 从几何中心算。';
    if(topic==='blocking')explanation='ACT 预期杯与定位参考点重合；PAS 预期杯在框几何中心；BF 采用机内 UP／OUT 偏移。已贴实体杯保持固定，切换机内布局可能改变最终定位。'+(a.geometry.hasPhysicalBlock?'实线连接实际参考点与已贴杯。':'当前尚未制块，实体杯显示为布局假设，不是已贴杯的测量值。');
    if(topic==='section')explanation='DEP 控制向材料内切入的槽深；WID 控制沿厚度方向的槽宽；PNT 平移尖边／槽中心。处方与原始表面不变。截面为局部几何近似，不预测强度、砂轮加工或装框质量。'+(a.historyCount?'当前工件已有 '+a.historyCount+' 次切口记录；叠加新设定仍保留已经失去的材料。':'')+(b&&b.hypotheticalCut?'粉色是假设按新参数再切一次后的剩余材料，不代表设备当前允许启动该工序。':'');
    out+='<p>'+esc(explanation)+'</p>';
    if(a.frozenCycle)out+='<p>正在解释本次加工的冻结输入；教学试验不会改变正在执行的工序。</p>';
    var issues=[];[a,b].filter(Boolean).forEach(function(m,i){if(!m.geometry.valid)issues.push((i?'试验':'当前')+'：定位参考或几何输入无效。');if(m.geometry.coverage&&!m.geometry.coverage.covered)issues.push((i?'试验':'当前')+'：'+coverageInfo(m).label+'。');if(m.machining)m.machining.issues.forEach(function(issue){if(issue.kind!=='information')issues.push((i?'试验':'当前')+'：'+issue.message);});});
    if(issues.length)out+='<details open><summary>当前限制与风险（'+issues.length+'）</summary><ul>'+issues.map(function(s){return'<li>'+esc(s)+'</li>';}).join('')+'</ul></details>';
    out+='<p class="diagram-model-note">数值为教学模型计算结果；显示两位小数不代表测量精度或加工公差。所需毛坯直径基于当前轮廓、定位与毛坯中心关系，不能代替实物测量。</p>';
    out+='<details><summary>坐标与适用范围</summary><p>'+esc(a.coordinate)+'</p><p>图解读取同一设备计算模型，连续曲线沿用原轮廓。截面、双光制块和旧切口采用声明的几何近似。试验不会触发描形、制块、装夹或加工。</p></details></div>';
    return out;
  }
  LAB.diagrams={model:model,controls:controls,availability:availability,experiment:experiment,render:render,topics:topics.slice(),capture:capture,configure:configure,coverageInfo:coverageInfo,metrics:metrics,scan:scan,record:record,recommendedScanMetric:recommendedScanMetric,scanMetricLabels:Object.freeze(scanMetricLabels),scanPlot:scanPlot,renderScan:renderScan};
  if(typeof module!=='undefined'&&module.exports)module.exports=LAB.diagrams;
})(typeof globalThis!=='undefined'?globalThis:this);

// #endregion AUDIT:DIAGRAM-05
