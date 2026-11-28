/* @audit
 * AUDIT:MODULE-DIAGRAMS｜不影響設備的教學實驗
 * 維護來源：source/src/diagrams.js；單檔 HTML 由 build.py 產生，應在來源修改後重新構建。
 * 依賴 LAB.engine；輸出 LAB.diagrams。圖解在副本上改變條件，只產生模型與 SVG，不能回寫機器 state。
 * 導覽：搜尋 AUDIT:DIAGRAM-；各區可用 VS Code 的 region 摺疊。
 * 註解標籤：[手冊]=文件明定行為；[近似]=軟體教學約定；[契約]=資料和函式責任。
 */
/* Offline teaching diagrams. These functions never dispatch a device action.
 * All positions and sections come from the device's geometry/machining model.
 * An experiment changes one setting in a private copy; it preserves the case,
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
    var section = mp && mp.sections[index] || null, pair = {}, active = E.activeCase(s);
    ['R', 'L'].forEach(function (eye) {
      try { pair[eye] = E.inputReference(active, s.settings, eye); } catch (ignore) { pair[eye] = null; }
    });
    var lower = E.lowerBoundary(g.points, g.inputReference.x, g.curve), h = s.settings.height[s.eye];
    var base = s.settings.heightForm === 'BT' ? g.bounds.minY : s.settings.heightForm === 'PD' ? lower : 0;
    var history = s.materialHistory || (s.workpieces && s.workpieces[s.eye] && s.workpieces[s.eye].materialHistory) || [];
    return { topic: topicOf(options), eye: s.eye, geometry: g, settings: settings, parameters: copy(s.parameters || {}),
      inputReferences: pair, height: { value: h, form: s.settings.heightForm, base: base, lowerAtPD: lower,
        bottom: g.bounds.minY, centerOffset: g.inputReference.y, eyePoint: s.settings.fpdForm === 'EYEPOINT' },
      machining: mp, section: section, sectionIndex: index, historyCount: history.length,
      frozenCycle: s !== state, units: 'mm', coordinate: '镜框几何中心为原点；+x 为佩戴者右侧，+y 向上；截面 +z 向后表面。',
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
      result.push(Object.assign({ field: field, label: label, value: value }, copy(spec)));
    }
    if (topic === 'pd' && s.settings.fpdForm !== 'EYEPOINT') {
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
      if (groove || bevel) add('pnt', 'PNT 尖边／沟槽前后位置', s.settings.machining.pnt, LAB.machining.specs.pnt);
    }
    return result;
  }
  function metrics(m) {
    var g = m.geometry, s = m.section, mp = m.machining;
    return { inputX:g.inputReference.x, inputY:g.inputReference.y, actualX:g.actualReference.x, actualY:g.actualReference.y,
      rightX:m.inputReferences.R && m.inputReferences.R.x, leftX:m.inputReferences.L && m.inputReferences.L.x,
      cupX:g.cupCenter.x, cupY:g.cupCenter.y, expectedCupX:g.expectedCup.x, expectedCupY:g.expectedCup.y,
      physicalCupX:g.physicalCup.x, physicalCupY:g.physicalCup.y, requiredDiameter:g.actualRequiredDiameter,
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
    var original = subject(state), baseline = model(state, options), s = copy(original), requestedEye = change.eye || s.eye;
    var all = topics.reduce(function (out, topic) { return out.concat(controls(s, topic)); }, []);
    var control = all.find(function (c) { return c.field === change.field; });
    function unavailable(reason) { return { available:false, reason:reason, baseline:baseline, variant:null, diff:{}, notApplied:true }; }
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
    if (['monoPD','height'].indexOf(change.field) >= 0) s.settings[change.field][s.eye] = value;
    else if (['depth','width','pnt'].indexOf(change.field) >= 0) s.settings.machining[change.field] = value;
    else if (['bfChuckSide','bfChuckHeight'].indexOf(change.field) >= 0) s.parameters[change.field] = value;
    else s.settings[change.field] = value;
    // A copied running-state snapshot has no phase; a complete state retains its
    // workpiece stock. Do not reset it to a pristine blank for the experiment.
    var hypotheticalCut = ['depth','width','pnt'].indexOf(change.field) >= 0;
    var previewInput = hypotheticalCut && s.workpieces ? E.makeSnapshot(s) : s;
    var variant = model(previewInput, options), a = metrics(baseline), b = metrics(variant), diff = {};
    variant.hypotheticalCut = hypotheticalCut;
    Object.keys(a).forEach(function (key) { diff[key] = finite(a[key]) && finite(b[key]) ? b[key] - a[key] : null; });
    return { available:true, baseline:baseline, variant:variant, before:a, after:b, diff:diff,
      field:change.field, value:value, notApplied:true, reason:'教学试验，未写入设备；工单、处方、实体杯及旧切口保持不变。' };
  }
  // #endregion AUDIT:DIAGRAM-02
  // #region AUDIT:DIAGRAM-03 有限座標與 SVG 基礎圖元
  /* @audit
   * 所有外部文字先跳脫，座標先檢查有限值，再輸出教學圖形。
   */
  function validPoint(p) { return p && finite(p.x) && finite(p.y); }
  function text(x,y,value,color,size) { return finite(x)&&finite(y)?'<text x="'+fmt(x)+'" y="'+fmt(y)+'" fill="'+(color || '#dce5eb')+'" font-size="'+(size || 12)+'">'+esc(value)+'</text>':''; }
  function line(a,b,color,width) { return validPoint(a)&&validPoint(b)?'<path d="M '+fmt(a.x)+' '+fmt(a.y)+' L '+fmt(b.x)+' '+fmt(b.y)+'" fill="none" stroke="'+(color || '#546d7c')+'" stroke-width="'+(width || 1.4)+'"/>':''; }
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
  function planSVG(a,b,topic,layers) {
    var models = b ? [a,b] : [a], points = [];
    models.forEach(function (m) {
      var g=m.geometry;points=points.concat(g.outputPoints,[g.actualReference,g.inputReference,g.target,g.cupCenter]);
      if(layers.blank)points.push({x:g.blankCenter.x-g.blankDiameter/2,y:g.blankCenter.y-g.blankDiameter/2},{x:g.blankCenter.x+g.blankDiameter/2,y:g.blankCenter.y+g.blankDiameter/2});
    });
    points=points.filter(function(p){return finite(p.x)&&finite(p.y);});
    var bound=E.bounds(points), scale=Math.min(440/Math.max(bound.a,1),230/Math.max(bound.b,1));
    var map=function(p){return{x:280+(p.x-bound.center.x)*scale,y:150-(p.y-bound.center.y)*scale};}, g=a.geometry, origin=map({x:0,y:0}), out='';
    out+=line(map({x:bound.minX,y:0}),map({x:bound.maxX,y:0}))+line(map({x:0,y:bound.minY}),map({x:0,y:bound.maxY}));
    out+=text(13,20,a.eye+' 眼 · '+a.referenceName,'#a7bdc9');
    models.forEach(function(m,i){
      var q=m.geometry,c=i?'#ed84bb':'#66dbc7';
      if(layers.blank&&validPoint(q.blankCenter)&&finite(q.blankDiameter))out+='<circle cx="'+fmt(map(q.blankCenter).x)+'" cy="'+fmt(map(q.blankCenter).y)+'" r="'+fmt(q.blankDiameter/2*scale)+'" fill="none" stroke="'+c+'" stroke-opacity=".3" stroke-width="1.2"/>';
      out+='<path d="'+contourPath(q,map)+'" fill="'+c+'" fill-opacity=".04" stroke="'+c+'" stroke-width="2"/>';
      out+=dot(map(q.inputReference),c)+dot(map(q.actualReference),'#f6cf78','cup');
      if(layers.cup){out+=dot(map(q.cupCenter),c,'cup');out+=line(map(q.actualReference),map(q.cupCenter),c);}
      if(topic==='pd')out+=line(map({x:0,y:q.inputReference.y}),map(q.inputReference),c,3);
      if(topic==='height'&&finite(m.height.base)){out+=line(map({x:q.inputReference.x,y:m.height.base}),map(q.inputReference),c,3);out+=line(map({x:q.inputReference.x-3,y:m.height.base}),map({x:q.inputReference.x+3,y:m.height.base}),c,2);}
    });
    if(layers.target)out+=dot(map(g.target),'#f6cf78');
    out+=text(origin.x+5,origin.y+15,'O','#a7bdc9',10);
    out+=text(13,291,'青：当前输入　粉：试验　金色叉：工单目标　金色方框：实际参考点','#a7bdc9',11);
    return '<svg viewBox="0 0 560 310" role="img" font-family="Segoe UI, Microsoft YaHei, sans-serif" aria-label="'+esc(topic==='height'?'定位高度及参考基准':topic==='blocking'?'固定实体杯和机器布局':'水平偏心与镜框轮廓')+'" style="width:100%;height:auto;max-height:350px;background:#101d28;border:1px solid #365060"><rect width="560" height="310" fill="#101d28"/>'+out+'</svg>';
  }
  function sectionSVG(a,b) {
    var sections = [a.section,b&&b.section].filter(Boolean);
    if(!sections.length)return '<p>当前工件没有有效表面或截面数据，无法绘制 DEP／WID／PNT 图解。</p>';
    var vertices=[];sections.forEach(function(s){vertices=vertices.concat(s.requestedProfile||s.profile);(s.profilePieces||[]).forEach(function(p){vertices=vertices.concat(p);});});
    var zs=vertices.map(function(p){return p.z;}),xs=vertices.map(function(p){return p.x;}),minZ=Math.min.apply(null,zs),maxZ=Math.max.apply(null,zs),maxX=Math.max.apply(null,xs),scale=Math.min(200/Math.max(maxZ-minZ,1),360/Math.max(maxX,1)),out='';
    var map=function(p){return{x:110+p.x*scale,y:55+(p.z-minZ)*scale};};
    [a,b].filter(Boolean).forEach(function(m,i){
      if(!m.section)return;var s=m.section,color=i?'#ed84bb':'#66dbc7',pieces=s.profilePieces||[s.profile];
      pieces.forEach(function(piece){if(!piece.length)return;out+='<path d="'+piece.map(function(p,j){var q=map(p);return(j?'L ':'M ')+fmt(q.x)+' '+fmt(q.y);}).join(' ')+' Z" fill="'+color+'" fill-opacity=".12" stroke="'+color+'" stroke-width="2"/>';});
      if(m.machining.kind!=='flat'){out+=line(map({x:0,z:s.apex}),map({x:maxX,z:s.apex}),color);out+=text(12,map({x:0,z:s.apex}).y-4,'PNT '+fmt(m.machining.settings.pnt),color,11);}
      if(s.groove&&m.machining.kind==='groove'){
        var dep=m.machining.settings.depth,wid=m.machining.settings.width;
        out+=line(map({x:0,z:s.apex}),map({x:dep,z:s.apex}),color,4);
        out+=line(map({x:dep,z:s.apex-wid/2}),map({x:dep,z:s.apex+wid/2}),color,3);
      }
    });
    out+=text(13,20,a.eye+' 眼 · 截面 '+(a.sectionIndex+1)+' · DEP 向材料内，WID 沿厚度','#a7bdc9');
    out+=text(110,39,'前表面','#a7bdc9');out+=text(110,276,'后表面（+z）　→ 向材料内','#a7bdc9');
    out+=text(13,300,'青：当前可保留材料　粉：试验后可保留材料；旧切口不恢复','#a7bdc9',11);
    return '<svg viewBox="0 0 560 320" role="img" font-family="Segoe UI, Microsoft YaHei, sans-serif" aria-label="沟槽深度宽度与前后位置截面" style="width:100%;height:auto;max-height:350px;background:#101d28;border:1px solid #365060"><rect width="560" height="320" fill="#101d28"/>'+out+'</svg>';
  }
  // #endregion AUDIT:DIAGRAM-04
  // #region AUDIT:DIAGRAM-05 量化差異說明與公開介面
  /* @audit
   * render 匯集圖形、數值與限制，仍不修改設備控制器。
   */
  var rowsByTopic = {
    pd:[['rightX','R 输入水平坐标'],['leftX','L 输入水平坐标'],['actualX','当前眼实际参考点 x'],['requiredDiameter','实际所需毛坯直径']],
    height:[['inputY','输入参考点 y'],['actualY','实际参考点 y'],['requiredDiameter','实际所需毛坯直径']],
    blocking:[['expectedCupX','设备预期：参考点→杯 x'],['expectedCupY','设备预期：参考点→杯 y'],['physicalCupX','实体杯：参考点→杯 x'],['physicalCupY','实体杯：参考点→杯 y'],['actualX','实际参考点 x'],['actualY','实际参考点 y']],
    section:[['thickness','截面原始边厚'],['apex','尖边／槽中心 z'],['depth','DEP 槽深'],['width','WID 槽宽'],['frontWall','前槽壁'],['rearWall','后槽壁'],['sectionArea','剩余截面积（mm²）'],['residualArea','旧切口额外缺失面积（mm²）']]
  };
  function render(state, options) {
    options=options||{};var topic=topicOf(options),trial=options.experiment?experiment(state,options.experiment,options):null;
    var a=trial?trial.baseline:model(state,options),b=trial&&trial.available?trial.variant:null,am=metrics(a),bm=b?metrics(b):null;
    var layers=Object.assign({target:true,blank:true,cup:true},options.layers||{}),out='<div class="teaching-diagram"><p><strong>'+(b?'教学试验，未写入设备':'同源几何图解')+'</strong> · '+a.eye+' 眼 · 单位 mm</p>';
    if(trial&&!trial.available)out+='<p role="status">'+esc(trial.reason)+'</p>';
    if(!a.geometry.valid||(b&&!b.geometry.valid))out+='<p role="status">定位几何未定义：当前 PD 竖线可能不与轮廓相交，或其他输入无效。只绘制可定义的轮廓及参考，不猜测缺失位置。</p>';
    out+=topic==='section'?sectionSVG(a,b):planSVG(a,b,topic,layers);
    out+='<table><thead><tr><th>量</th><th>当前</th>'+(b?'<th>试验</th><th>变化</th>':'')+'</tr></thead><tbody>';
    rowsByTopic[topic].forEach(function(row){var key=row[0];if(!finite(am[key])&&(!bm||!finite(bm[key])))return;out+='<tr><td>'+row[1]+'</td><td>'+fmt(am[key])+'</td>'+(b?'<td>'+fmt(bm[key])+'</td><td>'+signed(trial.diff[key])+'</td>':'')+'</tr>';});
    out+='</tbody></table>';
    var explanation='';
    if(topic==='pd')explanation=a.settings.fpdForm==='EYEPOINT'?'当前使用眼点定位，FPD／PD 试验不生效。请在面板正常切换定位形式后观察。':'R：x = 单眼 PD − 右框中心坐标；L：x = −单眼 PD − 左框中心坐标。左右单眼 PD 分别保存；双眼 PD 模式按机器设置等分。';
    if(topic==='height')explanation=a.height.eyePoint?'当前为眼点正下方高度；机器通过轮廓求定位点，不能直接当作中心高度。':'y = 高度输入 + 参考基准。当前 '+a.height.form+' 基准 y = '+fmt(a.height.base)+'；BT 从全轮廓最低点算，PD 从当前 PD 竖线下边缘算，CENTER 从几何中心算。';
    if(topic==='blocking')explanation='ACT 预期杯与定位参考点重合；PAS 预期杯在框几何中心；BF 采用机内 UP／OUT 偏移。已贴实体杯保持固定，切换机内布局可能改变最终定位。'+(a.geometry.hasPhysicalBlock?'实线连接实际参考点与已贴杯。':'当前尚未制块，实体杯显示为布局假设，不是已贴杯的测量值。');
    if(topic==='section')explanation='DEP 控制向材料内切入的槽深；WID 控制沿厚度方向的槽宽；PNT 平移尖边／槽中心。处方与原始表面不变。截面为局部几何近似，不预测强度、砂轮加工或装框质量。'+(a.historyCount?'当前工件已有 '+a.historyCount+' 次切口记录；叠加新设定仍保留已经失去的材料。':'')+(b&&b.hypotheticalCut?'粉色是假设按新参数再切一次后的剩余材料，不代表设备当前允许启动该工序。':'');
    out+='<p>'+esc(explanation)+'</p>';
    if(a.frozenCycle)out+='<p>正在解释本次加工的冻结输入；教学试验不会改变正在执行的工序。</p>';
    var issues=[];[a,b].filter(Boolean).forEach(function(m,i){if(!m.geometry.valid)issues.push((i?'试验':'当前')+'：定位参考或几何输入无效。');if(m.geometry.coverage&&!m.geometry.coverage.covered)issues.push((i?'试验':'当前')+'：毛坯无法确定覆盖目标轮廓。');if(m.machining)m.machining.issues.forEach(function(issue){if(issue.kind!=='information')issues.push((i?'试验':'当前')+'：'+issue.message);});});
    if(issues.length)out+='<details><summary>当前限制与风险（'+issues.length+'）</summary><ul>'+issues.map(function(s){return'<li>'+esc(s)+'</li>';}).join('')+'</ul></details>';
    out+='<details><summary>坐标、来源与适用范围</summary><p>'+esc(a.coordinate)+'</p><p>输入定义依据 LE-9000SX 40341-P902K §3-9、3-12、4-12～20；图解读取同一设备计算模型。连续曲线使用原轮廓；截面、BF 物理制块和旧切口沿用包内工程近似，不声称原厂固件算法。试验不触发描形、制块、装夹或加工。</p></details></div>';
    return out;
  }
  LAB.diagrams={model:model,controls:controls,experiment:experiment,render:render,topics:topics.slice()};
  if(typeof module!=='undefined'&&module.exports)module.exports=LAB.diagrams;
})(typeof globalThis!=='undefined'?globalThis:this);

// #endregion AUDIT:DIAGRAM-05
