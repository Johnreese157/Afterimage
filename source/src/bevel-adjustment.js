/* @audit
 * AUDIT:MODULE-BEVEL-ADJUSTMENT｜尖边维护补偿与试片复测。
 * 手册 8-14～8-15：单一 Bevel constant；− 向前、+ 向后；薄处检查居中。
 * 本模型 z 正方向为后侧；零点、±2 mm 域、0.05 mm 步长及恒定轴向平移为教学约定。
 */
(function(global){
  'use strict';
  const LAB=global.LAB=global.LAB||{};
  // #region AUDIT:BEVEL-01 参数、冻结记录与复测边界
  const spec={id:'BEVEL_CONSTANT',label:'Bevel constant',min:-2,max:2,step:.05};
  const value=s=>s.bevelAdjustment?.value??0;
  function trial(run){
    if(!run?.snapshot?.complete)return null;
    const s=run.snapshot,m=run.result.machining,g=run.result.geometry;
    if(!m?.valid||m.kind!=='bevel'||!m.sections.length)return null;
    const section=m.sections[m.thinIndex],target=section.curveApex+s.settings.machining.pnt+section.tiltShift-section.front;
    const rx=s.caseData.lens.prescription[s.eye];
    const standard=rx.sphere>=0&&rx.sphere<=1&&rx.cylinder===0&&s.caseData.lens.type==='SV';
    const available=!!g.coverage?.covered&&m.geometryFits&&section.bevelTriangleComplete&&!s.materialHistory?.length&&!s.caseData.lens.existingContour;
    return {runId:run.runId,eye:run.eye,angle:section.angle,thickness:section.thickness,target,midpoint:section.thickness/2,
      actual:available?section.frontMargin:null,available,standard,centeredTarget:Math.abs(target-section.thickness/2)<.05,
      correction:value(s),pnt:s.settings.machining.pnt,curveMode:s.settings.machining.curveMode};
  }
  LAB.bevelAdjustment={spec,value,trial};
  // #endregion AUDIT:BEVEL-01
})(typeof globalThis!=='undefined'?globalThis:this);
