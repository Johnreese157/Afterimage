/* @audit
 * AUDIT:MODULE-SIZE-ADJUSTMENT｜尺寸维护的分类、教学模型和测量对照。
 * 手册 8-13 / 8-18：Finish 与 Rough 分开；材质及 bevel/flat 分组。
 * 零点、输入域、步长、径向补偿与虚拟卡尺均为教学约定，非工厂校准值。
 */
(function(global){
  'use strict';
  const LAB=global.LAB=global.LAB||{};
  // #region AUDIT:SIZE-01 独立分类与教学补偿
  const items=[];
  for(const kind of ['FINISH','ROUGH'])for(const material of ['PLA','PC','GLS','HPL'])for(const shape of ['BEVEL','FLAT']){
    items.push({id:kind+'_'+material+'_'+shape,label:(kind==='FINISH'?'Finish':'Rough')+' size ('+material+', '+shape.toLowerCase()+')',kind,material,shape,min:kind==='FINISH'?-2:0,max:2,step:.05});
  }
  const defaults=()=>Object.fromEntries(items.map(i=>[i.id,0]));
  function bank(settings){return (settings.material==='ACR'?'PLA':settings.material==='TRX'?'PC':settings.material)+'_'+(['PNT','NYL'].includes(settings.frame)?'FLAT':'BEVEL');}
  function value(state,kind){return state.sizeAdjustment?.values?.[kind+'_'+bank(state.settings)]||0;}
  const effectiveSize=state=>Math.round((state.settings.siz+value(state,'FINISH')+LAB.polishing.net(state,'size'))*100)/100;
  // Rough 是额外的直径余量；归一化粗磨终点在本教学模型中留 0.50 mm 基准余量。
  // 工序画面按同一余量显示中间轮廓；不把此数值称为真实磨轮轨迹或默认常数。
  const roughMargin=state=>.5+value(state,'ROUGH');
  function dimensions(run){
    if(!run?.snapshot?.complete)return null;
    const E=LAB.engine,s=run.snapshot,g=run.result.geometry;
    const requested=E.compensated(g.points,s.settings.siz);
    // 缺料、改框旧片或已有切口不能拿“目标轮廓”冒充实际外形；这些记录只接受人工测量。
    const available=!!g.valid&&!!g.coverage?.covered&&!s.caseData.lens.existingContour&&!s.materialHistory?.length;
    return {runId:run.runId,eye:run.eye,bank:bank(s.settings),target:E.bounds(requested).a,actual:available?E.bounds(g.outputPoints).a:null,available,
      siz:s.settings.siz,finish:value(s,'FINISH'),rough:value(s,'ROUGH'),roughAllowance:roughMargin(s)};
  }
  LAB.sizeAdjustment={items,defaults,bank,value,effectiveSize,roughMargin,dimensions};
  // #endregion AUDIT:SIZE-01
})(typeof globalThis!=='undefined'?globalThis:this);
