// #region AUDIT:SECONDARY-CALIBRATION-API secondary-calibration state and public interface
/* 手册 8-27～8-35：槽位置、轮高、倒角轮位置及专用轴位补偿。
 * 数值域、零点和 y*tan(轴差) 的周向深度模型是教学约定，非原厂算法。
 * 所有切口由 machining 生成；这里不改处方、PNT、DEP 或倒角宽度。
 */
(function(global){
  'use strict';const LAB=global.LAB=global.LAB||{};
  const items=[['groovePosition','Groove Position','槽位置：− 向前、＋ 向后。用 G CRV 5:5、PNT 0 的试片检查槽中心。'],['wheelHeight','SFB Wheel Height','槽深设备补偿：＋ 加深、− 减浅；不要用 DEP 初值掩盖设备偏差。'],...['BVL','FLT'].flatMap(shape=>['F','R'].map(side=>['sfb'+shape+side,`SFB Wheel Pos. (${shape}, ${side})`,'倒角轮位置：＋ 增加倒角，− 减少倒角。先将对应 SFB Width 设为 0，试加工检查轮与边缘接触，再校正复测。']))].map(([id,label,help])=>({id,label,help,min:-1,max:1,step:.05}));
  const axes=['PLA','PC'].flatMap(mat=>['GROOVE','SFB'].map(op=>({id:mat+'_'+op,label:mat+' '+op+' AXS const',min:-5,max:5,step:.05})));
  const defaults=()=>Object.fromEntries(items.map(i=>[i.id,0]));
  const bank=s=>['PC','TRX'].includes(s.material)?'PC':'PLA';
  const kinds=[...items.map(i=>({id:i.id,label:i.label,unit:'mm'})),...['GROOVE','SFB'].map(id=>({id,label:id+' 周向轴差',unit:'°'}))];
  function effects(s){const m=s.maintenance,v=m?.secondary||defaults(),r=m?.rig?.secondary||defaults(),shape=['MTL','CEL'].includes(s.settings.frame)?'BVL':'FLT',b=bank(s.settings);
    return {position:v.groovePosition+r.groovePosition,depth:v.wheelHeight+r.wheelHeight,front:v['sfb'+shape+'F']+r['sfb'+shape+'F'],rear:v['sfb'+shape+'R']+r['sfb'+shape+'R'],grooveAxis:(m?.rig.axis[b+'_GROOVE']||0)-(m?.axis[b+'_GROOVE']||0),sfbAxis:(m?.rig.axis[b+'_SFB']||0)-(m?.axis[b+'_SFB']||0)};
  }
  // A completed calculation is not proof that a measurable groove exists.
  // Keep SFB contact trials separate: their prescribed width can be zero.
  function trialProblem(run,kind){
    if(!run?.snapshot?.complete||!['groovePosition','wheelHeight','GROOVE'].includes(kind)||run.result?.machining?.kind!=='groove')return '';
    return LAB.machining.completeMaterialCoverage(run.result.geometry)&&LAB.machining.grooveEvidence(run.result.machining).available?'':'试片未形成完整、可测量的整圈沟槽，不能读取或记录槽位置、槽深及槽轴差。请检查缺料、槽深和侧壁，换新试片后复测。';
  }
  function trial(run,kind){
    if(!run?.snapshot?.complete||!run.result?.machining?.valid||!run.result.geometry?.coverage?.covered)return null;
    if(trialProblem(run,kind))return null;
    const s=run.snapshot,c=run.result.machining,st=s.settings,rows=c.sections,b=bank(st),groove=c.kind==='groove',sf=st.sfb,shape=c.kind==='bevel'?'BVL':'FLT';
    if(!kinds.some(k=>k.id===kind)||!rows.length||(['groovePosition','wheelHeight','GROOVE'].includes(kind)?!groove:!sf))return null;
    if(kind.startsWith('sfb')&&(kind.slice(3,6)!==shape||kind.endsWith('F')&&c.kind==='bevel'&&st.machining.sfbMode==='R'))return null;
    const axis=['GROOVE','SFB'].includes(kind),vals=rows.map(x=>kind==='groovePosition'?x.apex-x.curveApex-st.machining.pnt:kind==='wheelHeight'||kind==='GROOVE'?x.groove.depth-st.machining.depth:kind==='SFB'?x.sfb.rearContact-st.machining.sfbRear:x.sfb[kind.endsWith('F')?'frontContact':'rearContact']-st.machining[kind.endsWith('F')?'sfbFront':'sfbRear']);
    const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,y=rows.map(x=>x.outlinePoint.y),my=mean(y),mv=mean(vals),den=y.reduce((n,x)=>n+(x-my)**2,0);
    const actual=axis?Math.atan(vals.reduce((n,v,i)=>n+(y[i]-my)*(v-mv),0)/den)*180/Math.PI:mv;
    if(!Number.isFinite(actual))return null;
    return {runId:run.runId,workpieceId:run.workpieceId,eye:s.eye,kind,bank:axis?b+'_'+kind:kind,target:0,actual,error:actual,correction:axis?s.maintenance.axis[b+'_'+kind]:s.maintenance.secondary[kind],tilt:s.maintenance.tilt,spread:Math.max(...vals)-Math.min(...vals)};
  }
  function handle(s,e,type,note){
    const m=s.maintenance,editing=s.screen==='SFB_SETTINGS',locked=['running','stopped','awaiting'].includes(s.phase);
    if(type==='SECONDARY_CANCEL'){
      if(locked||!editing||!m.secondaryEntry){note('当前没有可撤销的沟槽／倒角维护编辑。');return true;}
      m.secondary=m.secondaryEntry;m.secondaryEntry=null;s.screen='MENU';note('已撤销本次设备补偿修改；加工初值独立保留。');return true;
    }
    if(type==='FORM'&&s.screen==='MENU'&&s.menuCursor==='SFB_SETTINGS')m.secondaryEntry=JSON.parse(JSON.stringify(m.secondary));
    if(editing&&['FORM','SCREEN'].includes(type)){m.secondaryEntry=null;s.screen='MENU';note('沟槽／倒角设置已保留；使用新试片复测。');return true;}
    if(editing&&type==='ADJUST'){
      const i=items.find(i=>i.id===s.simulation.cursor);if(!i)return false;
      m.secondary[i.id]=Math.round(Math.max(i.min,Math.min(i.max,m.secondary[i.id]+i.step*(e.direction<0?-1:1)))*100)/100;note(i.help+' 当前 '+m.secondary[i.id].toFixed(2)+' mm；仅用于后续加工。');return true;
    }
    if(editing&&!['CURSOR','ADJUST','SET_SECTION','TICK','SECTION_TICK','POWER_CYCLE'].includes(type)){note('先 SELECT 返回，再操作工件或记录实测值。');return true;}
    return false;
  }
  LAB.secondaryCalibration={items,axes,kinds,defaults,bank,effects,trialProblem,trial,handle};
})(globalThis);

// #endregion AUDIT:SECONDARY-CALIBRATION-API
