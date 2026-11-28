// #region AUDIT:SERVICE-API service state and public interface
/* 手册 5-1、5-6、8-1。虚拟设备累计独立于试片列表；修边不另算镜片是教学计数口径。
 * 超时通过显式教学故障注入，不推算砂轮磨耗或伪造原厂超时秒数。
 */
(function(global){
  'use strict';const LAB=global.LAB=global.LAB||{};
  const defaults=()=>({counts:{GLS:0,PLA:0,PC:0,POL:0,GROOVE:0,SFB_FRONT:0,SFB_REAR:0,TOTAL:0},seen:{},tank:0,wheel:0,reminders:[],fault:null,timeout:false});
  function refresh(s){const d=s.service,mode=s.parameters.maintenanceMessage;d.reminders=[];
    if(['Both','Tank'].includes(mode)&&d.tank>=70)d.reminders.push('Please Clean Tank & Pump and Replace filter');
    if(['Both','Wheel'].includes(mode)&&d.wheel>=2000)d.reminders.push('Wheel Dressing Reminder');
  }
  function complete(s,run){const d=s.service,key=run.workpieceId,st=run.snapshot.settings,stages=run.snapshot.executedStages||[],old=d.seen[key]||{},c=d.counts;
    if(!old.total){c.TOTAL++;c[st.material==='GLS'?'GLS':st.material==='PC'?'PC':'PLA']++;d.tank++;d.wheel++;old.total=true;}
    for(const [key,on] of [['POL',stages.includes('POLISH')],['GROOVE',stages.includes('GROOVE')],['SFB_REAR',stages.includes('SFB')],['SFB_FRONT',stages.includes('SFB')&&(st.machining.sfbMode==='FR'||['PNT','NYL'].includes(st.frame))]])if(on&&!old[key]){c[key]++;old[key]=true;}
    d.seen[run.workpieceId]=old;refresh(s);
  }
  function handle(s,e,type,note){const d=s.service,locked=['running','stopped','awaiting'].includes(s.phase);
    if(type==='SERVICE_SETUP'){
      if(locked||s.mounted||LAB.stateAccess.isChuckClosed(s)||['DRESSING','AXIS_ADJUST','PD_ADJUST','SFB_SETTINGS'].includes(s.screen)){note('先退出维护、取片并张开夹具，再设置教学维护场景。');return true;}
      if(!Number.isInteger(e.tank)||e.tank<0||e.tank>70||!Number.isInteger(e.wheel)||e.wheel<0||e.wheel>2000||![null,'GLASS','FINISH'].includes(e.fault)){note('维护场景无效。');return true;}
      d.tank=e.tank;d.wheel=e.wheel;d.fault=e.fault;d.timeout=false;refresh(s);note('已设置教学维护起点／故障；累计加工总数未伪造。');return true;
    }
    if(type==='TANK_CLEAN'){
      if(locked||s.mounted||LAB.stateAccess.isChuckClosed(s)||s.maintenance.dressing.running||s.maintenance.dressing.coasting>0){note('先停止、取片并张开夹具，再确认清理。');return true;}
      d.tank=0;refresh(s);note('已确认教学水箱／泵清理与滤网更换；累计加工总数保留。');return true;
    }
    if(type==='SERVICE_ABORT'){
      if(!d.timeout||s.phase!=='stopped'){note('仅限教学超时停机后结束本次试片。');return true;}
      const stock=s.workpieces[s.eye];const partial=LAB.engine.machiningPreview({...s.snapshot,operation:'PARTIAL_ROUGH'});if(partial?.newCut)stock.materialHistory=(stock.materialHistory||[]).concat([partial.newCut]);stock.status='partial';stock.partialRun={snapshot:JSON.parse(JSON.stringify(s.snapshot)),result:{geometry:LAB.engine.geometry(s.snapshot)}};
      s.phase='clamped';s.screen='LAYOUT';s.snapshot=null;s.workflow=null;s.progress=0;s.retouchEligible=false;d.timeout=false;note('超时试片已标为未完成；取片修整后换新毛坯复测，不记入完成计数。');return true;
    }
    if(d.timeout&&type==='START'){note('超时原因未处理，不能继续；先结束本次试片，再取片修整。');return true;}
    return false;
  }
  function interrupt(s,target,note){
    const d=s.service,plan=s.workflow?.plan||[],glass=d.fault==='GLASS',at=glass?.45:.9;
    if(!d.fault||target<at||!plan.includes(glass?'ROUGH':'FINISH')||glass&&s.snapshot.settings.material!=='GLS')return false;
    s.progress=at;d.timeout=true;s.phase='stopped';note((glass?'Rough':'Finish')+' Wheel Dressing Reminder：教学堵塞超时已停机。结束本次试片、取片修整后换新片检查；触发进度为教学设定。');return true;
  }
  LAB.service={defaults,refresh,complete,handle,interrupt};
})(globalThis);

// #endregion AUDIT:SERVICE-API
