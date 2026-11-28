/* @audit
 * AUDIT:MODULE-CURVES｜連續輪廓與有界採樣
 * 維護來源：source/src/curves.js；單檔 HTML 由 build.py 產生，應在來源修改後重新構建。
 * 無 LAB 前置依賴；輸出 LAB.curves。所有距離為 mm。二次曲線是教學輪廓模型，不是原廠描形算法。
 * 導覽：搜尋 AUDIT:CURVE-；各區可用 VS Code 的 region 摺疊。
 * 註解標籤：[手冊]=文件明定行為；[近似]=軟體教學約定；[契約]=資料和函式責任。
 */

/* Fictional teaching-contour reconstruction, not a IRIS PRECISION tracing algorithm.
 * A closed quadratic spline rounds the former coarse design polygon. Analytic
 * extrema are used to preserve its A/B dimensions and boxing-centred origin.
 * The exact same curve drives the SVG path and the certified fine polygon used
 * by the geometry engine. No display-only smoothing or network dependencies.
 */
(function (global) {
  'use strict';
  var LAB = global.LAB = global.LAB || {};
  // #region AUDIT:CURVE-01 曲線原語與數值誤差
  /* @audit
   * at／tangent 在單一二次曲線上取點與切線；extrema 解導數零點。
   */
  var EPS = 1e-12;
  var point = function (p) { return Array.isArray(p) ? { x: +p[0], y: +p[1] } : { x: +p.x, y: +p.y }; };
  var mid = function (a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  function at(segment, t) {
    var u = 1 - t;
    return { x: u * u * segment.p0.x + 2 * u * t * segment.p1.x + t * t * segment.p2.x,
      y: u * u * segment.p0.y + 2 * u * t * segment.p1.y + t * t * segment.p2.y };
  }
  function tangent(segment, t) {
    return { x: 2 * ((1 - t) * (segment.p1.x - segment.p0.x) + t * (segment.p2.x - segment.p1.x)),
      y: 2 * ((1 - t) * (segment.p1.y - segment.p0.y) + t * (segment.p2.y - segment.p1.y)) };
  }
  function extrema(segment) {
    var ts = [];
    ['x', 'y'].forEach(function (axis) {
      var denominator = segment.p0[axis] - 2 * segment.p1[axis] + segment.p2[axis];
      if (Math.abs(denominator) <= EPS) return;
      var t = (segment.p0[axis] - segment.p1[axis]) / denominator;
      if (t > EPS && t < 1 - EPS && !ts.some(function (old) { return Math.abs(old - t) < EPS; })) ts.push(t);
    });
    return ts.sort(function (a, b) { return a - b; });
  }
  function pointBounds(points) {
    var xs = points.map(function (p) { return p.x; }), ys = points.map(function (p) { return p.y; });
    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs), minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
    return { minX: minX, maxX: maxX, minY: minY, maxY: maxY, a: maxX - minX, b: maxY - minY,
      center: { x: (maxX + minX) / 2, y: (maxY + minY) / 2 } };
  }
  function bounds(model) {
    var points = [];
    model.segments.forEach(function (seg) {
      points.push(seg.p0, seg.p2); extrema(seg).forEach(function (t) { points.push(at(seg, t)); });
    });
    return pointBounds(points);
  }
  // #endregion AUDIT:CURVE-01
  // #region AUDIT:CURVE-02 細分與採樣誤差界
  /* @audit
   * 先求子曲線及弦誤差，再以 flatten 將連續曲線轉成可計算折線。
   */
  function interval(segment, ta, tb) {
    var p0 = at(segment, ta), p2 = at(segment, tb), derivative = tangent(segment, ta), dt = (tb - ta) / 2;
    return { p0: p0, p1: { x: p0.x + dt * derivative.x, y: p0.y + dt * derivative.y }, p2: p2 };
  }
  // Q(t) - chord(t) = t(1-t)(2P1-P0-P2). Thus the maximum
  // parameter-matched Euclidean discrepancy is exactly |2P1-P0-P2|/4.
  // This is also an upper bound on both directed Hausdorff distances.
  function chordError(segment) {
    return Math.hypot(2 * segment.p1.x - segment.p0.x - segment.p2.x,
      2 * segment.p1.y - segment.p0.y - segment.p2.y) / 4;
  }
  /* @audit
   * [誤差契約] 回傳採樣點及最大弦誤差；覆蓋、MIN 和輪廓比較使用此誤差界，顯示採樣不能偷偷換成另一套資料。
   */
  function flatten(model, requestedTolerance) {
    var tolerance = requestedTolerance == null ? model.tolerance : requestedTolerance;
    if (!(tolerance > 0) || !Number.isFinite(tolerance)) throw new Error('Positive finite contour tolerance required.');
    var points = [], maxError = 0, leafCount = 0;
    function append(segment, depth) {
      var error = chordError(segment);
      if (error <= tolerance) {
        maxError = Math.max(maxError, error); leafCount += 1;
        points.push({ x: segment.p2.x, y: segment.p2.y }); return;
      }
      if (depth >= 24) throw new Error('Contour subdivision limit exceeded; no uncertified polygon returned.');
      append(interval(segment, 0, 0.5), depth + 1); append(interval(segment, 0.5, 1), depth + 1);
    }
    model.segments.forEach(function (seg, i) {
      if (!i) points.push({ x: seg.p0.x, y: seg.p0.y });
      var ts = [0].concat(extrema(seg), [1]);
      for (var n = 0; n < ts.length - 1; n++) append(interval(seg, ts[n], ts[n + 1]), 0);
    });
    // Closed polygon stores its first vertex only once. All axis extrema were
    // inserted before recursive subdivision, so sampled A/B equal analytic A/B.
    if (points.length > 1 && Math.hypot(points[0].x - points[points.length - 1].x, points[0].y - points[points.length - 1].y) < EPS) points.pop();
    return { points: points, maxError: maxError, tolerance: tolerance, leafCount: leafCount };
  }
  // #endregion AUDIT:CURVE-02
  // #region AUDIT:CURVE-03 樣本輪廓重建與 SVG 路徑
  /* @audit
   * fromPolygon 建立教學曲線；path 直接繪製二次曲線，不以顯示平滑偷偷改變加工輪廓。
   */
  /* @audit
   * [教學近似] 用樣本多邊形重建二次曲線；自訂工單原折線不應自動走此平滑路徑。
   */
  function fromPolygon(input, options) {
    options = options || {};
    var points = input.map(point), originalBounds = pointBounds(points), segments = [];
    if (points.length < 3 || !(originalBounds.a > 0) || !(originalBounds.b > 0) || points.some(function (p) { return !Number.isFinite(p.x) || !Number.isFinite(p.y); }))
      throw new Error('At least three finite points with positive A/B dimensions required.');
    for (var i = 0; i < points.length; i++) {
      var prev = points[(i - 1 + points.length) % points.length], current = points[i], next = points[(i + 1) % points.length];
      segments.push({ p0: mid(prev, current), p1: point(current), p2: mid(current, next) });
    }
    var rawBounds = bounds({ segments: segments });
    var scaleX = originalBounds.a / rawBounds.a, scaleY = originalBounds.b / rawBounds.b;
    var transform = function (p) { return { x: (p.x - rawBounds.center.x) * scaleX, y: (p.y - rawBounds.center.y) * scaleY }; };
    segments = segments.map(function (seg) { return { p0: transform(seg.p0), p1: transform(seg.p1), p2: transform(seg.p2) }; });
    var model = { type: 'closed-quadratic', version: 1, segments: segments, tolerance: options.tolerance == null ? 0.002 : options.tolerance,
      originalBounds: originalBounds, reconstruction: 'midpoint-quadratics-normalized-to-original-boxing-dimensions',
      units: 'mm', fictional: true };
    model.bounds = bounds(model);
    var flattened = flatten(model); model.maxChordError = flattened.maxError; model.sampleCount = flattened.points.length;
    return model;
  }
  function path(model, map) {
    if (!model || !model.segments || !model.segments.length) return '';
    var convert = map || function (p) { return p; };
    var coords = function (p) {
      var q = point(convert({ x: p.x, y: p.y }));
      if (!Number.isFinite(q.x) || !Number.isFinite(q.y)) throw new Error('Non-finite SVG contour coordinate.');
      return q.x.toFixed(8) + ' ' + q.y.toFixed(8);
    };
    return 'M ' + coords(model.segments[0].p0) + ' ' + model.segments.map(function (seg) {
      return 'Q ' + coords(seg.p1) + ' ' + coords(seg.p2);
    }).join(' ') + ' Z';
  }
  // PD-height is a vertical intersection, not nearest Euclidean distance.
  // Near a vertical tangent, a small chord error can produce a larger y error;
  // use the quadratic roots directly rather than promising a false y bound.
  // #endregion AUDIT:CURVE-03
  // #region AUDIT:CURVE-04 高度參考求交
  /* @audit
   * 給定水平位置 x，求連續輪廓最下方交點；不存在交點時不能補造下緣。
   */
  function lowerBoundary(model, x) {
    var ys = [];
    model.segments.forEach(function (seg) {
      var a = seg.p0.x - 2 * seg.p1.x + seg.p2.x;
      var b = 2 * (seg.p1.x - seg.p0.x), c = seg.p0.x - x, roots = [];
      if (Math.abs(a) <= EPS) {
        if (Math.abs(b) > EPS) roots.push(-c / b);
        else if (Math.abs(c) <= EPS) roots = [0, 1].concat(extrema(seg));
      } else {
        var discriminant = b * b - 4 * a * c;
        if (discriminant >= -EPS) {
          var root = Math.sqrt(Math.max(0, discriminant));
          // The stable quadratic formula prevents cancellation near an endpoint.
          var q = -0.5 * (b + (b < 0 ? -root : root));
          if (Math.abs(q) > EPS) roots.push(q / a, c / q);
          else roots.push(-b / (2 * a));
        }
      }
      roots.forEach(function (t) {
        if (t >= -EPS && t <= 1 + EPS) ys.push(at(seg, Math.max(0, Math.min(1, t))).y);
      });
    });
    return ys.length ? Math.min.apply(null, ys) : null;
  }
  // #endregion AUDIT:CURVE-04
  // #region AUDIT:CURVE-05 公開介面
  /* @audit
   * 供 data、engine 及繪圖使用；修改採樣誤差時需同步檢查覆蓋判定。
   */
  LAB.curves = { fromPolygon: fromPolygon, flatten: flatten, bounds: bounds, at: at,
    tangent: tangent, extrema: extrema, interval: interval, chordError: chordError, path: path,
    lowerBoundary: lowerBoundary };
  if (typeof module !== 'undefined' && module.exports) module.exports = LAB.curves;
})(typeof globalThis !== 'undefined' ? globalThis : this);

// #endregion AUDIT:CURVE-05
