/* @audit
 * AUDIT:MODULE-MACHINING｜截面加工與不可逆材料歷史
 * 維護來源：source/src/machining.js；單檔 HTML 由 build.py 產生，應在來源修改後重新構建。
 * 依賴輸入的輪廓、球面和加工設定；輸出 LAB.machining。座標 x/y 為鏡片平面，z 向後表面；不是 IRIS PRECISION 固件。
 * 導覽：搜尋 AUDIT:CUT-；各區可用 VS Code 的 region 摺疊。
 * 註解標籤：[手冊]=文件明定行為；[近似]=軟體教學約定；[契約]=資料和函式責任。
 */
/* Independent section geometry for AFTERIMAGE.
 * NOT a reconstruction of IRIS PRECISION firmware or a predictor of real assembly quality.
 * All dimensions are mm. x/y are physical lens coordinates, z increases rearward.
 * Supplied signed spherical radii and centre thickness are synthetic measured-shape
 * inputs, independent of prescription and of operator settings. null radius = plane.
 * The perimeter section uses local parallel front/rear planes. The groove-root
 * clearance additionally checks the exact spherical surfaces one groove depth
 * along the local inward contour-normal bisector (not toward the optical centre).
 * This is a local section approximation; no rotary wheel envelope is modeled.
 * The bevel tool and 45-degree SFB cuts are explicit teaching approximations.
 * Manual 40341-P902K: 3-12; 4-25..35; 4-41..49; 8-31..32.
 */
(function (global) {
  'use strict';
  var LAB = global.LAB = global.LAB || {};
  var EPS = 1e-8;
  var finite = function (x) { return typeof x === 'number' && Number.isFinite(x); };
  var copy = function (x) { return JSON.parse(JSON.stringify(x)); };
  // #region AUDIT:CUT-01 參數域與預設值
  /* @audit
   * evidence 區分手冊範圍與教學計算域；新增上下限必須寫明依據。
   */
  var specs = {
    pnt: { min: -15, max: 15, step: 0.1, evidence: 'manual 3-12' },
    depth: { min: 0, max: 0.8, step: 0.1, evidence: 'manual 3-12' },
    width: { min: 0.6, max: 1.2, step: 0.1, evidence: 'manual 3-12' },
    // Numerical curve/TILT limits below are the simulator domain, not machine limits.
    curve: { min: 0, max: 20, step: 0.1, evidence: 'engineering domain; actual curve additionally constrained by edge' },
    ratio: { min: 0.1, max: 0.9, step: 0.1, evidence: 'engineering domain' },
    tilt: { min: -15, max: 15, step: 0.1, evidence: 'step manual 3-12; range engineering domain' },
    sfbFront: { min: 0, max: 1, step: 0.1, evidence: 'engineering domain; default manual 8-31' },
    sfbRear: { min: 0, max: 1, step: 0.1, evidence: 'engineering domain; default manual 8-31' }
  };
  function defaults() {
    return { curveMode: 'AUTO', curve: 5, ratio: 0.5, pnt: 0, tilt: 0,
      tiltBaseAngle: 270, depth: 0.3, width: 0.6, sfbMode: 'R',
      sfbFront: 0.2, sfbRear: 0.3, bevelDepth: 0.8, bevelHalfWidth: 0.6 };
  }
  // #endregion AUDIT:CUT-01
  // #region AUDIT:CUT-02 球面與局部截面原語
  /* @audit
   * 求球面弧高、前後表面及多邊形切割；半徑定義域不足時回傳無效，不能硬截成合法表面。
   */
  /* @audit
   * [純計算] 輸入帶正負號的半徑與徑向距離；null 表示平面，越出球面定義域時回傳 NaN。
   */
  function sag(radius, r) {
    if (radius === null) return 0;
    if (!finite(radius) || radius === 0 || !finite(r) || r < 0 || r >= Math.abs(radius)) return NaN;
    // r²/(|R|+sqrt(R²-r²)) avoids cancellation near the optical axis.
    return Math.sign(radius) * r * r / (Math.abs(radius) + Math.sqrt(radius * radius - r * r));
  }
  function surfaceAt(surface, p) {
    if (!surface || !p || !finite(p.x) || !finite(p.y)) return null;
    var center = surface.center || { x: 0, y: 0 };
    if (!finite(center.x) || !finite(center.y) || !finite(surface.centerThickness) || surface.centerThickness <= 0) return null;
    var radius = Math.hypot(p.x - center.x, p.y - center.y);
    var front = sag(surface.frontRadius, radius), back = surface.centerThickness + sag(surface.backRadius, radius);
    if (surface.segment) {
      if (!finite(surface.segment.boundaryY) || !finite(surface.segment.frontStep)) return null;
      if (p.y <= surface.segment.boundaryY) front += surface.segment.frontStep;
    }
    return finite(front) && finite(back) ? { front: front, back: back, thickness: back - front, radius: radius } : null;
  }
  function getSurface(lens, eye) {
    return lens && lens.surface ? (lens.surface[eye] || lens.surface) : null;
  }
  function polygonArea(poly) {
    return Math.abs(poly.reduce(function (n, p, i) {
      var q = poly[(i + 1) % poly.length]; return n + p.x * q.z - q.x * p.z;
    }, 0)) / 2;
  }
  function clipHalfPlane(poly, ax, az, offset) {
    var out = [];
    poly.forEach(function (p, i) {
      var q = poly[(i + 1) % poly.length], dp = ax * p.x + az * p.z - offset,
        dq = ax * q.x + az * q.z - offset;
      if (dp >= -EPS) out.push(p);
      if ((dp >= -EPS) !== (dq >= -EPS)) {
        var t = dp / (dp - dq); out.push({ x: p.x + t * (q.x - p.x), z: p.z + t * (q.z - p.z) });
      }
    });
    return out;
  }
  function radialProfile(kind, front, back, apex, setting) {
    var width = Math.max(2.4, setting.bevelDepth + 1, setting.depth + 1, setting.sfbFront + 1, setting.sfbRear + 1);
    var boundary = [], zValues = [front, back], xAt;
    if (kind === 'bevel') {
      [apex - setting.bevelHalfWidth, apex, apex + setting.bevelHalfWidth].forEach(function (z) {
        if (z > front + EPS && z < back - EPS) zValues.push(z);
      });
      xAt = function (z) { return Math.min(setting.bevelDepth, Math.abs(z - apex) * setting.bevelDepth / setting.bevelHalfWidth); };
      zValues.sort(function (a, b) { return a - b; });
      boundary = zValues.map(function (z) { return { x: xAt(z), z: z }; });
    } else if (kind === 'groove' && setting.depth > 0) {
      var low = apex - setting.width / 2, high = apex + setting.width / 2;
      boundary.push({ x: low <= front && high > front ? setting.depth : 0, z: front });
      if (low > front && low < back) boundary.push({ x: 0, z: low }, { x: setting.depth, z: low });
      if (high > front && high < back) boundary.push({ x: setting.depth, z: high }, { x: 0, z: high });
      boundary.push({ x: low < back && high >= back ? setting.depth : 0, z: back });
    } else boundary = [{ x: 0, z: front }, { x: 0, z: back }];
    return boundary.concat([{ x: width, z: back }, { x: width, z: front }]);
  }
  function issue(code, kind, message) { return { code: code, kind: kind, message: message }; }
  // #endregion AUDIT:CUT-02
  // #region AUDIT:CUT-03 自動路徑求解
  /* @audit
   * 週期線性解加受限迭代，平滑長度是公開的 3 mm 教學約定；PNT／TILT 於路徑之後套用。
   */
  function periodicSolve(diagonal, lower, upper, rhs) {
    // Thomas solve plus the Sherman-Morrison correction for the closing edge.
    // This O(n) starting solution makes smoothing independent of render speed
    // and avoids thousands of iterations on densely sampled smooth contours.
    var n = diagonal.length, alpha = lower[0], beta = upper[n - 1], gamma = -diagonal[0], adjusted = diagonal.slice();
    adjusted[0] -= gamma; adjusted[n - 1] -= alpha * beta / gamma;
    function tri(values) {
      var c = [], d = [], out = [], divisor = adjusted[0];
      c[0] = upper[0] / divisor; d[0] = values[0] / divisor;
      for (var i = 1; i < n; i++) { divisor = adjusted[i] - lower[i] * c[i - 1]; c[i] = upper[i] / divisor; d[i] = (values[i] - lower[i] * d[i - 1]) / divisor; }
      out[n - 1] = d[n - 1]; for (var j = n - 2; j >= 0; j--) out[j] = d[j] - c[j] * out[j + 1];
      return out;
    }
    var u = new Array(n).fill(0); u[0] = gamma; u[n - 1] = alpha;
    var x = tri(rhs), z = tri(u), factor = (x[0] + beta * x[n - 1] / gamma) / (1 + z[0] + beta * z[n - 1] / gamma);
    return x.map(function (value, i) { return value - factor * z[i]; });
  }
  /* A transparent teaching algorithm, not IRIS PRECISION firmware.  z minimizes
   * sum(w_i*(z_i-mid_i)^2) + L²*sum((z_i-z_(i+1))²/ds_i), subject to
   * measured geometric edge intervals.  w_i is the local arc-length weight,
   * L=3 mm is a declared simulator smoothing length.  Cyclic coordinate
   * descent is deterministic; it includes the closing edge of the contour.
   * Operator PNT and TILT are deliberately applied only AFTER this solve.
   */
  /* @audit
   * [近似算法] 求滿足局部邊厚區間的週期路徑；feasible／converged 都需保留，無可行解時不得自動改槽寬或表面。
   */
  function automaticPath(sections, points, kind, config, surface) {
    var count = sections.length, lengths = [], weights = [], bands = [], middle = [], values = [], feasible = true;
    var smoothingLength = 3, squaredLength = smoothingLength * smoothingLength;
    sections.forEach(function (s, i) {
      var next = points[(i + 1) % count];
      lengths.push(Math.max(1e-6, Math.hypot(next.x - points[i].x, next.y - points[i].y)));
      var low = s.front, high = s.back;
      if (kind === 'groove') {
        var inward = inwardNormal(points, i), root = surfaceAt(surface, { x: points[i].x + inward.x * config.depth, y: points[i].y + inward.y * config.depth });
        low = root ? Math.max(low, root.front) + config.width / 2 : Infinity;
        high = root ? Math.min(high, root.back) - config.width / 2 : -Infinity;
      }
      var ok = finite(low) && finite(high) && low <= high + EPS;
      if (!ok) feasible = false;
      var mid = (s.front + s.back) / 2;
      bands.push({ min: finite(low) ? low : null, max: finite(high) ? high : null, feasible: ok });
      middle.push(mid); values.push(ok ? Math.max(low, Math.min(high, mid)) : mid);
    });
    sections.forEach(function (_, i) { weights.push((lengths[(i + count - 1) % count] + lengths[i]) / 2); });
    if (feasible) {
      var diagonal = [], lower = [], upper = [], rhs = [];
      sections.forEach(function (_, i) {
        var a = squaredLength / lengths[(i + count - 1) % count], b = squaredLength / lengths[i];
        diagonal.push(weights[i] + a + b); lower.push(-a); upper.push(-b); rhs.push(weights[i] * middle[i]);
      });
      values = periodicSolve(diagonal, lower, upper, rhs).map(function (value, i) { return Math.max(bands[i].min, Math.min(bands[i].max, value)); });
    }
    // An impossible interval remains a visible failed geometry. Do not clamp to
    // a fictitious feasible value, nor change depth, width or the workpiece.
    var iteration = 0, maxUpdate = 0, converged = !feasible, tolerance = 1e-9;
    if (feasible) for (iteration = 1; iteration <= 1200; iteration++) {
      maxUpdate = 0;
      for (var i = 0; i < count; i++) {
        var previous = (i + count - 1) % count, nextIndex = (i + 1) % count;
        var a = squaredLength / lengths[previous], b = squaredLength / lengths[i];
        var candidate = (weights[i] * middle[i] + a * values[previous] + b * values[nextIndex]) / (weights[i] + a + b);
        candidate = Math.max(bands[i].min, Math.min(bands[i].max, candidate));
        maxUpdate = Math.max(maxUpdate, Math.abs(candidate - values[i])); values[i] = candidate;
      }
      if (maxUpdate < tolerance) { converged = true; break; }
    }
    function objective(path) {
      return path.reduce(function (sum, z, i) { return sum + weights[i] * Math.pow(z - middle[i], 2) + squaredLength * Math.pow(z - path[(i + 1) % count], 2) / lengths[i]; }, 0);
    }
    return { model: 'periodic-bounded-edge-path-v1', algorithm: 'cyclic-linear-solve-and-bounded-coordinate-descent', approximation: true,
      smoothingLengthMm: smoothingLength, feasible: feasible, converged: feasible && converged,
      iterations: feasible ? Math.min(iteration, 1200) : 0, toleranceMm: tolerance, lastUpdateMm: maxUpdate,
      bands: bands, values: values, maxDeviationMm: Math.max.apply(null, values.map(function (z, i) { return Math.abs(z - middle[i]); })),
      objectiveBefore: objective(middle), objectiveAfter: objective(values),
      scope: '按给定曲面与采样轮廓求平滑且可容纳的边缘路径，不判断材料强度或框槽适配。PNT在求解后独立施加。' };
  }
  // #endregion AUDIT:CUT-03
  // #region AUDIT:CUT-04 主要截面計算入口
  /* @audit
   * 輸入 points、outlinePoints、surface、settings、parameters；輸出各截面、薄厚點、風險與可用性。
   */
  /* @audit
   * [審計重點] 先檢查表面與參數 → 找最薄／最厚點 → 求基礎曲線 → 套 PNT/TILT → 建切口及 SFB → 匯總各類幾何問題。valid 只表示模型輸入可計算。
   */
  function evaluate(input) {
    input = input || {};
    var settings = input.settings || {}, config = Object.assign(defaults(), settings.machining || {}),
      points = input.points || [], outline = input.outlinePoints || points, surface = input.surface;
    var kind = settings.frame === 'NYL' && settings.mode !== 'FLAT' && settings.mode !== '' ? 'groove' :
      (settings.frame === 'MTL' || settings.frame === 'CEL') ? 'bevel' : 'flat';
    // 独立维护补偿只作用于尖边；PNT、曲线和槽位不被改写。旧调用缺省为零。
    var secondary=Object.assign({position:0,depth:0,front:0,rear:0,grooveAxis:0,sfbAxis:0},input.secondary||{});
    var bevelOffset=kind==='bevel'?(input.bevelOffset===undefined?0:input.bevelOffset):0;
    var result = { valid: false, kind: kind, sections: [], issues: [], geometryFits: false, curveWithinEdge: false,
      geometricRequirementsMet: null, completeBevelTriangle: null,
      approximation: true, model: 'spherical-surface-local-section-v2', units: 'mm', autoPath: null,
      assumptions: ['前后表面为显式球面；EX 台阶是自编几何样本，与处方独立。',
        'AUTO 以边厚中点为目标，用 3 mm 平滑长度求周期约束路径，槽宽与槽根限定可行区间。PNT不会自动纠正；数值曲线按参考折射率 1.523 换算。',
        '截面采用局部平行表面、给定尖边工具尺寸及 45° 等腿倒角；槽根沿轮廓内法线检查球面，不模拟真实磨轮包络。',
        '厚度极值及切口检查针对所提供的轮廓采样；浮点计算不构成连续轮廓加工精度保证。',
        '只验证给定几何模型中的材料存在及切口，不验证材料强度、真实砂轮、装框或配戴安全。'],
      assemblyVerified: false, settings: copy(config) };
    if (!surface) { result.issues.push(issue('SURFACE_MISSING', 'unsupported', '工件缺少独立表面几何，无法计算截面。')); return result; }
    if(!Object.values(secondary).every(finite)){result.issues.push(issue('SECONDARY_INVALID','input','维护补偿必须为有限数值。'));return result;}
    if(!finite(bevelOffset)||Math.abs(bevelOffset)>2){result.issues.push(issue('BEVEL_CONSTANT_INVALID','input','尖边补偿超出教学输入域。'));return result;}
    if (points.length < 3 || outline.length !== points.length || !points.concat(outline).every(function (p) { return p && finite(p.x) && finite(p.y); })) {
      result.issues.push(issue('OUTLINE_INVALID', 'physical', '截面需要至少三个有限坐标轮廓点。')); return result;
    }
    var finiteKeys = ['curve', 'ratio', 'pnt', 'tilt', 'tiltBaseAngle', 'depth', 'width', 'sfbFront', 'sfbRear', 'bevelDepth', 'bevelHalfWidth'];
    if (!finiteKeys.every(function (k) { return finite(config[k]); }) || config.bevelDepth <= 0 || config.bevelHalfWidth <= 0 ||
      !Object.keys(specs).every(function (k) { return config[k] >= specs[k].min - EPS && config[k] <= specs[k].max + EPS; }) ||
      ['AUTO', 'SPHERE', 'FRNT', 'REAR', 'RATIO'].indexOf(config.curveMode) < 0 || ['R', 'FR', 'F&R'].indexOf(config.sfbMode) < 0) {
      result.issues.push(issue('SECTION_PARAMETER_INVALID', 'input', '截面参数超出已声明的输入范围或不是有限数值。')); return result;
    }
    var sections = points.map(function (p, i) {
      var s = surfaceAt(surface, p);
      return s ? Object.assign(s, { index: i, point: copy(p), outlinePoint: copy(outline[i]), angle: (Math.atan2(outline[i].y, outline[i].x) * 180 / Math.PI + 360) % 360 }) : null;
    });
    if (sections.some(function (s) { return !s || s.thickness <= EPS; })) {
      result.issues.push(issue('SURFACE_INVALID', 'physical', '球面定义域不足，或轮廓处前后表面相交、没有正厚度材料。')); return result;
    }
    var thin = 0, thick = 0;
    sections.forEach(function (s, i) { if (s.thickness < sections[thin].thickness) thin = i; if (s.thickness > sections[thick].thickness) thick = i; });
    var anchor = sections[thin], mode = config.curveMode;
    if (settings.mode === 'EX' && mode === 'AUTO') mode = 'REAR';
    if (mode === 'AUTO' && kind !== 'flat') {
      result.autoPath = automaticPath(sections, points, kind, config, surface);
      if (!result.autoPath.feasible) result.issues.push(issue('AUTO_NO_FEASIBLE_PATH', 'physical', '给定表面、槽宽和槽根之间不存在完整可行路径；保留原参数，不虚构可加工截面。'));
      else if (!result.autoPath.converged) result.issues.push(issue('AUTO_SOLVER_LIMIT', 'unsupported', '周期路径迭代未达到声明的数值收敛阈值；该路径仅供观察，不能据此确认完整加工几何。'));
    }
    var curveIndex = finite(surface.curveIndex) ? surface.curveIndex : 1.523;
    if (curveIndex <= 1) { result.issues.push(issue('CURVE_INDEX_INVALID', 'physical', '曲率换算参考折射率必须大于 1。')); return result; }
    var curveRadius = config.curve === 0 ? null : 1000 * (curveIndex - 1) / config.curve;
    var anchorSag = sag(curveRadius, anchor.radius);
    if (mode === 'SPHERE' && !finite(anchorSag)) { result.issues.push(issue('CURVE_DOMAIN', 'input', '指定球面曲线半径不足以覆盖工件轮廓。')); return result; }
    var params = input.parameters || {}, tiltEnabled = params.tiltEnabled === true || params.tiltEnabled === 'Exec' || params.tiltFunction === 'Exec';
    var tiltActive = kind === 'bevel' && mode === 'SPHERE' && tiltEnabled && config.tilt !== 0;
    var radians = config.tiltBaseAngle * Math.PI / 180, dir = { x: Math.cos(radians), y: Math.sin(radians) };
    // Tilt is a plane through the selected base and opposite ray intersection.
    // For non-circular outlines this still fixes the base and moves the opposite
    // perimeter point by exactly TILT, rather than using a sinusoidal animation.
    var base = rayOutline(outline, dir), opposite = rayOutline(outline, { x: -dir.x, y: -dir.y });
    var span = base && opposite ? (base.x - opposite.x) * dir.x + (base.y - opposite.y) * dir.y : 0;
    if (tiltActive && span <= EPS) { result.issues.push(issue('TILT_DOMAIN', 'unsupported', '倾斜基准射线不能与当前轮廓建立唯一有效跨度。')); return result; }
    var curveWithinEdge = true, geometryFits = true, minGrooveWall = Infinity, bevelOutside = 0, grooveOutside = 0, sfbOverlap = 0, badCurve = false;
    sections.forEach(function (s) {
      var local=Object.assign({},config,{depth:Math.max(0,config.depth+secondary.depth+s.outlinePoint.y*Math.tan(secondary.grooveAxis*Math.PI/180))});
      var sfbShift=s.outlinePoint.y*Math.tan(secondary.sfbAxis*Math.PI/180);
      var path;
      if (mode === 'FRNT') path = s.front + anchor.thickness / 2;
      else if (mode === 'REAR') path = s.back - anchor.thickness / 2;
      else if (mode === 'RATIO') path = s.front + s.thickness * config.ratio;
      else if (mode === 'SPHERE') path = (anchor.front + anchor.back) / 2 + sag(curveRadius, s.radius) - anchorSag;
      else path = result.autoPath ? result.autoPath.values[s.index] : (s.front + s.back) / 2;
      if (!finite(path)) { badCurve = true; return; }
      var curveMargin = kind === 'groove' ? config.width / 2 : 0;
      if (path < s.front + curveMargin - EPS || path > s.back - curveMargin + EPS) curveWithinEdge = false;
      s.curveApex = path;
      s.tiltShift = tiltActive ? config.tilt * ((base.x - s.outlinePoint.x) * dir.x + (base.y - s.outlinePoint.y) * dir.y) / span : 0;
      s.bevelOffset = bevelOffset;
      s.apex = path + config.pnt + s.tiltShift + bevelOffset + (kind==='groove'?secondary.position:0);
      s.frontMargin = s.apex - s.front; s.rearMargin = s.back - s.apex;
      if (kind === 'bevel' && (s.frontMargin < -EPS || s.rearMargin < -EPS)) { bevelOutside++; geometryFits = false; }
      s.profile = radialProfile(kind, s.front, s.back, s.apex, local);
      s.baseProfile = copy(s.profile);
      s.groove = null;
      if (kind === 'groove') {
        var unit = inwardNormal(points, s.index);
        var rootPoint = { x: s.point.x + unit.x * local.depth, y: s.point.y + unit.y * local.depth };
        var root = surfaceAt(surface, rootPoint), low = s.apex - config.width / 2, high = s.apex + config.width / 2;
        var frontWall = root ? Math.min(low - s.front, low - root.front) : -Infinity,
          rearWall = root ? Math.min(s.back - high, root.back - high) : -Infinity;
        s.groove = { depth: local.depth, width: config.width, front: low, rear: high, rootPoint: rootPoint,
          rootFront: root ? root.front : null, rootRear: root ? root.back : null, frontWall: frontWall, rearWall: rearWall,
          clearance: Math.min(frontWall, rearWall), exists: local.depth > EPS && frontWall >= -EPS && rearWall >= -EPS };
        minGrooveWall = Math.min(minGrooveWall, s.groove.clearance);
        if (!s.groove.exists) { grooveOutside++; geometryFits = false; }
      }
      var frontAmount = settings.sfb && (kind !== 'bevel' || config.sfbMode !== 'R') ? Math.max(0,config.sfbFront+secondary.front+sfbShift) : 0;
      var rearAmount = settings.sfb ? Math.max(0,config.sfbRear+secondary.rear+sfbShift) : 0;
      var originalArea = polygonArea(s.profile), beforeProfile = s.profile;
      var frontX = beforeProfile[0].x, backX = beforeProfile[beforeProfile.length - 3].x;
      if (frontAmount) s.profile = clipHalfPlane(s.profile, 1, 1, frontX + s.front + frontAmount);
      if (rearAmount) s.profile = clipHalfPlane(s.profile, 1, -1, backX - s.back + rearAmount);
      var remains = polygonArea(s.profile);
      var sfbFits = frontAmount + rearAmount < s.thickness + EPS;
      if (kind === 'bevel' && (frontAmount && s.apex < frontX + s.front + frontAmount - EPS || rearAmount && -s.apex < backX - s.back + rearAmount - EPS)) sfbFits = false;
      if (kind === 'groove' && (frontAmount > 0 && s.groove.front - s.front < frontAmount - EPS || rearAmount > 0 && s.back - s.groove.rear < rearAmount - EPS)) sfbFits = false;
      if (!sfbFits || remains <= EPS) { sfbOverlap++; geometryFits = false; }
      s.sfb = { front: frontAmount, rear: rearAmount,
        frontContact:config.sfbFront+secondary.front+sfbShift,rearContact:config.sfbRear+secondary.rear+sfbShift,
        removedArea: Math.max(0, originalArea - remains), cutsFit: sfbFits };
      s.profileArea = remains;
      s.bevelTriangleComplete = null;
      if (kind === 'bevel') {
        // Bevel material is a convex local polygon. Its complete nominal
        // triangle is present iff all three vertices remain inside the actual
        // post-SFB polygon. Distant corner chamfers need not damage this peak.
        var polygonXY = s.profile.map(function (p) { return { x: p.x, y: p.z }; });
        s.bevelTriangleComplete = polygonXY.length >= 3 && [
          { x: 0, y: s.apex },
          { x: config.bevelDepth, y: s.apex - config.bevelHalfWidth },
          { x: config.bevelDepth, y: s.apex + config.bevelHalfWidth }
        ].every(function (p) { return signedMargin(p, polygonXY) >= -EPS; });
      }
    });
    if (badCurve) { result.issues.push(issue('CURVE_DOMAIN', 'input', '指定球面曲线半径不足以覆盖工件轮廓。')); return result; }
    if (result.autoPath && (!result.autoPath.feasible || !result.autoPath.converged)) geometryFits = false;
    if (bevelOutside) result.issues.push(issue('BEVEL_OFF_EDGE', 'risk', 'PNT／TILT／尖边校正使 ' + bevelOutside + ' 个采样截面的尖边顶点离开材料；输入被保留。'));
    if (grooveOutside) result.issues.push(issue('GROOVE_WALL_MISSING', 'risk', '沟槽深度为零或部分截面的槽壁不完整，不能判为完整沟槽。'));
    if (sfbOverlap) result.issues.push(issue('SECTION_CUT_OVERLAP', 'risk', '安全倒角与尖边顶点、槽壁或另一倒角相交。'));
    if (config.tilt && !tiltActive) result.issues.push(issue('TILT_IGNORED', 'information', '仅启用 TILT 且选择数值球面曲线时应用倾斜；AUTO／FRNT／REAR／RATIO 忽略该量。'));
    if (!curveWithinEdge && kind !== 'flat') result.issues.push(issue('CURVE_OFF_EDGE', 'input', '曲线本身离开可用边厚；调曲线时应保持原值，PNT 位移另行处理。'));
    var edgeProfile = input.edgeProfile, requirementsMet = null;
    var completeBevelTriangle = kind === 'bevel' ? sections.every(function (s) { return s.bevelTriangleComplete; }) : null;
    if (edgeProfile && edgeProfile.bevel) {
      var bevelTarget = edgeProfile.bevel;
      requirementsMet = kind === 'bevel' && geometryFits && completeBevelTriangle &&
        (!finite(bevelTarget.depth) || Math.abs(config.bevelDepth - bevelTarget.depth) <= EPS) &&
        (!finite(bevelTarget.halfWidth) || Math.abs(config.bevelHalfWidth - bevelTarget.halfWidth) <= EPS);
    } else if (edgeProfile && edgeProfile.flat === true) requirementsMet = kind === 'flat' && geometryFits;
    Object.assign(result, { valid: true, sections: sections, minThickness: anchor.thickness, maxThickness: sections[thick].thickness,
      thinIndex: thin, thickIndex: thick, curveMode: mode, curveWithinEdge: curveWithinEdge, geometryFits: geometryFits,
      minGrooveWall: kind === 'groove' ? minGrooveWall : null, geometricRequirementsMet: requirementsMet, completeBevelTriangle: completeBevelTriangle,
      tiltApplied: tiltActive, tiltBase: base, tiltOpposite: opposite, surface: copy(surface),
      sampledSectionCount: sections.length, continuousCutCertification: false,
      frontCurve: surface.frontRadius === null ? 0 : 1000 * (curveIndex - 1) / surface.frontRadius,
      effectiveCurve: mode === 'SPHERE' ? config.curve :
        500 * (curveIndex - 1) * ((surface.frontRadius === null ? 0 : 1 / surface.frontRadius) + (surface.backRadius === null ? 0 : 1 / surface.backRadius)) });
    if (edgeProfile && edgeProfile.groove) {
      var checked = grooveRequirements(result, edgeProfile.groove);
      result.geometricRequirementsMet = checked.status === 'unknown' ? null : checked.status === 'met';
    }
    return result;
  }
  // #endregion AUDIT:CUT-04
  // Read the cut that was actually generated at every sampled section. This is
  // evidence extraction, not a second machining formula. Intersected historical
  // cuts and truncated walls cannot be certified from their nominal metadata.
  function grooveEvidence(result) {
    var sections = result && result.sections;
    if (!result || !result.valid || result.kind !== 'groove' || result.geometryFits !== true ||
      !Array.isArray(sections) || sections.length < 3 ||
      result.residual && (!result.residual.supported || result.residual.affectedSections > 0)) return { available: false };
    if (!sections.every(function (s) {
      var g = s.groove;
      return g && g.exists && ['depth','width','front','rear','frontWall','rearWall'].every(function (k) { return finite(g[k]); }) &&
        g.depth > EPS && g.width > EPS && Math.abs(g.rear - g.front - g.width) <= EPS &&
        g.frontWall >= -EPS && g.rearWall >= -EPS && (!s.sfb || s.sfb.cutsFit) &&
        Array.isArray(s.profile) && s.profile.length >= 3 && polygonArea(s.profile) > EPS;
    })) return { available: false };
    var evidence = { available: true, sampledSections: sections.length, continuousCertification: false };
    ['depth','width','front','rear','frontWall','rearWall'].forEach(function (key) {
      var values = sections.map(function (s) { return s.groove[key]; });
      evidence[key] = { minimum: Math.min.apply(null, values), maximum: Math.max.apply(null, values) };
    });
    return evidence;
  }
  function grooveRequirements(result, target) {
    var evidence = grooveEvidence(result), answer = { evidence: evidence, status: 'unknown', checks: [] };
    if (result && result.valid && result.kind !== 'groove') { answer.status = 'unmet'; return answer; }
    if (!evidence.available || !target) return answer;
    [['depth','depth',false],['width','width',false],['minFrontWall','frontWall',true],['minRearWall','rearWall',true]].forEach(function (entry) {
      var expected = target[entry[0]], actual = evidence[entry[1]];
      if (!finite(expected)) return;
      var met = entry[2] ? actual.minimum >= expected - EPS : Math.abs(actual.minimum - expected) <= EPS && Math.abs(actual.maximum - expected) <= EPS;
      answer.checks.push({ key: entry[1], minimum: actual.minimum, maximum: actual.maximum, expected: expected, minimumRequired: entry[2], status: met ? 'met' : 'unmet' });
    });
    answer.status = !answer.checks.length ? 'unknown' : answer.checks.every(function (c) { return c.status === 'met'; }) ? 'met' : 'unmet';
    return answer;
  }
  // A mathematical surface can extend beyond the physical blank or old lens.
  // Finished-result consumers must establish material before certifying a cut.
  function completeMaterialCoverage(geometry) {
    return !!(geometry && geometry.valid && geometry.coverage && geometry.coverage.covered === true && !geometry.coverage.boundaryUncertain &&
      (!geometry.oldLensPoints || geometry.fcCoverage && geometry.fcCoverage.covered === true && !geometry.fcCoverage.boundaryUncertain));
  }
  // #region AUDIT:CUT-05 輪廓方向、射線與剩料覆蓋
  /* @audit
   * 內法線用於槽根檢查；containsOutline 判斷新輪廓是否仍在既有工件內。
   */
  function cross(a, b) { return a.x * b.y - a.y * b.x; }
  function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y }; }
  function inwardNormal(points, index) {
    var area = points.reduce(function (sum, p, i) { return sum + cross(p, points[(i + 1) % points.length]); }, 0);
    var winding = area >= 0 ? 1 : -1, p = points[index], previous = points[(index + points.length - 1) % points.length], next = points[(index + 1) % points.length];
    var incoming = sub(p, previous), outgoing = sub(next, p), a = Math.hypot(incoming.x, incoming.y), b = Math.hypot(outgoing.x, outgoing.y);
    var x = -winding * ((a ? incoming.y / a : 0) + (b ? outgoing.y / b : 0)),
      y = winding * ((a ? incoming.x / a : 0) + (b ? outgoing.x / b : 0)), length = Math.hypot(x, y);
    return length > EPS ? { x: x / length, y: y / length } : { x: 0, y: 0 };
  }
  function rayOutline(points, dir) {
    var best = Infinity, found = null;
    points.forEach(function (p, i) {
      var q = points[(i + 1) % points.length], v = sub(q, p), den = cross(dir, v);
      if (Math.abs(den) < EPS) return;
      var t = cross(p, v) / den, u = cross(p, dir) / den;
      if (t > EPS && u >= -EPS && u <= 1 + EPS && t < best) { best = t; found = { x: dir.x * t, y: dir.y * t }; }
    });
    return found;
  }
  function distanceToSegment(p, a, b) {
    var v = sub(b, a), w = sub(p, a), vv = v.x * v.x + v.y * v.y;
    var t = vv ? Math.max(0, Math.min(1, (w.x * v.x + w.y * v.y) / vv)) : 0;
    return Math.hypot(p.x - a.x - t * v.x, p.y - a.y - t * v.y);
  }
  function signedMargin(p, poly) {
    var inside = false, distance = Infinity;
    poly.forEach(function (a, i) {
      var b = poly[(i + 1) % poly.length];
      distance = Math.min(distance, distanceToSegment(p, a, b));
      if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    });
    return distance <= EPS ? 0 : inside ? distance : -distance;
  }
  function containsOutline(target, existing) {
    var valid = Array.isArray(target) && Array.isArray(existing) && target.length >= 3 && existing.length >= 3 &&
      target.concat(existing).every(function (p) { return p && finite(p.x) && finite(p.y); });
    if (!valid) return { valid: false, covered: false, missingSamples: [], minimumMargin: null, approximation: 'polygonal-contour' };
    var samples = [], minimum = Infinity;
    // Vertex-only checks miss a target edge crossing a concavity. Split every
    // target edge at all source crossings and test each resulting open segment.
    target.forEach(function (a, i) {
      var b = target[(i + 1) % target.length], v = sub(b, a), cuts = [0, 1];
      existing.forEach(function (p, j) {
        var q = existing[(j + 1) % existing.length], w = sub(q, p), den = cross(v, w);
        if (Math.abs(den) <= EPS) return;
        var delta = sub(p, a), t = cross(delta, w) / den, u = cross(delta, v) / den;
        if (t > EPS && t < 1 - EPS && u >= -EPS && u <= 1 + EPS) cuts.push(t);
      });
      cuts.sort(function (x, y) { return x - y; });
      var ts = cuts.slice();
      for (var k = 0; k < cuts.length - 1; k++) ts.push((cuts[k] + cuts[k + 1]) / 2);
      ts.forEach(function (t) {
        var p = { x: a.x + t * v.x, y: a.y + t * v.y }, margin = signedMargin(p, existing);
        minimum = Math.min(minimum, margin);
        if (margin < -EPS) samples.push({ x: p.x, y: p.y, missing: -margin });
      });
    });
    return { valid: true, covered: samples.length === 0, missingSamples: samples, minimumMargin: minimum,
      approximation: 'polygonal-contour', marginIsSampled: true };
  }

  // #endregion AUDIT:CUT-05
  // #region AUDIT:CUT-06 材料操作特性與去除量估算
  /* @audit
   * 只表示已建模的材料操作和積分；不預測碎裂、熱、真實加工秒數或磨輪磨耗。
   */
  function materialProfile(material, settings, parameters) {
    settings = settings || {}; parameters = parameters || {};
    var known = ['PLA', 'HPL', 'PC', 'GLS', 'ACR', 'TRX'].indexOf(material) >= 0;
    var reverse = material === 'PC' ? parameters.reversePC === 'Exec' : material === 'GLS' ? parameters.reverseGLS === 'Exec' : false;
    var notes = ['材料档须与实际镜片一致，选错可能破片或影响磨轮寿命；本模型不预测破片概率。'];
    if (material === 'PC') notes.push('聚碳酸酯粗磨变向会改变旋转方向；此处只展示动作，不生成未经测量的轴位误差。');
    if (material === 'GLS') notes.push('玻璃不支持开槽，柔和粗磨仅在玻璃且非双光布局时可用。玻璃粗磨变向改变转向与接触侧；本模型不计算真实耗时或噪声。');
    if (material === 'PLA' || material === 'HPL') notes.push('粗磨后复测设为普通塑料组时，此材料会进入复测工序；模型不预测真实形变。');
    if (material === 'ACR' || material === 'TRX') notes.push('该材料档有独立选择入口；当前没有可验证的专属切削力、温升或粗糙度模型。不得由档位直接推断真实加工质量。');
    return { material: material, supported: known, evidence: 'teaching-model',
      grooveAllowed: known && material !== 'GLS', polishingSupported: false,
      reverseEligible: material === 'PC' || material === 'GLS', reverseEnabled: reverse,
      softEligible: material === 'GLS' && settings.layout !== 'BF',
      softEnabled: material === 'GLS' && settings.layout !== 'BF' && settings.soft === true,
      remeasurementSelected: material !== 'GLS' && (parameters.remeasure === 'All' || parameters.remeasure === 'PLA' && (material === 'PLA' || material === 'HPL')),
      notes: notes, physicalQualityPredicted: false };
  }

  /* @audit
   * [單位／限制] 依合成表面積分估算去除量；體積及質量不是砂輪負載、加工品質或實際加工時間。
   */
  function materialRemoval(input) {
    input = input || {};
    var surface = input.surface, blank = input.blank || {}, points = input.outlinePoints || [], density = input.densityGcm3;
    var result = { valid: false, model: 'spherical-stock-volume-v1', approximation: true, units: { volume: 'mm³', mass: 'g', density: 'g/cm³' },
      blankVolumeMm3: null, retainedVolumeMm3: null, removedVolumeMm3: null, removedFraction: null,
      densityGcm3: finite(density) ? density : null, densitySource: finite(density) ? 'supplied-density' : 'unspecified',
      blankMassG: null, retainedMassG: null, removedMassG: null, cumulativeFromOriginalBlank: true, includesEdgeCuts: false,
      quadrature: null, issues: [], assumptions: [
        '体积为原圆毛坯与当前多边形轮廓之间的累计外缘去除量，积分厚度来自显式球面；不是本次追加加工量。',
        '不计尖边、沟槽、倒角及历史切口的体积，不适用于旧镜片换框；当前支持凸多边形且无双光台阶的输入表面。',
        '质量仅在提供实际材料密度时按 质量(g)=体积(mm³)×密度(g/cm³)/1000 换算；材料档不会改变几何或处方。',
        '积分误差是粗细两级积分的差值估计，不是严格误差界；还须另计轮廓采样及输入表面的误差。不得由体积或质量推断耗时、温升、切削力或真实加工质量。'
      ] };
    function reject(code, message) { result.issues.push(issue(code, 'unsupported', message)); return result; }
    if (!surface || surface.segment) return reject('VOLUME_SURFACE_UNSUPPORTED', '体积模型需要完整球面输入；双光台阶的分区积分尚未覆盖。');
    if (density !== null && density !== undefined && (!finite(density) || density <= 0 || density > 30)) return reject('VOLUME_DENSITY_INVALID', '密度必须为 0–30 g/cm³ 内的有限正数，或留空。');
    if (!finite(blank.diameter) || blank.diameter <= 0 || blank.diameter > 250) return reject('VOLUME_BLANK_INVALID', '毛坯直径必须为不超过 250 mm 的有限正数。');
    var center = blank.center || { x: 0, y: 0 }, sc = surface.center || { x: 0, y: 0 }, radius = blank.diameter / 2;
    if (!finite(center.x) || !finite(center.y) || !finite(sc.x) || !finite(sc.y) || !Array.isArray(points) || points.length < 3 || points.length > 1024 || !points.every(function (p) { return p && finite(p.x) && finite(p.y); })) return reject('VOLUME_OUTLINE_INVALID', '体积输入需要有限坐标，且轮廓点数为 3–1024。');
    var turns = 0, nonzeroEdges = true;
    points.forEach(function (p, i) {
      var a = sub(p, points[(i + points.length - 1) % points.length]), b = sub(points[(i + 1) % points.length], p);
      if (Math.hypot(a.x, a.y) < EPS || Math.hypot(b.x, b.y) < EPS) nonzeroEdges = false;
      turns += Math.atan2(cross(a, b), a.x * b.x + a.y * b.y);
    });
    if (!convex(points) || !nonzeroEdges || Math.abs(Math.abs(turns) - 2 * Math.PI) > 1e-6) return reject('VOLUME_OUTLINE_UNSUPPORTED', '体积积分当前仅验证不自交的凸轮廓；不能对凹轮廓或重复环路宣称已算出真实剩余体积。');
    if (points.some(function (p) { return Math.hypot(p.x - center.x, p.y - center.y) > radius + EPS; })) return reject('VOLUME_BLANK_COVERAGE', '目标轮廓超出圆毛坯；不足的材料不能作为已存在的成品体积。');
    var offset = Math.hypot(center.x - sc.x, center.y - sc.y), rMin = Math.max(0, offset - radius), rMax = offset + radius;
    // Without a segment, the difference of these signed concentric spherical
    // sags is monotone with radius. Checking both radial extrema validates the
    // full disk domain, not merely quadrature sample points.
    var inner = surfaceAt(surface, { x: sc.x + rMin, y: sc.y }), outer = surfaceAt(surface, { x: sc.x + rMax, y: sc.y });
    if (!inner || !outer || inner.thickness <= 0 || outer.thickness <= 0) return reject('VOLUME_SURFACE_DOMAIN', '球面定义域或正厚度未覆盖整个毛坯，无法计算完整去除量。');
    var evaluations = 0;
    function thickness(p) { evaluations++; return surfaceAt(surface, p).thickness; }
    function triangle(a, b, c) {
      var area = Math.abs(cross(sub(b, a), sub(c, a))) / 2;
      var t1 = thickness({ x: (4 * a.x + b.x + c.x) / 6, y: (4 * a.y + b.y + c.y) / 6 });
      var t2 = thickness({ x: (a.x + 4 * b.x + c.x) / 6, y: (a.y + 4 * b.y + c.y) / 6 });
      var t3 = thickness({ x: (a.x + b.x + 4 * c.x) / 6, y: (a.y + b.y + 4 * c.y) / 6 });
      return area * (t1 + t2 + t3) / 3;
    }
    var maxDepthReached = false;
    function integrate(a, b, c, tolerance, depth) {
      var ab = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, bc = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 }, ca = { x: (c.x + a.x) / 2, y: (c.y + a.y) / 2 };
      var children = [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]], coarse = triangle(a, b, c), fine = 0;
      children.forEach(function (t) { fine += triangle(t[0], t[1], t[2]); });
      var error = Math.abs(fine - coarse);
      if (error <= tolerance || depth === 6) { if (depth === 6 && error > tolerance) maxDepthReached = true; return { value: fine, error: error }; }
      return children.reduce(function (sum, t) { var q = integrate(t[0], t[1], t[2], tolerance / 4, depth + 1); sum.value += q.value; sum.error += q.error; return sum; }, { value: 0, error: 0 });
    }
    var centroid = points.reduce(function (sum, p) { sum.x += p.x / points.length; sum.y += p.y / points.length; return sum; }, { x: 0, y: 0 });
    var retained = { value: 0, error: 0 };
    points.forEach(function (p, i) { var v = integrate(centroid, p, points[(i + 1) % points.length], 0.005 / points.length, 0); retained.value += v.value; retained.error += v.error; });
    var blankVolume, blankError = 0, blankMethod;
    if (offset < EPS) {
      function meanSag(r) { if (r === null) return 0; var R = Math.abs(r), q = Math.sqrt(R * R - radius * radius); return Math.sign(r) * radius * radius * (R + 2 * q) / (3 * Math.pow(R + q, 2)); }
      blankVolume = Math.PI * radius * radius * (surface.centerThickness + meanSag(surface.backRadius) - meanSag(surface.frontRadius));
      blankMethod = 'analytic-concentric-spherical-disk';
    } else {
      // Polar midpoint/Simpson integration retains the exact circular domain.
      function disk(nr, nt) {
        var sum = 0, dr = radius / nr;
        for (var j = 0; j < nt; j++) { var theta = 2 * Math.PI * (j + 0.5) / nt, ct = Math.cos(theta), st = Math.sin(theta), radial = 0;
          for (var k = 0; k <= nr; k++) { var r = dr * k, weight = k === 0 || k === nr ? 1 : k % 2 ? 4 : 2; radial += weight * r * thickness({ x: center.x + r * ct, y: center.y + r * st }); }
          sum += radial * dr / 3;
        }
        return sum * 2 * Math.PI / nt;
      }
      var coarseDisk = disk(32, 64); blankVolume = disk(64, 128); blankError = Math.abs(blankVolume - coarseDisk); blankMethod = 'polar-simpson-64x128';
    }
    var removed = blankVolume - retained.value;
    if (!finite(removed) || removed < -0.01) return reject('VOLUME_NUMERICAL_DOMAIN', '积分未建立非负去除量；不报告虚假的精确结果。');
    removed = Math.max(0, removed);
    Object.assign(result, { valid: true, blankVolumeMm3: blankVolume, retainedVolumeMm3: retained.value, removedVolumeMm3: removed,
      removedFraction: removed / blankVolume,
      quadrature: { method: 'adaptive-triangle-degree2', blankMethod: blankMethod, estimatedDifferenceMm3: retained.error + blankError, strictBound: false, evaluations: evaluations, maxDepthReached: maxDepthReached, polygonApproximation: true } });
    if (finite(density)) { result.blankMassG = blankVolume * density / 1000; result.retainedMassG = retained.value * density / 1000; result.removedMassG = removed * density / 1000; }
    if (maxDepthReached) result.issues.push(issue('VOLUME_QUADRATURE_LIMIT', 'information', '部分截面积分达到细分上限；显示的差值仅作误差估计。'));
    return result;
  }

  /* Residual material model, independent of firmware. Each historical section
   * creates a fixed local tangent-plane cut in physical lens coordinates. Its
   * footprint is the Voronoi cell of that physical perimeter sample; distant
   * samples cannot extend their different-height grooves across the lens. z
   * limits and piecewise-linear notch boundaries remain at the original cut. It
   * does not move an old groove/chamfer onto the newly reduced perimeter.
   * The original convex polygon edges additionally retain the old 2-D boundary.
   * Surface curvature between sampled sections and wheel envelopes are omitted.
   */
  // #endregion AUDIT:CUT-06
  // #region AUDIT:CUT-07 歷次切口保存與幾何交集
  /* @audit
   * 舊切口不可被新設定填回；captureCut 保存切口，combineRemaining 求保守剩料截面。
   */
  var residualLimits = { cuts: 32, points: 1024, vertices: 32 };
  function convex(points) {
    var sign = 0;
    for (var i = 0; i < points.length; i++) {
      var turn = cross(sub(points[(i + 1) % points.length], points[i]), sub(points[(i + 2) % points.length], points[(i + 1) % points.length]));
      if (Math.abs(turn) <= EPS) continue;
      if (sign && turn * sign < -EPS) return false;
      sign = Math.sign(turn);
    }
    return !!sign;
  }
  /* @audit
   * [不可逆資料] 保存本次有效切口，供後續工序與既有切口取交集；不能用下一次設定重畫並抹除舊切口。
   */
  function captureCut(result) {
    if (!result || !result.valid || !Array.isArray(result.sections) || result.sections.length < 3 || result.sections.length > residualLimits.points) return null;
    return { model: 'fixed-physical-section-cut-v1', kind: result.kind, units: 'mm',
      points: result.sections.map(function (s) { return copy(s.point); }),
      sections: result.sections.map(function (s) { return { profile: copy(s.profile), front: s.front, back: s.back }; }) };
  }
  function cleanPolygon(poly) {
    var out = [];
    poly.forEach(function (p) { var last = out[out.length - 1]; if (!last || Math.abs(last.x - p.x) + Math.abs(last.z - p.z) > EPS) out.push(p); });
    if (out.length > 1 && Math.abs(out[0].x - out[out.length - 1].x) + Math.abs(out[0].z - out[out.length - 1].z) <= EPS) out.pop();
    return out;
  }
  function horizontalRange(poly, z) {
    var values = [];
    poly.forEach(function (p, i) {
      var q = poly[(i + 1) % poly.length];
      if (Math.abs(p.z - z) <= EPS) values.push(p.x);
      if ((p.z < z && q.z > z) || (q.z < z && p.z > z)) values.push(p.x + (q.x - p.x) * (z - p.z) / (q.z - p.z));
    });
    return values.length ? { left: Math.min.apply(null, values), right: Math.max.apply(null, values) } : null;
  }
  function boundaryLine(poly, z, rightmost) {
    // z is strictly inside a strip with no polygon vertex. The minimum x
    // horizontal intersection is the outward material boundary in that strip.
    var best = null;
    poly.forEach(function (p, i) {
      var q = poly[(i + 1) % poly.length];
      if ((p.z < z && q.z > z) || (q.z < z && p.z > z)) {
        var a = (q.x - p.x) / (q.z - p.z), b = p.x - a * p.z, x = a * z + b;
        if (!best || (rightmost ? x > best.x : x < best.x)) best = { a: a, b: b, x: x };
      }
    });
    // Original cut does not remove material outside its original z interval.
    return best || { a: 0, b: 0, x: 0 };
  }
  function uniqueSorted(values) {
    return values.sort(function (a, b) { return a - b; }).filter(function (x, i, a) { return !i || x - a[i - 1] > EPS; });
  }
  function mergeStrips(strips) {
    var groups = [], group = null;
    strips.forEach(function (poly) {
      var zs = uniqueSorted(poly.map(function (p) { return p.z; })), left = [], right = [];
      zs.forEach(function (z) { var r = horizontalRange(poly, z); if (r) { left.push({ x: r.left, z: z }); right.push({ x: r.right, z: z }); } });
      if (!left.length) return;
      var prior = group && group.right[group.right.length - 1], start = left[0];
      if (!group || Math.abs(prior.z - start.z) > EPS ||
        Math.max(group.left[group.left.length - 1].x, start.x) > Math.min(prior.x, right[0].x) + EPS) {
        group = { left: [], right: [] }; groups.push(group);
      }
      group.left = group.left.concat(left); group.right = group.right.concat(right);
    });
    return groups.map(function (g) { return cleanPolygon(g.left.concat(g.right.reverse())); }).filter(function (p) { return p.length >= 3 && polygonArea(p) > EPS; });
  }
  function nearestSectionCells(points, p, normal, width) {
    // Squared point distances on q=p+normal*x share x². Their remaining affine
    // functions have a lower envelope: exact 1-D slices of point Voronoi cells.
    var lines = points.map(function (v, i) { var d = sub(p, v); return { a: 2 * (normal.x * d.x + normal.y * d.y), b: d.x * d.x + d.y * d.y, index: i }; });
    lines.sort(function (a, b) { return b.a - a.a || a.b - b.b || a.index - b.index; });
    var hull = [];
    lines.forEach(function (line) {
      if (hull.length && Math.abs(hull[hull.length - 1].a - line.a) < EPS) { if (hull[hull.length - 1].b <= line.b + EPS) return; hull.pop(); }
      var start = -Infinity;
      while (hull.length) {
        var last = hull[hull.length - 1]; start = (line.b - last.b) / (last.a - line.a);
        if (start > last.start + EPS) break;
        hull.pop();
      }
      line.start = hull.length ? start : -Infinity; hull.push(line);
    });
    return hull.map(function (h, i) { return { index: h.index, lo: Math.max(0, h.start), hi: Math.min(width, i + 1 < hull.length ? hull[i + 1].start : Infinity) }; }).filter(function (c) { return c.hi - c.lo > EPS; });
  }
  /* @audit
   * [審計重點] nextResult 與 history 決定剩餘材料；保留殘留槽及倒角。超出支持域時回傳限制，不能假裝材料恢復。
   */
  function combineRemaining(nextResult, history) {
    if (!nextResult) return null;
    var result = copy(nextResult), histories = Array.isArray(history) ? history : [], reason = null;
    if (!result || !result.valid) return result;
    var residual = result.residual = { supported: true, model: 'fixed-physical-section-cut-v1', historyCount: histories.length,
      affectedSections: 0, removedArea: 0, approximation: true, continuousCertification: false,
      note: '旧切口固定于工件坐标，在原截面最近采样点的 Voronoi 区域内采用局部平面切口；仅支持凸轮廓。截面面积合计不是体积；不模拟采样间曲率、磨轮包络、材料强度或真实装框质量。' };
    if (!Array.isArray(history)) reason = '旧切口历史必须为数组。';
    if (histories.length > residualLimits.cuts) reason = '旧切口超过 32 次的有界历史范围；停止给出完整截面结论，未丢弃旧切口。';
    var models = [];
    histories.forEach(function (h) {
      if (reason) return;
      if (!h || h.model !== 'fixed-physical-section-cut-v1' || !Array.isArray(h.points) || !Array.isArray(h.sections) || h.points.length < 3 || h.points.length > residualLimits.points || h.sections.length !== h.points.length ||
        !h.points.every(function (p) { return p && finite(p.x) && finite(p.y); }) ||
        !h.sections.every(function (s) { return s && Array.isArray(s.profile) && s.profile.length >= 3 && s.profile.length <= residualLimits.vertices && s.profile.every(function (p) { return p && finite(p.x) && finite(p.z); }); })) {
        reason = '旧切口描述缺少有效坐标或超出截面顶点上限。'; return;
      }
      if (!convex(h.points)) { reason = '旧轮廓不是凸轮廓：当前局部平面残留模型不支持凹轮廓，不能据此宣称旧切口已消失。'; return; }
      var winding = h.points.reduce(function (sum, p, i) { return sum + cross(p, h.points[(i + 1) % h.points.length]); }, 0) >= 0 ? 1 : -1;
      var model = { points: h.points, sections: [], edges: [] };
      h.points.forEach(function (p, i) {
        model.sections.push({ point: p, normal: inwardNormal(h.points, i), profile: h.sections[i].profile });
        var q = h.points[(i + 1) % h.points.length], edge = sub(q, p), len = Math.hypot(edge.x, edge.y);
        if (len > EPS) model.edges.push({ point: p, normal: { x: -winding * edge.y / len, y: winding * edge.x / len } });
      });
      models.push(model);
    });
    if (reason) {
      residual.supported = false; residual.limitReason = reason; result.valid = false; result.geometryFits = false; result.geometricRequirementsMet = null; result.completeBevelTriangle = null;
      result.issues.push(issue('RESIDUAL_MODEL_UNSUPPORTED', 'unsupported', reason)); return result;
    }
    if (!histories.length) return result;
    var nextPoints = result.sections.map(function (s) { return s.point; });
    result.sections.forEach(function (s, index) {
      var normal = inwardNormal(nextPoints, index), maxX = Math.max.apply(null, s.profile.map(function (p) { return p.x; })),
        minZ = Math.min.apply(null, s.profile.map(function (p) { return p.z; })), maxZ = Math.max.apply(null, s.profile.map(function (p) { return p.z; })),
        xCuts = [0, maxX], selected = [], edges = [];
      models.forEach(function (model) {
        var cells = nearestSectionCells(model.points, s.point, normal, maxX);
        cells.forEach(function (cell) { xCuts.push(cell.lo, cell.hi); });
        selected.push({ cells: cells, sections: model.sections });
        model.edges.forEach(function (p) {
          var d = sub(s.point, p.point), base = d.x * p.normal.x + d.y * p.normal.y, ax = normal.x * p.normal.x + normal.y * p.normal.y;
          if (Math.min(base, base + ax * maxX) < -EPS) edges.push({ base: base, ax: ax });
        });
      });
      xCuts = uniqueSorted(xCuts);
      var pieces = [];
      for (var xi = 0; xi < xCuts.length - 1; xi++) {
        var xLo = xCuts[xi], xHi = xCuts[xi + 1], xMid = (xLo + xHi) / 2, cuts = s.profile.map(function (p) { return p.z; }), active = [];
        selected.forEach(function (model) {
          var cell = model.cells.find(function (c) { return xMid >= c.lo - EPS && xMid <= c.hi + EPS; });
          if (!cell) return;
          var p = model.sections[cell.index], d = sub(s.point, p.point);
          active.push({ profile: p.profile, base: d.x * p.normal.x + d.y * p.normal.y, ax: normal.x * p.normal.x + normal.y * p.normal.y });
          p.profile.forEach(function (v) { if (v.z > minZ + EPS && v.z < maxZ - EPS) cuts.push(v.z); });
        });
        cuts = uniqueSorted(cuts);
        var strips = [];
        for (var k = 0; k < cuts.length - 1; k++) {
          var lo = cuts[k], hi = cuts[k + 1], mid = (lo + hi) / 2, leftLine = boundaryLine(s.profile, mid), rightLine = boundaryLine(s.profile, mid, true);
          var poly = [{ x: leftLine.a * lo + leftLine.b, z: lo }, { x: leftLine.a * hi + leftLine.b, z: hi },
            { x: rightLine.a * hi + rightLine.b, z: hi }, { x: rightLine.a * lo + rightLine.b, z: lo }];
          poly = clipHalfPlane(clipHalfPlane(poly, 1, 0, xLo), -1, 0, -xHi);
          edges.forEach(function (p) { if (poly.length) poly = clipHalfPlane(poly, p.ax, 0, -p.base); });
          active.forEach(function (p) {
            if (!poly.length) return;
            var line = boundaryLine(p.profile, mid);
            poly = clipHalfPlane(poly, p.ax, -line.a, line.b - p.base);
          });
          poly = cleanPolygon(poly);
          if (poly.length >= 3 && polygonArea(poly) > EPS) strips.push(poly);
        }
        pieces = pieces.concat(mergeStrips(strips));
      }
      var before = polygonArea(s.profile), after = pieces.reduce(function (a, p) { return a + polygonArea(p); }, 0);
      s.requestedProfile = copy(s.profile); s.profilePieces = pieces;
      s.profile = pieces.length ? pieces.reduce(function (a, p) { return polygonArea(p) > polygonArea(a) ? p : a; }) : [];
      s.profileArea = after; s.residualRemovedArea = Math.max(0, before - after);
      if (s.residualRemovedArea > 1e-7) { residual.affectedSections++; residual.removedArea += s.residualRemovedArea; s.bevelTriangleComplete = null; }
      s.residualMaterialPresent = pieces.length > 0;
    });
    if (residual.affectedSections) {
      result.geometryFits = false;
      // Historical intersections may split the local material polygon. The
      // simple intact-triangle certificate above then no longer applies.
      result.completeBevelTriangle = null;
      if (result.geometricRequirementsMet !== null) result.geometricRequirementsMet = result.kind === 'groove' ? null : false;
      result.issues.push(issue('RESIDUAL_CUT_INTERSECTION', 'risk', '旧沟槽、倒角或尖边仍与 ' + residual.affectedSections + ' 个新截面相交；现有材料无法恢复为新设定的完整截面。图示保留实际旧切口，须重新检查槽深、边缘及适配。'));
    }
    result.assumptions.push(residual.note); return result;
  }

  // #endregion AUDIT:CUT-07
  // #region AUDIT:CUT-08 公開介面
  /* @audit
   * engine 呼叫 evaluate；assessment 讀取結果。切口歷史的上限不是原機規格。
   */
  LAB.machining = { defaults: defaults, specs: specs, sag: sag, surfaceAt: surfaceAt, getSurface: getSurface,
    evaluate: evaluate, grooveEvidence: grooveEvidence, grooveRequirements: grooveRequirements, completeMaterialCoverage: completeMaterialCoverage, materialRemoval: materialRemoval, materialProfile: materialProfile,
    captureCut: captureCut, combineRemaining: combineRemaining, residualLimits: residualLimits, containsOutline: containsOutline, polygonArea: polygonArea, rayOutline: rayOutline, inwardNormal: inwardNormal };
  if (typeof module !== 'undefined' && module.exports) module.exports = LAB.machining;
})(typeof globalThis !== 'undefined' ? globalThis : this);

// #endregion AUDIT:CUT-08
