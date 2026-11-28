/* @audit
 * AUDIT:MODULE-WORKORDERS｜自訂工單的輸入邊界
 * 維護來源：source/src/workorders.js；單檔 HTML 由 build.py 產生，應在來源修改後重新構建。
 * 依賴 LAB.data；輸出 LAB.workorders。工單描述獨立實體與需求，不是機器狀態備份；外部 JSON 一律先校驗。
 * 導覽：搜尋 AUDIT:JOB-；各區可用 VS Code 的 region 摺疊。
 * 註解標籤：[手冊]=文件明定行為；[近似]=軟體教學約定；[契約]=資料和函式責任。
 */
/* Bounded offline teaching workorders. Inputs are independent physical/job data,
 * never machine settings. Limits below are import/model bounds, not FE-100 specs.
 * User polygons remain exact convex polygons; existing sample curves are copied intact.
 */
/** @typedef {Object} WorkOrder Validated independent blueprint; mm, degrees and declared units.
 * Public importJSON validates byte/depth/node bounds, plain objects and field whitelist.
 * create returns a separate case. Never mutate user input or treat imported text as markup.
 * Invalid input throws WorkorderError; callers keep their previous exercise intact.
 */
(function (global) {
  'use strict';
  var LAB = global.LAB = global.LAB || {};
  // #region AUDIT:JOB-01 格式版本、容量與錯誤
  /* @audit
   * 先限制檔案大小、深度及節點數，再進行領域校驗，避免無界輸入。
   */
  var FORMAT = 'LE9000-LAB-WORKORDER', VERSION = 1;
  var LIMITS = Object.freeze({ maxBytes: 98304, maxPointsPerEye: 256, maxDepth: 12, maxNodes: 12000, maxTitleLength: 80 });
  var EYES = ['R', 'L'], EPS = 1e-8;
  function WorkorderError(code, path, message) { this.name = 'WorkorderError'; this.code = code; this.path = path; this.message = path + '：' + message; if (Error.captureStackTrace) Error.captureStackTrace(this, WorkorderError); }
  WorkorderError.prototype = Object.create(Error.prototype); WorkorderError.prototype.constructor = WorkorderError;
  function fail(code, path, message) { throw new WorkorderError(code, path, message); }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function freeze(value) { if (value && typeof value === 'object') { Object.keys(value).forEach(function (key) { freeze(value[key]); }); Object.freeze(value); } return value; }
  function own(value, key) { return Object.prototype.hasOwnProperty.call(value, key); }
  function bytes(text) { return typeof TextEncoder === 'function' ? new TextEncoder().encode(text).length : unescape(encodeURIComponent(text)).length; }
  // #endregion AUDIT:JOB-01
  // #region AUDIT:JOB-02 物件與數值結構檢查
  /* @audit
   * 拒絕危險鍵、非普通物件、無效數字與未允許欄位；不得直接合併未校驗 JSON。
   */
  /* @audit
   * [外部輸入] 對解析後的完整物件樹先限制深度、節點、字串與危險屬性名，再讀領域欄位。
   */
  function inspect(value) {
    var count = 0, ancestors = [];
    function visit(item, path, depth) {
      if (++count > LIMITS.maxNodes || depth > LIMITS.maxDepth) fail('LIMIT', path, '工单结构超过离线导入上限。');
      if (item === null || typeof item === 'boolean') return;
      if (typeof item === 'number') { if (!Number.isFinite(item)) fail('INVALID_NUMBER', path, '必须是有限数字。'); return; }
      if (typeof item === 'string') { if (item.length > 4096) fail('LIMIT', path, '文字过长。'); return; }
      if (!item || typeof item !== 'object') fail('INVALID_TYPE', path, '只接受 JSON 数据。');
      if (ancestors.indexOf(item) >= 0) fail('INVALID_TYPE', path, '不接受循环结构。');
      var proto = Object.getPrototypeOf(item);
      if ((Array.isArray(item) && proto !== Array.prototype) || (!Array.isArray(item) && proto !== Object.prototype && proto !== null)) fail('INVALID_TYPE', path, '只接受普通对象。');
      ancestors.push(item);
      Object.getOwnPropertyNames(item).forEach(function (key) {
        if (Array.isArray(item) && key === 'length') return;
        if (key === '__proto__' || key === 'prototype' || key === 'constructor') fail('UNSAFE_KEY', path + '.' + key, '不允许此字段。');
        var descriptor = Object.getOwnPropertyDescriptor(item, key);
        if (!descriptor || !own(descriptor, 'value') || !descriptor.enumerable) fail('INVALID_TYPE', path + '.' + key, '字段必须是普通 JSON 值。');
        if (Array.isArray(item) && !/^(0|[1-9][0-9]*)$/.test(key)) fail('UNKNOWN_FIELD', path + '.' + key, '数组不能包含额外字段。');
        visit(descriptor.value, path + '.' + key, depth + 1);
      });
      if (Object.getOwnPropertySymbols(item).length) fail('INVALID_TYPE', path, '不接受符号字段。');
      if (Array.isArray(item)) for (var i = 0; i < item.length; i++) if (!own(item, i)) fail('INVALID_TYPE', path, '数组不能包含空项。');
      ancestors.pop();
    }
    visit(value, 'workorder', 0);
    if (bytes(JSON.stringify(value)) > LIMITS.maxBytes) fail('LIMIT', 'workorder', '工单超过 96 KiB 导入上限。');
  }
  function object(value, required, optional, path) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) fail('INVALID_TYPE', path, '必须是对象。');
    Object.keys(value).forEach(function (key) { if (required.indexOf(key) < 0 && optional.indexOf(key) < 0) fail('UNKNOWN_FIELD', path + '.' + key, '未支持的字段。'); });
    required.forEach(function (key) { if (!own(value, key)) fail('MISSING_FIELD', path + '.' + key, '缺少必填字段。'); });
    return value;
  }
  function number(value, min, max, path) { if (typeof value !== 'number' || !Number.isFinite(value)) fail('INVALID_NUMBER', path, '必须是有限数字。'); if (value < min || value > max) fail('OUT_OF_RANGE', path, '本教学数据允许范围为 ' + min + '～' + max + '；这不是设备输入范围。'); return Object.is(value, -0) ? 0 : value; }
  function choice(value, values, path) { if (values.indexOf(value) < 0) fail('INVALID_VALUE', path, '允许值：' + values.join('、') + '。'); return value; }
  function pair(value, read, path) { object(value, EYES, [], path); return { R: read(value.R, path + '.R', 'R'), L: read(value.L, path + '.L', 'L') }; }
  function point(value, path) { object(value, ['x', 'y'], [], path); return { x: number(value.x, -100, 100, path + '.x'), y: number(value.y, -100, 100, path + '.y') }; }
  function bounds(points) { var xs = points.map(function (p) { return p.x; }), ys = points.map(function (p) { return p.y; }); return { minX: Math.min.apply(null, xs), maxX: Math.max.apply(null, xs), minY: Math.min.apply(null, ys), maxY: Math.max.apply(null, ys) }; }
  function cross(a, b, c) { return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); }
  function on(a, b, p) { return Math.abs(cross(a, b, p)) <= EPS && p.x >= Math.min(a.x, b.x) - EPS && p.x <= Math.max(a.x, b.x) + EPS && p.y >= Math.min(a.y, b.y) - EPS && p.y <= Math.max(a.y, b.y) + EPS; }
  function intersects(a, b, c, d) { var abC = cross(a, b, c), abD = cross(a, b, d), cdA = cross(c, d, a), cdB = cross(c, d, b); return (((abC > EPS && abD < -EPS) || (abC < -EPS && abD > EPS)) && ((cdA > EPS && cdB < -EPS) || (cdA < -EPS && cdB > EPS))) || on(a, b, c) || on(a, b, d) || on(c, d, a) || on(c, d, b); }
  // #endregion AUDIT:JOB-02
  // #region AUDIT:JOB-03 輪廓、鏡框和裝配幾何
  /* @audit
   * 自訂輪廓按原折線計算；檢查閉合形狀、邊相交與目前支持的凸輪廓域。
   */
  function polygon(value, path) {
    if (!Array.isArray(value) || value.length < 3 || value.length > LIMITS.maxPointsPerEye) fail('CONTOUR_SIZE', path, '每眼须有 3～256 个点；闭合首点不要重复。');
    var ps = value.map(function (p, i) { return point(p, path + '.' + i); }), area2 = 0, b = bounds(ps);
    for (var i = 0; i < ps.length; i++) {
      var a = ps[i], next = ps[(i + 1) % ps.length];
      if (Math.hypot(a.x - next.x, a.y - next.y) < 1e-5) fail('INVALID_CONTOUR', path, '相邻点重合或线段过短。');
      area2 += a.x * next.y - next.x * a.y;
      for (var j = i + 1; j < ps.length; j++) {
        if (j === i + 1 || (i === 0 && j === ps.length - 1)) continue;
        if (intersects(a, next, ps[j], ps[(j + 1) % ps.length])) fail('SELF_INTERSECTION', path, '轮廓自交或非相邻边接触。');
      }
      var prev = ps[(i - 1 + ps.length) % ps.length];
      if (Math.abs(cross(prev, a, next)) < EPS && ((prev.x - a.x) * (next.x - a.x) + (prev.y - a.y) * (next.y - a.y)) > 0) fail('INVALID_CONTOUR', path, '相邻边回折重叠。');
    }
    // The present PD-height, radial compensation and stock models are verified
    // for convex imported contours. Do not smooth, hull or otherwise silently
    // replace a user's concavity with a different frame.
    var turnSign = 0;
    for (var k = 0; k < ps.length; k++) {
      var turn = cross(ps[k], ps[(k + 1) % ps.length], ps[(k + 2) % ps.length]);
      if (Math.abs(turn) <= EPS) continue;
      var sign = Math.sign(turn);
      if (turnSign && sign !== turnSign) fail('UNSUPPORTED_CONTOUR', path, '本版自定义轮廓只支持凸多边形；凹轮廓的多交点高度和切口模型尚未覆盖，不会自动改形。');
      turnSign = sign;
    }
    if (Math.abs(area2) < 40 || b.maxX - b.minX < 10 || b.maxY - b.minY < 5 || b.maxX - b.minX > 150 || b.maxY - b.minY > 100) fail('INVALID_CONTOUR', path, '轮廓面积或 A/B 尺寸超出本教学导入域。');
    if (Math.abs(b.maxX + b.minX) > 0.002 || Math.abs(b.maxY + b.minY) > 0.002) fail('CONTOUR_ORIGIN', path, '须以 boxing 包围框中心为 (0,0)；不会自动平移输入。');
    return ps;
  }
  function frameSpec(value) {
    if (value && own(value, 'id')) {
      object(value, ['id'], ['dbl', 'assembly','tracing'], 'frame');
      if (!LAB.data || !LAB.data.frames.some(function (frame) { return frame.id === value.id; })) fail('UNKNOWN_FRAME', 'frame.id', '不存在此本地样本。');
      var selected = { id: value.id }; if (own(value, 'dbl')) selected.dbl = number(value.dbl, 0, 40, 'frame.dbl');if(own(value,'tracing'))selected.tracing=tracingSpec(value.tracing); if (own(value, 'assembly')) selected.assembly = assemblySpec(value.assembly, LAB.data.frames.find(function (f) { return f.id === value.id; }).type); return selected;
    }
    object(value, ['type', 'dbl', 'contours'], ['assembly','tracing','curve3D'], 'frame');
    var custom = { type: choice(value.type, ['MTL', 'CEL', 'NYL', 'PNT'], 'frame.type'), dbl: number(value.dbl, 0, 40, 'frame.dbl'), contours: pair(value.contours, polygon, 'frame.contours') };
    if (own(value, 'assembly')) custom.assembly = assemblySpec(value.assembly, custom.type);
    if(own(value,'tracing'))custom.tracing=tracingSpec(value.tracing);
    if(own(value,'curve3D'))custom.curve3D=pair(value.curve3D,function(v,p,eye){
      object(v,['points'],[],p);if(!Array.isArray(v.points)||v.points.length!==custom.contours[eye].length)fail('CONTOUR_SIZE',p,'三维框线须与二维轮廓逐点对应。');
      return {points:v.points.map(function(q,i){object(q,['x','y','z'],[],p+'.'+i);const a=custom.contours[eye][i];if(q.x!==a.x||q.y!==a.y)fail('CONTOUR_MISMATCH',p,'三维框线 XY 须与二维轮廓一致，不会自动改形。');return {x:a.x,y:a.y,z:number(q.z,-50,50,p+'.z')};})};
    },'frame.curve3D');return custom;
  }
  function tracingSpec(v){object(v,['mount','rigidity'],['revision','source'],'frame.tracing');const out={mount:choice(v.mount,['standard','goggle'],'frame.tracing.mount'),rigidity:choice(v.rigidity,['normal','flexible'],'frame.tracing.rigidity')};if(own(v,'revision'))out.revision=number(v.revision,1,100000,'frame.tracing.revision');if(own(v,'source')){if(typeof v.source!=='string'||v.source.length>240)fail('INVALID_VALUE','frame.tracing.source','来源说明须为 240 字以内文本。');out.source=v.source;}return out;}
  function assemblySpec(value, type) {
    if (value === null) return null;
    var p = 'frame.assembly';
    if (value && value.kind === 'bevel-slot') {
      object(value, ['kind', 'slotDepth', 'slotHalfWidth', 'axialCenter', 'tolerance'], [], p);
      if (type !== 'MTL' && type !== 'CEL') fail('ASSEMBLY_COMBINATION', p, '三角框槽仅支持全框尖边工单。');
      return { kind: 'bevel-slot', slotDepth: number(value.slotDepth, 0.01, 5, p + '.slotDepth'), slotHalfWidth: number(value.slotHalfWidth, 0.01, 5, p + '.slotHalfWidth'), axialCenter: number(value.axialCenter, -30, 50, p + '.axialCenter'), tolerance: number(value.tolerance, 0, 2, p + '.tolerance') };
    }
    object(value, ['kind', 'diameter', 'minimumEngagement', 'tolerance'], [], p);
    if (value.kind !== 'cord' || type !== 'NYL') fail('ASSEMBLY_COMBINATION', p, '圆绳截面仅支持 NYL 工单。');
    var diameter = number(value.diameter, 0.01, 3, p + '.diameter');
    return { kind: 'cord', diameter: diameter, minimumEngagement: number(value.minimumEngagement, 0, diameter, p + '.minimumEngagement'), tolerance: number(value.tolerance, 0, 2, p + '.tolerance') };
  }
  // #endregion AUDIT:JOB-03
  // #region AUDIT:JOB-04 鏡片表面與邊型需求
  /* @audit
   * 半徑、厚度、處方與邊型分別驗證；工單輸入域不等於面板可輸入範圍。
   */
  function radius(value, path) { if (value === null) return null; var r = number(value, -10000, 10000, path); if (Math.abs(r) < 1) fail('OUT_OF_RANGE', path, '曲率半径绝对值须至少 1 mm；平面使用 null。'); return r; }
  function sag(r, distance) { return r === null ? 0 : Math.sign(r) * (Math.abs(r) - Math.sqrt(r * r - distance * distance)); }
  function lensSpec(value) {
    object(value, ['type', 'material', 'prescription', 'blankDiameter', 'blankCenterOffset', 'surface'], ['segmentWidth', 'densityGcm3'], 'lens');
    var result = { type: choice(value.type, ['SV', 'BF', 'PAL'], 'lens.type'), material: choice(value.material, ['PLA', 'HPL', 'PC', 'GLS', 'ACR', 'TRX'], 'lens.material') };
    result.prescription = pair(value.prescription, function (v, p) {
      object(v, ['sphere', 'cylinder', 'axis', 'add'], [], p);
      var rx = { sphere: number(v.sphere, -25, 25, p + '.sphere'), cylinder: number(v.cylinder, -10, 10, p + '.cylinder'), axis: number(v.axis, 0, 180, p + '.axis'), add: number(v.add, 0, 6, p + '.add') };
      if (result.type === 'SV' && rx.add !== 0) fail('OPTICAL_REFERENCE', p + '.add', '单光工单 ADD 须为 0。');
      if (result.type !== 'SV' && rx.add <= 0) fail('OPTICAL_REFERENCE', p + '.add', '双光／渐进工单须明确已有的正 ADD。');
      return rx;
    }, 'lens.prescription');
    result.blankDiameter = pair(value.blankDiameter, function (v, p) { return number(v, 30, 100, p); }, 'lens.blankDiameter');
    result.blankCenterOffset = pair(value.blankCenterOffset, function (v, p) { var xy = point(v, p); if (Math.abs(xy.x) > 20 || Math.abs(xy.y) > 20) fail('OUT_OF_RANGE', p, '毛坯中心相对镜片参考点的每轴偏移限 ±20 mm。'); return xy; }, 'lens.blankCenterOffset');
    result.surface = value.surface === null ? null : pair(value.surface, function (v, p, eye) {
      if (v === null) return null;
      object(v, ['frontRadius', 'backRadius', 'centerThickness'], [], p);
      var surface = { frontRadius: radius(v.frontRadius, p + '.frontRadius'), backRadius: radius(v.backRadius, p + '.backRadius'), centerThickness: number(v.centerThickness, 0.1, 30, p + '.centerThickness') };
      var extent = result.blankDiameter[eye] / 2 + Math.hypot(result.blankCenterOffset[eye].x, result.blankCenterOffset[eye].y);
      ['frontRadius', 'backRadius'].forEach(function (k) { if (surface[k] !== null && Math.abs(surface[k]) <= extent + EPS) fail('SURFACE_DOMAIN', p + '.' + k, '球面定义域无法覆盖整个实际毛坯；这组输入物理上无效。'); });
      if (surface.centerThickness + sag(surface.backRadius, extent) - sag(surface.frontRadius, extent) <= EPS) fail('SURFACE_THICKNESS', p, '前后面在毛坯范围内相交；不能建立正厚度工件。');
      return surface;
    }, 'lens.surface');
    if (result.type === 'BF') result.segmentWidth = number(own(value, 'segmentWidth') ? value.segmentWidth : 28, 10, 60, 'lens.segmentWidth');
    else if (own(value, 'segmentWidth')) fail('OPTICAL_REFERENCE', 'lens.segmentWidth', '子片宽度只属于 BF 工单。');
    result.densityGcm3 = value.densityGcm3 == null ? null : number(value.densityGcm3, 0.5, 6, 'lens.densityGcm3');
    return result;
  }
  function edgeSpec(value, type) {
    var kind = type === 'NYL' ? 'groove' : type === 'PNT' ? 'flat' : 'bevel';
    object(value, [kind], [], 'edgeProfile');
    if (kind === 'flat') { if (value.flat !== true) fail('INVALID_VALUE', 'edgeProfile.flat', '平边目标须为 true。'); return { flat: true }; }
    var fields = kind === 'groove' ? ['width', 'depth', 'minFrontWall', 'minRearWall'] : ['depth', 'halfWidth'];
    object(value[kind], fields, [], 'edgeProfile.' + kind);
    var out = {}; fields.forEach(function (key) { out[key] = number(value[kind][key], key.indexOf('min') === 0 ? 0 : 0.01, 3, 'edgeProfile.' + kind + '.' + key); });
    var result = {}; result[kind] = out; return result;
  }
  // #endregion AUDIT:JOB-04
  // #region AUDIT:JOB-05 校驗與標準化入口
  /* @audit
   * 回傳凍結的合法工單；呼叫者不可把非法輸入悄悄裁成另一張需求單。
   */
  /* @audit
   * [契約] 輸入未知 JSON 物件；成功回傳標準化且凍結的工單，失敗丟出含欄位路徑的 WorkorderError。
   */
  function validate(spec) {
    inspect(spec);
    object(spec, ['format', 'schemaVersion', 'title', 'frame', 'lens', 'placement'], ['edgeProfile'], 'workorder');
    if (spec.format !== FORMAT || spec.schemaVersion !== VERSION) fail('UNSUPPORTED_VERSION', 'workorder', '不是支持的 FE-100 工单格式／版本。');
    if (typeof spec.title !== 'string' || !spec.title.trim() || spec.title.trim().length > LIMITS.maxTitleLength || /[\u0000-\u001f\u007f]/.test(spec.title)) fail('INVALID_TITLE', 'title', '请输入 1～80 字的普通标题。');
    var frame = frameSpec(spec.frame), lens = lensSpec(spec.lens);
    object(spec.placement, ['monoPD', 'height', 'heightReference'], [], 'placement');
    var form = choice(spec.placement.heightReference, ['center', 'bottom', 'PD'], 'placement.heightReference');
    var placement = { monoPD: pair(spec.placement.monoPD, function (v, p) { return number(v, 15, 50, p); }, 'placement.monoPD'), height: pair(spec.placement.height, function (v, p) { return number(v, form === 'center' ? -30 : 0, form === 'center' ? 30 : 70, p); }, 'placement.height'), heightReference: form };
    var normalized = { format: FORMAT, schemaVersion: VERSION, title: spec.title.trim(), frame: frame, lens: lens, placement: placement };
    if (own(spec, 'edgeProfile')) { var type = frame.type || LAB.data.frames.find(function (f) { return f.id === frame.id; }).type; normalized.edgeProfile = edgeSpec(spec.edgeProfile, type); }
    return freeze(normalized);
  }
  // #endregion AUDIT:JOB-05
  // #region AUDIT:JOB-06 穩定識別與病例生成
  /* @audit
   * canonical/hash 用於本地穩定 ID，不是簽名或身份驗證；create 由合法工單建立新病例。
   */
  function canonical(value) { if (value === null || typeof value !== 'object') return JSON.stringify(value); if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']'; return '{' + Object.keys(value).sort().map(function (k) { return JSON.stringify(k) + ':' + canonical(value[k]); }).join(',') + '}'; }
  function hash(text) { var a = 2166136261, b = 2246822507; for (var i = 0; i < text.length; i++) { a = Math.imul(a ^ text.charCodeAt(i), 16777619); b = Math.imul(b ^ text.charCodeAt(i), 3266489909); } return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0'); }
  /* @audit
   * [資料分離] 工單 placement 轉成病例 truth；機器仍由 engine.initial 建立初始設定，不把答案直接填入操作員面板。
   */
  function create(input) {
    var spec = validate(input), id = 'custom-' + hash(canonical(spec));
    var frame = spec.frame.id ? clone(LAB.data.frames.find(function (f) { return f.id === spec.frame.id; })) : { id: id + '-frame', name: '自定义左右眼轮廓', type: spec.frame.type, material: '用户声明的教学镜框', dbl: spec.frame.dbl, contours: clone(spec.frame.contours), tracingMethod: ['MTL', 'CEL'].indexOf(spec.frame.type) >= 0 ? 'frame' : 'dummy', edgeRequirement: spec.frame.type === 'NYL' ? 'groove' : spec.frame.type === 'PNT' ? 'flat' : 'bevel' };
    if (own(spec.frame, 'dbl')) frame.dbl = spec.frame.dbl;
    if (own(spec.frame, 'assembly')) frame.assembly = clone(spec.frame.assembly);
    if(own(spec.frame,'tracing'))frame.tracing=clone(spec.frame.tracing);
    if(own(spec.frame,'curve3D'))frame.curve3D=clone(spec.frame.curve3D);
    var defaultProfile = frame.edgeRequirement === 'groove' ? { groove: { width: 0.6, depth: 0.3, minFrontWall: 0.2, minRearWall: 0.2 } } : frame.edgeRequirement === 'bevel' ? { bevel: { depth: 0.8, halfWidth: 0.6 } } : { flat: true };
    frame.edgeProfile = Object.assign(clone(spec.edgeProfile || frame.edgeProfile || defaultProfile), { synthetic: true });
    var lens = { id: id + '-lens', type: spec.lens.type, material: spec.lens.material, blankDiameter: clone(spec.lens.blankDiameter), blankShape: 'circle', prescription: clone(spec.lens.prescription), densityGcm3: spec.lens.densityGcm3, fictional: true, surface: spec.lens.surface ? clone(spec.lens.surface) : null, note: '用户声明的教学工件。处方与表面几何分别输入；磨边不生成处方，表面不是该处方的光学设计。', surfaceEvidence: { kind: 'user-supplied-teaching', units: 'mm', zPositive: 'rearward', origin: 'physical lens reference', description: '独立输入的球面壳；未提供时不计算截面。', sourceIds: ['engineering', 'fictional'] } };
    if (lens.surface) EYES.forEach(function (eye) { if (lens.surface[eye]) lens.surface[eye].center = { x: 0, y: 0 }; });
    if (lens.type === 'BF') { lens.segmentWidth = spec.lens.segmentWidth; lens.segmentDesign = '用户声明的平顶双光教学工件'; }
    if (lens.type === 'PAL') { lens.fittingMark = '远用眼点'; lens.corridor = null; }
    var kind = lens.type === 'BF' ? 'segment' : lens.type === 'PAL' ? 'fitting' : 'optical';
    return freeze({ id: id, title: spec.title, description: '自定义教学工单：独立的真实要求与实体工件输入。面板输入和错误操作不会改写工单；未认证为实测、处方设计或装配质量。', frame: frame, lens: lens, truth: { monoPD: clone(spec.placement.monoPD), height: clone(spec.placement.height), heightReference: spec.placement.heightReference, referenceKind: kind, blankCenterOffset: clone(spec.lens.blankCenterOffset) }, initialSettings: { heightForm: { center: 'CENTER', bottom: 'BT', PD: 'PD' }[spec.placement.heightReference] }, initialFixture: 'STANDARD', difficulty: '自定义', fictional: true, custom: true, customWorkorderSpec: spec, learningGoals: ['以独立工单设定设备', '核对左右眼与物理参考', '区分公开模型与真实加工'], teachingTopicIds: ['workflow', lens.type === 'BF' ? 'bifocal' : lens.type === 'PAL' ? 'progressive' : 'pd', 'height', 'coverage', 'results'], evidence: spec.frame.id ? '继承所选虚构样本的连续曲线；其余数据由用户声明。' : '用户输入的凸闭合折线按原值计算和显示，未进行显示专用平滑；凹轮廓导入尚未支持，无真实描形设备精度声明。', sourceIds: ['fictional', 'engineering', 'layout'], limits: ['未验证输入工单是否对应真实镜片与镜框', '不从合成表面反推处方或真实光学性能', '数据范围为离线教学导入域，不是机器参数范围'] });
  }
  // #endregion AUDIT:JOB-06
  // #region AUDIT:JOB-07 範本、匯入匯出與公開介面
  /* @audit
   * importJSON／exportJSON 都走 validate；匯出草稿不能直接恢復加工會話。
   */
  function defaults() { return { format: FORMAT, schemaVersion: VERSION, title: '我的教学工单', frame: { id: 'metal-oval' }, lens: { type: 'SV', material: 'PLA', prescription: { R: { sphere: -2, cylinder: -0.75, axis: 180, add: 0 }, L: { sphere: -1.75, cylinder: -0.5, axis: 175, add: 0 } }, blankDiameter: { R: 70, L: 70 }, blankCenterOffset: { R: { x: 0, y: 0 }, L: { x: 0, y: 0 } }, surface: { R: { frontRadius: 120, backRadius: 110, centerThickness: 3 }, L: { frontRadius: 120, backRadius: 110, centerThickness: 3 } }, densityGcm3: null }, placement: { monoPD: { R: 31, L: 31 }, height: { R: 20, L: 20 }, heightReference: 'bottom' } }; }
  function exportJSON(spec) { return JSON.stringify(validate(spec), null, 2); }
  function importJSON(text) { if (typeof text !== 'string') fail('INVALID_TYPE', 'workorder', '请输入 JSON 文字。'); if (bytes(text) > LIMITS.maxBytes) fail('LIMIT', 'workorder', '工单超过 96 KiB 导入上限。'); var value; try { value = JSON.parse(text); } catch (_) { fail('INVALID_JSON', 'workorder', 'JSON 语法错误。'); } return validate(value); }
  LAB.workorders = { format: FORMAT, schemaVersion: VERSION, limits: LIMITS, defaults: defaults, validate: validate, create: create, exportJSON: exportJSON, importJSON: importJSON, WorkorderError: WorkorderError };
  if (typeof module !== 'undefined' && module.exports) module.exports = LAB.workorders;
})(typeof globalThis !== 'undefined' ? globalThis : window);

// #endregion AUDIT:JOB-07
