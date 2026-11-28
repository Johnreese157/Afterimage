/* @audit AUDIT:TRACER-CALIBRATION｜手册 8-35～36；独立校准事务与教学计量模型。
 * 标准周长和操作顺序有手册依据；轮廓、秒数及统一比例补偿为教学模型，非固件算法。
 * 不改变工单真值、既有描形、加工快照或已完成工件。
 */
(function(global){
  // #region AUDIT:TRACER-CALIBRATION-01 标准件校准事务、计量教学模型及固定比例场景
  'use strict';
  const LAB=global.LAB=global.LAB||{},NOMINAL=162.83,copy=x=>JSON.parse(JSON.stringify(x));
  const defaults=()=>({fixture:null,kind:'FRAME',status:'idle',elapsed:0,duration:0,loaded:false,readings:null,
    drift:{FRAME:0,PATTERN:0},factor:{FRAME:1,PATTERN:1},history:[]});
  const config=s=>s.tracerCalibration||defaults();
  const active=s=>['running','verifying'].includes(config(s).status);
  const factor=(s,source)=>{const c=config(s),kind=source==='FRAME'?'FRAME':'PATTERN';return (1+c.drift[kind]/NOMINAL)*c.factor[kind];};
  function judgeReading(value,kind){
    if(!Number.isFinite(value)||value<=0||!['FRAME','PATTERN'].includes(kind))return null;
    const tolerance=kind==='FRAME'?.05:.10,error=value-NOMINAL;
    return {value,error,tolerance,passed:Math.abs(error)<=tolerance+1e-9};
  }
  function dispatch(previous,event){
    const type=event.type,c=config(previous),own=type.startsWith('TC_');
    if(!own&&!c.fixture)return null;
    if(type==='POWER_CYCLE'||type==='RESET')return null;
    let mapped=type;
    if(c.fixture&&['TRACE_RUN','TRACE','TRACE_BEGIN'].includes(type))mapped=event.side==='BOTH'?'TC_RUN':'TC_CANCEL';
    if(c.fixture&&['DATA','DATA_SET','LOAD'].includes(type))mapped='TC_DATA';
    if(!own&&mapped===type&&!['TC_DATA'].includes(mapped)){
      if(!['SCREEN','MENU','CURSOR','COVER','TICK','SECTION_TICK','POL'].includes(type))mapped='TC_BLOCKED';
      else return null;
    }
    const s={...previous,tracerCalibration:copy(c),feedback:{...previous.feedback},history:previous.history.slice()},d=s.tracerCalibration;
    const note=(text,sound)=>{
      s.feedback={kind:'teaching',origin:'teaching',classification:'operation',text,...(sound?{sound}:{})};
      s.sequence++;s.history.push({n:s.sequence,type:own?type:mapped,eye:s.eye,text});s.history=s.history.slice(-120);return s;
    };
    if(mapped==='TC_BLOCKED')return note('校准件仍在描形器中；先完成或取消校准并取出校准件，再进行普通操作。');
    if(own&&(LAB.tracing.busy(previous)||['running','stopped','awaiting'].includes(s.phase)||s.mounted||LAB.stateAccess.isChuckClosed(s)||LAB.maintenance.screens.includes(s.screen)||['SIZE_ADJUST','BEVEL_ADJUST','SFB_SETTINGS'].includes(s.screen)))
      return note('校准前停止加工、取片、张开夹具，退出其他维护并完成普通描形装卸。');
    if(mapped==='TC_SETUP'){
      if(d.fixture)return note('先取出校准件，再设置教学漂移。');
      if(!['FRAME','PATTERN'].includes(event.kind)||!Number.isFinite(event.value)||Math.abs(event.value)>3)return note('标准件周长教学漂移需在 ±3 mm 内。');
      d.drift[event.kind]=event.value;d.readings=null;
      return note('已设置独立的描形比例漂移，现有补偿保留；该值表示标准件的周长偏差。');
    }
    if(mapped==='TC_INSTALL'){
      if(d.fixture||previous.traceRig&&previous.traceRig.status!=='empty')return note('先取出当前描形对象。');
      if(!['F45','PATTERN','OTHER'].includes(event.fixture))return note('请选择已知校准件。');
      d.fixture=event.fixture;d.kind=event.fixture==='PATTERN'?'PATTERN':'FRAME';d.status='ready';d.elapsed=0;d.loaded=false;d.readings=null;
      return note(d.fixture==='F45'?'已安装 □45 标准框，编号面向上，夹点入槽。按住 L 再按 R 进入校准。':d.fixture==='PATTERN'?'已安装标准模板，A 面朝模板夹具。按住 L 再按 R 进入校准。':'已放入普通框反例；它不能代替标准框。');
    }
    if(mapped==='TC_REMOVE'){
      if(active(s))return note('校准运动中不能取出；先取消。');
      d.fixture=null;d.status='idle';d.loaded=false;return note('校准件已取出；补偿保留，只影响后续采集。原工单及已载入轮廓保持不变。');
    }
    if(!d.fixture)return note('先安装标准框或标准模板。');
    if(mapped==='TC_CANCEL'){
      d.status='ready';d.elapsed=0;d.loaded=false;d.readings=null;delete d.candidate;
      return note('已取消校准／复验，未完成的补偿不应用。可重新开始或取出标准件。');
    }
    if(mapped==='TC_ENTER'){
      if(active(s))return note('校准运动尚未结束。');
      d.status='armed';d.readings=null;d.loaded=false;return note('校准模式：双框指示灯闪烁。按双眼键开始；L 或 R 取消。');
    }
    if(mapped==='TC_RUN'){
      if(!['armed','confirm'].includes(d.status))return note('先按住 L 再按 R 进入校准；校准完成后使用“重新描形复验”。');
      const raw=(d.fixture==='OTHER'?170:NOMINAL)*factor(s,d.kind);
      if(d.status==='armed'&&Math.abs(raw-NOMINAL)>1+1e-9){
        d.status='confirm';return note('周长偏差超过 ±1 mm：请确认确为随附标准件。双眼键确认，L 或 R 取消（8-35）。');
      }
      if(d.fixture==='OTHER')return note('本教学已明确选择普通框，不能当标准件校准；按 L 或 R 取消并换标准框。此保护不表示真机能识别框身份。');
      d.status='running';d.elapsed=0;d.duration=d.kind==='FRAME'?6.4:3.2;d.loaded=false;
      d.candidate=d.factor[d.kind]*NOMINAL/raw;
      return note('校准采集中；完成后才提交补偿。次数与时长为教学示意。');
    }
    if(mapped==='TC_VERIFY'){
      if(!['calibrated','verified'].includes(d.status))return note('先完成校准，再重新描形复验。');
      d.status='verifying';d.elapsed=0;d.duration=d.kind==='FRAME'?3.2:1.6;d.loaded=false;d.readings=null;
      return note('正在重新描形标准件；这次读数独立于校准完成提示。');
    }
    if(mapped==='TC_TICK'||mapped==='TC_FINISH'){
      if(!active(s))return previous;
      if(mapped==='TC_TICK'&&(!Number.isFinite(event.delta)||event.delta<=0||event.delta>60))return previous;
      d.elapsed=mapped==='TC_FINISH'?d.duration:Math.min(d.duration,d.elapsed+event.delta);
      if(d.elapsed<d.duration)return s;
      if(d.status==='running'){
        d.factor[d.kind]=d.candidate;delete d.candidate;d.status='calibrated';
        d.history=d.history.concat([{kind:d.kind,factor:d.factor[d.kind]}]).slice(-32);
        return note('校准完成，标准框释放。请重新描形标准件，再 DATA SET → MENU 核对周长。','single-short');
      }
      d.status='verified';const value=NOMINAL*factor(s,d.kind),judgement=judgeReading(value,d.kind);
      d.readings={R:value,L:d.kind==='FRAME'?value:null,tolerance:judgement.tolerance,passed:judgement.passed};
      return note('复验采集完成；按 DATA SET，再 MENU 读 Length。标准框 162.83±0.05 mm，模板 162.83±0.10 mm。');
    }
    if(mapped==='TC_DATA'){
      if(d.status!=='verified'||!d.readings)return note('校准或复验未完成，不能调入校准读数。');
      d.loaded=true;s.screen='LAYOUT';return note('校准复验读数已调入；按 MENU 查看 Length。为保护练习工单，读数独立保存，取出标准件后恢复普通轮廓显示。');
    }
    return own?note('当前校准动作不可用。'):null;
  }
  function createView(root){
    const viewport=root.querySelector('.handling-viewport'),scene=document.createElement('div');
    scene.className='tracer-calibration-scene';scene.hidden=true;
    scene.innerHTML='<svg viewBox="0 0 480 224" role="img" aria-label="标准件描形校准教学示意"><g fill="none" stroke="currentColor" stroke-width="1.5"><path d="M25 35H455V183H25Z M40 48H440V170H40Z" opacity=".4"/><ellipse cx="155" cy="105" rx="70" ry="48"/><ellipse data-tc="left" cx="325" cy="105" rx="70" ry="48"/><path data-tc="bridge" d="M225 105H255"/><circle data-tc="probe" r="4" fill="currentColor"/><path d="M80 195H400" opacity=".3"/><path data-tc="progress" stroke-width="3"/></g><g fill="currentColor" font-family="monospace" font-size="15"><text x="240" y="24" text-anchor="middle" data-tc="title"></text><text x="240" y="218" text-anchor="middle">STANDARD · 示意轮廓，非标准件尺寸图</text></g></svg>';
    viewport.append(scene);const nodes=Object.fromEntries([...scene.querySelectorAll('[data-tc]')].map(n=>[n.dataset.tc,n]));let was=false;
    const text=(selector,value)=>{const e=root.querySelector(selector);if(e.textContent!==value)e.textContent=value;};
    return {update(s,options={}){
      const d=config(s),on=!!d.fixture&&options.view!=='machine';scene.hidden=!on;
      if(!on){if(was){text('h2','');root.querySelector('h2').hidden=true;was=false;}return false;}
      was=true;
      root.querySelector('h2').hidden=false;
      root.querySelector('.handling-message').hidden=false;
      for(const child of viewport.children)if(child!==scene){if(child.tagName.toLowerCase()==='svg')child.style.display='none';else child.hidden=true;}
      root.parentElement.querySelector('.tracing-notes').hidden=true;
      text('h2','描形校准 · CALIBRATION');text('.handling-eye',d.kind);
      const labels={ready:'标准件已安装',armed:'双眼键开始',confirm:'超差待确认',running:'校准采集中',calibrated:'待重新描形',verifying:'复验描形中',verified:'复验读数就绪'};
      text('.handling-cover-state',d.fixture==='F45'?'□45 · 标准框':d.fixture==='PATTERN'?'A · 标准模板':'普通框 · 反例');
      text('.handling-lens-state',labels[d.status]||'');text('.handling-chuck-state',d.loaded?'MENU 读 Length':'独立校准事务');
      text('.handling-message',d.readings?'R '+d.readings.R.toFixed(2)+(d.readings.L!==null?' / L '+d.readings.L.toFixed(2):'')+' mm · '+(d.readings.passed?'模型复验合格':'复验超差')+'；不代表真实设备校准。': '依次校准、重新描形、读取描形，再进入菜单检查周长。补偿与时序为教学模型。');
      nodes.title.textContent=labels[d.status]||'';
      nodes.left.style.display=d.kind==='FRAME'?'':'none';nodes.bridge.style.display=d.kind==='FRAME'?'':'none';
      const t=d.duration?d.elapsed/d.duration:0,eye=d.kind==='FRAME'&&t%1>=.5?325:155,a=t*4*Math.PI;
      nodes.probe.setAttribute('cx',eye+70*Math.cos(a));nodes.probe.setAttribute('cy',105+48*Math.sin(a));
      nodes.progress.setAttribute('d','M80 195H'+(80+320*t));
      return true;
    }};
  }
  LAB.tracerCalibration={defaults,config,active,factor,dispatch,createView,nominal:NOMINAL,judgeReading};
  // #endregion AUDIT:TRACER-CALIBRATION-01
})(globalThis);
