/* @audit
 * AUDIT:MODULE-ASSESSMENT｜獨立的光學、輪廓與裝配評估
 * 維護來源：source/src/assessment.js；單檔 HTML 由 build.py 產生，應在來源修改後重新構建。
 * 依賴完成 run 的 snapshot/result；輸出 LAB.assessment。這是教學計算，不能當作處方設計、臨床或實物裝配驗收。
 * 導覽：搜尋 AUDIT:ASSESS-；各區可用 VS Code 的 region 摺疊。
 * 註解標籤：[手冊]=文件明定行為；[近似]=軟體教學約定；[契約]=資料和函式責任。
 */
/* Quantitative teaching assessment, independent of LCD, animation and firmware.
 * The completed run is the only authority. No mutation, dispatch, DOM or network.
 * Optics: thin, paraxial, single-vision spherical/cylindrical lens only. Prescribed
 * Rx axis uses a front-view TABO diagram; engine x points wearer-right and y up.
 * Thus the mathematical axis is -Rx.axis; positive engine rotation is CCW.
 * Prentice is applied separately to the two principal powers then rotated back.
 * References: Meister/Sheedy, Carl Zeiss Vision, Introduction to Ophthalmic
 * Optics, copyright 1999–2010, §§5.5,8.3,9.2; US4149344A, principal-axis method.
 * Frame/cord calculations below are explicitly synthetic geometric constructions.
 */
(function (global) {
  'use strict';
  var LAB=global.LAB=global.LAB||{}, EPS=1e-9;
  var finite=function(n){return typeof n==='number'&&Number.isFinite(n);};
  var point=function(p){return p&&finite(p.x)&&finite(p.y);};
  var cp=function(v){return JSON.parse(JSON.stringify(v));};
  var clean=function(v){return Math.abs(v)<1e-12?0:v;};
  var wrap=function(a){return ((a%180)+180)%180;};
  // #region AUDIT:ASSESS-01 光學域與方向約定
  /* @audit
   * 薄透鏡近軸單光模型；+x 為佩戴者右，+y 向上；正面 TABO 軸角需先換成數學角。
   */
  var opticalLimits=[
    '仅为薄透镜、近轴单光球柱镜模型；处方是已有属性，磨边不生成或改变处方。',
    '不计算渐进通道、双光各区、处方棱镜、非球面离轴像差、镜眼距或佩戴倾角效应。',
    '输入域不代表已验证精度；高光度或很低光度下 Prentice 近似准确性也会下降。未建模误差没有数值上界；棱镜量和方向功率差不等于视力、舒适度或临床验收结论。'
  ];
  function unavailable(reason,limits){return {available:false,reason:reason,limits:limits||[]};}
  function validRx(rx){return rx&&finite(rx.sphere)&&finite(rx.cylinder)&&Math.abs(rx.sphere)<=40&&Math.abs(rx.cylinder)<=20&&
    (Math.abs(rx.cylinder)<EPS||finite(rx.axis)&&rx.axis>=0&&rx.axis<=180);}
  // Symmetric dioptric power matrix in the engine's wearer coordinate system.
  // #endregion AUDIT:ASSESS-01
  // #region AUDIT:ASSESS-02 球柱鏡功率矩陣與棱鏡估算
  /* @audit
   * F 以 D 計；定位誤差以 mm 計，Prentice 的 mm→cm 因子為 /10。非 SV 或超域時明確 unavailable。
   */
  /* @audit
   * [公式] 以 R diag(S,S+C) Rᵀ 表示方向功率，軸角為 -TABO+裝夾旋轉；回傳 xx/xy/yy，單位 D。
   */
  function powerMatrix(rx,rotationDegrees){
    if(!validRx(rx)||!finite(rotationDegrees))return null;
    var theta=(-(finite(rx.axis)?rx.axis:0)+rotationDegrees)*Math.PI/180,s=Math.sin(theta),c=Math.cos(theta);
    return {xx:clean(rx.sphere+rx.cylinder*s*s),xy:clean(-rx.cylinder*s*c),yy:clean(rx.sphere+rx.cylinder*c*c),unit:'D'};
  }
  function prescribedPrism(rx){
    if(rx.prism==null)return false;
    if(finite(rx.prism))return Math.abs(rx.prism)>EPS;
    return !(rx.prism&&finite(rx.prism.magnitude)&&Math.abs(rx.prism.magnitude)<=EPS);
  }
  /* @audit
   * [適用域] 僅單光薄透鏡／近軸模型；處方棱鏡、附加光或無效輸入不硬算。位置誤差轉棱鏡時 mm/10 換成 cm。
   */
  function optics(input){
    input=input||{};var rx=input.rx,e=input.positionError,rotation=input.rotationDegrees;
    if(input.lensType!=='SV')return unavailable('本镜片使用'+(input.lensType||'未声明')+'定位参考；缺少各区光学面形，不能把该参考点当作单光光心计算棱镜。',opticalLimits.slice());
    if(!validRx(rx))return unavailable('缺少有效的球镜、柱镜或 TABO 轴位，或超出公开教学计算域（|S|≤40 D、|C|≤20 D）。',opticalLimits.slice());
    if(prescribedPrism(rx)||finite(rx.add)&&Math.abs(rx.add)>EPS)return unavailable('存在处方棱镜或附加光；当前单光光心模型不能据此给出完整棱镜偏差。',opticalLimits.slice());
    if(!point(e)||Math.abs(e.x)>1000||Math.abs(e.y)>1000||!finite(rotation)||Math.abs(rotation)>36000)return unavailable('缺少有效的实际定位误差或旋转角，或超出教学计算域。',opticalLimits.slice());
    var nominal=powerMatrix(rx,0),actual=powerMatrix(rx,rotation),px=clean((actual.xx*e.x+actual.xy*e.y)/10),py=clean((actual.xy*e.x+actual.yy*e.y)/10);
    var delta={xx:clean(actual.xx-nominal.xx),xy:clean(actual.xy-nominal.xy),yy:clean(actual.yy-nominal.yy),unit:'D'},mean=(delta.xx+delta.yy)/2,
      radius=Math.hypot((delta.xx-delta.yy)/2,delta.xy),maximum=Math.max(Math.abs(mean-radius),Math.abs(mean+radius)),magnitude=Math.hypot(px,py);
    var horizontal=Math.abs(px)<EPS?'ZERO':input.eye==='R'?(px>0?'BO':'BI'):input.eye==='L'?(px>0?'BI':'BO'):(px>0?'WEARER_RIGHT':'WEARER_LEFT');
    return {available:true,model:'thin-SV-principal-power-Prentice-v1',approximation:true,eye:input.eye||null,
      coordinateConvention:'+x 为佩戴者右方，+y 为上方；处方轴位按正面 TABO 图输入，数学轴角=-axis；装夹旋转使用工程坐标逆时针为正。',
      displacementMm:cp(e),prescription:cp(rx),nominalPower:nominal,actualPower:actual,
      prism:{x:px,y:py,magnitude:clean(magnitude),unit:'Δ',horizontalBase:horizontal,verticalBase:Math.abs(py)<EPS?'ZERO':py>0?'BU':'BD',baseAngleDegrees:magnitude<EPS?null:((Math.atan2(py,px)*180/Math.PI)%360+360)%360},
      rotation:{totalDegrees:rotation,axisErrorDegrees:Math.abs(rx.cylinder)<EPS?null:Math.abs(wrap(rotation+90)-90),actualAxisTABO:Math.abs(rx.cylinder)<EPS?null:wrap(rx.axis-rotation),powerDifference:delta,principalDifferenceD:[clean(mean-radius),clean(mean+radius)],maxMeridionalDifferenceD:clean(maximum)},
      formula:'e=实际光心−目标点（mm）；F=R(−axis+rotation) diag(S,S+C) Rᵀ；棱镜基底向量 P=F e/10（Δ）。方向功率差为 F实际−F目标。',
      numericalTolerance:1e-9,sourceIds:['ophthalmicOptics','principalPrentice'],limits:opticalLimits.slice()};
  }
  // #endregion AUDIT:ASSESS-02
  // #region AUDIT:ASSESS-03 輪廓差異的上下界
  /* @audit
   * 雙向邊界距離保留采樣誤差與計算預算；不以某個取樣點距離冒充連續輪廓的精確最大值。
   */
  function distance(p,a,b){var x=b.x-a.x,y=b.y-a.y,d=x*x+y*y,t=d?Math.max(0,Math.min(1,((p.x-a.x)*x+(p.y-a.y)*y)/d)):0;return Math.hypot(p.x-a.x-t*x,p.y-a.y-t*y);}
  function boundaryDistance(p,poly){var n=Infinity;for(var i=0;i<poly.length;i++)n=Math.min(n,distance(p,poly[i],poly[(i+1)%poly.length]));return n;}
  function validPolygon(poly){return Array.isArray(poly)&&poly.length>=3&&poly.length<=8192&&poly.every(point);}
  function perimeter(poly){var p=0;for(var i=0;i<poly.length;i++){var q=poly[(i+1)%poly.length];p+=Math.hypot(poly[i].x-q.x,poly[i].y-q.y);}return p;}
  function area(poly){var a=0;for(var i=0;i<poly.length;i++){var q=poly[(i+1)%poly.length];a+=poly[i].x*q.y-poly[i].y*q.x;}return Math.abs(a)/2;}
  // Distance to a fixed boundary is 1-Lipschitz. Endpoint distances therefore
  // bound a segment's maximum by (da+db+length)/2. Refine only useful segments;
  // retain the bound if the evaluation budget is exhausted. No false exactness.
  function directedBound(a,b,tolerance){
    var ds=a.map(function(p){return boundaryDistance(p,b);}),lower=Math.max.apply(null,ds),work=[],calls=a.length,budget=Math.max(4096,a.length*2),upper=lower;
    for(var i=0;i<a.length;i++)work.push({a:a[i],b:a[(i+1)%a.length],da:ds[i],db:ds[(i+1)%a.length]});
    while(work.length){var s=work.pop(),length=Math.hypot(s.a.x-s.b.x,s.a.y-s.b.y),bound=Math.max(s.da,s.db,(s.da+s.db+length)/2);
      if(bound<=lower+tolerance||calls>=budget){upper=Math.max(upper,bound);continue;}
      var p={x:(s.a.x+s.b.x)/2,y:(s.a.y+s.b.y)/2},d=boundaryDistance(p,b);calls++;lower=Math.max(lower,d);
      work.push({a:s.a,b:p,da:s.da,db:d},{a:p,b:s.b,da:d,db:s.db});
    }
    return {lower:lower,upper:Math.max(lower,upper),budgetReached:calls>=budget,evaluations:calls};
  }
  /* @audit
   * [判定依據] 回傳 Hausdorff 距離上下界而非假精確單值；計算預算用盡或誤差跨過容差時保留 uncertain。
   */
  function compareContours(output,target,options){
    options=options||{};
    if(!validPolygon(output)||!validPolygon(target))return unavailable('轮廓需要 3–8192 个有限坐标点。');
    var targetError=finite(options.targetCurveError)&&options.targetCurveError>=0?options.targetCurveError:0,
      outputError=finite(options.outputCurveError)&&options.outputCurveError>=0?options.outputCurveError:0,error=targetError+outputError;
    var same=output.length===target.length&&output.every(function(p,i){return p.x===target[i].x&&p.y===target[i].y;}),a=same?{lower:0,upper:0,budgetReached:false,evaluations:0}:directedBound(output,target,.01),
      b=same?a:directedBound(target,output,.01),lo=Math.max(0,Math.max(a.lower,b.lower)-error),hi=Math.max(a.upper,b.upper)+error,
      tolerance=finite(options.tolerance)&&options.tolerance>=0?options.tolerance:null;
    return {available:true,model:'bidirectional-boundary-distance-bounds-v1',unit:'mm',
      hausdorffLowerMm:lo,hausdorffUpperMm:hi,numericalBandMm:Math.max(a.upper,b.upper)-Math.max(a.lower,b.lower),curveErrorMm:error,
      toleranceMm:tolerance,status:tolerance===null?'measured':hi<=tolerance+EPS?'within-model-tolerance':lo>tolerance+EPS?'outside-model-tolerance':'uncertain',
      budgetReached:a.budgetReached||b.budgetReached,evaluations:a.evaluations+b.evaluations,
      outputPerimeterMm:perimeter(output),targetPerimeterMm:perimeter(target),perimeterDifferenceMm:perimeter(output)-perimeter(target),
      outputAreaMm2:area(output),targetAreaMm2:area(target),areaDifferenceMm2:area(output)-area(target),
      note:'双向轮廓距离给出有界区间；面积和周长针对输入折线。曲线误差界由原曲线采样模型提供。尺寸差不等于装框松紧，教学容差不是制造标准。'};
  }
  // #endregion AUDIT:ASSESS-03
  // #region AUDIT:ASSESS-04 截面要求與合成裝配檢查
  /* @audit
   * 檢查現有尖邊、槽及歷史切口；框槽彈性、應力、尼龍線張力仍未建模。
   */
  var assemblyLimits=['只检查给定合成几何及已记录截面，不预测框槽弹性、压配力、应力、滑片、毛刺或尼龙线张力。','截面沿轮廓离散采样；不构成连续三维贴合或实物装配验收。'];
  function intactBevel(section){
    var m=section&&section.settings;
    if(!m||!finite(m.bevelDepth)||!finite(m.bevelHalfWidth)||m.bevelDepth<=0||m.bevelHalfWidth<=0)return false;
    // New machining results certify the actual post-SFB polygon, so a distant
    // corner chamfer is not mistaken for damage to the bevel triangle.
    if(Object.prototype.hasOwnProperty.call(section,'completeBevelTriangle'))return section.completeBevelTriangle===true;
    return section.sections.every(function(q){
      return finite(q.apex)&&finite(q.frontMargin)&&finite(q.rearMargin)&&q.frontMargin>=m.bevelHalfWidth-EPS&&q.rearMargin>=m.bevelHalfWidth-EPS&&!(q.sfb&&(q.sfb.front>0||q.sfb.rear>0));
    });
  }
  function sectionRequirements(s,r){
    var section=r.machining,edge=s.caseData.frame.edgeProfile,g=r.geometry||{},answer={available:!!section,status:'unspecified',checks:[],detail:'未提供独立病例截面尺寸要求。'};
    if(!section||!section.valid){answer.status='unknown';answer.detail='本次没有有效截面，无法比对独立病例要求。';return answer;}
    if(!edge)return answer;
    if(!LAB.machining.completeMaterialCoverage(g) || edge.groove && s.skippedSecondary){answer.status='unknown';answer.detail='本次没有有效截面，无法比对独立病例要求。';return answer;}
    if(edge.bevel){
      answer.detail='固定工具深度和半宽与病例独立要求比较；没有改变工具以迎合目标。';
      if(section.kind!=='bevel'){answer.status='unmet';answer.detail='病例要求尖边，实际加工边型不同。';return answer;}
      [['depth','bevelDepth','尖边深度'],['halfWidth','bevelHalfWidth','尖边半宽']].forEach(function(x){if(finite(edge.bevel[x[0]])){var actual=section.settings[x[1]],expected=edge.bevel[x[0]];answer.checks.push({label:x[2],actual:actual,expected:expected,unit:'mm',status:Math.abs(actual-expected)<=EPS?'met':'unmet'});}});
      if(typeof section.geometricRequirementsMet==='boolean'){
        answer.status=section.geometricRequirementsMet?'met':'unmet';answer.detail='使用本次不可变加工结果的完整三角尖边与独立尺寸要求检查；包含安全倒角和历史切口。工具名义尺寸相同仍可能因三角截断而未满足目标。毛坯覆盖另行检查。';return answer;
      }
      if(!g.valid||g.coverage&&!g.coverage.covered||s.skippedSecondary||section.geometryFits===false||section.residual&&section.residual.affectedSections>0||!intactBevel(section)){
        answer.status='unknown';answer.detail='当前材料或截面不是完整的名义三角尖边；不能只用工具设置宣布达到目标尺寸。';return answer;
      }
      answer.status=!answer.checks.length?'unspecified':answer.checks.every(function(x){return x.status==='met';})?'met':'unmet';
    }else if(edge.groove){
      var checked=LAB.machining.grooveRequirements(section,edge.groove),labels={depth:'槽深',width:'槽宽',frontWall:'前壁',rearWall:'后壁'};
      answer.status=checked.status;answer.evidence=checked.evidence;
      answer.checks=checked.checks.map(function(q){return {label:labels[q.key],actual:q.minimum,actualMaximum:q.maximum,expected:q.expected,unit:'mm',status:q.status};});
      answer.detail='沿用不可变加工结果的槽宽、槽深及侧壁检查；名义槽尺寸不等于实际线张力。';
    }
    else if(edge.flat){answer.status=section.kind==='flat'?'met':'unmet';answer.detail='只比较平边形式；无框钻孔与孔边强度仍未验证。';}
    return answer;
  }
  function assembly(run,options){
    var s=run.snapshot,r=run.result,c=s.caseData,g=r.geometry||{},frame=c.frame,eye=s.eye,section=r.machining,spec=frame.assembly,
      target=frame.contours&&frame.contours[eye],curve=frame.contourCurves&&frame.contourCurves[eye],tolerance=spec&&finite(spec.tolerance)?spec.tolerance:.1;
    var outline=options&&options.skipOutline?null:compareContours(g.outputPoints,target,{targetCurveError:curve&&curve.maxChordError,outputCurveError:g.outputCurve&&g.outputCurve.maxChordError,tolerance:tolerance}),
      result={available:true,outline:outline,sectionRequirements:sectionRequirements(s,r),
        engagement:unavailable('未提供独立的框槽或尼龙线尺寸，不能计算接合余量。',assemblyLimits.slice()),fullyVerified:false,limits:assemblyLimits.slice()};
    if(!spec)return result;
    if(!section||!section.valid||!Array.isArray(section.sections)||!section.sections.length){result.engagement=unavailable('本次没有有效加工截面，无法计算接合余量。',assemblyLimits.slice());return result;}
    if(!g.valid||g.coverage&&!g.coverage.covered||section.geometryFits===false){result.engagement=unavailable('定位几何、毛坯覆盖或切口材料条件未满足，不能把完整名义轮廓当作实际可接合的成品。',assemblyLimits.slice());return result;}
    if(s.skippedSecondary||(section.residual&&section.residual.affectedSections>0)){result.engagement=unavailable('本次含改变截面的旧切口或跳过二次工序；名义尖边/沟槽尺寸不足以证明当前接合形状。',assemblyLimits.slice());return result;}
    if(spec.kind==='bevel-slot'){
      if(section.kind!=='bevel'){result.engagement=unavailable('病例要求尖边框槽，实际加工边型不是尖边。',assemblyLimits.slice());return result;}
      if(![spec.slotDepth,spec.slotHalfWidth,spec.axialCenter,spec.tolerance].every(finite)||spec.slotDepth<=0||spec.slotHalfWidth<=0||spec.tolerance<0){result.engagement=unavailable('尖边框槽尺寸或教学容差无效。');return result;}
      var m=section.settings,depth=m.bevelDepth,half=m.bevelHalfWidth,radial=spec.slotDepth-depth,minAxial=Infinity;
      if(!intactBevel(section)){result.engagement=unavailable('完整三角尖边模型需要未被表面或安全倒角截断的两侧；当前截面不满足此简化前提。',assemblyLimits.slice());return result;}
      section.sections.forEach(function(q){var dz=Math.abs(q.apex-spec.axialCenter),tip=spec.slotHalfWidth*radial/spec.slotDepth-dz,root=spec.slotHalfWidth-half-dz;minAxial=Math.min(minAxial,tip,root);});
      result.engagement={available:true,model:'synthetic-root-aligned-triangular-slot-v1',kind:spec.kind,radialClearanceMm:radial,minimumAxialClearanceMm:minAxial,
        toleranceMm:spec.tolerance,status:radial>=spec.tolerance-EPS&&minAxial>=spec.tolerance-EPS?'within-model-clearance':'insufficient-model-clearance',
        sampledSections:section.sections.length,formula:'根部径向位置对齐；g=槽深−尖边深，轴向间隙=min(槽半宽·g/槽深−|z尖−z槽|, 槽半宽−尖边半宽−|z尖−z槽|)。',
        note:'容差是用户输入的最小合成几何间隙；有间隙不证明保持力，负值表示该对齐假设下发生几何干涉。',limits:assemblyLimits.slice()};
    }else if(spec.kind==='cord'){
      if(section.kind!=='groove'){result.engagement=unavailable('病例要求尼龙线沟槽，实际加工未形成新的沟槽。',assemblyLimits.slice());return result;}
      if(![spec.diameter,spec.minimumEngagement,spec.tolerance].every(finite)||spec.diameter<=0||spec.minimumEngagement<0||spec.minimumEngagement>spec.diameter||spec.tolerance<0){result.engagement=unavailable('尼龙线直径、最小埋入深度或教学容差无效。');return result;}
      if(!LAB.machining.grooveEvidence(section).available){result.engagement=unavailable('部分采样截面没有完整沟槽，无法建立圆线落槽模型。',assemblyLimits.slice());return result;}
      var width=Infinity,engagement=Infinity,wall=Infinity,exists=true;
      section.sections.forEach(function(q){if(!q.groove||!q.groove.exists){exists=false;return;}width=Math.min(width,q.groove.width-spec.diameter);engagement=Math.min(engagement,Math.min(q.groove.depth,spec.diameter));wall=Math.min(wall,q.groove.frontWall,q.groove.rearWall);});
      if(!exists){result.engagement=unavailable('部分采样截面没有完整沟槽，无法建立圆线落槽模型。',assemblyLimits.slice());return result;}
      result.engagement={available:true,model:'synthetic-circular-cord-rectangular-groove-v1',kind:spec.kind,diametralClearanceMm:width,minimumEngagementMm:engagement,
        engagementMarginMm:engagement-spec.minimumEngagement,minimumWallMm:wall,toleranceMm:spec.tolerance,
        status:width>=spec.tolerance-EPS&&engagement-spec.minimumEngagement>=spec.tolerance-EPS?'within-model-clearance':'insufficient-model-clearance',sampledSections:section.sections.length,
        formula:'圆线贴槽底，宽度间隙=槽宽−线径；径向埋入深度=min(槽深,线径)；与独立输入的最小埋入要求比较。',
        note:'矩形槽/圆线刚体几何，不计算拉紧后的变形、张力、摩擦或脱框概率。',limits:assemblyLimits.slice()};
    }else result.engagement=unavailable('该装配几何类型尚未支持。',assemblyLimits.slice());
    return result;
  }
  // #endregion AUDIT:ASSESS-04
  // #region AUDIT:ASSESS-05 結果匯總與公開介面
  /* @audit
   * 分開呈現光學、輪廓和裝配的可用性；某一項通過不等於整副眼鏡合格。
   */
  function geometricRequirements(snapshot,result){
    if(!snapshot||!snapshot.caseData||!result)return unavailable('缺少加工快照和几何结果。');
    var a=assembly({snapshot:snapshot,result:result},{skipOutline:true}),f=snapshot.caseData.frame,
      declaredAssembly=!!f.assembly,declaredSection=!!f.edgeProfile,sectionMet=['met','unspecified'].indexOf(a.sectionRequirements.status)>=0,
      assemblyMet=!declaredAssembly||a.engagement.available&&a.engagement.status==='within-model-clearance';
    return {available:true,hasAssemblyRequirement:declaredAssembly,hasSectionRequirement:declaredSection,
      sectionRequirements:a.sectionRequirements,engagement:a.engagement,allowsKnownPass:(!declaredSection||sectionMet)&&assemblyMet,fullyVerified:false};
  }
  /* @audit
   * [入口] 只接受完成記錄的 snapshot/result，彙集獨立光學、輪廓和裝配分析；不修改加工結果。
   */
  function evaluate(run){
    if(!run||!run.snapshot||!run.snapshot.caseData||!run.result||!run.result.complete)return unavailable('需要已完成加工的不可变记录。');
    var s=run.snapshot,c=s.caseData,g=run.result.geometry||{},rx=c.lens.prescription&&(c.lens.prescription[s.eye]||c.lens.prescription);
    return {available:true,runId:run.runId||null,eye:s.eye,model:'completed-run-teaching-assessment-v1',
      optics:g.valid?optics({lensType:c.lens.type,rx:rx,positionError:g.positionError,rotationDegrees:g.angle,eye:s.eye}):unavailable('加工记录的定位几何无效，不能计算光学偏差。',opticalLimits.slice()),
      assembly:run.result.assemblyChecks?cp(run.result.assemblyChecks):assembly(run),fullyVerified:false,limits:opticalLimits.concat(assemblyLimits),
      traceGeometry:traceGeometry(s),processingRange:processingRange(s),physicalEvidence:physicalEvidence(s)};
  }
  // #region AUDIT:ASSESS-06 描形量测与加工能力证据
  /* @audit
   * [近似] XYZ 闭合折线统计，不猜测采样点之间的真实曲面。横坐标为 XY 弧长比例。
   * [契约] 不修改输入、加工门禁或 LCD Length；缺失数据和未认证范围不能变成通过。
   */
  function measureTracePoints(points){
    if(!Array.isArray(points)||points.length<3||points.some(function(p){return !p||![p.x,p.y,p.z].every(Number.isFinite);}))return unavailable('需要至少三个有限 XYZ 点。');
    var planar=0,spatial=0,min=Infinity,max=-Infinity,profile=[];
    points.forEach(function(p,i){var q=points[(i+1)%points.length];profile.push({fraction:planar,z:p.z});min=Math.min(min,p.z);max=Math.max(max,p.z);planar+=Math.hypot(q.x-p.x,q.y-p.y);spatial+=Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z);});
    if(!Number.isFinite(spatial)||!Number.isFinite(planar)||planar<=1e-9)return unavailable('XY 投影退化或长度溢出，不能建立闭合高度图。');
    profile.forEach(function(p){p.fraction/=planar;});profile.push({fraction:1,z:points[0].z});
    return {available:true,pointCount:points.length,projectedPerimeterMm:planar,spatialPerimeterMm:spatial,heightMinMm:min,heightMaxMm:max,heightSpanMm:max-min,profile:profile,
      method:'closed-polyline-xyz-v1',scope:'闭合采样折线长度，不是真实曲线弧长；不补出未采样的曲率。高度图横轴为 XY 累计弧长，纵轴单独缩放，不是机构比例图。'};
  }
  function traceGeometry(subject){
    var trace=subject&&subject.trace,eye=subject&&subject.eye;
    if(!trace||!trace.completed)return unavailable('先完成描形并 DATA SET 调入；来源预览不算采集结果。');
    var lengths=LAB.engine.traceLengths(subject),measured=Array.isArray(trace.eyes)&&trace.eyes.indexOf(eye)>=0,
      raw=measured&&trace.source==='FRAME'&&trace.frameCurve3D&&trace.frameCurve3D[eye],xyz=raw?measureTracePoints(raw.points):unavailable(measured?'本眼没有 XYZ 框槽数据；二维轮廓不能推算框弯。':'本眼不是独立采集眼；镜像轮廓不能冒充本眼三维数据。');
    return {available:true,eye:eye,source:trace.source,independentlyAcquired:measured,planarPerimeterMm:Number.isFinite(lengths[eye])?lengths[eye]:null,xyz:xyz,
      frameCurve:LAB.engine.frameCurve(subject),provenance:raw?'工单声明的 XYZ 经本次采集变换；不是物理传感器测量。':'本次已载入二维轮廓；未生成 XYZ。',
      scope:'LCD / MENU Length 保留现有二维轮廓口径。XYZ 投影周长和空间长度使用同一组采样点，单独列示；不据此自动改写磨边路径。'};
  }
  function processingRange(subject){
    if(!subject||!subject.caseData)return unavailable('缺少工单与设备设置。');
    var g=LAB.engine.geometry(subject),fixture=LAB.engine.fixtureCheck(subject),checks=[],lens=subject.caseData.lens;
    function add(id,label,actual,limit,relation,reason){var known=Number.isFinite(actual);checks.push({id:id,label:label,actualMm:known?actual:null,limitMm:limit,relation:relation,status:known?(relation==='max'?actual<=limit:actual>=limit)?'within-declared-bound':'outside-declared-bound':'unknown',reason:reason});}
    add('blank','圆毛坯最大直径',!lens.existingContour&&g.valid?g.blankDiameter:null,90,'max',lens.existingContour?'旧片没有已知圆毛坯直径。':'本模拟器支持的圆毛坯直径不超过 90 mm。');
    if(fixture.available){
      add('minimum-diameter','当前夹具 / 工序最小加工直径',null,fixture.minimumProcessing.diameter,'min','非圆轮廓的框高、框宽或等效圆直径不能替代最小加工直径的验证。');
      if(fixture.minimumProcessing.vertical!=null){var ys=g.outputPoints.map(function(p){return p.y;});add('minimum-height','半眼夹具最小垂直加工尺寸',Math.max.apply(null,ys)-Math.min.apply(null,ys),fixture.minimumProcessing.vertical,'min','按当前平边／尖边及安全倒角档位检查；此项只验证高度。');}
    }
    add('layout','布局范围直径',null,110,'max','布局参考上限为 110 mm；未建立完整的机械行程与砂轮扫掠模型，不能据此确认实际加工包络。');
    return {available:true,checks:checks,fixture:fixture,fullyVerified:false,status:checks.some(function(c){return c.status==='outside-declared-bound';})?'outside-declared-bound':'partially-checked',source:'teaching-model',
      scope:'这是可核实尺寸的旁路对照，不改变 START 门禁。夹具椭圆只是教学投影；加工范围仍需轮廓、夹具高度、砂轮及模式共同验证。未扩展凹轮廓、多交点或非球面加工支持。'};
  }
  function physicalEvidence(subject){
    var lens=subject.caseData.lens,profile=LAB.machining.materialProfile(lens.material,subject.settings,subject.parameters);
    return {physicalQualityPredicted:false,material:profile.material,
      qualitative:profile.notes.slice(),
      unmodeled:['夹持力与加工压力：当前不计算力、应力或夹持变形。','打滑、破片与材料热变形：没有摩擦、温度或损伤标定数据，不能给出风险概率。','砂轮磨耗与表面粗糙度：维护状态和工序动画不等于磨耗量或成品表面质量。'],
      scope:'几何量、定性的材料操作规则与未建模物理量分别列出。动画速度、虚拟维护计数及几何通过均不能当作物理质量验证。'};
  }
  // #endregion AUDIT:ASSESS-06
  LAB.assessment={powerMatrix:powerMatrix,optics:optics,compareContours:compareContours,assembly:assembly,geometricRequirements:geometricRequirements,evaluate:evaluate,measureTracePoints:measureTracePoints,traceGeometry:traceGeometry,processingRange:processingRange,physicalEvidence:physicalEvidence};
  if(typeof module!=='undefined'&&module.exports)module.exports=LAB.assessment;
})(typeof globalThis!=='undefined'?globalThis:this);

// #endregion AUDIT:ASSESS-05
