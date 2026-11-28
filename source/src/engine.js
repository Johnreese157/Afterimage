/* @audit
 * AUDIT:MODULE-ENGINE｜純狀態機與幾何核心
 * 維護來源：source/src/engine.js；單檔 HTML 由 build.py 產生，應在來源修改後重新構建。
 * 依賴 data、curves、machining；輸出 LAB.engine。此模組不操作 DOM、計時器或網路。審計從 initial → dispatch → geometry/evaluate 開始。
 * 導覽：搜尋 AUDIT:ENG-；各區可用 VS Code 的 region 摺疊。
 * 註解標籤：[手冊]=文件明定行為；[近似]=軟體教學約定；[契約]=資料和函式責任。
 */
/* AFTERIMAGE: pure, offline simulation core. No DOM, timer or network dependencies.
 * Reference basis: historical Type PC manual, September 2006, 40341-P902K.
 * Manual: 2-10 cover/start/stop; 3-7..10 controls/ranges; 4-12..20 layout/blocking;
 * 4-21..23 mode combinations and automatic processing.
 * Geometry convention: mm; local boxing origin; +x wearer-right; +y up.
 * Model boundaries: certified sampled quadratic contours (plain polygons remain
 * supported); circular blanks; rigid cup/lens; radial
 * SIZ compensation and independently supplied synthetic surface sections are
 * engineering approximations, NOT IRIS PRECISION firmware; no force, slip, fracture,
 * thermal or real manufacturing-quality prediction.
 */
/**
 * @typedef {Object} State Device projection; callers treat returned data as read-only.
 * @property {Object} caseData Independent workorder truth; never rewritten by panel input.
 * @property {Object} settings Current instructions, not completed physical results.
 * @property {Object<string, Workpiece>} workpieces Per-eye physical stock and identity.
 * @property {Snapshot|null} snapshot Frozen inputs for the current operation.
 * @property {CompletedRun[]} runs Frozen historical cuts; later settings cannot alter them.
 * @property {TraceRig=} traceRig Independent tracing fixture transaction.
 * @property {Scan=} scan Acquisition transaction; not the loaded machining outline.
 * @property {Maintenance} maintenance Device offsets and calibration transactions.
 * @typedef {Object} Event Whitelisted session event with bounded values (mm, degrees or seconds).
 * @typedef {Object} Workpiece Physical identity and irreversible remaining material.
 * @typedef {Object} Snapshot Frozen workorder, outline, settings, block and maintenance inputs.
 * @typedef {Object} CompletedRun Frozen machining snapshot and independently assessed result.
 * @typedef {Object} TraceRig Tracer installation/holding/removal, separate from the machine chuck.
 * @typedef {Object} Scan Bounded acquisition, stopping and completion state.
 * @typedef {Object} Maintenance Independent device error, compensation, trial readings and dressing.
 * Coordinates: wearer +x right, +y up, section +z back, lengths mm.
 * TABO is a front-view 180-degree period; SVG pixels and radians are view conversions.
 * See CONTRACTS.md for ownership, cancellation and module return conventions.
 */
(function (global) {
  'use strict';
  var LAB = global.LAB = global.LAB || {
  };
  // #region AUDIT:ENG-01 設備枚舉、MEM 欄位和操作員參數
  /* @audit
   * MEMORY_FIELDS 是可恢復欄位白名單；PARAMETER_ITEMS 的 evidence 說明參數依據。
   */
  var EPS = 1e-8;
  var MATERIALS = ['PLA', 'HPL', 'PC', 'GLS', 'ACR', 'TRX'];
  var FRAMES = ['MTL', 'CEL', 'PNT', 'NYL'];
  var LAYOUTS = ['ACT', 'BF', 'PAS'];
  var CURSORS = ['FPD', 'PD', 'HEIGHT', 'SIZ', 'LAYOUT', 'MEM'];
  // Manual 5-4 shaded recall area / 5-9 storage list. Input forms accompany
  // coordinates as interpretation metadata; operational modes are not a backup.
  var MEMORY_FIELDS = ['fpd','fpdForm','pd','monoPD','pdForm','height','heightForm','siz','eyePoint','material','frame','mode'];
  // Session tick compaction repeatedly evaluates its immutable base snapshot.
  // Keep a weak cache as well as workflow data so the first tick after an edit
  // does not solve the same snapshot again on every animation frame.
  var sectionAnglesCache = new WeakMap();
  /* @audit
   * [手冊 5-4／5-9] 只複製 MEMORY_FIELDS；座標形式是解讀數值的元資料。不可把整套 settings 當作 MEM 備份。
   */
  function memorySettings(settings) {
    var saved = {
    };
    MEMORY_FIELDS.forEach(function (key) {
      saved[key] = copy(settings[key]);
    });
    if(typeof settings.polish==='boolean')saved.polish=settings.polish;
    return saved;
  }
  var MENU_ITEMS = [
  {
    id: 'COUNTER', label: 'Process counter', implemented: true
  },
  {
    id: 'DRESSING', label: 'Wheel dressing', implemented: true
  },
  {
    id: 'SIZE_ADJUST', label: 'Size adjustment', implemented: true
  },
  {
    id: 'BEVEL_ADJUST', label: 'Bevel adjustment', implemented: true
  },
  {
    id: 'AXIS_ADJUST', label: 'AXIS adjustment', implemented: true
  },
  {
    id: 'PD_ADJUST', label: 'PD adjustment', implemented: true
  },
  {
    id: 'SFB_SETTINGS', label: 'Groove & SFB adjustment', implemented: true
  }
  ];
  // Only documented operator parameters with a modeled effect are editable.
  // Hardware communications remain outside this build; maintenance teaching is implemented separately.
  var PARAMETER_ITEMS = [
  {
    id:'LANGUAGE',key:'language',label:'LANGUAGE',values:['ENGLISH(S)'],readonly:true
  },
  {
    id:'BARCODE',key:'barcode',label:'12) Bar Code memory',values:['None'],readonly:true
  },
  {
    id:'DATA_TRANSFER',key:'dataTransfer',label:'14) Data Transfer',values:['NON'],readonly:true
  },
  {
    id:'SIZE_PLA_MTL',key:'sizePlaMtl',label:'1) Size preset (PLA, MTL)',min:-9.95,max:9.95,step:0.05,evidence:'manual-range; teaching-step-and-application'
  },
  {
    id:'SIZE_PLA_CEL',key:'sizePlaCel',label:'2) Size preset (PLA, CEL)',min:-9.95,max:9.95,step:0.05,evidence:'manual-range; teaching-step-and-application'
  },
  {
    id:'SIZE_GLS_MTL',key:'sizeGlsMtl',label:'3) Size preset (GLS, MTL)',min:-9.95,max:9.95,step:0.05,evidence:'manual-range; teaching-step-and-application'
  },
  {
    id:'SIZE_GLS_CEL',key:'sizeGlsCel',label:'4) Size preset (GLS, CEL)',min:-9.95,max:9.95,step:0.05,evidence:'manual-range; teaching-step-and-application'
  },
  {
    id:'HALF_EYE',key:'halfEyeCheck',label:'13) Half eye check',values:['None','Exec']
  },
  {
    id:'BF_SIDE',key:'bfChuckSide',label:'15) BF ChuckLayout Side',min:-20,max:20,step:1,evidence:'teaching-domain'
  },
  {
    id:'BF_HEIGHT',key:'bfChuckHeight',label:'16) BF ChuckLayout Height',min:-20,max:20,step:1,evidence:'teaching-domain'
  },
  {
    id:'REVERSE_PC',key:'reversePC',label:'18) Reverse PC Grind',values:['None','Exec']
  },
  {
    id:'REVERSE_GLS',key:'reverseGLS',label:'19) Reverse GLS Grind',values:['None','Exec']
  },
  {
    id:'INITIAL_FPD', key:'initialFPD', label:'5) Initial value of FPD', min:30, max:99.5, step:0.5
  },
  {
    id:'INITIAL_PD', key:'initialPD', label:'6) Initial value of PD', min:30, max:99.5, step:0.5
  },
  {
    id:'LAYOUT_PRESET', key:'layoutPreset', label:'7) Layout preset', min:-15, max:15, step:0.1
  },
  {
    id:'MIRROR', key:'mirrorEye', label:'9) Grind by mirror image', values:['R','L']
  },
  {
    id:'EXT_INTERFACE', key:'extInterface', label:'10) Ext. interface', values:['None'], readonly:true
  },
  {
    id:'LAYOUT_MEMORY', key:'layoutMemory', label:'11) Layout memory', values:['None','Exec']
  },
  {
    id:'GLS_SOFT', key:'glassSoft', label:'21) GLS soft grind', values:['None','Exec']
  },
  {
    id:'MEASURE_FLAT',key:'measureFlat',label:'8) Measure in flat edge',values:['None','Exec']
  },
  {
    id:'TILT',key:'tiltEnabled',label:'17) TILT Function',values:['None','Exec']
  },
  {
    id:'REMEASURE',key:'remeasure',label:'20) Meas. after roughing',values:['None','All','PLA']
  },
  {
    id:'MAINTENANCE_MESSAGE',key:'maintenanceMessage',label:'22) Maintenance message',values:['Tank','Wheel','Both','None']
  },
  {
    id:'ADD_SFB',key:'addSFB',label:'23) To add safety bevel',values:['None','Exec']
  }
  ].sort(function(a,b){
    return (parseInt(a.label,10)||0)-(parseInt(b.label,10)||0);
  });
  function parameterValue(state, id) {
    var item = PARAMETER_ITEMS.find(function (p) {
      return p.id === id;
    });
    return item ? state.parameters[item.key] : null;
  }
  // #endregion AUDIT:ENG-01
  // #region AUDIT:ENG-02 加工階段與描形資料
  /* @audit
   * 計數來自本次練習 runs；鏡像保留周長和采集誤差是已標明的二維教學模型。
   */
  function processCounts(state) {
    if(state.service)return copy(state.service.counts);
    var counts = {
      GLS:0, PLA:0, PC:0, POL:0, GROOVE:0, SFB_FRONT:0, SFB_REAR:0, TOTAL:0
    };
    state.runs.forEach(function (run) {
      var mat=run.snapshot.settings.material;
      counts[mat === 'GLS' ? 'GLS' : mat === 'PC' ? 'PC' : 'PLA']++;
      counts.TOTAL++;
      var stages=run.snapshot.executedStages || [];
      if(stages.indexOf('POLISH')>=0)counts.POL++;
      if(stages.indexOf('GROOVE')>=0)counts.GROOVE++;
      if(stages.indexOf('SFB')>=0){
        counts.SFB_REAR++;
        if(run.snapshot.settings.machining.sfbMode==='FR'||['NYL','PNT'].indexOf(run.snapshot.settings.frame)>=0)counts.SFB_FRONT++;
      }
    });
    return counts;
  }
  function pointToOutline(p,points) {
    var best=Infinity;
    points.forEach(function(a,i){
      var b=points[(i+1)%points.length],v=sub(b,a),w=sub(p,a),den=v.x*v.x+v.y*v.y,t=den?Math.max(0,Math.min(1,(w.x*v.x+w.y*v.y)/den)):0;
      best=Math.min(best,norm(sub(p,add(a,mul(v,t)))));
    });
    return best;
  }
  function sampledOutlineDeviation(a,b){
    return Math.max.apply(null,a.map(function(p){
      return pointToOutline(p,b);
    }).concat(b.map(function(p){
      return pointToOutline(p,a);
    })));
  }
  function processingStage(state) {
    if(state.phase==='awaiting')return state.workflow && state.workflow.step;
    if(state.phase!=='running'&&state.phase!=='stopped')return null;
    var plan=state.workflow && state.workflow.plan || [], op=state.snapshot && state.snapshot.operation;
    if(op==='ADD')return plan[Math.min(plan.length-1,Math.floor(state.progress*plan.length))] || 'SFB';
    if(op==='RETOUCH'||op==='RETOUCH_ADD'){
      if(state.progress<.75)return 'RETOUCH';
      var post=plan.filter(function(x){
        return x!=='RETOUCH';
      });
      return post[Math.min(post.length-1,Math.floor((state.progress-.75)*4*post.length))]||'FINISH';
    }
    if(state.progress<.2&&plan.indexOf('MEASURE')>=0)return 'MEASURE';
    if(state.progress<.75)return 'ROUGH';
    var tail=plan.filter(function(x){
      return ['MEASURE','ROUGH'].indexOf(x)<0;
    });
    return tail[Math.min(tail.length-1,Math.floor((state.progress-.75)*4*tail.length))] || 'FINISH';
  }
  function perimeter(points) {
    return points.reduce(function (sum,p,i) {
      return sum+norm(sub(pt(p),pt(points[(i+1)%points.length])));
    },0);
  }
  /* @audit
   * [近似／鏡像] 依選定基準眼鏡像，按各眼二維周長縮放；原始兩眼布局參考另存，避免鏡像形狀取代原框尺寸。
   */
  function processingFrame(frame, trace, baseEye) {
    var result=copy(frame);
    result.contours={
    };
    result.contourCurves={
    };
    ['R','L'].forEach(function (eye) {
      var sourceEye=trace.eyes.length===2 ? baseEye : trace.eyes[0];
      var source=trace.contours[sourceEye], own=trace.contours[eye] || source;
      var scale=eye===sourceEye ? 1 : perimeter(own)/perimeter(source);
      var transform=function(p) {
        return {
          x:p.x*scale*(eye===sourceEye?1:-1),y:p.y*scale
        };
      };
      result.contours[eye]=source.map(transform);
      var curve=trace.contourCurves && trace.contourCurves[sourceEye] || frame.contourCurves && frame.contourCurves[sourceEye];
      if (curve) {
        var next=copy(curve);
        next.segments=curve.segments.map(function(seg) {
          return {
            p0:transform(seg.p0),p1:transform(seg.p1),p2:transform(seg.p2)
          };
        });
        next.maxChordError*=scale;
        next.tolerance*=scale;
        if (LAB.curves) next.bounds=LAB.curves.bounds(next);
        result.contourCurves[eye]=next;
      }
    });
    if(trace.eyes.length===2)result.layoutReferenceFrame={
      contours:copy(trace.contours),contourCurves:copy(trace.contourCurves || frame.contourCurves || {
      }),dbl:frame.dbl
    };
    return result;
  }
  function layoutFrame(frame){
    return frame.layoutReferenceFrame || frame;
  }
  function traceSetupDefaults(){
    return {
      scaleX:1,scaleY:1,rotation:0,fpdError:0
    };
  }
  function acquisition(frame,eye,setup) {
    // External teaching fixture: affine shape disturbance, followed by boxing
    // recentring. No IRIS PRECISION sensor, calibration routine or random noise is inferred.
    var transform=function(p){
      return rotate({
        x:p.x*setup.scaleX,y:p.y*setup.scaleY
      },setup.rotation);
    };
    var curve=frame.contourCurves && frame.contourCurves[eye], model=null;
    var points=contour(frame,eye).map(transform), box;
    if(curve && LAB.curves){
      model=copy(curve);
      model.segments=model.segments.map(function(seg){
        return {
          p0:transform(seg.p0),p1:transform(seg.p1),p2:transform(seg.p2)
        };
      });
      box=LAB.curves.bounds(model);
    }
    else box=bounds(points);
    var recenter=function(p){
      return sub(p,box.center);
    };
    points=points.map(recenter);
    if(model){
      model.segments=model.segments.map(function(seg){
        return {
          p0:recenter(seg.p0),p1:recenter(seg.p1),p2:recenter(seg.p2)
        };
      });
      model.tolerance=Math.min(.002,curve.tolerance);
      var samples=LAB.curves.flatten(model);
      points=samples.points;
      model.maxChordError=samples.maxError;
      model.sampleCount=points.length;
      model.bounds=LAB.curves.bounds(model);
    }
    return {
      points:points,curve:model,transform:function(p){
        return recenter(transform(p));
      }
    };
  }
  function traceLengths(state){
    const calibration=LAB.tracerCalibration.config(state);
    if(calibration.fixture&&calibration.loaded&&calibration.readings)return {R:calibration.readings.R,L:calibration.readings.L};
    var trace=state.trace;
    return {
      R:trace&&trace.completed&&trace.contours.R?perimeter(trace.contours.R):null,L:trace&&trace.completed&&trace.contours.L?perimeter(trace.contours.L):null
    };
  }
  // #endregion AUDIT:ENG-02
  // #region AUDIT:ENG-03 PNT 尺寸聯動與眼點求解
  /* @audit
   * SIZ／FPD 聯動保持教學 DBL；鼻側距離與下緣高度需建立唯一有效交點。
   */
  function pntWidthDelta(state,siz) {
    var frame=activeCase(state).frame;
    return ['R','L'].reduce(function(sum,eye){
      var ps=contour(frame,eye);
      return sum+bounds(compensated(ps,siz)).a-bounds(ps).a;
    },0)/2;
  }
  function rebasePntLink(state){
    state.pntSizeLink=state.settings.frame==='PNT'?{
      zeroFPD:state.settings.fpd-pntWidthDelta(state,state.settings.siz),evidence:'engineering',source:'teaching-model'
    }:null;
  }
  function finishPntLink(previous,state,type,event){
    if(state.settings.frame!=='PNT'){
      state.pntSizeLink=null;
      return;
    }
    var rebase=!previous.pntSizeLink || previous.settings.frame!=='PNT' || type==='POWER_CYCLE' || ((type==='LOAD'||type==='DATA')&&state.trace!==previous.trace) || type==='SET'&&event.field==='fpd' || type==='ADJUST'&&previous.screen==='LAYOUT'&&previous.cursor==='FPD';
    if(rebase){
      rebasePntLink(state);
      return;
    }
    if(state.settings.siz===previous.settings.siz)return;
    var desired=previous.pntSizeLink.zeroFPD+pntWidthDelta(state,state.settings.siz);
    if(!finite(desired)||desired<30-EPS||desired>99.5+EPS){
      state.settings.siz=previous.settings.siz;
      state.settings.fpd=previous.settings.fpd;
      state.feedback={
        kind:'teaching',classification:'operation',text:'PNT 尺寸联动会使镜框中心距超出 30–99.5 mm，已保留先前的尺寸补偿与中心距。'
      };
      return;
    }
    state.settings.fpd=round(desired,8);
    state.pntSizeLink=copy(previous.pntSizeLink);
    if(state.feedback.kind!=='machine')state.feedback.text+=' PNT 已联动 FPD；按两眼补偿轮廓平均 A 的变化保持 DBL，是公开工程近似（4-36 注 9）。';
  }
  function activeCase(state) {
    return state.trace && state.trace.processingFrame ? Object.assign({
    },state.caseData,{
      frame:state.trace.processingFrame
    }) : state.caseData;
  }
  function nasalBoundary(points,y,eye) {
    var xs=[];
    points.forEach(function(p,i) {
      var q=points[(i+1)%points.length];
      if(y<Math.min(p.y,q.y)-EPS||y>Math.max(p.y,q.y)+EPS)return;
      if(Math.abs(q.y-p.y)<EPS){
        if(Math.abs(y-p.y)<EPS)xs.push(p.x,q.x);
        return;
      }
      var t=(y-p.y)/(q.y-p.y);
      if(t>=-EPS&&t<=1+EPS)xs.push(p.x+t*(q.x-p.x));
    });
    return xs.length ? (eye==='R'?Math.min.apply(null,xs):Math.max.apply(null,xs)) : null;
  }
  /* @audit
   * [求解域] 同時滿足鼻側水平距離及正下方高度，僅接受唯一有效根；不存在或多解時傳遞無效座標。
   */
  function eyePointReference(c,settings,eye) {
    var ps=contour(layoutFrame(c.frame),eye), b=bounds(ps), h=settings.height[eye], d=settings.eyePoint[eye], sign=eye==='R'?1:-1;
    // Solve nasal-level distance and height-above-bottom together on the actual
    // polyline. This is a public 2-D construction, not the firmware algorithm.
    var sample=function(x) {
      var low=lowerBoundary(ps,x), y=low==null?NaN:low+h, nasal=nasalBoundary(ps,y,eye);
      return {
        x:x,y:y,f:nasal==null?NaN:x-nasal-sign*d
      };
    };
    var previous=null, roots=[];
    for(var i=0;i<=512;i++) {
      var cur=sample(b.minX+b.a*i/512);
      if(finite(cur.f)&&Math.abs(cur.f)<1e-7)roots.push(cur);
      if(previous&&finite(cur.f)&&finite(previous.f)&&cur.f*previous.f<0) {
        var lo=previous,hi=cur;
        for(var j=0;j<45;j++){
          var mid=sample((lo.x+hi.x)/2);
          if(!finite(mid.f))break;
          if(lo.f*mid.f<=0)hi=mid;
          else lo=mid;
        }
        var solved=sample((lo.x+hi.x)/2);
        if(finite(solved.f)&&Math.abs(solved.f)<1e-5)roots.push(solved);
      }
      previous=cur;
    }
    var distinct=roots.filter(function(p,i){
      return p.y>=-15-EPS&&p.y<=15+EPS&&d>=0&&(i===0||Math.abs(p.x-roots[i-1].x)>1e-4);
    });
    return distinct.length===1 ? {
      x:distinct[0].x,y:distinct[0].y
    } : {
      x:NaN,y:NaN
    };
  }
  // #endregion AUDIT:ENG-03
  // #region AUDIT:ENG-04 數值校驗與二維幾何原語
  /* @audit
   * 數字解析、步長量化、旋轉、boxing、毛坯覆蓋與高度求交共用同一座標約定。
   */
  var copy = function (v) {
    return JSON.parse(JSON.stringify(v));
  };
  var finite = function (n) {
    return typeof n === 'number' && Number.isFinite(n);
  };
  var round = function (n, places) {
    var p = Math.pow(10, places == null ? 6 : places);
    return Math.round(n * p) / p;
  };
  // Parameter values use the documented decimal grid, not a grid anchored to a
  // contour-dependent limit (PD-height limits may have fractional coordinates).
  /* @audit
   * [數值規則] 先找以 0 為原點的合法步長格，再裁入範圍；輪廓導出的非整數上下限不應成為新網格原點。
   */
  function quantizeInRange(value, spec) {
    var first = Math.ceil((spec.min - EPS) / spec.step) * spec.step;
    var last = Math.floor((spec.max + EPS) / spec.step) * spec.step;
    return round(Math.max(first, Math.min(last, Math.round(value / spec.step) * spec.step)));
  }
  function numericInput(value) {
    // Parser guard for accidental exponents; this is a software input boundary,
    // not a machine parameter limit. Actual fields have their narrower domains.
    if (typeof value === 'number') return finite(value) && Math.abs(value) <= 1e6 ? value : null;
    if (typeof value !== 'string' || value.trim() === '') return null;
    // Decimal syntax only; reject whitespace-only, hex, booleans and infinity.
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value.trim())) return null;
    var number = Number(value);
    return finite(number) && Math.abs(number) <= 1e6 ? number : null;
  }
  function optionalNumeric(event, field, fallback) {
    return Object.prototype.hasOwnProperty.call(event, field) ? numericInput(event[field]) : fallback;
  }
  var pt = function (p) {
    return Array.isArray(p) ? {
      x: +p[0], y: +p[1]
    } : {
      x: +p.x, y: +p.y
    };
  };
  var add = function (a, b) {
    return {
      x: a.x + b.x, y: a.y + b.y
    };
  };
  var sub = function (a, b) {
    return {
      x: a.x - b.x, y: a.y - b.y
    };
  };
  var mul = function (a, f) {
    return {
      x: a.x * f, y: a.y * f
    };
  };
  var norm = function (a) {
    return Math.hypot(a.x, a.y);
  };
  function rotate(p, angle) {
    var a = angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return {
      x: p.x * c - p.y * s, y: p.x * s + p.y * c
    };
  }
  function bounds(points) {
    var ps = points.map(pt), xs = ps.map(function (p) {
      return p.x;
    }), ys = ps.map(function (p) {
      return p.y;
    });
    var minX = Math.min.apply(null, xs), maxX = Math.max.apply(null, xs);
    var minY = Math.min.apply(null, ys), maxY = Math.max.apply(null, ys);
    return {
      minX: minX, maxX: maxX, minY: minY, maxY: maxY, a: maxX - minX, b: maxY - minY,
      center: {
        x: (minX + maxX) / 2, y: (minY + maxY) / 2
      }
    };
  }
  function contour(frame, eye) {
    var points = frame.contours ? frame.contours[eye] : frame.eyes[eye].points;
    return points.map(pt);
  }
  function fpd(frame) {
    return (bounds(contour(frame, 'R')).a + bounds(contour(frame, 'L')).a) / 2 + +frame.dbl;
  }
  function boxingCenters(frame, value) {
    var ar = bounds(contour(frame, 'R')).a, al = bounds(contour(frame, 'L')).a;
    var dbl = (value == null ? fpd(frame) : value) - (ar + al) / 2;
    return {
      R: {
        x: ar / 2 + dbl / 2, y: 0
      }, L: {
        x: -al / 2 - dbl / 2, y: 0
      }
    };
  }
  // Exact for straight segments: a convex distance function reaches its maximum
  // at a segment endpoint. Thus every vertex suffices, including concave polygons.
  /* @audit
   * [幾何契約] 折線頂點最大距離加曲線誤差界，得到保守所需直徑；臨界誤差需保留不確定性。
   */
  function coverage(points, center, diameter, curveError) {
    var furthest = null, maxRadius = -Infinity;
    points.map(pt).forEach(function (p) {
      var r = norm(sub(p, center));
      if (r > maxRadius) {
        maxRadius = r;
        furthest = p;
      }
    });
    var requiredDiameter = maxRadius * 2;
    // Each sampled point belongs to the continuous curve. The exact maximum
    // radius lies in [sample maximum, sample maximum + certified chord error].
    // An ample blank is a definite pass, a blank below the sampled maximum is a
    // definite fail, and the small intervening band is explicitly uncertain.
    var error = finite(curveError) && curveError > 0 ? curveError : 0;
    var definiteFailure = diameter / 2 + EPS < maxRadius;
    var definitelyCovered = diameter / 2 + EPS >= maxRadius + error;
    var boundaryUncertain = error > 0 && !definiteFailure && !definitelyCovered;
    return {
      covered: definitelyCovered, boundaryUncertain: boundaryUncertain,
      requiredDiameter: requiredDiameter, requiredDiameterUpper: requiredDiameter + 2 * error,
      radialMargin: diameter / 2 - maxRadius, conservativeRadialMargin: diameter / 2 - maxRadius - error,
      approximationError: error, furthestPoint: furthest, numericTolerance: EPS
    };
  }
  function lowerBoundary(points, x, curve) {
    if (curve && LAB.curves) return LAB.curves.lowerBoundary(curve, x);
    var ps = points.map(pt), ys = [];
    ps.forEach(function (p, i) {
      var q = ps[(i + 1) % ps.length];
      if (x < Math.min(p.x, q.x) - EPS || x > Math.max(p.x, q.x) + EPS) return;
      if (Math.abs(q.x - p.x) < EPS) {
        if (Math.abs(x - p.x) < EPS) ys.push(p.y, q.y);
        return;
      }
      var t = (x - p.x) / (q.x - p.x);
      if (t >= -EPS && t <= 1 + EPS) ys.push(p.y + t * (q.y - p.y));
    });
    return ys.length ? Math.min.apply(null, ys) : null;
  }
  function compensated(points, siz) {
    return points.map(pt).map(function (p) {
      if (!siz) return p;
      var r = norm(p), next = r + siz / 2;
      if (r < EPS || next <= 0) return {
        x: NaN, y: NaN
      };
      return mul(p, next / r);
    });
  }
  function caseById(id) {
    if(id && typeof id==='object') {
      if(!LAB.workorders || !LAB.workorders.create || !id.customWorkorderSpec)throw new Error('Custom cases must be created by LAB.workorders.create.');
      return copy(LAB.workorders.create(id.customWorkorderSpec));
    }
    var list = (LAB.data && LAB.data.cases) || [];
    if (!Array.isArray(list)) list = Object.keys(list).map(function (k) {
      return list[k];
    });
    var c = list.find(function (item) {
      return item.id === id;
    }) || list[0];
    if (!c) throw new Error('LAB.data.cases must contain at least one case.');
    return copy(c);
  }
  function eyeValue(value, eye, fallback) {
    if (finite(value)) return value;
    return value && finite(value[eye]) ? value[eye] : fallback;
  }
  // #endregion AUDIT:ENG-04
  // #region AUDIT:ENG-05 目標、輸入、杯位和加工快照
  /* @audit
   * truthReference 是病例目標；inputReference 是操作者輸入；block 保存真實制塊記錄，三者不可互相覆蓋。
   */
  /* @audit
   * [不可改答案] 只依病例 truth 求目標；不得用當前 PD／高度反寫真值，否則錯誤操作也會被判正確。
   */
  function truthReference(c, eye) {
    var ps = contour(c.frame, eye), b = bounds(ps), pd = c.truth.monoPD || c.truth.pd;
    var heights = c.truth.height || c.truth.heights, centers = boxingCenters(c.frame);
    var x = (eye === 'R' ? pd.R : -pd.L) - centers[eye].x;
    var h = eyeValue(heights, eye, b.b / 2);
    var y = c.truth.heightReference === 'center' ? h : b.minY + h;
    if (c.truth.heightReference === 'PD') {
      var low = lowerBoundary(ps, x, c.frame.contourCurves && c.frame.contourCurves[eye]);
      y = low == null ? NaN : low + h;
    }
    return {
      x: x, y: y
    };
  }
  /* @audit
   * [操作者輸入] 依左右眼、PD、高度形式與布局參考求輸入定位點；不讀隱藏目標以自動糾正面板。
   */
  function inputReference(c, settings, eye) {
    if (settings.fpdForm === 'EYEPOINT') return eyePointReference(c, settings, eye);
    var refFrame=layoutFrame(c.frame);
    var ps = contour(refFrame, eye), b = bounds(ps), centers = boxingCenters(refFrame, settings.fpd);
    var pd = settings.pdForm === 'MONO' ? settings.monoPD[eye] : settings.pd / 2;
    var x = (eye === 'R' ? pd : -pd) - centers[eye].x;
    var h = settings.height[eye], y = h;
    if (settings.heightForm === 'BT') y += b.minY;
    if (settings.heightForm === 'PD') {
      var low = lowerBoundary(ps, x, refFrame.contourCurves && refFrame.contourCurves[eye]);
      y = low == null ? NaN : h + low;
    }
    return {
      x: x, y: y
    };
  }
  function cupFromReference(mode, reference, eye, parameters) {
    if (mode === 'PAS') return mul(reference, -1);
    if (mode === 'BF') {
      var p=parameters || {
      };
      return {
        x:(eye==='R'?-1:1)*(finite(p.bfChuckSide)?p.bfChuckSide:-5), y:finite(p.bfChuckHeight)?p.bfChuckHeight:5
      };
    }
    return {
      x: 0, y: 0
    };
  }
  function currentWorkpiece(state, eye) {
    return state.workpieces && state.workpieces[eye || state.eye];
  }
  function blockMatches(snap) {
    var id = snap.workpieceId || (currentWorkpiece(snap) && currentWorkpiece(snap).id);
    return !!(snap.block && snap.block.eye === snap.eye && id && snap.block.workpieceId === id);
  }
  function blockFeasibility(c, eye, block) {
    var diameter = eyeValue(c.lens.blankDiameter, eye, NaN);
    var offsetData = c.truth.blankCenterOffset || c.lens.blankCenterOffset;
    var center = offsetData && offsetData[eye] ? pt(offsetData[eye]) : {
      x: 0, y: 0
    };
    var cup = block && block.referenceToCup;
    if (!cup || ![cup.x, cup.y, center.x, center.y, diameter, block.angle].every(finite) || diameter <= 0)
    return {
      valid: false, reason: '工件或制块输入必须是有效有限数值。', centerCheckOnly: true
    };
    var distance = norm(sub(cup, center)), radius = diameter / 2;
    if (!finite(distance) || distance > radius + EPS)
    return {
      valid: false, reason: '杯中心位于圆形毛坯之外，无法在该位置制块。请修正定位偏移或换合适毛坯；这不是磨边机传感器检测。', distance: distance, radius: radius, centerCheckOnly: true
    };
    return {
      valid: true, distance: distance, radius: radius, centerCheckOnly: true,
      reason: '仅确认杯中心在毛坯内；完整杯足迹、附着强度及夹具碰撞尚未验证。'
    };
  }
  /* @audit
   * [凍結邊界] 加工啟動時複製病例、設定、杯位、描形與參數，並帶入物理工件 ID 和既有切口歷史。
   */
  function makeSnapshot(state) {
    return {
      ...(LAB.polishing.isPLB(state)?{deviceType:state.deviceType,polishing:copy(state.polishing)}:{}),
      caseId: state.caseId, caseData: copy(state.caseData), eye: state.eye,
      workpieceId: currentWorkpiece(state) && currentWorkpiece(state).id, materialHistory:(currentWorkpiece(state).materialHistory || []).slice(),
      settings: copy(state.settings), block: copy(state.block), mountAngle: state.mountAngle || 0,
      maintenance:copy(state.maintenance),trace: copy(state.trace), fixture:state.fixture, parameters:copy(state.parameters), sizeAdjustment:{
        values:copy(state.sizeAdjustment.values)
      }, bevelAdjustment:{
        value:LAB.bevelAdjustment.value(state)
      }, fcTrace:copy(state.fcTrace || {
      }), sequence: state.sequence, complete: false
    };
  }
  // #endregion AUDIT:ENG-05
  // #region AUDIT:ENG-06 布局與實際工件幾何
  /* @audit
   * 核心入口：分別算輸入布局、實際定位、名義 MIN 和實物覆蓋；layoutValid 不得依賴隱藏答案。
   */
  /* @audit
   * [座標契約] mm；boxing 中心為原點，+x 佩戴者右、+y 向上；杯位與裝夾角共同決定 actualReference。輸出是新幾何物件，不修改輸入。
   */
  function geometry(input) {
    var snap = input.caseData ? input : makeSnapshot(input), c = snap.caseData, eye = snap.eye;
    var inputCase = activeCase(snap), settings = snap.settings, target = truthReference(c, eye), intended = inputReference(inputCase, settings, eye);
    var expectedCup = cupFromReference(settings.layout, intended, eye, snap.parameters);
    var matchingBlock = blockMatches(snap);
    var actualBlock = matchingBlock ? snap.block : null;
    var physicalCup = actualBlock ? actualBlock.referenceToCup : expectedCup;
    var angle = actualBlock ? (actualBlock.angle || 0) + (snap.mountAngle || 0) : 0;
    var correction=LAB.maintenance.offsets(snap);
    angle+=correction.axis;
    var cup = add(intended, expectedCup);
    cup.x+=correction.pd*(eye==='R'?1:-1);
    var actualReference = sub(cup, rotate(physicalCup, angle));
    var offsetData = c.truth.blankCenterOffset || c.lens.blankCenterOffset;
    var rawBlankCenter = offsetData && offsetData[eye] ? pt(offsetData[eye]) : {
      x: 0, y: 0
    };
    var blankCenter = add(actualReference, rotate(rawBlankCenter, angle));
    var effectiveSize=LAB.sizeAdjustment.effectiveSize(snap);
    var original = contour(inputCase.frame, eye), output = compensated(original, effectiveSize);
    var curve = inputCase.frame.contourCurves && inputCase.frame.contourCurves[eye] || null;
    // Nonzero SIZ is explicitly a radial transform of the sampled vertices,
    // defining a polygonal output. It is not an asserted continuous offset curve.
    var outputCurve = effectiveSize === 0 ? curve : null;
    var curveError = outputCurve ? outputCurve.maxChordError : 0;
    var diameter = eyeValue(c.lens.blankDiameter, eye, NaN);
    var positionError = sub(actualReference, target), errorMagnitude = norm(positionError);
    var feasibility = actualBlock ? blockFeasibility(c, eye, actualBlock) : null;
    var layoutValid=[intended.x,intended.y].every(finite)&&output.length>=3&&output.every(function(p){
      return finite(p.x)&&finite(p.y);
    });
    var valid = [intended.x, intended.y, target.x, target.y, physicalCup.x, physicalCup.y,
    cup.x, cup.y, actualReference.x, actualReference.y, blankCenter.x, blankCenter.y,
    diameter, angle, positionError.x, positionError.y, errorMagnitude].every(finite) && diameter > 0 &&
    layoutValid &&
    !(snap.block && !matchingBlock) && (!feasibility || feasibility.valid);
    // Display MIN uses the entered layout and assumes the reference and blank
    // center coincide; actual result coverage uses the independently stored blank.
    // Device layout validity must not depend on hidden job truth or the actual
    // blocking error. In particular an undefined target PD-height is a teaching
    // model limitation, not information available to the machine's LCD / MIN.
    var nominalCoverage = layoutValid ? coverage(output, intended, finite(diameter)&&diameter>0?diameter:0, curveError) : null;
    if(layoutValid && ![nominalCoverage.requiredDiameter,nominalCoverage.requiredDiameterUpper,nominalCoverage.radialMargin].every(finite)){
      layoutValid=false;
      nominalCoverage=null;
    }
    valid=valid&&layoutValid;
    var actualCoverage = valid ? coverage(output, blankCenter, diameter, curveError) : null;
    if (valid && ![actualCoverage.requiredDiameter, actualCoverage.requiredDiameterUpper,
    actualCoverage.radialMargin].every(finite)) {
      valid = false;
      actualCoverage = null;
    }
    var oldLens = c.lens.existingContour && c.lens.existingContour[eye];
    var oldLensPoints = oldLens ? oldLens.map(function(p){
      return add(actualReference,rotate(pt(p),angle));
    }) : null;
    var fcCoverage = oldLensPoints && LAB.machining ? LAB.machining.containsOutline(output,oldLensPoints) : null;
    if(fcCoverage && actualCoverage){
      actualCoverage=Object.assign({
      },actualCoverage,{
        covered:actualCoverage.covered&&fcCoverage.covered,materialSource:'existing-lens',existingOutlineCovered:fcCoverage.covered,existingOutlineMargin:fcCoverage.minimumMargin
      });
    }
    return {
      fcCoverage:fcCoverage,oldLensPoints:oldLensPoints, eye: eye, bounds: bounds(original), points: original, outputPoints: output, target: target,
      inputReference: intended, intendedReference: intended, actualReference: actualReference,
      blankCenter: blankCenter, blankDiameter: diameter, cupCenter: cup,
      frameCenter: {
        x: 0, y: 0
      }, physicalCup: physicalCup, expectedCup: expectedCup,
      blockingMode: actualBlock ? actualBlock.mode : null, angle: angle, valid: valid, layoutValid:layoutValid,
      requiredDiameter: nominalCoverage ? nominalCoverage.requiredDiameter : null,
      actualRequiredDiameter: actualCoverage ? actualCoverage.requiredDiameter : null,
      coverage: actualCoverage, nominalCoverage: nominalCoverage,
      positionError: positionError, positionErrorMagnitude: errorMagnitude,
      referenceKind: c.truth.referenceKind || c.truth.referenceType || ({
        SV: 'optical', BF: 'segment', PAL: 'fitting'
      })[c.lens.type],
      hasPhysicalBlock: !!actualBlock, compensationApproximate: effectiveSize !== 0,
      blockMatches: matchingBlock, blockFeasibility: feasibility,
      curve: curve, outputCurve: outputCurve, contourSamplingError: curve ? curve.maxChordError : 0,
      outputModel: outputCurve ? 'continuous-quadratic-with-certified-sampling' : 'polygon'
    };
  }
  // #endregion AUDIT:ENG-06
  // #region AUDIT:ENG-07 模式相容、截面預設與截面預覽
  /* @audit
   * 先檢查材料／框型／模式組合，再委派 machining；預覽不授權切削，也不產生新工件。
   */
  function support(settings) {
    if(settings.polish&&settings.material==='GLS')return {allowed:false,reason:'GLS 玻璃不支持抛光；请关闭 POL。'};
    if (MATERIALS.indexOf(settings.material) < 0) return {
      allowed: false, kind: 'machine-unsupported', reason: '该镜片材料不在此配置的六种材料标签中。'
    };
    if (FRAMES.indexOf(settings.frame) < 0) return {
      allowed: false, kind: 'machine-unsupported', reason: '未知镜框类别。'
    };
    if ((settings.frame === 'MTL' || settings.frame === 'CEL') && settings.mode === 'FLAT')
    return {
      allowed: false, kind: 'machine-unsupported', reason: '金属／塑料镜框配合自动、引导或全宽双光模式；平边请选择PNT或尼龙绳框。'
    };
    if (settings.frame === 'PNT' && (settings.mode === 'AUT' || settings.mode === 'GUI'))
    return {
      allowed: false, kind: 'machine-unsupported', reason: 'PNT 支持空白平边或 EX；不支持 AUT / GUI 开槽组合。'
    };
    if (settings.frame === 'NYL' && settings.mode !== 'FLAT' && settings.material === 'GLS')
    return {
      allowed:false,kind:'machine-unsupported',reason:'玻璃镜片不可开槽，请选择普通平边模式。'
    };
    if(modesFor(settings.frame).indexOf(settings.mode)<0)return {
      allowed:false,kind:'machine-unsupported',reason:'当前镜框与加工模式组合不受此设备支持。'
    };
    return {
      allowed:true,kind:'implemented-approximation',reason:'已实现操作顺序、参数驱动的二维轮廓与合成曲面截面，不预测真实加工质量。'
    };
  }
  function sectionDefaults() {
    var base=LAB.machining ? LAB.machining.defaults() : {
      curveMode:'AUTO',curve:5,ratio:0.5,pnt:0,tilt:0,tiltBaseAngle:270,depth:0.3,width:0.6,sfbMode:'R',sfbFront:0.2,sfbRear:0.3,bevelDepth:0.8,bevelHalfWidth:0.6
    };
    return Object.assign(base,{
      sfbBevelFront:.2,sfbBevelRear:.3,sfbFlatFront:.2,sfbFlatRear:.3
    });
  }
  var PRESET_KEYS=['depth','width','sfbMode','sfbBevelFront','sfbBevelRear','sfbFlatFront','sfbFlatRear'];
  function machiningPresetDefaults(){
    var defaults=sectionDefaults(),out={
    };
    PRESET_KEYS.forEach(function(k){
      out[k]=defaults[k];
    });
    return out;
  }
  function applyMachiningPresets(state){
    PRESET_KEYS.forEach(function(k){
      state.settings.machining[k]=state.machiningPresets[k];
    });
    selectSFBAmounts(state.settings);
  }
  function selectSFBAmounts(settings){
    var m=settings.machining,bevel=['MTL','CEL'].indexOf(settings.frame)>=0;
    if(!m)return;
    m.sfbFront=bevel?m.sfbBevelFront:m.sfbFlatFront;
    m.sfbRear=bevel?m.sfbBevelRear:m.sfbFlatRear;
  }
  /* @audit
   * [純預覽] 加工中使用 snapshot；成品的普通預覽只展示既有剩料，不因面板改值就切出新槽。
   */
  function machiningPreview(input) {
    var activeSnapshot=input.phase && ['running','stopped','awaiting'].indexOf(input.phase)>=0 && input.snapshot;
    var snap=activeSnapshot || input, stock=currentWorkpiece(snap), materialOnly=!activeSnapshot && !!stock && (stock.status==='processed'||stock.status==='partial');
    if(!LAB.machining)return null;
    var g=geometry(snap), lens=snap.caseData.lens, surf=LAB.machining.getSurface ? LAB.machining.getSurface(lens,snap.eye) : lens.surface && (lens.surface[snap.eye] || lens.surface);
    if(!g.valid || !surf)return null;
    var effective=copy(snap.settings);
    // Size-only retouch does not repeat secondary cuts. Preserve old voids in
    // physical coordinates by intersecting stock history, never redrawing them
    // as fresh grooves/chamfers at the new outline.
    if(snap.skippedSecondary){
      effective.sfb=false;
      if(effective.frame==='NYL'){
        effective.frame='PNT';
        effective.mode='FLAT';
      }
    }
    if(snap.operation==='PARTIAL_ROUGH'||materialOnly){
      effective.sfb=false;
      effective.frame='PNT';
      effective.mode='FLAT';
    }
    var raw=LAB.machining.evaluate({
      points:g.outputPoints.map(function(p){
        return rotate(sub(p,g.actualReference),-g.angle);
      }),outlinePoints:g.outputPoints,surface:surf,edgeProfile:snap.caseData.frame.edgeProfile,settings:effective,bevelOffset:LAB.bevelAdjustment.value(snap)+(LAB.polishing.shape(snap)==='bevel'?LAB.polishing.net(snap,'bevel'):0),secondary:LAB.secondaryCalibration.effects(snap),parameters:snap.parameters || {
      }
    });
    raw.newCut=!materialOnly && LAB.machining.captureCut ? LAB.machining.captureCut(raw) : null;
    if(materialOnly){
      raw.previewMaterialOnly=true;
      raw.assumptions.push('当前预览显示已有工件在输入轮廓处的剩余材料，不假设再次开槽、倒角或改变尖边；只有实际启动对应工序才产生新的切口。');
    }
    var history=snap.materialHistory || (currentWorkpiece(snap) && currentWorkpiece(snap).materialHistory) || [];
    return LAB.machining.combineRemaining && history.length ? LAB.machining.combineRemaining(raw,history) : raw;
  }
  function simulationCursors(state) {
    if(state.screen==='SFB_SETTINGS')return ['DEP','WID','SFB_MODE','SFB_BVL_FRONT','SFB_BVL_REAR','SFB_FLAT_FRONT','SFB_FLAT_REAR'].concat(LAB.secondaryCalibration.items.map(function(i){
      return i.id;
    }));
    var groove=(state.workflow && state.workflow.kind==='groove') || state.screen==='GROOVE';
    var cursors=['NONE','CRV','PNT'];
    if(groove)cursors.push('DEP','WID');
    else if(state.parameters.tiltEnabled==='Exec')cursors.push('TILT');
    return cursors;
  }
  function simulationStops(state,result) {
    var stops=[];
    if(simulationCursors(state).indexOf('TILT')>=0){
      var base=((state.settings.machining.tiltBaseAngle||0)%360+360)%360;
      stops.push({
        id:'BASE',angle:base,index:sectionIndex(result,base)
      },{
        id:'OPPOSITE',angle:(base+180)%360,index:sectionIndex(result,(base+180)%360)
      });
    }
    if(result&&result.sections.length)stops.push({
      id:'THIN',angle:sectionAngle(result,result.thinIndex),index:result.thinIndex
    },{
      id:'THICK',angle:sectionAngle(result,result.thickIndex),index:result.thickIndex
    });
    return stops;
  }
  /* @audit
   * [手冊 4-31] 只有所有已計算截面的尖邊頂點均離邊才觸發整圈確認；局部離邊與無效資料分開處理。
   */
  function bevelEdgeStatus(result){
    if(!result||result.kind!=='bevel'||!result.sections.length)return 'not-applicable';
    var valid=result.sections.every(function(q){
      return finite(q.apex)&&finite(q.front)&&finite(q.back);
    });
    if(!valid)return 'unknown';
    var outside=result.sections.filter(function(q){
      return q.apex<q.front-EPS||q.apex>q.back+EPS;
    }).length;
    return outside===0?'inside':outside===result.sections.length?'all-outside':'partly-outside';
  }
  function sectionAngle(result,index) {
    var p=result && result.sections[index] && (result.sections[index].outlinePoint || result.sections[index].point);
    return p?(Math.atan2(p.y,p.x)*180/Math.PI+360)%360:0;
  }
  function sectionIndex(result,angle) {
    if(!result || !result.sections.length)return 0;
    var best=Infinity,idx=0;
    result.sections.forEach(function(x,i){
      var d=Math.abs(((sectionAngle(result,i)-angle+540)%360)-180);
      if(d<best){
        best=d;
        idx=i;
      }
    });
    return idx;
  }
  // #endregion AUDIT:ENG-07
  // #region AUDIT:ENG-08 不可逆材料限制與結果評估
  /* @audit
   * 重修必須保留物理定位並只減材；evaluate 對凍結快照生成分項教學檢查。
   */
  /* @audit
   * [修邊前提] 比較物理制塊及定位條件，排除允許變動的尺寸／二次工序欄位；PNT 需扣回聯動 FPD。
   */
  function samePlacement(a,b) {
    var x=copy(a.settings),y=copy(b.settings);
    if(x.frame==='PNT'&&y.frame==='PNT'){
      x.fpd=round(x.fpd-pntWidthDelta(a,x.siz),6);
      y.fpd=round(y.fpd-pntWidthDelta(b,y.siz),6);
    }
    ['siz','mode','sfb','machining'].forEach(function(k){
      delete x[k];
      delete y[k];
    });
    var bp=a.parameters||{
    },bq=b.parameters||{
    },bfSame=x.layout!=='BF'||(bp.bfChuckSide===bq.bfChuckSide&&bp.bfChuckHeight===bq.bfChuckHeight);
    return bfSame&&JSON.stringify(x)===JSON.stringify(y)&&a.mountAngle===b.mountAngle&&JSON.stringify(a.block)===JSON.stringify(b.block);
  }
  function remainingCoverage(snapshot,oldRun) {
    if(!oldRun || !LAB.machining)return {
      covered:false,reason:'没有可验证的旧轮廓。'
    };
    var ng=geometry(snapshot),og=oldRun.result.geometry;
    var target=ng.outputPoints.map(function(p){
      return rotate(sub(p,ng.actualReference),-ng.angle);
    });
    var existing=og.outputPoints.map(function(p){
      return rotate(sub(p,og.actualReference),-og.angle);
    });
    return LAB.machining.containsOutline(target,existing);
  }
  function orientationAssessment(snapshot,g){
    var lens=snapshot.caseData.lens,angularDistance=function(a){
      return Math.abs(((a+180)%360+360)%360-180);
    },angle=angularDistance(g.angle),aligned=angle<=.1;
    var mountDeviation=angularDistance(snapshot.mountAngle||0),blockDeviation=angularDistance(snapshot.block&&snapshot.block.angle||0),mark=mountDeviation<=.1;
    var rx=lens.prescription && (lens.prescription[snapshot.eye] || lens.prescription),known=!!rx && finite(rx.cylinder);
    var axisError=Math.abs(((g.angle+90)%180+180)%180-90),directional=lens.type==='BF'||lens.type==='PAL';
    var prism=rx && rx.prism,hasPrism=typeof prism==='number'?Math.abs(prism)>EPS:prism && (typeof prism!=='object'||!finite(prism.magnitude)||Math.abs(prism.magnitude)>EPS);
    if(lens.prism)hasPrism=true;
    var result={
      markAlignmentMatches:mark,markDeviationDegrees:mountDeviation,blockingOrientationMatches:blockDeviation<=.1,blockingDeviationDegrees:blockDeviation,totalRotationDegrees:g.angle,axisErrorDegrees:null,opticalOrientationMatches:null,effectKnown:false,reason:''
    };
    if(directional||hasPrism){
      result.effectKnown=true;
      result.opticalOrientationMatches=aligned;
      result.reason=directional?'双光子片和渐进通道具有上下方向，不能按散光轴的 180° 周期处理。':'含棱镜方向信息，旋转会改变其方向；当前只比较方向，未计算视力或棱镜误差量。';
    }
    else if(known&&Math.abs(rx.cylinder)>EPS){
      result.effectKnown=true;
      result.axisErrorDegrees=axisError;
      result.opticalOrientationMatches=axisError<=.1;
      result.reason='单光散光轴以 180° 为周期；此处轴向偏转 '+axisError.toFixed(1)+'°，不据此编造视力或加工处方变化。';
    }
    else if(known){
      result.effectKnown=true;
      result.opticalOrientationMatches=true;
      result.reason='本病例单光处方没有散光或已声明棱镜方向约束；旋转本身不改变该模型的光学方向。定位偏移、非圆旧片覆盖及截面变化仍分别检查。';
    }
    else if(aligned){
      result.effectKnown=true;
      result.opticalOrientationMatches=true;
      result.reason='方向与标记一致；本样本未提供足够处方来评价其他旋转角度的光学后果。';
    }
    else result.reason='缺少可判定方向性的完整处方，不能把违反杯体标记直接换算成确定的光学失败。';
    return result;
  }
  /* @audit
   * [加工評估] 輸入凍結 snapshot；分別報告布局、覆蓋、材料、邊型與模型限制。完成循環不能直接當成整副眼鏡合格。
   */
  function evaluate(snapshot) {
    if (!snapshot) return null;
    var g = geometry(snapshot), c = snapshot.caseData, settings = snapshot.settings, items = [], risks = [], sectionResult=machiningPreview(snapshot);
    var addItem = function (id, status, label, detail) {
      items.push({
        id: id, status: status, label: label, detail: detail
      });
    };
    var positioned = g.valid && g.positionErrorMagnitude <= 0.1 + EPS;
    var materialMatches = settings.material === c.lens.material;
    var structureMatches = settings.frame === (c.frame.type || c.frame.structure);
    var expectedLayout = c.lens.type === 'BF' ? 'BF' : 'ACT';
    var layoutSuitable = settings.layout === expectedLayout || (c.lens.type === 'SV' && settings.layout === 'PAS');
    var orientation=orientationAssessment(snapshot,g),orientationMatches=orientation.opticalOrientationMatches===true;
    var outlineDeviation = g.valid ? sampledOutlineDeviation(g.outputPoints,contour(c.frame,snapshot.eye)) : Infinity;
    var outlineMatches = g.valid && outlineDeviation <= 0.1 + EPS;
    var physicalBlockValid = g.blockMatches && g.blockFeasibility && g.blockFeasibility.valid;
    addItem('workpiece', physicalBlockValid ? 'pass' : 'fail', '工件与制块身份', physicalBlockValid ? '该眼及该工件的制块记录匹配；杯中心位于毛坯内。这只是必要条件，未验证完整杯足迹、粘贴强度或夹具碰撞。' : '缺少与当前眼别及工件身份匹配的有效制块，不能评价为已验证通过。');
    addItem('outline', outlineMatches ? 'pass' : 'fail', '目标轮廓', '当前输出与病例目标的双向采样点至轮廓最大距离为 ' + (finite(outlineDeviation) ? outlineDeviation.toFixed(3) : '不可计算') + ' mm。教学容差为 0.10 mm，并非制造或装配合格标准；本病例未要求额外尺寸补偿。');
    addItem('complete', snapshot.complete ? 'pass' : 'pending', '设备流程', snapshot.complete ? '本次虚拟加工流程已完成；不等于实物加工质量合格。' : '尚未完成加工。');
    var coverageStatus = g.coverage && g.coverage.boundaryUncertain ? 'risk' : g.coverage && g.coverage.covered ? 'pass' : 'fail';
    var coverageDetail = g.coverage ? '采样所需直径 ' + g.actualRequiredDiameter.toFixed(3) + ' mm；现有 ' + g.blankDiameter.toFixed(3) + ' mm；采样径向余量 ' + g.coverage.radialMargin.toFixed(3) + ' mm。' : '输入位置或轮廓无法完成几何计算。';
    if(g.oldLensPoints && g.fcCoverage)coverageDetail='现有材料为旧镜片轮廓，不是重新获得的圆毛坯；新轮廓'+(g.fcCoverage.covered?'全部被覆盖':'有缺料')+'。二维轮廓采样余量 '+g.fcCoverage.minimumMargin.toFixed(3)+' mm。';
    if (g.coverage && g.coverage.approximationError > 0) coverageDetail += '连续曲线所需直径位于 [' + g.coverage.requiredDiameter.toFixed(4) + ', ' + g.coverage.requiredDiameterUpper.toFixed(4) + '] mm；已计入最大 ' + g.coverage.approximationError.toFixed(6) + ' mm 的曲线采样误差界。';
    if (g.coverage && g.coverage.boundaryUncertain) {
      coverageDetail += '毛坯落在采样边界不确定带内，不能断言覆盖或缺料。';
      risks.push('毛坯覆盖位于曲线采样不确定带。');
    }
    addItem('coverage', coverageStatus, '毛坯覆盖', coverageDetail);
    addItem('position', positioned ? 'pass' : 'fail', '定位参考点', g.valid ? '水平误差 ' + g.positionError.x.toFixed(2) + ' mm，垂直误差 ' + g.positionError.y.toFixed(2) + ' mm。练习判定阈值为 0.10 mm（教学阈值，不是验收标准）。' : '输入或派生几何无效，无法计算定位误差。');
    addItem('orientation-mark',orientation.markAlignmentMatches?'pass':'risk','杯体上方标记操作',orientation.markAlignmentMatches?'杯体与适配器上方标记对齐。':'上方标记偏转 '+orientation.markDeviationDegrees.toFixed(1)+'°，不符合装片方向要求。定位杯倒置可能无法可靠固定；光学对称不代表装夹安全。操作偏差与光学后果分别评价。');
    addItem('orientation-block',orientation.blockingOrientationMatches?'pass':'risk','制块方向操作',orientation.blockingOrientationMatches?'杯与镜片定位标记保持规定方向。':'制块时相对镜片定位标记旋转 '+orientation.blockingDeviationDegrees.toFixed(1)+'°。与装入适配器的角度分别记录；后续反向转动不能抹去这项操作偏差。');
    addItem('orientation',orientation.opticalOrientationMatches===null?'risk':orientationMatches?'pass':'fail','光学方向',orientation.reason);
    addItem('material', materialMatches ? 'pass' : 'risk', '材料选择', materialMatches ? '面板材料与病例实际材料一致。' : '设置 ' + settings.material + '，实际 ' + c.lens.material + '。工艺选择错误；本版不能预测崩边、温升或滑片程度。');
    addItem('frame', structureMatches ? 'pass' : 'risk', '镜框类别', structureMatches ? '面板镜框类别与病例一致。' : '设置 ' + settings.frame + '，病例为 ' + (c.frame.type || c.frame.structure) + '；可能选错边型。');
    addItem('reference', layoutSuitable ? 'pass' : 'risk', '定位方式', layoutSuitable ? ({
      SV: '单光镜片使用光学参考点。', BF: '双光使用近用子片顶线中心及 BF 的 UP / OUT 偏置。', PAL: '渐进使用远用配镜定位点，不将其称作统一光心。'
    })[c.lens.type] : '当前布局模式与病例规定定位规则不一致；请核对 ACT / PAS / BF 的装夹位置。');
    if (settings.siz !== 0) addItem('size', 'approximation', '尺寸补偿', 'SIZ ' + settings.siz.toFixed(2) + ' mm：对密采样顶点的极径加 SIZ/2，输出由这些顶点和线段组成。这不是精确的曲线偏移，也不能据此判定装框松紧。');
    if (snapshot.block && c.lens.material === 'PC' && snapshot.block.cup !== 'lens') {
      risks.push('聚碳酸酯镜片使用了吸附式杯；应改用粘贴式定位杯，以减少加工中的移动风险。');
      addItem('cup', 'risk', '杯型', risks[risks.length - 1]);
    }
    if(c.lens.ex && settings.mode!=='EX'){
      risks.push('实际工件为全宽双光片，却未选择对应模式。此项根据工单进行教学比对，设备不会自动识别镜片类型。');
      addItem('ex-mode','risk','EX 镜片加工模式',risks[risks.length-1]);
    }
    if(c.lens.ex && snapshot.block && snapshot.block.cup!=='lens'){
      risks.push('EX 镜片须使用 lens cup；suction cup 不能可靠固定其凸面（4-32、4-39、4-47）。');
      addItem('ex-cup','risk','EX 杯型',risks[risks.length-1]);
    }
    var computationRiskCount=risks.length;
    var fixtureResult=fixtureCheck(snapshot);
    if(fixtureResult.available){
      addItem('fixture',fixtureResult.selectedFits?'approximation':'risk','夹具轮廓与加工范围',fixtureResult.detail+' 当前 '+fixtureResult.fixture+'，轮廓余量 '+fixtureResult.selectedMargin.toFixed(3)+' mm。'+(fixtureResult.belowDocumentedVertical?'低于半眼配置的最小垂直加工尺寸。':''));
      if(!fixtureResult.selectedFits)risks.push('合成夹具外廓与目标轮廓干涉，或目标低于最小垂直加工尺寸。');
    }
    var pendingOperations = [];
    if (c.lens.material === 'GLS' && snapshot.complete) {
      var bothChamfered=sectionResult&&snapshot.executedStages&&snapshot.executedStages.indexOf('SFB')>=0&&sectionResult.sections.every(function(q){
        return q.sfb&&q.sfb.front>0&&q.sfb.rear>0;
      });
      var glassTask = {
        id: 'glass-edge-chamfer', status: 'pending', label: bothChamfered?'玻璃双面安全倒角已模拟；实物毛刺检查未验证':'玻璃前后缘安全倒角待完成',
        detail: bothChamfered?'合成截面中已去除前后缘角；真实毛刺与表面质量不由此模型验证。':'玻璃加工后须处理前后缘。当前工序未覆盖两侧，请设置前后缘倒角，或在外部完成对应处理。', source: 'teaching-model'
      };
      pendingOperations.push(glassTask);
      risks.push(glassTask.label);
      addItem(glassTask.id, 'risk', glassTask.label, glassTask.detail);
    }
    if(c.frame.type==='NYL'&&snapshot.complete&&settings.mode==='FLAT'){
      var grooveTask={
        id:'grooving-pending',status:'pending',label:'尼龙框沟槽工序待完成',detail:'仅完成平边；根据病例槽宽、槽深和侧壁要求继续开槽，之后仍需验证实际线张力。'
      };
      pendingOperations.push(grooveTask);
      addItem(grooveTask.id,'pending',grooveTask.label,grooveTask.detail);
    }
    if(snapshot.trace && snapshot.trace.mirrorApproximate)addItem('mirror','approximation','镜像与周长','双框按基准眼镜像，并按各眼二维采样周长等比缩放。结果与工单原始左右轮廓分别比较，不把镜像结果视为正确答案。');
    if(snapshot.skippedSecondary)addItem('secondary-cut-residual',sectionResult&&sectionResult.residual&&sectionResult.residual.supported?'approximation':'risk','原沟槽 / 安全边的剩余截面','SIZ 已改变，本次未重开槽或倒安全边。旧切口固定于原工件坐标，当前凸轮廓截面与历次剩余材料取交集；完整范围及误差见截面说明，旧槽残留不等于新的合格沟槽。');
    if(sectionResult){
      addItem('section-model',sectionResult.valid && sectionResult.geometryFits?'approximation':'fail','合成曲面截面',sectionResult.valid?'使用工单独立声明的合成曲面；参数会改变截面，但不能据此判断真实装框质量。'+(sectionResult.issues||[]).map(function(x){
        return x.message;
      }).join('；'):'曲面模型无法求解。');
    }
    var declaredSection=!!(c.frame.edgeProfile&&(c.frame.edgeProfile.bevel||c.frame.edgeProfile.groove)), sectionTarget=sectionResult&&sectionResult.geometricRequirementsMet;
    if(!LAB.machining.completeMaterialCoverage(g) || snapshot.skippedSecondary&&settings.frame==='NYL')sectionTarget=null;
    if(declaredSection || sectionTarget===true || sectionTarget===false)addItem('section-target',sectionTarget===true?'pass':sectionTarget===false?'fail':'risk','病例截面要求','独立病例要求包括尖边深度 / 半宽，或槽宽、槽深及两侧壁余量；'+(sectionTarget===true?'模型内满足。':sectionTarget===false?'至少一项不满足。':'当前缺少可确认的完整截面，要求未验证，不能计为通过。')+'此结论仅限合成几何，不替代装配或张力检验。');
    if(g.oldLensPoints)addItem('old-lens',g.fcCoverage && g.fcCoverage.covered?'pass':'fail','旧镜片余量',g.fcCoverage && g.fcCoverage.covered?'新轮廓全部包含在旧镜片轮廓内。此为二维几何条件，未验证夹具碰撞或旧边型。':'新轮廓超出旧镜片，减材加工不能补回缺失材料。');
    var unknown = ['完整三维轮廓分配与适配', '合成曲面与真实镜片表面 / 边厚的差异', '实物尖边 / 沟槽吻合及装配松紧', '磨削力、温升、崩边与滑片', '实物机测量及误差', '光学度数验收与耐久性'];
    if (c.lens.material === 'GLS') unknown.push('玻璃镜片实物毛刺检查；模型倒角不等于实物安全检查');
    if (c.frame.type === 'PNT') unknown.push('钻孔位置与孔边强度');
    if (c.frame.type === 'NYL') unknown.push('实际尼龙丝截面、张力与装配；仅满足样本槽尺寸仍不能宣布整副合格');
    var planarPass = !!(snapshot.complete && physicalBlockValid && g.coverage && g.coverage.covered && positioned && orientationMatches && outlineMatches && materialMatches && structureMatches && layoutSuitable && !computationRiskCount && (!g.oldLensPoints || g.fcCoverage && g.fcCoverage.covered));
    var knownPass = planarPass && (!fixtureResult.available || fixtureResult.selectedFits) && !(snapshot.skippedSecondary&&settings.frame==='NYL') && (!sectionResult || sectionResult.valid && sectionResult.geometryFits && sectionResult.geometricRequirementsMet!==false) && (!declaredSection || sectionTarget===true);
    var result = {
      ...(LAB.polishing.isPLB(snapshot)?{polishing:LAB.polishing.report(snapshot),deviceType:snapshot.deviceType}:{}),
      fixture:fixtureResult, machining:sectionResult, complete: !!snapshot.complete, geometry: g, coverage: g.coverage, positioned: positioned,
      materialMatches: materialMatches, structureMatches: structureMatches, layoutSuitable: layoutSuitable,
      orientationMatches: orientationMatches, markAlignmentMatches:orientation.markAlignmentMatches, blockingOrientationMatches:orientation.blockingOrientationMatches, opticalOrientationMatches:orientation.opticalOrientationMatches, orientation:orientation, outlineMatches: outlineMatches, outlineDeviation: outlineDeviation,
      knownChecksPassed: knownPass, allManufacturingQualityVerified: false,
      twoDimensionalChecksPassed: planarPass, pendingOperations: pendingOperations, postprocessingPending: pendingOperations.length > 0,
      items: items, checks: items, risks: risks, unknown: unknown,
      summary: knownPass ? (pendingOperations.length ? '已验证的几何项目通过；仍有后续工序或实物检查待完成。' : '已验证的几何项目通过；真实加工与装配质量仍未验证。') : '加工完成与教学检查分开判断，请检查未通过或风险项目。',
      source: '二维覆盖与刚体变换采用几何模型。'
    };
    if(c.frame.assembly){
      var unavailableReason='未加载装配几何模型，明确声明的框槽 / 尼龙线要求尚未验证。';
      var assembly=LAB.assessment&&LAB.assessment.assembly?LAB.assessment.assembly({
        snapshot:snapshot,result:result
      }):{
        available:false,outline:{
          available:false,status:'unknown',reason:unavailableReason
        },engagement:{
          available:false,reason:unavailableReason
        },sectionRequirements:{
          available:false,status:'unknown',detail:unavailableReason
        },fullyVerified:false,limits:[unavailableReason]
      };
      result.assemblyChecks=assembly;
      var outline=assembly.outline,engagement=assembly.engagement,assemblyPass=!!(assembly.available&&outline&&outline.available&&outline.status==='within-model-tolerance'&&engagement&&engagement.available&&engagement.status==='within-model-clearance');
      var definiteFail=outline&&outline.available&&outline.status==='outside-model-tolerance'||engagement&&engagement.available&&engagement.status==='insufficient-model-clearance';
      var assemblyDetail=assemblyPass?'独立声明的轮廓容差与框槽 / 尼龙线截面间隙在当前模型内满足。':definiteFail?'独立声明的轮廓容差或框槽 / 尼龙线间隙至少一项不满足；加工完成不等于达到本工单装配几何要求。':'独立声明的装配几何尚未验证：'+(engagement&&!engagement.available?engagement.reason:!outline||!outline.available?'轮廓比较不可用。':'轮廓误差落在容差不确定带。');
      addItem('assembly-declared',assemblyPass?'pass':definiteFail?'fail':'risk','工单装配几何',assemblyDetail+' 结论限于给定合成几何，不验证实物松紧、保持力或应力。');
      if(!assemblyPass){
        result.knownChecksPassed=false;
        risks.push(assemblyDetail);
        result.summary='加工完成与教学检查分开判断，请检查未通过或风险项目。';
      }
    }
    return result;
  }
  // #endregion AUDIT:ENG-08
  // #region AUDIT:ENG-09 尺寸預設、夾具與框彎
  /* @audit
   * 尺寸銀行和夾具域各自有近似邊界；框彎來自獨立三維點，不從處方捏造。
   */
  function sizePresetKey(settings) {
    if(['MTL','CEL'].indexOf(settings.frame)<0)return null;
    return 'size'+(settings.material==='GLS'?'Gls':'Pla')+(settings.frame==='MTL'?'Mtl':'Cel');
  }
  function applySizePreset(state,trigger) {
    var key=sizePresetKey(state.settings);
    state.settings.siz=key?state.parameters[key]:0;
    state.sizePresetApplication={
      key:key,trigger:trigger,evidence:'engineering',detail:'四组初值的范围为 ±9.95 mm，步长 0.05 mm，在载入或类别变化时应用；PNT与尼龙绳框不套用尖边初值。'
    };
  }
  function fixtureCheck(input) {
    var snap=input.phase&&['running','stopped','awaiting'].indexOf(input.phase)>=0&&input.snapshot?input.snapshot:input,g=geometry(snap);
    var fixtures=LAB.data&&LAB.data.fixtures,chosen=snap.fixture || 'STANDARD';
    if(!fixtures||!fixtures.STANDARD||!fixtures[chosen]||!g.valid||!LAB.machining)return {
      available:false,requiresHalfEye:false,selectedFits:null,evidence:'missing-declared-fixture'
    };
    function envelope(profile){
      var f=profile.footprint || profile,rx=f.width/2,ry=f.height/2;
      return Array.from({
        length:128
      },function(_,i){
        var a=i*Math.PI/64;
        return {
          x:g.cupCenter.x+rx*Math.cos(a),y:g.cupCenter.y+ry*Math.sin(a)
        };
      });
    }
    var standardPoints=envelope(fixtures.STANDARD),selectedPoints=envelope(fixtures[chosen]),standard=LAB.machining.containsOutline(standardPoints,g.outputPoints),selected=LAB.machining.containsOutline(selectedPoints,g.outputPoints);
    var flat=['PNT','NYL'].indexOf(snap.settings.frame)>=0,sfb=snap.settings.sfb,small=chosen==='HALF_EYE';
    var minimum={
      diameter:sfb?(flat?(small?28:34):(small?29:36)):(flat?(small?21:28):(small?22:30)),vertical:small?(sfb?(flat?25:26):(flat?19:20)):null
    };
    var b=bounds(g.outputPoints),dimensionLimit=minimum.vertical!=null&&b.b<minimum.vertical-EPS;
    return {
      available:true,requiresHalfEye:!standard.covered,selectedFits:selected.covered&&!dimensionLimit,standardMargin:standard.minimumMargin,selectedMargin:selected.minimumMargin,fixture:chosen,standardPoints:standardPoints,selectedPoints:selectedPoints,minimumProcessing:minimum,processingRangeFullyVerified:false,diameterCheck:'非圆轮廓未转换为最小直径，未据此验证完整加工范围',belowDocumentedVertical:dimensionLimit,evidence:'engineering',source:'teaching-model',detail:'比较独立声明的椭圆夹具外廓与目标轮廓；不模拟砂轮扫掠、夹具高度或传感器。最小加工尺寸另行检查，不作为夹具实测尺寸。'
    };
  }
  function roughingMotion(state) {
    var snap=state.snapshot,active=!!snap&&processingStage(state)==='ROUGH',p=snap&&snap.parameters||{
    },mat=snap&&snap.settings.material,enabled=mat==='PC'?p.reversePC==='Exec':mat==='GLS'?p.reverseGLS==='Exec':false;
    var reverse=active&&enabled&&state.progress>=.475;
    var elapsed=active?Math.max(0,Math.min(1,(state.progress-.2)/.55)):0,turnProgress=enabled?(elapsed<=.5?elapsed:.5-(elapsed-.5)):elapsed;
    return {
      active:active,enabled:enabled,turnProgress:turnProgress,material:mat||null,direction:active?(reverse?'REVERSE':'FORWARD'):null,contactSide:active?(mat==='GLS'&&enabled?(reverse?'RIGHT':'LEFT'):(state.workflow&&state.workflow.contactSide||'CENTER')):null,evidence:'manual-function; engineering-phase-timing',detail:'粗磨变向会改变转向，玻璃模式还会切换接触侧。动画在粗磨中点切换，不预测轴位、碎屑、粗糙度或实际耗时。'
    };
  }
  function frameCurve(state) {
    var trace=state.trace,raw=trace&&trace.source==='FRAME'&&Array.isArray(trace.eyes)&&trace.eyes.indexOf(state.eye)>=0&&trace.frameCurve3D&&trace.frameCurve3D[state.eye];
    if(!raw||!Array.isArray(raw.points)||raw.points.length<3)return {
      available:false,reason:'当前描形未提供三维框弯坐标。'
    };
    if(raw.points.some(function(p){
      return !p||![p.x,p.y,p.z].every(finite)||p.z<0;
    }))return {
      available:false,reason:'三维坐标包含无效或超出正矢高模型的数值。'
    };
    var n=raw.referenceIndex,szq=0,szz=0;
    raw.points.forEach(function(p){
      if(![p.x,p.y,p.z].every(finite))return;
      var q=p.x*p.x+p.y*p.y+p.z*p.z;
      szq+=p.z*q;
      szz+=p.z*p.z;
    });
    if(!finite(n)||n<=1||szz<EPS)return {
      available:false,reason:'三维坐标或参考折射率不足以拟合。'
    };
    var radius=szq/(2*szz),error=0;
    raw.points.forEach(function(p){
      var inside=radius*radius-p.x*p.x-p.y*p.y;
      if(inside<0){
        error=Infinity;
        return;
      }
      error=Math.max(error,Math.abs(p.z-(radius-Math.sqrt(inside))));
    });
    if(!finite(radius)||radius<=0||!finite(error)||error>.02)return {
      available:false,reason:'三维点不在当前球面拟合适用域内。'
    };
    return {
      available:true,curve:1000*(n-1)/radius,radius:radius,fitError:error,pointCount:raw.points.length,evidence:'engineering',source:raw.sourceIds||[],detail:'由独立三维坐标拟合球面 q=2Rz，再用 F CRV=(n−1)1000/R 换算框弯；该值不是镜片处方。'
    };
  }
  // #endregion AUDIT:ENG-09
  // #region AUDIT:ENG-10 初始狀態與欄位範圍
  /* @audit
   * guided 可載入病例教學初值；independent／custom 從統一初值開始。parameterSpec 定義面板域。
   */
  /* @audit
   * [狀態字典] settings=目前面板；caseData.truth=獨立需求；trace/pendingTrace=目前／待載入描形；block/workpieces=實物身份與杯位。
   * [生命週期] snapshot=本次凍結輸入；workflow=加工分支與確認；simulation=截面顯示；runs/completed=完成記錄；feedback=單次回饋。
   */
  function initial(id, practiceMode, deviceType) {
    practiceMode=['guided','independent','explore'].indexOf(practiceMode)>=0?practiceMode:'guided';
    var c = caseById(id), prefill=practiceMode!=='independent'&&!c.custom, pd = c.truth.monoPD || c.truth.pd, h = c.truth.height || c.truth.heights;
    var settings = {
      fpd: fpd(c.frame), fpdForm: 'FPD', pd: pd.R + pd.L,
      monoPD: copy(pd), pdForm: 'MONO', height: copy(h), heightForm: 'BT', siz: 0,
      layout: c.lens.type === 'BF' ? 'BF' : 'ACT', material: c.lens.material,
      frame: c.frame.type || c.frame.structure, mode: (c.frame.type === 'MTL' || c.frame.type === 'CEL') ? 'AUT' : 'FLAT', sfb: false, fc:false, soft:false, eyePoint:{
        R:0,L:0
      }
    };
    settings.machining=sectionDefaults();
    if (prefill && c.initialSettings) Object.keys(c.initialSettings).forEach(function (key) {
      settings[key] = copy(c.initialSettings[key]);
    });
    settings.machining=Object.assign(sectionDefaults(),settings.machining);
    var custom=prefill&&c.initialSettings&&c.initialSettings.machining,bank=['MTL','CEL'].indexOf(settings.frame)>=0?'sfbBevel':'sfbFlat';
    if(custom&&finite(custom.sfbFront))settings.machining[bank+'Front']=custom.sfbFront;
    if(custom&&finite(custom.sfbRear))settings.machining[bank+'Rear']=custom.sfbRear;
    selectSFBAmounts(settings);
    if(!prefill){
      settings={
        fpd:70,fpdForm:'FPD',pd:62,monoPD:{
          R:31,L:31
        },pdForm:'BIN',height:{
          R:2,L:2
        },heightForm:'CENTER',siz:0,layout:'ACT',material:'PLA',frame:'MTL',mode:'AUT',sfb:false,fc:false,soft:false,eyePoint:{
          R:0,L:0
        },machining:sectionDefaults()
      };
    }
    var initialState = {
      version: 7, practiceMode:practiceMode, reviewedRunIds:[], machiningPresets:machiningPresetDefaults(), fixture:!prefill?'STANDARD':c.initialFixture || 'STANDARD', workflow:null, simulation:{
        cursor:'NONE',angle:0,index:0,rotation:0
      },fcTrace:{
      },mountedEye:null,regrindArm:null, caseId: c.id, caseData: c, eye: 'R', phase: 'idle', loaded: false, trace: null,
      screen: 'LAYOUT', cursor: 'FPD', menuCursor:'COUNTER', paramCursor:'SIZE_PLA_MTL', counterCursor:'GLS',
      memoryAddress:1, memoryDisplayAddress:null, memoryLinkedAddress:null, memory:{
      }, traceSetup:traceSetupDefaults(), pntSizeLink:null, parameters:{
        language:'ENGLISH(S)',barcode:'None',dataTransfer:'NON',sizePlaMtl:0,sizePlaCel:0,sizeGlsMtl:0,sizeGlsCel:0,halfEyeCheck:'Exec',bfChuckSide:-5,bfChuckHeight:5,reversePC:'None',reverseGLS:'None',initialFPD:70,initialPD:62,layoutPreset:2,mirrorEye:'R',extInterface:'None',layoutMemory:'Exec',glassSoft:'None',measureFlat:'Exec',tiltEnabled:'None',remeasure:'None',addSFB:'None',maintenanceMessage:'Both'
      },
      tracerCalibration:LAB.tracerCalibration.defaults(),initialDisplay:null, parametersTouched:{
      }, pendingTrace:null, tracer:null, fpdMeasured:false, fpdLoadStatus:'not-measured', retouchEligible:false, settings: settings, block: null, mounted: false, mountAngle: 0,
      chuckClosed: false, clamped: false, coverClosed: false, progress: 0, snapshot: null, result: null, results: {
      },
      service:LAB.service.defaults(),maintenance:LAB.maintenance.defaults(),sizeAdjustment:{
        values:LAB.sizeAdjustment.defaults(),cursor:'FINISH_PLA_BEVEL',entryValues:null
      },sizeMeasurements:[],bevelAdjustment:{
        value:0,entryValue:null
      },bevelMeasurements:[],
      workpieces: {
        R: {
          id: 'R-1', generation: 1, status: 'blank', block: null
        }, L: {
          id: 'L-1', generation: 1, status: 'blank', block: null
        }
      },
      completed: {
        R: null, L: null
      }, runs: [],
      sequence: 0, history: [], feedback: {
        kind: 'teaching', classification:'operation', text: '先描形，再按读入描形键载入轮廓。工单提供独立的虚构教学目标；可故意设置错误参数，观察加工偏差。'
      }
    };
    if(prefill)PRESET_KEYS.forEach(function(k){
      initialState.machiningPresets[k]=settings.machining[k];
    });
    if(prefill&&c.initialParameters)PARAMETER_ITEMS.forEach(function(p){
      var value=c.initialParameters[p.key];
      if(value==null)return;
      if(p.values&&p.values.indexOf(value)>=0)initialState.parameters[p.key]=value;
      else if(!p.values&&finite(value))initialState.parameters[p.key]=quantizeInRange(value,p);
    });
    if(!prefill||!(c.initialSettings&&Object.prototype.hasOwnProperty.call(c.initialSettings,'siz')))applySizePreset(initialState,'initial');
    if(c.custom)initialState.feedback.text='自定义工单已建立。机器从统一的合法初始设置开始（FPD 70、总 PD 62、中心高度 +2、PLA / MTL / AUT / ACT）；请按工单手动设置，工单真值不会自动填入设备。超出设备输入范围的要求保留为工单限制，不改写答案。';
    rebasePntLink(initialState);
    if(deviceType==='PLB-2R'){initialState.deviceType=deviceType;initialState.settings.polish=false;initialState.polishing=LAB.polishing.defaults();}
    return initialState;
  }
  /* @audit
   * [單位／範圍] mm；小寫 pd 永遠是總 PD，大寫 PD 指游標當前形式，monoPD 是分眼數值。PD／BT 高度界限由中心高度換算。
   */
  function parameterSpec(state, field, eye) {
    var subject = eye && eye !== state.eye ? Object.assign({
    }, state, {
      eye: eye, block: currentWorkpiece(state, eye) && currentWorkpiece(state, eye).block
    }) : state;
    var g = geometry(subject), refFrame=layoutFrame(activeCase(subject).frame),refPoints=contour(refFrame,subject.eye),refCurve=refFrame.contourCurves && refFrame.contourCurves[subject.eye],b = bounds(refPoints), setting = state.settings;
    if (field === 'eyePoint') return {
      min:0, max:99.5, step:0.1, evidence:'approximation', source:'4-17 确认鼻侧水平距离定义；0.1 mm 输入网格为教学约定。'
    };
    if (field === 'fpd' || field === 'FPD') return {
      min: 30, max: 99.5, step: 0.5, evidence: 'manual', source: '3-9'
    };
    if (field === 'pd' || field === 'PD') {
      if (field === 'PD' && setting.pdForm === 'MONO') return {
        min: 15, max: 49.75, step: 0.25, evidence: 'manual', source: '9-2：单眼 PD 15–49.75 mm，0.25 mm 步长。'
      };
      return {
        min: 30, max: 99.5, step: 0.5, evidence: 'manual', source: '3-9'
      };
    }
    if (field === 'monoPD') return {
      min: 15, max: 49.75, step: 0.25, evidence: 'manual', source: '9-2：单眼 PD 范围与 0.25 mm 步长。'
    };
    if (field === 'siz' || field === 'SIZ') return {
      min: -9.95, max: 9.95, step: 0.05, evidence: 'manual', source: '3-10'
    };
    if (field === 'height' || field === 'HEIGHT') {
      if(setting.fpdForm==='EYEPOINT')return {
        min:0,max:99.5,step:0.1,evidence:'approximation',source:'眼点正下方的距离；输入域为 0–99.5 mm，中心高度求解域为 ±15 mm。'
      };
      var base = 0;
      if (setting.heightForm === 'BT') base = b.minY;
      if (setting.heightForm === 'PD') {
        var low = lowerBoundary(refPoints, g.inputReference.x, refCurve);
        if (low == null) return {
          min: null, max: null, step: 0.1, unavailable: true, evidence: 'derived', source: '当前 PD 位置在轮廓之外，PD 高度参考不存在。'
        };
        base = low;
      }
      return {
        min: -15 - base, max: 15 - base, step: 0.1, evidence: setting.heightForm === 'CENTER' ? 'manual' : 'derived', source: '中心高度 ±15.0 mm；BT 与 PD 高度由中心高度换算。'
      };
    }
    return null;
  }
  // #endregion AUDIT:ENG-10
  // #region AUDIT:ENG-11 狀態複製、視圖恢復與高度換算
  /* @audit
   * 已完成 runs 共用不可變記錄；可變欄位先複製。高度形式轉換保留位置但受 0.1 mm 網格約束。
   */
  // 夹轴合拢与镜片已夹紧分开：空载 CHUCK 不产生工件、定位或加工就绪状态。
  var isChuckClosed = LAB.stateAccess.isChuckClosed;
  function phase(state) {
    if (state.phase === 'running' || state.phase === 'stopped' || state.phase === 'complete' || state.phase === 'awaiting') return state.phase;
    if (state.clamped) return 'clamped';
    if (state.mounted) return 'mounted';
    if (state.block) return 'blocked';
    if (state.loaded) return 'loaded';
    return state.trace ? 'traced' : 'idle';
  }
  function modesFor(frame) {
    return frame === 'PNT' ? ['FLAT', 'EX'] : frame === 'NYL' ? ['FLAT', 'AUT', 'GUI', 'EX'] : ['AUT', 'GUI', 'EX'];
  }
  function cycle(values, current, dir) {
    var index = values.indexOf(current);
    return values[(index + (dir || 1) + values.length) % values.length];
  }
  /* @audit
   * [狀態所有權] 先複製可變設定和工作流；已完成 runs/snapshot/result 不在此修改。新增欄位時需檢查是否要加入複製。
   */
  function copyForAction(previous) {
    // Completed runs and their snapshots/results are append-only immutable data.
    // Reuse them rather than copying every historic dense contour on every key.
    return Object.assign({
    }, previous, {
      ...(previous.polishing?{polishing:copy(previous.polishing)}:{}),
      settings: copy(previous.settings), block: copy(previous.block),
      service:copy(previous.service),maintenance:copy(previous.maintenance),reviewedRunIds:(previous.reviewedRunIds || []).slice(), sizeAdjustment:copy(previous.sizeAdjustment),sizeMeasurements:previous.sizeMeasurements.slice(),bevelAdjustment:copy(previous.bevelAdjustment),bevelMeasurements:previous.bevelMeasurements.slice(),feedback: Object.assign({
      }, previous.feedback), history: previous.history.slice(),
      workflow:copy(previous.workflow || null),simulation:copy(previous.simulation || {
        cursor:'NONE',angle:0,index:0,rotation:0
      }),fcTrace:copy(previous.fcTrace || {
      }),regrindArm:copy(previous.regrindArm || null),
      machiningPresets:copy(previous.machiningPresets || machiningPresetDefaults()), parameters:copy(previous.parameters), parametersTouched:copy(previous.parametersTouched), memory:Object.assign({
      },previous.memory), tracer:copy(previous.tracer),
      workpieces: {
        R: Object.assign({
        }, previous.workpieces.R), L: Object.assign({
        }, previous.workpieces.L)
      },
      completed: Object.assign({
      }, previous.completed), results: Object.assign({
      }, previous.results)
    });
  }
  function restoreCurrentView(state) {
    var workpiece = currentWorkpiece(state), run = state.completed[state.eye];
    state.block = copy(workpiece.block);
    if (workpiece.status === 'processed' && run && run.workpieceId === workpiece.id) {
      state.snapshot = run.snapshot;
      state.result = run.result;
      state.progress = 1;
    }
    else {
      state.snapshot = null;
      state.result = null;
      state.progress = 0;
    }
  }
  function convertHeightForm(state, next) {
    var converted = {
    }, maxShift = 0;
    for (var i = 0; i < 2; i++) {
      var eye = ['R', 'L'][i], inputCase = activeCase(state), p = inputReference(inputCase, state.settings, eye);
      var referenceFrame=layoutFrame(inputCase.frame),ps = contour(referenceFrame, eye), curve = referenceFrame.contourCurves && referenceFrame.contourCurves[eye];
      var base = next === 'BT' ? bounds(ps).minY : next === 'PD' ? lowerBoundary(ps, p.x, curve) : 0;
      if (!finite(p.y) || base == null || !finite(base))
      return {
        ok: false, text: '至少一眼缺少有效的高度参考，不能转换。请先修正 PD 或 FPD；教学系统不会补造轮廓下缘。'
      };
      var value = round(Math.round((p.y - base) * 10) / 10), resultingY = value + base;
      if (!finite(resultingY) || resultingY < -15 - EPS || resultingY > 15 + EPS)
      return {
        ok: false, text: '转换并量化至 0.1 mm 后，至少一眼将超出中心高度 ±15 mm；已拒绝转换，请先调整高度。'
      };
      converted[eye] = value;
      maxShift = Math.max(maxShift, Math.abs(resultingY - p.y));
    }
    state.settings.heightForm = next;
    state.settings.height = converted;
    return {
      ok: true, text: '高度参考已切换至 ' + next + '，按 0.1 mm 输入网格量化，定位点最多变化 0.05 mm（本次 ' + maxShift.toFixed(4) + ' mm）。切换采用教学量化规则。'
    };
  }
  /* @audit
   * [輸入一致性] 明確改動總 PD 後，兩眼同步為總值的一半；只切換顯示形式時保留既有非對稱單眼值。
   * FORM 與 SET pdForm 共用轉換，避免輔助輸入繞過同步。此為軟體資料契約，非原廠內部快取宣稱。
   */
  function setPDForm(state, form) {
    if(form==='BIN' && state.settings.pdForm==='MONO')state.settings.pd=round(state.settings.monoPD.R+state.settings.monoPD.L);
    state.settings.pdForm=form;
  }
  function syncEditedPD(state, previousPD) {
    if(state.settings.pd!==previousPD)state.settings.monoPD={
      R:state.settings.pd/2,L:state.settings.pd/2
    };
  }
  /* @audit
   * [手冊 5-3] DATA SET 載入布局時以框心高度預設初始化雙眼，再換算原顯示形式；眼點布局除外。
   * MEM 有獨立的恢復語義，不經過此處。引導病例預填也不能覆蓋操作者在參數頁選定的預設。
   */
  function applyLayoutPreset(state) {
    if(state.settings.fpdForm==='EYEPOINT')return '';
    var form=state.settings.heightForm;
    state.settings.heightForm='CENTER';
    state.settings.height={
      R:state.parameters.layoutPreset,L:state.parameters.layoutPreset
    };
    if(form!=='CENTER'&&!convertHeightForm(state,form).ok)return ' 高度已应用 Layout preset；原高度参考无法有效换算，改以框心高度显示，请核对 PD / FPD。';
    return ' 双眼高度已应用 Layout preset；请按工单核对并输入所需高度。';
  }
  // #endregion AUDIT:ENG-11
  // #region AUDIT:ENG-12 事件分派與加工生命週期
  /* @audit
   * 唯一設備狀態轉移入口。先過凍結／等待／修邊限制，再依事件分支執行，最後統一收尾。
   */
  /* @audit
   * [入口契約] dispatch(previous,event) 回傳下一個 state；沒有 DOM 副作用。RESET 提早返回，其餘事件先經狀態限制，再執行分支，最後記錄歷史。
   */
  /** Pure admission, shared by core/UI: restart never owns a mounted workpiece
   * or a locked processing transaction. No tracing/maintenance cleanup here. */
  /** @param {State} state Read-only. @returns {{allowed:boolean,reason?:string,message?:string}} */
  function powerCycleAdmission(state) {
    if(LAB.polishing.isPLB(state)&&(state.maintenance.dressing.coasting>0||state.maintenance.dressing.wheel==='POLISH'&&state.maintenance.dressing.running))return {allowed:false,reason:'polishing-wheel-moving',message:'抛光轮尚未停稳；先 STOP 并等待惯性结束，再重新启动面板。'};
    if(LAB.tracerCalibration.config(state).fixture)return {allowed:false,reason:'calibration-fixture',message:'面板重启前先取消校准并取出标准件；补偿保留。'};
    if (['running','stopped','awaiting'].includes(state.phase)) return {
      allowed:false,reason:'processing-locked',message:'当前加工快照已锁定；面板重启不能中断或清除当前事务。'
    };
    if (state.mounted || isChuckClosed(state)) return {
      allowed:false,reason:'workpiece-held',message:'面板重启教学需先张开夹具并取出工件；本版不模拟断电中的夹持行为。'
    };
    return {
      allowed:true,reason:null
    };
  }
  /**
   * @param {State} previous Read-only; history and frozen objects may be shared.
   * @param {Event} event Validated by session for public UI/import entry points.
   * @returns {State} New candidate. Rejection may update feedback/sequence/history only.
   * No DOM/network/wall-clock effects. Accepted cancellation is a state transition.
   */
  // The tracer adapter may enter the legacy TRACE/TRACER_PLACE path once, with
  // its scan transaction removed. All other nested dispatch is an ownership
  // violation; fail before another module receives a partly processed state.
  // This counter tracks only the synchronous call stack, never device state.
  var dispatchDepth = 0;
  function dispatch(previous, event) {
    if (dispatchDepth && (dispatchDepth >= 2 || !event || typeof event.type !== 'string' ||
        !['TRACE','TRACER_PLACE'].includes(event.type.toUpperCase()) || !previous ||
        Object.prototype.hasOwnProperty.call(previous,'scan'))) {
      const error = new Error('Unsupported nested device dispatch');
      error.code = 'ENGINE_REENTRY';
      throw error;
    }
    dispatchDepth++;
    try { return dispatchCandidate(previous,event); }
    finally { dispatchDepth--; }
  }
  function dispatchCandidate(previous, event) {
    if (!event || !event.type) return previous;
    if (event.type.toUpperCase()==='POWER_CYCLE') {
      const admission=powerCycleAdmission(previous);
      if (!admission.allowed) {
        const rejected=copyForAction(previous);
        rejected.feedback={
          kind:'teaching',origin:'teaching',classification:'operation',text:admission.message
        };
        rejected.sequence++;
        rejected.history.push({
          n:rejected.sequence,type:'POWER_CYCLE',eye:rejected.eye,text:admission.message
        });
        if(rejected.history.length>120)rejected.history.shift();
        return rejected;
      }
    }
    const calibration=LAB.tracerCalibration.dispatch(previous,event);
    if(calibration)return calibration;
    const tracing=LAB.tracing.dispatch(previous,event);
    if(tracing)return tracing;
    if (event.type === 'RESET') return initial(event.caseData || (event.caseId && event.caseId!==previous.caseId ? event.caseId : previous.caseData.custom ? previous.caseData : previous.caseId), event.practiceMode || previous.practiceMode, previous.deviceType);
    var state = copyForAction(previous), type = event.type.toUpperCase();
    delete state.feedback.sound;
    // A device signal is emitted once per triggering action.
    type = ({
      MENU:'SCREEN',SELECT:'FORM',DATA_SET:'DATA'
    })[type] || type;
    // Only verbatim, sourced device messages below use kind=machine. Narration stays outside LCD.
    var note = function (text, kind) {
      state.feedback = {
        kind: 'teaching', origin:'teaching', classification:'operation', text: text
      };
    };
    var record = function (text) {
      state.sequence += 1;
      state.history.push({
        n: state.sequence, type: type, eye: state.eye, text: text || state.feedback.text
      });
      if (state.history.length > 120) state.history.shift();
    };
    /* @audit
     * [狀態閘門] running/stopped 鎖定加工快照；awaiting 只允許確認與截面操作。UI 的 disabled 不能代替此層校驗。
     */
    var frozen = state.phase === 'running' || state.phase === 'stopped';
    var awaiting=state.phase==='awaiting';
    // [手册 6-1 / 5-3] 尺寸不足属于测量反馈；不能用病例目标代替测量。
    // 未知固件的继续策略不臆造：本教学停在警示，STOP 返回后重新准备。
    if(awaiting && state.workflow?.step==='SIZE_WARNING' && !['STOP','COVER'].includes(type)){
      if(['TICK','SECTION_TICK'].includes(type))return previous;
      note('测量发现镜片尺寸不足：亮线标出缺料部分。请按 STOP 返回，更换镜片或调整布局；本教学不提供强行继续。');
      record();
      return state;
    }
    /* @audit
     * [完成交易] 以 snapshot 評估一次結果，追加 run／切口歷史，並把工件標成 processed；此後材料不能回復毛坯。
     */
    var finish = function () {
      state.progress = 1;
      state.phase = 'complete';
      state.screen = 'LAYOUT';
      state.workflow=null;
      state.simulation.rotation=0;
      state.regrindArm=null;
      state.snapshot = Object.assign({
      }, state.snapshot, {
        complete: true, executedStages:processingPlan(state.snapshot)
      });
      state.result = evaluate(state.snapshot);
      state.results[state.eye] = state.result;
      currentWorkpiece(state).materialHistory=(state.snapshot.materialHistory || []).concat(state.result.machining&&state.result.machining.newCut?[state.result.machining.newCut]:[]);
      currentWorkpiece(state).status = 'processed';
      delete currentWorkpiece(state).partialRun;
      state.retouchEligible=true;
      state.cursor='SIZ';
      var run = {
        runId: 'run-' + (state.runs.length + 1), eye: state.eye, workpieceId: state.snapshot.workpieceId,
        snapshot: state.snapshot, result: state.result
      };
      state.runs = state.runs.concat([run]);
      state.completed[state.eye] = run;
      LAB.service.complete(state,run);
      note('虚拟加工结束，返回 LAYOUT。请先开罩、用手扶住镜片，再松夹取片检查。完成不代表光学定位及实物装配合格。');
    };
    if(LAB.service.handle(state,event,type,note)){
      record();
      return state;
    }
    if (frozen && ['TICK', 'FINISH', 'STOP', 'START', 'COVER', 'POL', 'SCREEN', 'FORM', 'ADJUST', 'TRACE', 'TRACE_STOP', 'TRACER_PLACE', 'TRACE_SETUP'].indexOf(type) < 0) {
      note('当前加工快照已锁定；加工中可为下一副描形。STOP 后可继续，本版未实现中途重新定位。');
      record();
      return state;
    }
    var processed = currentWorkpiece(state).status === 'processed';
    // 维护页不允许同时改变工单或启动加工；SELECT/MENU 保留修改退出，教学撤销恢复进入时副本。
    if(LAB.polishing.handle(state,event,type,note)){record();return state;}
    if(['SIZE_ADJUST','BEVEL_ADJUST'].includes(state.screen)&&!['CURSOR','ADJUST','FORM','SCREEN','SIZE_CANCEL','BEVEL_CANCEL','POWER_CYCLE','TICK','SECTION_TICK'].includes(type)){
      note('先按 SELECT 保存并返回，或撤销本次维护修改，再继续操作。');
      record();
      return state;
    }
    if(LAB.secondaryCalibration.handle(state,event,type,note)){
      record();
      return state;
    }
    if(LAB.maintenance.handle(state,event,type,note)){
      if(type!=='DRESS_TICK')record();
      return state;
    }
    if(awaiting && state.screen==='LAYOUT' && type!=='SCREEN' && type!=='RESET'){
      if(type==='TICK'||type==='SECTION_TICK')return previous;
      record();
      return state;
    }
    if(awaiting && ['START','STOP','SCREEN','CURSOR','FORM','ADJUST','SET_SECTION','SECTION_TICK','TICK','FINISH','COVER','POL'].indexOf(type)<0){
      note('当前为加工确认阶段；布局与实物装夹已锁定。');
      record();
      return state;
    }
    if(processed && state.retouchEligible && (['MATERIAL','FRAME','FC'].indexOf(type)>=0 || (type==='SET'&&['siz','mode'].indexOf(event.field)<0) || (type==='ADJUST'&&state.screen==='LAYOUT'&&state.cursor!=='SIZ'&&state.cursor!=='MEM') || (type==='FORM'&&state.screen==='LAYOUT'))){
      note('修边保留定位；只可改变 SIZ、追加沟槽或 SFB。R/L 两次可取消修边状态并重新粗磨，仍不能增加材料。');
      record();
      return state;
    }
    function awaitSimulation(kind,step){
      state.phase='awaiting';
      state.screen=step==='THICKNESS'?'THICKNESS':kind==='groove'?'GROOVE':'BEVEL';
      state.workflow=Object.assign({
      },state.workflow,{
        kind:kind,step:step || 'SIMULATION'
      });
      state.simulation.cursor='NONE';
      state.simulation.rotation=0;
      state.simulation.stopId='THIN';
      var r=machiningPreview(state);
      state.simulation.index=r?r.thinIndex:0;
      state.simulation.angle=sectionAngle(r,state.simulation.index);
      note(step==='THICKNESS'?'Lacked lens thickness：测量边厚不足。START 查看沟槽模拟，STOP 取消后可选择空白平边。':(state.snapshot&&['ADD','RETOUCH_ADD'].indexOf(state.snapshot.operation)>=0?'使用原加工保留的测量，已停在':'测量完成，已停在')+(kind==='groove'?'沟槽':'尖边')+'模拟。检查截面并调整；START 确认后继续。',step==='THICKNESS'?'machine':'teaching');
    }
    /* @audit
     * [工序規劃] 由框型、模式、測量和追加條件產生階段清單；進度比例是教學時序，並非原機加工秒數。
     */
    function processingPlan(snapshot){
      var st=snapshot.settings,p=snapshot.parameters||{
      },isflat=['NYL','PNT'].indexOf(st.frame)>=0,g=st.frame==='NYL'&&st.mode!=='FLAT';
      if(snapshot.operation==='ADD'||snapshot.operation==='RETOUCH_ADD'){
        var appended=snapshot.operation==='RETOUCH_ADD'?['RETOUCH','FINISH']:[],requested=snapshot.appendedOperations || {
          groove:g,sfb:st.sfb
        };
        if(snapshot.operation==='RETOUCH_ADD'&&LAB.polishing.enabled(snapshot))appended.push('POLISH');
        if(requested.groove)appended.push('GROOVE');
        if(requested.sfb)appended.push('SFB');
        return appended;
      }
      var measure=!(LAB.polishing.isPLB(snapshot)&&snapshot.operation==='RETOUCH')&&(!isflat||p.measureFlat!=='None'||p.addSFB==='Exec'||st.sfb||g),plan=measure?['MEASURE']:[];
      plan.push(snapshot.operation==='RETOUCH'?'RETOUCH':'ROUGH');
      if(measure&&(p.remeasure==='All'&&st.material!=='GLS'||p.remeasure==='PLA'&&['PLA','HPL'].indexOf(st.material)>=0))plan.push('REMEASURE');
      plan.push('FINISH');
      if(LAB.polishing.enabled(snapshot))plan.push('POLISH');
      if(g&&!snapshot.skippedSecondary)plan.push('GROOVE');
      if(st.sfb&&!snapshot.skippedSecondary)plan.push('SFB');
      return plan;
    }
    /* @audit
     * [進度閘門] 處理測量、薄片提示、GUI／EX 確認及完成；粗時間步或 FINISH 也必須停在相同確認關卡。
     */
    function advance(target){
      if(state.phase!=='running')return;
      var w=state.workflow || {
      }, ss=state.snapshot.settings, groove=ss.frame==='NYL'&&ss.mode!=='FLAT';
      var preparationAt=state.snapshot.operation==='RETOUCH_ADD'?.75:.2;
      if(!w.measured && target>=preparationAt){
        w.measured=true;
        state.workflow=w;
        state.progress=preparationAt;
        var measuredGeometry=geometry(state.snapshot);
        if(w.plan.includes('MEASURE')&&measuredGeometry.coverage&&!measuredGeometry.coverage.covered&&!measuredGeometry.coverage.boundaryUncertain){
          state.phase='awaiting';
          state.screen='BEVEL';
          w.step='SIZE_WARNING';
          state.simulation.rotation=0;
          state.simulation.cursor='NONE';
          note('测量发现镜片尺寸不足，缺料轮廓闪烁。按 STOP 返回，再更换镜片或调整布局；不能强行继续。','machine');
          return;
        }
        var sec=machiningPreview(state), needs=ss.mode==='GUI'||(ss.mode==='EX'&&ss.frame!=='PNT');
        if(sec)w.sectionAngles=sec.sections.map(function(q,i){
          return sectionAngle(sec,i);
        });
        if(groove&&sec&&sec.valid){
          var req=state.snapshot.caseData.frame.edgeProfile&&state.snapshot.caseData.frame.edgeProfile.groove;
          var threshold=req?req.width+(req.minFrontWall||0)+(req.minRearWall||0):ss.machining.width+.4;
          state.workflow.thicknessThreshold=threshold;
          if(sec.minThickness<threshold-EPS){
            awaitSimulation('groove','THICKNESS');
            state.feedback={
              kind:'machine',classification:'operation',text:'Lacked lens thickness',teaching:'本练习按槽宽及前后各侧壁要求合计 '+threshold.toFixed(1)+' mm 时触发；此值为教学阈值。'
            };
            return;
          }
        }
        if(needs){
          awaitSimulation(groove?'groove':'bevel');
          return;
        }
        if(['MTL','CEL'].indexOf(ss.frame)>=0)state.screen='BEVEL';
      }
      if(w.guideRequested&&!w.guideConfirmed&&target>=.75){
        state.progress=.75;
        state.settings.mode='GUI';
        state.snapshot=Object.assign({
        },state.snapshot,{
          settings:copy(state.settings)
        });
        awaitSimulation('bevel');
        return;
      }
      if(LAB.service.interrupt(state,target,note))return;
      state.progress=target;
      if(['BEVEL','GROOVE'].indexOf(state.screen)>=0){
        if(!w.sectionAngles){
          var movingSection=machiningPreview(state);
          w.sectionAngles=movingSection?movingSection.sections.map(function(q,i){
            return sectionAngle(movingSection,i);
          }):[];
          state.workflow=w;
        }
        state.simulation.angle=((target-.2)*1080%360+360)%360;
        var bestDistance=Infinity;
        w.sectionAngles.forEach(function(angle,i){
          var distance=Math.abs(((angle-state.simulation.angle+540)%360)-180);
          if(distance<bestDistance){
            bestDistance=distance;
            state.simulation.index=i;
          }
        });
        state.simulation.stopId=null;
      }
      if(target>=1)finish();
    }
    function syncSection(){
      state.simulation.stopId=null;
      state.snapshot=Object.assign({
      },state.snapshot,{
        settings:copy(state.settings)
      });
      if(state.workflow){
        state.workflow.offEdgeAcknowledged=false;
        delete state.workflow.sectionAngles;
      }
    }
    /* @audit
     * [二次加工入口] 先核對同一工件、未改 SIZ、原測量與定位，再決定追加溝槽／SFB；不能藉此重新生出材料。
     */
    function startPostprocess(withRetouch){
      var last=state.completed[state.eye];
      if(!last || !state.retouchEligible || last.workpieceId!==currentWorkpiece(state).id)return false;
      var old=last.snapshot.settings,now=state.settings,groove=now.frame==='NYL'&&now.mode!=='FLAT',hadGroove=old.frame==='NYL'&&old.mode!=='FLAT',sfb=now.sfb;
      if(!groove&&!sfb)return false;
      if((!LAB.maintenance.same(state,last.snapshot)||!LAB.polishing.same(state,last.snapshot))){
        note('维护补偿或教学设备误差已改变；旧片不可追加，请用新试片复测。');
        return true;
      }
      if(['MTL','CEL'].includes(old.frame)&&LAB.bevelAdjustment.value(state)!==LAB.bevelAdjustment.value(last.snapshot)){
        note('尖边校正已改变；旧片追加工序须保持原尖边，请改用新试片复测。');
        return true;
      }
      if(groove&&['AUT','GUI'].indexOf(now.mode)<0){
        note('追加 / 重修沟槽只能选择 AUT 或 GUI（4-38）；EX 不用于追加沟槽。');
        return true;
      }
      if(!state.mounted||!state.clamped||!state.coverClosed||state.mountedEye&&state.mountedEye!==state.eye){
        note('追加工序须同一工件按原方向装回、夹紧并关罩。');
        return true;
      }
      if(LAB.sizeAdjustment.effectiveSize(state)!==LAB.sizeAdjustment.effectiveSize(last.snapshot)){
        if(!withRetouch){
          note('SIZ 或尺寸校正已改变，不能直接追加 / 重修沟槽及安全边。');
          return true;
        }
        return false;
      }
      if(!last.snapshot.parameters || last.snapshot.parameters.addSFB!=='Exec'){
        note('原加工前 To add safety bevel 必须为 Exec，才保留追加工序所需测量（4-38、4-57）。');
        return true;
      }
      if(!support(now).allowed){
        note(support(now).reason);
        return true;
      }
      var proposed=makeSnapshot(state);
      if(!samePlacement(proposed,last.snapshot)){
        note('追加工序必须保留原定位与装夹方向。');
        return true;
      }
      // Appended operations use the measured, already cut edge. A request to
      // change AUT to GUI cannot silently authorise a new beveling pass.
      var saved=old.machining,requested=now.machining,edgeKeys=['curveMode','curve','ratio','pnt','tilt','tiltBaseAngle','bevelDepth','bevelHalfWidth'];
      if(!groove){
        now.mode=old.mode;
        edgeKeys.forEach(function(k){
          requested[k]=saved[k];
        });
      }
      if(hadGroove){
        edgeKeys.forEach(function(k){
          requested[k]=saved[k];
        });
        requested.depth=groove?Math.max(saved.depth,requested.depth):saved.depth;
        requested.width=groove?Math.max(saved.width,requested.width):saved.width;
      }
      proposed.settings=copy(now);
      proposed.operation=withRetouch?'RETOUCH_ADD':'ADD';
      proposed.previousRunId=last.runId;
      proposed.initialMachining=copy(now.machining);
      proposed.appendedOperations={
        groove:groove,sfb:sfb,preserveExistingEdge:!groove || hadGroove
      };
      state.snapshot=proposed;
      state.result=null;
      state.progress=0;
      state.screen='LAYOUT';
      state.phase='running';
      state.workflow={
        plan:processingPlan(proposed),measured:!groove,step:groove?'PREPARE':'APPEND',kind:groove?'groove':'bevel',grooveRetouch:hadGroove,edgeLocked:!groove || hadGroove,minimumMachining:copy(old.machining)
      };
      note(!groove?(withRetouch?'先按原边型修边，再追加安全边。':'仅追加安全边。')+'保留原加工 '+old.mode+' 的边型及曲线；切换 GUI 不会授权重磨尖边或重新开槽。':withRetouch?'先修边，再执行追加工序；已存在的沟槽只可加深 / 加宽。':'执行追加沟槽工序；不会重新生成毛坯或恢复材料。');
      return true;
    }
    switch (type) {
      case 'BEVEL_CANCEL':
      if(state.screen!=='BEVEL_ADJUST'||state.bevelAdjustment.entryValue===null){
        note('当前没有待撤销的尖边维护编辑。');
        break;
      }
      state.bevelAdjustment.value=state.bevelAdjustment.entryValue;
      state.bevelAdjustment.entryValue=null;
      state.screen='MENU';
      note('已撤销本次尖边维护修改。');
      break;
      case 'BEVEL_MEASURE': {
        var bevelRun=state.runs.find(function(r){
          return r.runId===event.runId;
        }),trial=LAB.bevelAdjustment.trial(bevelRun),distance=numericInput(event.value);
        if(state.mounted||isChuckClosed(state)){
          note('请先开罩、手扶松夹并取片，再记录薄处尖边位置。');
          break;
        }
        if(!trial||!finite(distance)||distance<0||distance>trial.thickness){
          note('请选择尖边成品，并输入薄处前表面至尖顶的有效距离（0 至该处边厚）。');
          break;
        }
        state.bevelMeasurements=state.bevelMeasurements.filter(function(m){
          return m.runId!==event.runId;
        }).concat([Object.assign({
        },trial,{
          measured:round(distance,2),error:round(distance-trial.target,2),centerError:round(distance-trial.midpoint,2)
        })]).slice(-32);
        note('已记录尖边位置；负偏差偏前、正偏差偏后。校正不会自动改值，请用新试片复测。');
        break;
      }
      case 'SIZE_CANCEL':
      if(state.screen!=='SIZE_ADJUST'||!state.sizeAdjustment.entryValues){
        note('当前没有待撤销的尺寸维护编辑。');
        break;
      }
      state.sizeAdjustment.values=state.sizeAdjustment.entryValues;
      state.sizeAdjustment.entryValues=null;
      state.screen='MENU';
      note('已撤销本次尺寸维护修改；此前保存的值及加工记录保持。');
      break;
      case 'SIZE_MEASURE': {
        var measuredRun=state.runs.find(function(r){
          return r.runId===event.runId;
        }),measured=numericInput(event.value);
        if(state.mounted||isChuckClosed(state)){
          note('请先开罩、松夹并取出镜片，再记录卡尺测量。');
          break;
        }
        if(!measuredRun||!finite(measured)||measured<=0||measured>200){
          note('请选择已完成记录，并输入 0–200 mm 内的有效实测宽度（不含 0）。');
          break;
        }
        var dimension=LAB.sizeAdjustment.dimensions(measuredRun);
        state.sizeMeasurements=state.sizeMeasurements.filter(function(m){
          return m.runId!==event.runId;
        }).concat([Object.assign({
        },dimension,{
          measured:round(measured,2),error:round(measured-dimension.target,2)
        })]).slice(-32);
        note('已记录尺寸测量；请核对对应材质／边型，调整后用新毛坯试加工复测。测量不会自动改写校正参数。');
        break;
      }
      // #region AUDIT:EVT-01 提交、重啟與換新毛坯
      /* @audit
       * 只重設對應上下文；POWER_CYCLE 保留既有工件及 MEM，NEW_BLANK 必須明確增加工件代次。
       */
      case 'SUBMIT_REVIEW': {
        var reviewed=state.completed[state.eye];
        if(!reviewed||currentWorkpiece(state).status!=='processed'||reviewed.workpieceId!==currentWorkpiece(state).id){
          note('请先完成当前眼的一次加工，再提交检查。');
          break;
        }
        if(state.reviewedRunIds.indexOf(reviewed.runId)<0)state.reviewedRunIds.push(reviewed.runId);
        note('已提交本次练习检查；评分与原因解释属于教学系统，不是磨边机自动检测。');
        state.feedback.classification='evaluation';
        break;
      }
      case 'POWER_CYCLE': {
        // Admission precedes every delegate. Destructive cleanup commits here only.
        delete state.traceRig;
        delete state.scan;
        state.sizeAdjustment.entryValues=null;
        state.bevelAdjustment.entryValue=null;
        var fresh=initial(state.caseData.custom?state.caseData:state.caseId,state.practiceMode,state.deviceType), forms=state.initialDisplay;
        state.settings=copy(fresh.settings);
        applyMachiningPresets(state);
        state.settings.fpd=state.parameters.initialFPD;
        state.settings.pd=state.parameters.initialPD;
        state.settings.monoPD={
          R:state.settings.pd/2,L:state.settings.pd/2
        };
        state.settings.heightForm='CENTER';
        state.settings.height={
          R:state.parameters.layoutPreset,L:state.parameters.layoutPreset
        };
        state.trace=null;
        state.pendingTrace=null;
        state.loaded=false;
        state.memoryDisplayAddress=null;
        state.memoryLinkedAddress=null;
        state.fpdMeasured=false;
        state.fpdLoadStatus='not-measured';
        state.retouchEligible=false;
        state.tracer=null;
        if(forms){
          ['pdForm','layout','material','frame','mode','sfb'].forEach(function(k){
            state.settings[k]=copy(forms[k]);
          });
          if(LAB.polishing.isPLB(state))state.settings.polish=forms.polish===true&&state.settings.material!=='GLS';
          state.eye=forms.eye;
          state.settings.fpdForm=forms.fpdForm;
          if(forms.fpdForm==='EYEPOINT') {
            // The stored display holds formats, not numeric coordinates. A new
            // eye-point entry starts at an explicit teaching value (not truth).
            state.settings.eyePoint={
              R:0,L:0
            };
            state.settings.heightForm='PD';
            state.settings.height={
              R:0,L:0
            };
          }
          else convertHeightForm(state,forms.heightForm);
        }
        applySizePreset(state,'power-cycle');
        state.settings.soft=state.settings.material==='GLS'&&state.settings.layout!=='BF'&&state.parameters.glassSoft==='Exec';
        state.settings.fc=false;
        state.screen='LAYOUT';
        state.cursor='FPD';
        state.phase='idle';
        state.block=copy(currentWorkpiece(state).block);
        state.snapshot=null;
        state.result=null;
        state.progress=0;
        note('面板重新启动：应用保存的显示形式和参数预设，保留 MEM 与已有工件材料；修边上下文清除。眼点初始零值为教学约定，需重新输入。');
        break;
      }
      case 'NEW_BLANK': {
        if (state.mounted || state.clamped) {
          note('先松夹并取出工件，再明确换入新的毛坯。');
          break;
        }
        var generation = currentWorkpiece(state).generation + 1;
        state.workpieces[state.eye] = {
          id: state.eye + '-' + generation, generation: generation, status: 'blank', block: null
        };
        state.block = null;
        state.snapshot = null;
        state.result = null;
        state.progress = 0;
        state.mountAngle = 0;
        state.retouchEligible=false;
        state.phase = state.loaded ? 'loaded' : state.trace ? 'traced' : 'idle';
        note('已换入新的 ' + state.eye + ' 眼毛坯。旧成品及加工快照保留在历史记录；请为新毛坯重新制块。');
        break;
      }
      // #endregion AUDIT:EVT-01
      // #region AUDIT:EVT-02 描形準備與獨立采集
      /* @audit
       * 加工中可取得下一副描形，但 pendingTrace 不得改變正在加工的 snapshot。
       */
      case 'TRACE_SETUP': {
        var nextSetup=Object.assign(traceSetupDefaults(),state.traceSetup),limits={
          scaleX:[.95,1.05],scaleY:[.95,1.05],rotation:[-5,5],fpdError:[-3,3]
        },invalid=false;
        Object.keys(limits).forEach(function(key){
          if(!Object.prototype.hasOwnProperty.call(event,key))return;
          var value=numericInput(event[key]);
          if(value==null||value<limits[key][0]||value>limits[key][1])invalid=true;
          else nextSetup[key]=value;
        });
        if(invalid){
          note('描形教学扰动超出输入范围：X / Y 比例 0.95–1.05，旋转 ±5°，FPD 读数偏差 ±3 mm；本次未应用。');
          break;
        }
        if(state.tracer&&state.tracer.pendingPlacement){
          note('半自动描形已开始，先停止该次描形再改变外部教学条件。');
          break;
        }
        state.traceSetup=nextSetup;
        note('外部描形教学条件已设置；只影响下一次取得的数据。已载入轮廓、病例真值和当前加工快照不变。这是合成测量扰动，不是机器校准菜单。');
        break;
      }
      case 'TRACE_STOP':
      state.tracer=null;
      note('描形已停止，描形针返回；已载入加工单元的数据保持不变。');
      break;
      case 'TRACER_PLACE':
      if(state.tracer && state.tracer.pendingPlacement) {
        state.tracer.placed=true;
        note('已手动把描形针放入框槽；再按当前描形键开始此眼。');
      }
      else note('当前不需要手动落针。');
      break;
      case 'TRACE': {
        if(state.settings.fc && state.loaded && !frozen) {
          if(state.settings.layout!=='ACT'){
            note('简易换框不执行旧镜片轮廓叠加（4-52）。');
            break;
          }
          if(event.source!=='PATTERN'){
            note('FC：将已制块的旧镜片装在样板夹具，使用 PATTERN 描形。');
            break;
          }
          if(!state.block || !blockMatches(state) || state.mounted){
            note('先保留旧镜片的定位标记并制块，再放在外部样板夹具；不能同时装在加工室。');
            break;
          }
          var fcSide=event.side || state.eye;
          if(fcSide==='BOTH'||fcSide!==state.eye){
            note('旧镜片样板描形须按当前眼别的单眼键；双框键无效。');
            break;
          }
          var oldContour=state.caseData.lens.existingContour && state.caseData.lens.existingContour[state.eye];
          if(!oldContour){
            note('此病例没有旧镜片实测轮廓；请选换框病例，不能把圆形毛坯伪造为旧镜片。');
            break;
          }
          state.fcTrace[state.eye]=copy(oldContour);
          note('旧镜片描形完成，自动叠加到新框轮廓；无需 DATA SET。调 PD / 高度检查余量（4-51）。');
          break;
        }
        var source = event.source || ((state.caseData.frame.type === 'NYL' || state.caseData.frame.type === 'PNT') ? 'DUMMY' : 'FRAME');
        if(['FRAME','DUMMY','PATTERN'].indexOf(source)<0) {
          note('未知描形来源。');
          break;
        }
        if (source === 'FRAME' && (state.caseData.frame.type === 'NYL' || state.caseData.frame.type === 'PNT')) {
          note('该样本没有完整框槽供描形针沿行；请使用样板或衬片描形。这里是教学操作限制，不是新增的真机识别能力。');
          break;
        }
        var physicalSide=event.side || (source==='FRAME'?'BOTH':source==='DUMMY'?(state.eye==='R'?'L':'R'):state.eye);
        var side=source==='DUMMY' && physicalSide!=='BOTH' ? (physicalSide==='L'?'R':'L') : physicalSide, eyes=side==='BOTH'?['R','L']:[side];
        if (eyes.some(function (eye) {
          return eye !== 'R' && eye !== 'L';
        })) {
          note('描形眼别必须为 L、BOTH 或 R。');
          break;
        }
        if(source!=='FRAME' && side==='BOTH') {
          note('样板 / 衬片描形须指定 L 或 R，不能使用双框描形键（4-8、4-9）。');
          break;
        }
        if(source==='FRAME' && event.holdMs>=3000) {
          state.tracer={
            source:source,side:side,eyes:eyes,index:0,pendingPlacement:true,placed:false
          };
          note('半自动描形：描形针停在 '+eyes[0]+' 眼起点。手动入槽后再按描形键；此操作属于描形单元（4-5）。');
          break;
        }
        if(state.tracer && state.tracer.pendingPlacement) {
          if(physicalSide!=='BOTH'){
            note('半自动入槽后按双框描形键继续当前眼（4-6）。');
            break;
          }
          if(!state.tracer.placed){
            note('先手动把描形针放入当前框槽，再按描形键。');
            break;
          }
          source=state.tracer.source;
          side=state.tracer.side;
          eyes=state.tracer.eyes;
          if(state.tracer.index<eyes.length-1){
            state.tracer.index++;
            state.tracer.placed=false;
            note('首眼完成。描形针停在另一眼起点；手动入槽后再次按描形键。');
            break;
          }
          state.tracer=null;
        }
        var setup=Object.assign(traceSetupDefaults(),state.traceSetup),acquired={
        };
        eyes.forEach(function(eye){
          const calibrationScale=LAB.tracerCalibration.factor(state,source);
          acquired[eye]=acquisition(state.caseData.frame,eye,Object.assign({},setup,{scaleX:setup.scaleX*calibrationScale,scaleY:setup.scaleY*calibrationScale}));
        });
        if(source==='FRAME' && side==='BOTH' && Math.abs(perimeter(acquired.R.points)-perimeter(acquired.L.points))>=1-EPS){
          state.pendingTrace={
            completed:false,error:'circumference-difference',source:source,eyes:eyes
          };
          note('双框描形周长差达到 1 mm：不能 DATA SET 调入，请单眼描形（4-5）。本版用二维周长作教学近似，不宣称预测真机三维读数。');
          break;
        }
        var traced = {
          source: source, eyes: eyes, frameId: state.caseData.frame.id, contours: {
          }, contourCurves:{
          }, completed: true,
          measuredFPD:source==='FRAME' && side==='BOTH' ? fpd(state.caseData.frame)+setup.fpdError : null,
          acquisitionSetup:copy(setup), mirrorEye:state.parameters.mirrorEye, mirrorApproximate:true,frameCurve3D:source==='FRAME'?{
          }:null
        };
        eyes.forEach(function (eye) {
          var got=acquired[eye];
          traced.contours[eye]=got.points;
          if(got.curve)traced.contourCurves[eye]=got.curve;
          if(source==='FRAME'&&state.caseData.frame.curve3D&&state.caseData.frame.curve3D[eye]){
            var curve3D=copy(state.caseData.frame.curve3D[eye]);
            curve3D.points=curve3D.points.map(function(p){
              var next=got.transform(p);
              return {
                x:next.x,y:next.y,z:p.z
              };
            });
            traced.frameCurve3D[eye]=curve3D;
          }
        });
        traced.processingFrame=processingFrame(state.caseData.frame,traced,state.parameters.mirrorEye);
        // Tracer buffer is independent from the data currently machining.
        state.pendingTrace=traced;
        if(!state.loaded && !frozen){
          state.trace=traced;
          if(!state.mounted)state.phase='traced';
        }
        note('已完成'+(side==='BOTH'?'双眼':side+' 眼')+'描形。'+(traced.measuredFPD==null?'此来源不能测量 FPD，须手动输入或使用眼点布局。':'')+' 按 DATA SET 调入；当前加工快照保持不变。');
        break;
      }
      // #endregion AUDIT:EVT-02
      // #region AUDIT:EVT-03 DATA SET 與 MEM 調用
      /* @audit
       * 短按載入待用描形；MEM 下長按讀指定地址。換資料取消修邊資格，不改實物工件。
       */
      case 'LOAD':
      case 'DATA': {
        if(state.settings.fc)break;
        var recalling=state.screen==='LAYOUT' && state.cursor==='MEM' && (event.longPress || event.holdMs>=1000);
        if(recalling) {
          if(state.parameters.extInterface!=='None'){
            note('内存仅在 Ext. interface = None 时可用。');
            break;
          }
          var saved=state.memory[state.memoryAddress];
          if(!saved){
            note('所选 MEM 地址为空；没有调用数据。');
            break;
          }
          state.trace=copy(saved.trace);
          state.memoryDisplayAddress=state.memoryAddress;
          state.memoryLinkedAddress=state.memoryAddress;
          state.loaded=true;
          state.fpdMeasured=state.trace.measuredFPD!=null;
          state.fpdLoadStatus=!state.fpdMeasured?'not-measured':state.trace.measuredFPD>=30&&state.trace.measuredFPD<=99.5?'applied':'out-of-range';
          state.retouchEligible=false;
          if(state.parameters.layoutMemory==='Exec')Object.assign(state.settings,memorySettings(saved.settings));
          else state.settings.fpd=saved.settings.fpd;
          state.screen='LAYOUT';
          state.phase=state.clamped?'clamped':state.mounted?'mounted':state.block?'blocked':'loaded';
          note('已从 MEM '+String(state.memoryAddress).padStart(3,'0')+' 调出'+(state.parameters.layoutMemory==='Exec'?'轮廓及布局':'轮廓及 FPD')+'。请核对轮廓；工单目标与物理工件未改变。长按确认阈值为 1 秒。');
          state.feedback.sound='double-short';
          break;
        }
        var incoming=state.pendingTrace || state.trace;
        if(incoming && !incoming.completed){
          note('描形数据尚未成功完成，不能载入；请按提示重新描形。');
          break;
        }
        if (!incoming) {
          note('尚无描形数据。先执行框 / 样板 / 衬片描形。');
          break;
        }
        var preferredEye=state.initialDisplay && state.initialDisplay.eye;
        var loadedEye=incoming.eyes.indexOf(preferredEye)>=0 ? preferredEye : incoming.eyes.indexOf(state.eye)>=0 ? state.eye : incoming.eyes[0];
        if (loadedEye !== state.eye && (state.mounted || state.clamped)) {
          note('本次 DATA SET 需要切换显示眼别，但当前仍装有另一眼工件。已保留现有数据；请先松夹取出，再调入。');
          break;
        }
        state.trace=copy(incoming);
        state.pendingTrace=null;
        state.memoryDisplayAddress=null;
        state.memoryLinkedAddress=null;
        // Apply the selected mirror base on data transfer, with 2-D perimeter
        // preservation. IRIS PRECISION's unpublished 3-D resizing remains unmodeled.
        if(state.trace.eyes.length===2) {
          state.trace.mirrorEye=state.parameters.mirrorEye;
          state.trace.processingFrame=processingFrame(state.caseData.frame,state.trace,state.parameters.mirrorEye);
        }
        if(state.settings.frame==='PNT'&&previous.pntSizeLink&&previous.pntSizeLink.zeroFPD>=30&&previous.pntSizeLink.zeroFPD<=99.5)state.settings.fpd=previous.pntSizeLink.zeroFPD;
        state.loaded = true;
        state.fpdMeasured=state.trace.measuredFPD!=null;
        state.fpdLoadStatus=!state.fpdMeasured?'not-measured':state.trace.measuredFPD>=30&&state.trace.measuredFPD<=99.5?'applied':'out-of-range';
        state.retouchEligible=false;
        applyMachiningPresets(state);
        applySizePreset(state,'data-set');
        state.settings.soft=state.settings.material==='GLS'&&state.settings.layout!=='BF'&&state.parameters.glassSoft==='Exec';
        if(state.fpdLoadStatus==='applied')state.settings.fpd=state.trace.measuredFPD;
        if (loadedEye !== state.eye) {
          state.eye = loadedEye;
          restoreCurrentView(state);
        }
        var layoutPresetNote=applyLayoutPreset(state);
        if (currentWorkpiece(state).status !== 'processed') {
          state.snapshot = null;
          state.result = null;
        }
        state.screen='LAYOUT';
        state.phase = state.clamped ? 'clamped' : state.mounted ? 'mounted' : state.block ? 'blocked' : 'loaded';
        if(state.fpdLoadStatus==='out-of-range'){
          note('轮廓已载入，但取得的 FPD '+state.trace.measuredFPD.toFixed(2)+' mm 超出 30–99.5 mm 的布局输入范围；已保留先前合法值，请核对工单与描形。'+layoutPresetNote);
          state.feedback.classification='model-limit';
          break;
        }
        note((state.fpdMeasured?'双框轮廓和实测 FPD 已载入。另一眼使用所选基准眼镜像并保留各眼二维周长（尺寸分配为工程近似）。':'轮廓已载入；此描形未测得 FPD，保留操作者当前输入，必须手动核对。没有读取病例答案补入。')+layoutPresetNote);
        break;
      }
      // #endregion AUDIT:EVT-03
      // #region AUDIT:EVT-04 眼別、游標、畫面與 SELECT
      /* @audit
       * 注意 mountedEye 與顯示 eye 是不同身份；SELECT 依當前畫面有不同含義。
       */
      case 'EYE':
      if ((state.mounted || state.clamped) && !processed && !state.regrindArm) {
        note('先松开夹紧并取出工件，再切换左右眼。本版以此约束明确装入的工件身份。');
        break;
      }
      var requestedEye = event.eye || (state.eye === 'R' ? 'L' : 'R');
      if (requestedEye !== 'R' && requestedEye !== 'L') {
        note('眼别必须为 R 或 L。');
        break;
      }
      if(requestedEye!==state.eye){
        state.retouchEligible=false;
        if(processed&&!state.regrindArm)state.regrindArm={
          eye:state.eye,workpieceId:currentWorkpiece(state).id,count:0
        };
        if(state.regrindArm)state.regrindArm.count++;
      }
      state.eye = requestedEye;
      restoreCurrentView(state);
      state.phase = state.loaded ? 'loaded' : state.trace ? 'traced' : 'idle';
      note('切换到 ' + state.eye + ' 眼。请为这一眼独立制块与装夹。');
      break;
      case 'CURSOR':
      if(state.screen==='BEVEL_ADJUST')break;
      if(state.screen==='SIZE_ADJUST'){
        state.sizeAdjustment.cursor=cycle(LAB.polishing.rows(state,'SIZE_ADJUST',LAB.sizeAdjustment.items).map(function(i){
          return i.id;
        }),state.sizeAdjustment.cursor,event.direction||1);
        break;
      }
      if(awaiting && ['BEVEL','GROOVE'].indexOf(state.screen)>=0 || state.screen==='SFB_SETTINGS'){
        state.simulation.cursor=cycle(simulationCursors(state),state.simulation.cursor,event.direction||1);
        state.simulation.rotation=0;
        note('截面光标：'+state.simulation.cursor,'machine');
        break;
      }
      if(state.screen==='MENU'){
        state.menuCursor=cycle(MENU_ITEMS.map(function(x){
          return x.id;
        }),state.menuCursor,event.direction||1);
        note('菜单：'+state.menuCursor,'machine');
      }
      else if(state.screen==='PARAM'){
        state.paramCursor=cycle(PARAMETER_ITEMS.map(function(x){
          return x.id;
        }),state.paramCursor,event.direction||1);
        note('参数：'+state.paramCursor,'machine');
      }
      else if(state.screen==='COUNTER'){
        state.counterCursor=cycle(['GLS','PLA','PC','POL','GROOVE','SFB_FRONT','SFB_REAR','TOTAL'],state.counterCursor,event.direction||1);
        note('加工计数：'+state.counterCursor,'machine');
      }
      else if(state.screen==='LAYOUT'){
        state.cursor=cycle(state.settings.fpdForm==='EYEPOINT'?CURSORS.filter(function(k){
          return k!=='PD';
        }):CURSORS,state.cursor,event.direction||1);
        note('光标：'+state.cursor,'machine');
      }
      break;
      case 'SCREEN':
      if(state.screen==='BEVEL_ADJUST'){
        state.bevelAdjustment.entryValue=null;
        state.screen='MENU';
        note('尖边维护值已保留；返回 MENU。');
        break;
      }
      if(state.screen==='SIZE_ADJUST'){
        state.sizeAdjustment.entryValues=null;
        state.screen='MENU';
        note('尺寸维护值已保留；返回 MENU。');
        break;
      }
      if(awaiting){
        if(state.screen==='LAYOUT'){
          state.screen=state.workflow.kind==='groove'?'GROOVE':'BEVEL';
        }
        else if(state.workflow.step==='SIMULATION'){
          state.screen='LAYOUT';
        }
        break;
      }
      if(frozen) {
        if(state.phase==='running' && processingStage(state)==='ROUGH' && state.snapshot.settings.mode==='AUT' && ['MTL','CEL'].indexOf(state.snapshot.settings.frame)>=0) {
          state.screen=state.screen==='BEVEL'?'LAYOUT':'BEVEL';
          note('粗磨中的 MENU 可切换布局 / 尖边模拟（3-8）。截面来自病例给定合成曲面，为工程近似。');
        }
        break;
      }
      if(event.holdMs>=5000 && state.screen==='LAYOUT') {
        state.initialDisplay={
        };
        ['fpdForm','pdForm','heightForm','layout','material','frame','mode','sfb'].forEach(function(k){
          state.initialDisplay[k]=copy(state.settings[k]);
        });
        if(LAB.polishing.isPLB(state))state.initialDisplay.polish=state.settings.polish;
        state.initialDisplay.eye=state.eye;
        note('已保存初始显示形式与模式（5-7）；FPD、PD、高度、SIZ 数值不在此功能保存范围。');
        state.feedback.sound='single-short';
        break;
      }
      state.screen=cycle(['LAYOUT','MENU','PARAM'],state.screen);
      note(state.screen==='LAYOUT'?'返回布局画面。':state.screen==='MENU'?'MENU：上下键移动，SELECT 进入所选项目。':'Parameter exchange mode：上下键选项目，加减键改变值；仅列出本版支持的操作员参数。');
      break;
      case 'FORM': {
        if(state.screen==='SFB_SETTINGS'){
          state.screen='MENU';
          note('返回 MENU。','machine');
          break;
        }
        if(frozen){
          if(state.phase==='running'&&processingStage(state)==='ROUGH'&&state.snapshot.settings.mode==='AUT'&&['MTL','CEL'].indexOf(state.snapshot.settings.frame)>=0){
            state.workflow.guideRequested=true;
            note('已请求 GUI；粗磨完成后停在尖边模拟。');
          }
          break;
        }
        if(awaiting&&['BEVEL','GROOVE'].indexOf(state.screen)>=0){
          var sim=state.simulation, mr=machiningPreview(state), mach=state.settings.machining;
          if(state.workflow&&state.workflow.grooveRetouch&&sim.cursor!=='NONE'){
            note('已有沟槽只允许增加 DEP / WID，SELECT 不能改变曲线或位置。');
            break;
          }
          if(sim.cursor==='CRV'){
            var priorMode=mach.curveMode;
            mach.curveMode=cycle(['SPHERE','FRNT','REAR','RATIO'],mach.curveMode==='AUTO'?'SPHERE':mach.curveMode);
            syncSection();
            var curveTest=machiningPreview(state);
            if(curveTest&&curveTest.curveWithinEdge===false){
              mach.curveMode=priorMode;
              syncSection();
              note('该曲线形式超出边缘，保留原值。');
              break;
            }
          }
          else if(sim.cursor==='TILT'){
            var settingBase=mach.tilt===0;
            if(!settingBase)mach.tilt=0;
            else {
              mach.tiltBaseAngle=sim.angle;
              sim.angle=(sim.angle+180)%360;
              sim.index=sectionIndex(mr,sim.angle);
            }
            syncSection();
            if(settingBase)sim.stopId='OPPOSITE';
          }
          else if(sim.cursor==='NONE'&&mr){
            var stops=simulationStops(state,mr),last=stops.findIndex(function(stop){
              return stop.id===sim.stopId&&Math.abs(((stop.angle-sim.angle+540)%360)-180)<1e-6;
            });
            if(last<0)last=stops.findIndex(function(stop){
              return Math.abs(((stop.angle-sim.angle+540)%360)-180)<1e-6;
            });
            var next=stops[(last+1)%stops.length];
            sim.index=next.index;
            sim.angle=next.angle;
            sim.stopId=next.id;
            sim.rotation=0;
          }
          note('SELECT：'+(sim.cursor==='NONE'?(simulationCursors(state).indexOf('TILT')>=0?'按基准 / 对侧 / 最薄 / 最厚顺序切换截面。':'切换薄 / 厚截面。'):sim.cursor==='CRV'?mach.curveMode:'设置倾斜基准。'));
          break;
        }
        if(state.screen==='BEVEL_ADJUST'){
          state.bevelAdjustment.entryValue=null;
          state.screen='MENU';
          note('尖边维护值已保留；下一次加工使用新快照。');
          break;
        }
        if(state.screen==='MENU'&&state.menuCursor==='BEVEL_ADJUST'){
          state.screen='BEVEL_ADJUST';
          state.bevelAdjustment.entryValue=state.bevelAdjustment.value;
          note('Bevel constant：− 向镜片前侧，+ 向后侧；SELECT 保留返回。范围与零点为教学约定。');
          break;
        }
        if(state.screen==='SIZE_ADJUST'){
          state.sizeAdjustment.entryValues=null;
          state.screen='MENU';
          note('尺寸维护值已保留；下次加工使用新快照。');
          break;
        }
        if(state.screen==='COUNTER'){
          state.screen='MENU';
          note('返回 MENU。','machine');
          break;
        }
        if(state.screen==='MENU'&&state.menuCursor==='SIZE_ADJUST'){
          state.screen='SIZE_ADJUST';
          state.sizeAdjustment.entryValues=copy(state.sizeAdjustment.values);
          note('↑ / ↓ 选项，− / ＋ 调整，SELECT 保留并返回；屏外可撤销本次修改。范围和步长为教学约定。');
          break;
        }
        if(state.screen==='MENU') {
          if(state.menuCursor==='SFB_SETTINGS'){
            state.screen='SFB_SETTINGS';
            state.simulation.cursor='DEP';
            note('安全倒角模式与倒角量，使用截面几何模型展示。');
          }
          else if(state.menuCursor==='COUNTER'){
            state.screen='COUNTER';
            note('虚拟设备累计已完成镜片；同一工件修边不重复计片。追加开槽／倒角单独计首次完成；新建练习重置，存档可恢复。此口径为教学约定。');
          }
          else note('所选项目为维护 / 校准功能，本阶段未实现，未进入编辑。');
          break;
        }
        if (state.screen !== 'LAYOUT') break;
        if (state.cursor === 'FPD') {
          var nextForm=cycle(['FPD','DBL','EYEPOINT'],state.settings.fpdForm), inputCase=activeCase(state), refs={
            R:inputReference(inputCase,state.settings,'R'),L:inputReference(inputCase,state.settings,'L')
          };
          if(nextForm==='EYEPOINT') {
            var validEyePoint=true;
            ['R','L'].forEach(function(eye){
              var ps=contour(layoutFrame(inputCase.frame),eye),ref=refs[eye],nasal=nasalBoundary(ps,ref.y,eye),low=lowerBoundary(ps,ref.x);
              if(nasal==null||low==null||!finite(ref.y)){
                validEyePoint=false;
                return;
              }
              state.settings.eyePoint[eye]=round((ref.x-nasal)*(eye==='R'?1:-1),1);
              state.settings.height[eye]=round(ref.y-low,1);
            });
            if(!validEyePoint){
              state.settings=copy(previous.settings);
              note('当前定位点无法转换为轮廓内鼻侧 / 下方距离，未切换。');
              break;
            }
            state.settings.heightForm='PD';
          }
          else if(state.settings.fpdForm==='EYEPOINT') {
            if(![refs.R.x,refs.R.y,refs.L.x,refs.L.y].every(finite)){
              note('眼点布局无唯一解，先修正鼻侧距离与高度。');
              break;
            }
            var centers=boxingCenters(layoutFrame(inputCase.frame),state.settings.fpd);
            state.settings.pdForm='MONO';
            state.settings.monoPD={
              R:refs.R.x+centers.R.x,L:-(refs.L.x+centers.L.x)
            };
          }
          state.settings.fpdForm=nextForm;
          if(nextForm==='EYEPOINT' && ['R','L'].some(function(eye){
            var p=inputReference(inputCase,state.settings,eye);
            return !finite(p.x)||!finite(p.y);
          })) {
            state.settings=copy(previous.settings);
            note('按 0.1 mm 量化后眼点坐标没有唯一有效解，已保留原输入形式；请调整定位后再转换。');
            break;
          }
          note(nextForm==='EYEPOINT'?'眼点布局：输入眼点到同高度鼻侧轮廓的水平距离，及正下方轮廓的高度（4-17）。二维求交和 0.1 mm 网格是工程模型。':'输入形式：'+nextForm+'。');
        }
        else if (state.cursor === 'PD') {
          if(state.settings.fpdForm==='EYEPOINT')break;
          var newForm = state.settings.pdForm === 'BIN' ? 'MONO' : 'BIN';
          setPDForm(state,newForm);
          note(newForm === 'BIN' ? '总 PD 模式按两眼等分计算，无法表达非对称单眼 PD；只切换形式仍保留单眼值，改动总 PD 后按新总值等分。' : '单眼 PD：分别输入桥中心到 R / L 定位参考点的距离。');
        }
        else if (state.cursor === 'HEIGHT') {
          if(state.settings.fpdForm==='EYEPOINT')break;
          var next = cycle(['CENTER', 'PD', 'BT'], state.settings.heightForm);
          note(convertHeightForm(state, next).text);
        }
        else if (state.cursor === 'LAYOUT') {
          state.settings.layout = cycle(LAYOUTS, state.settings.layout);
          note('布局 ' + state.settings.layout + '；制块位置不会随面板设定自动改变。');
        }
        else if(state.cursor==='MEM')note('MEM：加减选择地址，START 保存；长按 DATA SET 调用。');
        break;
      }
      // #endregion AUDIT:EVT-04
      // #region AUDIT:EVT-05 數值調整與直接輔助輸入
      /* @audit
       * SET_SECTION 只允許當前可編輯截面欄位；ADJUST 依畫面與游標調整；SET 仍需同域量化。
       */
      case 'SET_SECTION':
      case 'ADJUST': {
        if(state.screen==='SIZE_ADJUST'){
          var sizeItem=LAB.sizeAdjustment.items.find(function(i){
            return i.id===state.sizeAdjustment.cursor;
          });
          state.sizeAdjustment.values[sizeItem.id]=quantizeInRange(state.sizeAdjustment.values[sizeItem.id]+sizeItem.step*(event.direction<0?-1:1),sizeItem);
          note(sizeItem.label+' = '+state.sizeAdjustment.values[sizeItem.id].toFixed(2)+' mm；'+(sizeItem.kind==='FINISH'?'作用于相应类别下一次加工的成品尺寸，不改当前 SIZ。':'增加粗磨后留给精磨的余量，不改变最终尺寸。')+' 输入域及 0.05 mm 步长为教学约定。');
          break;
        }
        if(state.screen==='BEVEL_ADJUST'){
          var bevelSpec=LAB.bevelAdjustment.spec;
          state.bevelAdjustment.value=quantizeInRange(state.bevelAdjustment.value+bevelSpec.step*(event.direction<0?-1:1),bevelSpec);
          note('Bevel constant '+state.bevelAdjustment.value.toFixed(2)+' mm；− 向前、+ 向后，不改变 PNT / B CRV / SIZ。±2 mm、0.05 mm 步长为教学约定。');
          break;
        }
        if(type==='SET_SECTION' && !(((awaiting&&['BEVEL','GROOVE'].indexOf(state.screen)>=0)||state.screen==='SFB_SETTINGS')&&simulationCursors(state).indexOf(event.field)>=0)){
          note('当前画面没有此截面字段，设置未应用。');
          break;
        }
        if(frozen){
          if(state.phase==='running'&&processingStage(state)==='ROUGH'&&(state.snapshot.settings.material!=='GLS'||LAB.polishing.isPLB(state)&&state.snapshot.parameters.reverseGLS!=='Exec')){
            state.workflow.contactSide=event.direction<0?'LEFT':'RIGHT';
            note((state.snapshot.settings.material==='GLS'?'玻璃':'塑料')+'粗磨接触位置向'+(event.direction<0?'左':'右')+'移动（4-24）；只记录控制方向，不推测切削力或加工质量。');
          }
          break;
        }
        if((awaiting&&['BEVEL','GROOVE'].indexOf(state.screen)>=0)||state.screen==='SFB_SETTINGS'){
          var cursor=type==='SET_SECTION'?event.field:state.simulation.cursor,m=state.screen==='SFB_SETTINGS'?state.machiningPresets:state.settings.machining,direction=event.direction<0?-1:1;
          if(state.screen==='SFB_SETTINGS'&&simulationCursors(state).indexOf(cursor)<0){
            note('此菜单仅设置沟槽初值与 SFB 初值。');
            break;
          }
          var bevelBank=['MTL','CEL'].indexOf(state.settings.frame)>=0;
          var key=({
            CRV:'curve',PNT:'pnt',TILT:'tilt',DEP:'depth',WID:'width',SFB_FRONT:bevelBank?'sfbBevelFront':'sfbFlatFront',SFB_REAR:bevelBank?'sfbBevelRear':'sfbFlatRear',SFB_BVL_FRONT:'sfbBevelFront',SFB_BVL_REAR:'sfbBevelRear',SFB_FLAT_FRONT:'sfbFlatFront',SFB_FLAT_REAR:'sfbFlatRear'
          })[cursor];
          if(cursor==='NONE'){
            state.simulation.rotation=state.simulation.rotation?0:direction;
            note(state.simulation.rotation?'截面指示线开始旋转；再次按加减停止。':'截面指示线已停止。');
            break;
          }
          if(cursor==='SFB_MODE'){
            m.sfbMode=m.sfbMode==='R'?'FR':'R';
            if(state.screen==='SFB_SETTINGS')state.settings.machining.sfbMode=m.sfbMode;
            note('SFB mode '+m.sfbMode);
            break;
          }
          if(!key)break;
          if(state.workflow&&state.workflow.grooveRetouch&&['depth','width'].indexOf(key)<0){
            note('已有沟槽只允许增加 DEP / WID，不能移动或改曲线。');
            break;
          }
          var ranges={
            curve:{
              min:0,max:15,step:.1
            },pnt:{
              min:-15,max:15,step:.1
            },tilt:{
              min:-5,max:5,step:.1
            },depth:{
              min:0,max:.8,step:.1
            },width:{
              min:.6,max:1.2,step:.1
            },sfbFront:{
              min:0,max:1,step:.1
            },sfbRear:{
              min:0,max:1,step:.1
            }
          };
          var specKey=/^sfb.*Front$/.test(key)?'sfbFront':/^sfb.*Rear$/.test(key)?'sfbRear':key;
          var spec=LAB.machining && LAB.machining.specs[specKey] || ranges[specKey],oldMach=copy(m),value=type==='SET_SECTION'?numericInput(event.value):m[key]+direction*spec.step;
          if(value==null)break;
          if(key==='curve'&&m.curveMode==='AUTO'){
            var autoSection=machiningPreview(state);
            m.curveMode='SPHERE';
            if(type!=='SET_SECTION')value=autoSection&&finite(autoSection.effectiveCurve)?autoSection.effectiveCurve:m.curve;
          }
          else if(key==='curve'&&m.curveMode==='RATIO'){
            key='ratio';
            spec=LAB.machining && LAB.machining.specs.ratio || {
              min:.1,max:.9,step:.1
            };
            value=type==='SET_SECTION'?numericInput(event.value):m.ratio+direction*.1;
          }
          m[key]=quantizeInRange(value,spec);
          if(state.screen==='SFB_SETTINGS')state.settings.machining[key]=m[key];
          selectSFBAmounts(state.settings);
          if(state.workflow&&state.workflow.grooveRetouch&&m[key]<state.workflow.minimumMachining[key]-EPS){
            m[key]=state.workflow.minimumMachining[key];
            note('已有沟槽不能填回材料；只可加深 / 加宽。');
            break;
          }
          if(awaiting){
            syncSection();
            var candidate=machiningPreview(state);
            if((key==='curve'||key==='ratio')&&candidate&&candidate.curveWithinEdge===false){
              state.settings.machining=oldMach;
              syncSection();
              note('曲线值已到保持尖边 / 沟槽位于镜片边缘的边界（4-26、4-45）。');
              break;
            }
          }
          note(cursor+' = '+m[key]+'；截面采用公开几何近似，输入范围见来源记录。');
          break;
        }
        if(state.screen==='PARAM') {
          var param=PARAMETER_ITEMS.find(function(p){
            return p.id===state.paramCursor;
          });
          if(!param || param.readonly){
            note((param?param.label:'此参数')+' 在本离线版本中只读；相关支持范围请查看屏外说明。');
            break;
          }
          var old=state.parameters[param.key];
          state.parametersTouched[param.key]=true;
          state.parameters[param.key]=param.values?cycle(param.values,old,event.direction||1):quantizeInRange(old+param.step*(event.direction<0?-1:1),param);
          if(param.key===sizePresetKey(state.settings))applySizePreset(state,'matching-preset-edit');
          note(param.label+' = '+state.parameters[param.key]+(param.key.indexOf('size')===0?(param.key===sizePresetKey(state.settings)?'；匹配银行已应用。应用时机及 0.05 mm 步长为教学约定。':'；已保存非当前类别的预设，当前 SIZ 未改变。0.05 mm 步长为教学约定。'):param.key.indexOf('bfChuck')===0?'；设备期望制块偏移已改变；CE-1 实物杯保持向外/向上 5 mm，错误参数会造成定位误差。±20 mm / 1 mm 为教学输入范围。':param.key==='mirrorEye'?'；下次 DATA SET 生效。':'；下次加工快照生效。'));
          break;
        }
        if (state.screen !== 'LAYOUT') break;
        if(state.cursor==='MEM'){
          state.memoryAddress=Math.max(1,Math.min(100,state.memoryAddress+(event.direction<0?-1:1)));
          note('MEM '+String(state.memoryAddress).padStart(3,'0'),'machine');
          break;
        }
        if (state.cursor === 'LAYOUT') {
          state.settings.layout = cycle(LAYOUTS, state.settings.layout, event.direction || 1);
          note('布局 ' + state.settings.layout + '。物理制块记录保持不变。');
          break;
        }
        var field = ({
          FPD: state.settings.fpdForm==='EYEPOINT'?'eyePoint':'fpd', PD: state.settings.fpdForm==='EYEPOINT'?'eyePoint':state.settings.pdForm === 'MONO' ? 'monoPD' : 'pd', HEIGHT: 'height', SIZ: 'siz'
        })[state.cursor];
        var spec = parameterSpec(state, field), oldValue = field === 'height' || field === 'monoPD' || field === 'eyePoint' ? state.settings[field][state.eye] : state.settings[field];
        if (!spec || spec.unavailable) {
          note('当前 PD 位置没有轮廓下缘，无法调整 PD 高度。请先修正 PD 或 FPD。');
          break;
        }
        var adjusted = quantizeInRange(oldValue + spec.step * (event.direction < 0 ? -1 : 1), spec);
        if (field === 'height' || field === 'monoPD' || field === 'eyePoint') state.settings[field][state.eye] = adjusted;
        else state.settings[field] = adjusted;
        if(field==='pd')syncEditedPD(state,oldValue);
        note(adjusted === oldValue ? '已到参数边界。' : state.cursor + ' = ' + adjusted + ' mm', spec.evidence === 'manual' ? 'machine' : 'teaching');
        break;
      }
      case 'SET': {
        var fieldName = event.field, value = event.value;
        if (fieldName === 'layout' && LAYOUTS.indexOf(value) >= 0) state.settings.layout = value;
        else if (fieldName === 'material' && MATERIALS.indexOf(value) >= 0) { state.settings.material = value; if(value==='GLS'&&LAB.polishing.isPLB(state))state.settings.polish=false; }
        else if (fieldName === 'frame' && FRAMES.indexOf(value) >= 0) {
          state.settings.frame = value;
          state.settings.mode = modesFor(value)[0];
        }
        else if (fieldName === 'mode' && modesFor(state.settings.frame).indexOf(value) >= 0) state.settings.mode = value;
        else if (fieldName === 'pdForm' && ['BIN', 'MONO'].indexOf(value) >= 0) setPDForm(state,value);
        else if (fieldName === 'heightForm' && ['CENTER', 'PD', 'BT'].indexOf(value) >= 0) {
          note(convertHeightForm(state, value).text);
          break;
        }
        else if (fieldName === 'fpdForm' && ['FPD', 'DBL'].indexOf(value) >= 0) state.settings.fpdForm = value;
        else {
          var inputEye = event.eye || state.eye;
          if (inputEye !== 'R' && inputEye !== 'L') {
            note('眼别必须为 R 或 L。');
            break;
          }
          var range = parameterSpec(state, fieldName, inputEye), numeric = numericInput(value);
          if (range && range.unavailable) {
            note('当前 PD 位置没有轮廓下缘，无法设置 PD 高度。请先修正 PD 或 FPD。');
            break;
          }
          if (!range || numeric == null) {
            note('未知参数或无效数值；空输入、非数值与无穷值不会自动改为零。');
            break;
          }
          // Explicit helper editing is quantized to the same domain as panel keys.
          var quantized = quantizeInRange(numeric, range);
          if (fieldName === 'height' || fieldName === 'monoPD' || fieldName === 'eyePoint') state.settings[fieldName][event.eye || state.eye] = quantized;
          else state.settings[fieldName] = quantized;
          if(fieldName==='pd')syncEditedPD(state,previous.settings.pd);
        }
        if(fieldName==='material'||fieldName==='frame')applySizePreset(state,'category-change');
        if (currentWorkpiece(state).status !== 'processed') state.result = null;
        note('已更改 ' + fieldName + '。病例目标与已制块工件保持不变。');
        break;
      }
      // #endregion AUDIT:EVT-05
      // #region AUDIT:EVT-06 材料、模式與功能開關
      /* @audit
       * 按鍵只更改設定，不把實際毛坯變成另一種材料；Type PC 的 POL 不啟用加工。
       */
      case 'MATERIAL':
      if(event.holdMs>=1000) {
        if(state.settings.material!=='GLS'||state.settings.layout==='BF'){
          note('SOFT 仅适用于 GLS，双光 BF 模式不能选择（4-58）。');
          break;
        }
        state.settings.soft=!state.settings.soft;
        note(state.settings.soft?'SOFT 已开启；仅还原操作与指示，未模拟噪音、破裂或切削性能。':'SOFT 已关闭。');
        state.feedback.sound='single-short';
        break;
      }
      state.settings.material=cycle(MATERIALS,state.settings.material);
      if(state.settings.material==='GLS'&&LAB.polishing.isPLB(state))state.settings.polish=false;
      state.settings.soft=state.settings.material==='GLS'&&state.settings.layout!=='BF'&&state.parameters.glassSoft==='Exec';
      applySizePreset(state,'material-change');
      note('材料 '+state.settings.material+'；不会改变毛坯的实际材料。');
      break;
      case 'FC':state.settings.fc=!state.settings.fc;
      state.fcTrace={
      };
      note(state.settings.fc?'FC 已启用：ACT 先描旧镜片并叠加；PAS / BF 为简易换框，保持独立病例目标（4-50）。':'FC 换框模式已关闭。');
      break;
      case 'FRAME': state.settings.frame = cycle(FRAMES, state.settings.frame);
      state.settings.mode = modesFor(state.settings.frame)[0];
      applySizePreset(state,'frame-change');
      note('镜框 ' + state.settings.frame + ' / ' + state.settings.mode);
      break;
      case 'MODE': state.settings.mode = cycle(modesFor(state.settings.frame), state.settings.mode);
      note(support(state.settings).reason);
      break;
      case 'POL': note('Type PC 兼容配置不支持抛光，抛光状态保持关闭。', 'machine');
      break;
      case 'SFB': state.settings.sfb = !state.settings.sfb;
      note(state.settings.sfb ? 'SFB 已开启；按设定在精磨 / 开槽后倒安全边。成品追加需原加工前启用 To add safety bevel 且 SIZ 不变。' : 'SFB 已关闭。');
      break;
      // #endregion AUDIT:EVT-06
      // #region AUDIT:EVT-07 夾具、制塊、裝片、夾緊與隔音罩
      /* @audit
       * 物理杯位和工件 ID 獨立保存；面板改值不會移動杯子。加工中開罩不自動 STOP，依手冊 2-10。
       */
      case 'FIXTURE':
      if(state.mounted||state.clamped){
        note('先松夹、打开隔音罩并取出镜片，再选择教学夹具。');
        break;
      }
      if(['STANDARD','HALF_EYE'].indexOf(event.fixture)<0){
        note('未知教学夹具。');
        break;
      }
      state.fixture=event.fixture;
      note('教学工位已选择 '+event.fixture+' 适配器、夹头及杯的组合；不模拟拆装维修。合成外廓用于几何检查，不能证明真实夹具安全。');
      break;
      case 'BLOCK': {
        if (!state.loaded) {
          note('先载入轮廓后再进行教学制块。');
          break;
        }
        if (state.mounted || state.clamped) {
          note('先从加工室取出工件，再重新制块。');
          break;
        }
        if (currentWorkpiece(state).status === 'processed'||currentWorkpiece(state).status==='partial') {
          note('该工件已经去除材料；保留原杯与定位，或明确换新毛坯后重新制块。');
          break;
        }
        var mode = event.mode || state.settings.layout, ref = inputReference(activeCase(state), state.settings, state.eye);
        if (!finite(ref.x) || !finite(ref.y)) {
          note('定位参考点无法计算；PD 高度模式下，参考点正下方必须存在轮廓。');
          break;
        }
        if (LAYOUTS.indexOf(mode) < 0) {
          note('未知制块模式。');
          break;
        }
        var dx = optionalNumeric(event, 'dx', 0), dy = optionalNumeric(event, 'dy', 0), blockAngle = optionalNumeric(event, 'angle', 0);
        if (dx == null || dy == null || blockAngle == null || Math.abs(blockAngle) > 360) {
          note('制块输入无效：偏移需为有限数字，角度需在 -360°～360° 的教学输入范围内；空值或极端角度不会自动改为零。');
          break;
        }
        if (event.cup && ['lens', 'suction'].indexOf(event.cup) < 0) {
          note('未知杯型；请选择 lens cup 或 suction cup。');
          break;
        }
        var candidateBlock = {
          eye: state.eye, workpieceId: currentWorkpiece(state).id, mode: mode, referenceAtBlocking: ref,
          referenceToCup: add(cupFromReference(mode, ref, state.eye), {
            x: dx, y: dy
          }),
          dx: dx, dy: dy, angle: blockAngle, cup: event.cup || 'lens'
        };
        var possible = blockFeasibility(state.caseData, state.eye, candidateBlock);
        if (!possible.valid) {
          note(possible.reason);
          break;
        }
        state.block = candidateBlock;
        state.snapshot = null;
        state.result = null;
        state.progress = 0;
        state.phase = 'blocked';
        note(mode === 'PAS' ? 'CE-1 教学制块：按当前输入把杯置于框中心。此物理位置已记录，之后改参数不会移动杯。' : mode === 'BF' ? 'CE-1 教学制块：从子片顶线中心向外 5 mm、向上 5 mm；实际误差单独保存。' : 'CE-1 教学制块：杯对准当前镜片的定位标记；单光为光学参考点，渐进为远用配镜定位点。');
        break;
      }
      case 'MOUNT':
      if (state.clamped) {
        note('夹紧时不能取出工件。');
        break;
      }
      if (isChuckClosed(state)) {
        note('夹具已空载合拢；请先按 CHUCK 张开，再装入镜片。');
        break;
      }
      if (state.coverClosed) {
        note('先打开隔音罩。');
        break;
      }
      if (state.mounted) {
        state.mounted = false;
        state.mountedEye=null;
        state.mountAngle = 0;
        state.phase = state.block ? 'blocked' : 'loaded';
        note('工件已取出，可切换眼别或重新制块。');
        break;
      }
      if (!state.block) {
        note('先在外部制块工位安装杯。');
        break;
      }
      if (!blockMatches(state) || !blockFeasibility(state.caseData, state.eye, state.block).valid) {
        note('当前工件与制块记录不匹配或制块位置无法实现，请重新检查。');
        break;
      }
      var mountingAngle = optionalNumeric(event, 'angle', 0);
      if (mountingAngle == null || Math.abs(mountingAngle) > 360) {
        note('装入角度必须是 -360°～360° 范围内的有限数字。');
        break;
      }
      state.mounted = true;
      state.mountedEye=state.eye;
      state.mountAngle = mountingAngle;
      state.phase = 'mounted';
      note('杯已插入适配器；保持手扶镜片、对齐上方标记，再按 CHUCK 夹紧。未夹紧时不能松手或关罩。');
      break;
      case 'CLAMP':
      case 'CHUCK':
      // 3-8 只定义 CHUCK 的夹持／释放；未记载镜片存在检测联锁。
      // 空载合拢是教学机械动作，不等于夹住镜片，也不满足 START 条件。
      if (!state.mounted) {
        state.chuckClosed = !isChuckClosed(state);
        state.clamped = false;
        note(state.chuckClosed?'夹具已空载合拢；未装镜片，不代表已完成装夹。再次按 CHUCK 张开。':'夹具已张开；开罩后可装入已制块镜片。');
        break;
      }
      // 教学操作约束：未夹紧的已装入工件必须由手扶持；不冒充真机传感器联锁。
      if (state.coverClosed) {
        note(state.clamped?'先打开隔音罩，用手扶住镜片，再按 CHUCK 松夹取片。':'先打开隔音罩，扶稳镜片后再按 CHUCK 夹紧。');
        break;
      }
      state.chuckClosed = !isChuckClosed(state);
      state.clamped = state.chuckClosed;
      if (state.phase !== 'complete') state.phase = state.clamped ? 'clamped' : 'mounted';
      note(state.clamped ? '工件已夹紧；手退出夹持区域后，才能关闭隔音罩。' : '先用手接住镜片，再释放夹紧；保持手扶，点击取出工件。');
      break;
      case 'COVER':
      var closingCover = event.closed == null ? !state.coverClosed : !!event.closed;
      if (closingCover && state.mounted && !state.clamped) {
        note('镜片尚未夹紧，必须保持手扶，不能关闭隔音罩。请先按 CHUCK 夹紧，再移开手并关罩。');
        break;
      }
      state.coverClosed = closingCover;
      note(!state.coverClosed && state.phase === 'running' ? '危险操作：真机在加工中打开隔音罩不会自动停机（2-10）。本模拟继续运行；请按 STOP，轮子停止后再操作。' : state.coverClosed ? '隔音罩已关闭。' : '隔音罩已打开。');
      break;
      // #endregion AUDIT:EVT-07
      // #region AUDIT:EVT-08 START 的狀態相依入口
      /* @audit
       * 先處理等待確認／MEM 保存／停止後繼續，再驗證新加工；依工件身份、罩、定位、模式和材料建立 snapshot。
       */
      case 'START': {
        if(awaiting){
          if(!state.coverClosed){
            note('隔音罩未关闭，不能继续。','machine');
            break;
          }
          if(state.workflow.step==='HALF_EYE'){
            state.workflow.halfEyeConfirmed=true;
            state.workflow.step='MEASURE';
            state.phase='running';
            state.screen='LAYOUT';
            note('已确认夹具并继续。设备不自动识别夹具；错误装夹会保留在独立教学结果中。');
            break;
          }
          if(state.workflow.step==='THICKNESS'){
            awaitSimulation('groove');
            break;
          }
          if(state.workflow.step==='SIMULATION'){
            var sectional=machiningPreview(state);
            if(!sectional||!sectional.valid){
              note('缺少有效曲面输入，不能完成截面求解。');
              break;
            }
            var edgeStatus=bevelEdgeStatus(sectional);
            if(edgeStatus==='all-outside'&&!state.workflow.offEdgeAcknowledged){
              state.workflow.offEdgeAcknowledged=true;
              state.simulation.cursor='NONE';
              state.simulation.rotation=1;
              state.simulation.stopId=null;
              note('所有采样截面的尖边顶点均离开边缘，正在自动扫查整圈。可调整设置，或再次按 START 继续。整圈检查采用有限采样。');
              state.feedback.sound='double-short';
              break;
            }
            state.workflow.guideConfirmed=true;
            state.simulation.rotation=0;
            state.phase='running';
            state.snapshot=Object.assign({
            },state.snapshot,{
              settings:copy(state.settings)
            });
            note('截面已确认，继续同一工件的加工。');
            break;
          }
          break;
        }
        if(state.screen==='LAYOUT' && state.cursor==='MEM' && !frozen) {
          if(!state.loaded||!state.trace){
            note('先 DATA SET 载入轮廓，才能保存 MEM。');
            break;
          }
          if(state.parameters.extInterface!=='None'){
            note('内存仅在 Ext. interface = None 时可用。');
            break;
          }
          state.memory[state.memoryAddress]={
            trace:copy(state.trace),settings:memorySettings(state.settings)
          };
          state.memoryDisplayAddress=state.memoryAddress;
          state.memoryLinkedAddress=state.memoryAddress;
          note('已保存 MEM '+String(state.memoryAddress).padStart(3,'0')+'；原地址数据已被本次数据替换。START 在 MEM 光标下执行保存，不启动加工（5-9）。');
          break;
        }
        if(state.screen!=='LAYOUT' && !frozen)break;
        if (state.phase === 'running') {
          note('当前正在加工。');
          break;
        }
        if(state.phase==='stopped' && state.snapshot){
          if(!state.coverClosed){
            note('隔音罩未关闭，不能继续加工。','machine');
            break;
          }
          state.phase='running';
          note('继续同一加工快照。');
          break;
        }
        if (currentWorkpiece(state).status === 'processed') {
          if(state.retouchEligible && startPostprocess(false))break;
          if(!state.regrindArm||state.regrindArm.count<2||state.regrindArm.eye!==state.eye||state.regrindArm.workpieceId!==currentWorkpiece(state).id){
            note('已加工工件使用 RETOUCH，或按 R/L 两次取消修边后从粗磨开始；材料仍只能减少。');
            break;
          }
        }
        if (!state.coverClosed) {
          note('隔音罩未关闭，不能开始加工。', 'machine');
          break;
        }
        if (!state.loaded || !state.trace || state.trace.eyes.indexOf(state.eye) < 0) {
          note('请先载入该眼的描形轮廓。');
          break;
        }
        if (!state.mounted || !state.clamped || !state.block) {
          note('教学流程需要已制块、装入并夹紧的工件。');
          break;
        }
        if (!blockMatches(state) || !blockFeasibility(state.caseData, state.eye, state.block).valid) {
          note('制块记录与当前眼别、工件身份或毛坯边界不匹配，不能开始加工。');
          break;
        }
        var supported = support(state.settings);
        if (!supported.allowed) {
          note(supported.reason);
          break;
        }
        var geo = geometry(state);
        if(!state.caseData.lens.existingContour&&finite(geo.blankDiameter)&&geo.blankDiameter>90+EPS){
          note('圆毛坯直径超过 90 mm。本工单可保留作分析，但不能执行普通加工。');
          state.feedback.classification='machine-unsupported';
          break;
        }
        if (!geo.valid) {
          if(geo.layoutValid&&![geo.target.x,geo.target.y].every(finite)){
            note('工单目标参考无法求解，机器输入本身可以显示；本模型尚未建立该工单目标，请核对独立工单条件。这是教学模型限制，不是真机报错，也不表示当前面板 PD 输入无效。');
            state.feedback.classification='model-limit';
          }
          else note('当前几何输入无法求解；请核对 PD 高度与尺寸补偿。此为模拟范围限制。');
          break;
        }
        if(state.mountedEye && state.mountedEye!==state.eye){
          note('当前显示眼别与夹持的物理工件不同，不能加工。');
          break;
        }
        if(state.settings.fc){
          if(state.settings.layout==='ACT'&&!state.fcTrace[state.eye]){
            note('ACT 换框先描旧镜片取得叠加轮廓（4-51）。');
            break;
          }
          if(!geo.fcCoverage){
            note('该病例缺少旧镜片实际轮廓，不能判定换框余量。');
            break;
          }
          if(!geo.fcCoverage.covered){
            note('镜片尺寸不足：新框轮廓超出旧镜片。START 测量未通过，不能开始去除材料。','machine');
            break;
          }
        }
        var proposed=makeSnapshot(state);
        if(currentWorkpiece(state).partialRun){
          var partial=currentWorkpiece(state).partialRun;
          if(!samePlacement(proposed,partial.snapshot)||!remainingCoverage(proposed,partial).covered){
            note('粗磨后的工件只可保留定位并继续减材；不能恢复材料。');
            break;
          }
        }
        if(currentWorkpiece(state).status==='processed'){
          var oldRun=state.completed[state.eye],remaining=remainingCoverage(proposed,oldRun);
          if(!samePlacement(proposed,oldRun.snapshot)||!remaining.covered){
            note('重新粗磨需要原定位且目标轮廓完全位于成品内；不能补回材料或暗中移动已制块工件。');
            break;
          }
          proposed.operation='REGRIND';
          proposed.previousRunId=oldRun.runId;
          proposed.remainingCoverage=remaining;
        }
        if(proposed.settings.mode==='EX'){
          proposed.settings.machining.curveMode='REAR';
          // [手冊 4-34] EX 尖邊啟用 TILT 時，以自動曲線值初始化球面曲線；
          // 保留 EX 工件身份供幾何判定，LCD 的截面確認按 GUI 顯示。
          if(state.parameters.tiltEnabled==='Exec'&&['MTL','CEL'].indexOf(proposed.settings.frame)>=0){
            var autoSection=machiningPreview(proposed);
            if(autoSection&&finite(autoSection.effectiveCurve)){
              proposed.settings.machining.curveMode='SPHERE';
              proposed.settings.machining.curve=Math.round(autoSection.effectiveCurve*10)/10;
            }
          }
        }
        else if(proposed.settings.mode==='AUT')proposed.settings.machining.curveMode='AUTO';
        proposed.initialMachining=copy(proposed.settings.machining);
        state.settings=copy(proposed.settings);
        state.snapshot = proposed;
        var needsSection=proposed.settings.mode==='GUI'||proposed.settings.mode==='EX'&&proposed.settings.frame!=='PNT'||proposed.settings.frame==='NYL'&&proposed.settings.mode!=='FLAT'||proposed.settings.sfb;
        if(needsSection){
          var checkSection=machiningPreview(proposed);
          if(!checkSection||!checkSection.valid){
            state.snapshot=null;
            note('病例需提供有效的独立曲面几何才能执行此截面工序。');
            break;
          }
        }
        state.workflow={
          plan:processingPlan(proposed),measured:processingPlan(proposed).indexOf('MEASURE')<0,kind:proposed.settings.frame==='NYL'&&proposed.settings.mode!=='FLAT'?'groove':'bevel',step:'MEASURE'
        };
        state.result = null;
        state.progress = 0;
        state.phase = 'running';
        var fixtureTest=fixtureCheck(state);
        if(proposed.parameters.halfEyeCheck==='Exec'&&fixtureTest.available&&fixtureTest.requiresHalfEye){
          state.phase='awaiting';
          state.screen='HALF_EYE';
          state.workflow.step='HALF_EYE';
          state.feedback={
            kind:'machine',classification:'operation',text:'Use chuck for half-eye lens',teaching:'按 START 确认继续，或按 STOP 返回布局。提示基于合成夹具外廓与当前输入布局。'
          };
          break;
        }
        note('开始虚拟加工：测量 → 粗磨 → 精磨'+(LAB.polishing.enabled(state)?' → 抛光':'')+'。计算使用锁定快照；不会自动识别病例的错误 PD、材料或制块目标。');
        break;
      }
      // #endregion AUDIT:EVT-08
      // #region AUDIT:EVT-09 修邊與追加工序
      /* @audit
       * 只對同一工件、原杯、原定位減材；SIZ 改變時不能重開既有槽或安全邊，依 4-38／4-61。
       */
      case 'RETOUCH': {
        if(startPostprocess(true))break;
        var previousRun=state.completed[state.eye];
        if(!state.retouchEligible || !previousRun || currentWorkpiece(state).status!=='processed' || previousRun.workpieceId!==currentWorkpiece(state).id){
          note('RETOUCH 需要刚完成的同一工件和原杯；R/L 或 DATA SET 会取消资格。');
          break;
        }
        if(!state.mounted||!state.clamped||!state.coverClosed||state.mountedEye&&state.mountedEye!==state.eye){
          note('修边前须按原方向装回同一眼工件、夹紧并关罩。');
          break;
        }
        var candidate=makeSnapshot(state);
        if((!LAB.maintenance.same(candidate,previousRun.snapshot)||!LAB.polishing.same(candidate,previousRun.snapshot))){
          note('维护补偿或教学设备误差已改变；请用新试片复测。');
          break;
        }
        if(['MTL','CEL'].includes(candidate.settings.frame)&&LAB.bevelAdjustment.value(candidate)!==LAB.bevelAdjustment.value(previousRun.snapshot)){
          note('尖边校正已改变，请用新试片复测；普通 RETOUCH 不重建旧尖边。');
          break;
        }
        if(!samePlacement(candidate,previousRun.snapshot)||candidate.settings.mode!==previousRun.snapshot.settings.mode||candidate.settings.sfb!==previousRun.snapshot.settings.sfb||JSON.stringify(candidate.settings.machining)!==JSON.stringify(previousRun.snapshot.settings.machining)){
          note('普通修边只允许 SIZ 改变；原定位与加工条件必须保持。');
          break;
        }
        if(LAB.sizeAdjustment.effectiveSize(candidate)>LAB.sizeAdjustment.effectiveSize(previousRun.snapshot)+EPS){
          note('不能通过 SIZ 或尺寸校正增加已经磨掉的材料。');
          break;
        }
        candidate.operation='RETOUCH';
        candidate.previousRunId=previousRun.runId;
        // Retouching with changed SIZ does not re-cut the existing groove/SFB.
        candidate.skippedSecondary= LAB.sizeAdjustment.effectiveSize(candidate)!==LAB.sizeAdjustment.effectiveSize(previousRun.snapshot) && (previousRun.snapshot.settings.sfb || previousRun.snapshot.settings.frame==='NYL' && previousRun.snapshot.settings.mode!=='FLAT');
        state.snapshot=candidate;
        state.result=null;
        state.progress=0;
        state.phase='running';
        state.screen='LAYOUT';
        state.workflow={
          ...(LAB.polishing.isPLB(state)?{plan:processingPlan(candidate)}:{}),measured:true,guideConfirmed:true,step:'RETOUCH'
        };
        note('开始修边：只减材；SIZ 改变时不重开槽或重倒安全边。'+(previousRun.snapshot.settings.siz-candidate.settings.siz>=.5-EPS?'缩小 0.5 mm 或以上时，可按两次 R/L，重新从粗磨开始。':''));
        break;
      }
      // #endregion AUDIT:EVT-09
      // #region AUDIT:EVT-10 停止、截面旋轉與加工進度
      /* @audit
       * STOP 區分暫停加工和取消截面確認；TICK／FINISH 不可跨過需要 START 的確認關卡。
       */
      case 'STOP':
      if(awaiting){
        if(state.progress>=.75){
          var partialSnapshot=Object.assign({
          },state.snapshot,{
            operation:'PARTIAL_ROUGH'
          }),partialSection=machiningPreview(partialSnapshot);
          currentWorkpiece(state).materialHistory=(partialSnapshot.materialHistory || []).concat(partialSection&&partialSection.newCut?[partialSection.newCut]:[]);
          currentWorkpiece(state).partialRun={
            snapshot:copy(state.snapshot),result:{
              geometry:geometry(state.snapshot)
            }
          };
          currentWorkpiece(state).status='partial';
        }
        state.settings.machining=copy(state.snapshot.initialMachining || sectionDefaults());
        state.snapshot=null;
        state.workflow=null;
        state.screen='LAYOUT';
        state.phase=state.clamped?'clamped':'loaded';
        state.progress=0;
        note(currentWorkpiece(state).status==='partial'?'粗磨已发生：保留原定位和保守材料边界，重启仅允许继续减材；不能把旧料恢复成毛坯。此边界取目标轮廓作保守教学近似。':'已取消模拟调整并返回布局；可重新选择加工条件。');
        break;
      }
      if (state.phase === 'running') {
        state.phase = 'stopped';
        note('加工已停止。START 继续；重置可重新练习。停止 / 继续逻辑按 2-10，断点位置为教学近似。');
      }
      else note('当前没有正在进行的加工。');
      break;
      case 'SECTION_TICK':
      if(awaiting&&state.simulation.rotation&&finite(event.delta)&&event.delta>=0&&event.delta<=60){
        var angles=state.workflow.sectionAngles;
        if(!angles){
          angles=sectionAnglesCache.get(state.snapshot);
          if(!angles){
            var sectionView=machiningPreview(state);
            angles=sectionView?sectionView.sections.map(function(q,i){
              return sectionAngle(sectionView,i);
            }):[];
            sectionAnglesCache.set(state.snapshot,angles);
          }
          state.workflow.sectionAngles=angles;
        }
        state.simulation.stopId=null;
        state.simulation.angle=(state.simulation.angle+state.simulation.rotation*event.delta*30+3600)%360;
        var distance=Infinity;
        angles.forEach(function(angle,i){
          var d=Math.abs(((angle-state.simulation.angle+540)%360)-180);
          if(d<distance){
            distance=d;
            state.simulation.index=i;
          }
        });
        return state;
      }
      return previous;
      case 'TICK':
      if(state.phase!=='running')return previous;
      // Snap only the unit-progress endpoint within one machine epsilon.
      // This fixes repeated 0.1 ticks without rounding geometry or other gates.
      var tickTarget=Math.min(1,state.progress+Math.max(0,finite(event.delta)?event.delta:.05));
      advance(1-tickTarget<=Number.EPSILON?1:tickTarget);
      if(state.phase==='running')return state;
      break;
      case 'FINISH': if(state.phase==='running')advance(1);
      else note(awaiting?'当前等待操作者确认；跳过动画不能代替 START。':'仅在加工运行时可以跳过动画。');
      break;
      default: note('当前功能未实现：' + type + '。');
      break;
    }
    // #endregion AUDIT:EVT-10
    /* @audit
     * [統一收尾] 套用 PNT 聯動 → 同步 MEM 顯示 → 選 SFB 銀行 → 保存實物杯位 → 正規化 phase → 寫入歷史。
     * 提早 return 的 TICK／SECTION_TICK 刻意不新增操作序號；新增分支時要確認是否需要這段收尾。
     */
    LAB.service.refresh(state);
    finishPntLink(previous,state,type,event);
    if(state.screen==='LAYOUT' && state.cursor==='MEM')state.memoryDisplayAddress=state.memoryAddress;
    else if(type==='CURSOR')state.memoryDisplayAddress=state.memoryLinkedAddress;
    selectSFBAmounts(state.settings);
    currentWorkpiece(state).block = state.block;
    if(state.settings.material!=='GLS'||state.settings.layout==='BF')state.settings.soft=false;
    state.phase = phase(state);
    record();
    return state;
  }
  // #endregion AUDIT:ENG-12
  // #region AUDIT:ENG-13 公開介面
  /* @audit
   * 新增設備動作需同步 session 的事件白名單及 app 的按鍵映射；不能只在 UI 改 state。
   */
  LAB.engine = {
    initial: initial, dispatch: dispatch, evaluate: evaluate, geometry: geometry, isChuckClosed:isChuckClosed,powerCycleAdmission:powerCycleAdmission,
    traceSetupDefaults:traceSetupDefaults,traceLengths:traceLengths,pntWidthDelta:pntWidthDelta,orientationAssessment:orientationAssessment,sizePresetKey:sizePresetKey,fixtureCheck:fixtureCheck,roughingMotion:roughingMotion,frameCurve:frameCurve,machiningPreview:machiningPreview,simulationCursors:simulationCursors,simulationStops:simulationStops,bevelEdgeStatus:bevelEdgeStatus,sectionDefaults:sectionDefaults,machiningPresetDefaults:machiningPresetDefaults,remainingCoverage:remainingCoverage,
    makeSnapshot: makeSnapshot, support: support, parameterSpec: parameterSpec,
    bounds: bounds, contour: contour, fpd: fpd, boxingCenters: boxingCenters,
    truthReference: truthReference, inputReference: inputReference, coverage: coverage,
    lowerBoundary: lowerBoundary, compensated: compensated, rotate: rotate,
    cupFromReference: cupFromReference, materials: MATERIALS.slice(), frames: FRAMES.slice(),
    blockMatches: blockMatches, blockFeasibility: blockFeasibility,
    menuItems:copy(MENU_ITEMS), parameterItems:copy(PARAMETER_ITEMS), parameterValue:parameterValue,processCounts:processCounts,processingStage:processingStage,activeCase:activeCase,nasalBoundary:nasalBoundary,eyePointReference:eyePointReference,perimeter:perimeter,
    layouts: LAYOUTS.slice(), modesFor: modesFor, setPDForm:setPDForm, syncEditedPD:syncEditedPD, numericTolerance: EPS
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = LAB.engine;
})(typeof globalThis !== 'undefined' ? globalThis : this);
// #endregion AUDIT:ENG-13
