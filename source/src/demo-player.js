/* @audit
 * AUDIT:MODULE-DEMO-PLAYER｜可验证的示范步骤播放器；不访问 DOM、不创建计时器。
 * 原练习由 app 单独持有。失败保留上一已验证步骤；接手从固定检查点重建。
 */
(function(global){
  'use strict';
  const LAB=global.LAB=global.LAB||{},S=LAB.session;
  const observations=new WeakMap();
  function observe(run,before,event,after){
    if(run?.definition.observeEvent)observations.set(after,run.definition.observeEvent(observations.get(before),before.state,event,after.state));
  }
  const check=run=>run.definition.check(run.controller.state,run.controller,observations.get(run.controller));
  // #region AUDIT:PLAYER-01 会话、步骤事务与接手检查点
  function create(id){
    const definition=LAB.demos.find(id);
    if(!definition)throw Error('没有这个示范。');
    let controller=definition.standard?S.createCustom(LAB.polishing.standard(definition.standard),'explore',definition.deviceType):S.create(definition.caseId,'explore',definition.deviceType);
    for(const event of definition.setup)controller=S.dispatch(controller,event);
    return {definition,controller,index:-1,status:'paused',error:''};
  }
  function begin(run){
    if(['practice','error','complete'].includes(run.status))return false;
    if(run.transition)return true;
    const step=run.definition.steps[run.index+1];
    if(!step){run.status='complete';return false;}
    try{
      if(run.index>=0&&!run.definition.steps[run.index].expect(run.controller.state))throw Error('前一步设备状态已改变。');
      const events=typeof step.events==='function'?step.events(run.controller.state):step.events;
      run.transition={origin:run.controller,events,position:0,index:run.index+1,base:run.controller,elapsed:0};
      pump(run,0);
      return run.status!=='error';
    }catch(error){fail(run,error);return false;}
  }
  function fail(run,error){
    if(run.transition)run.controller=run.transition.origin;
    run.transition=null;run.status='error';run.error=error.message+' 已停止示范，可重新开始或退出。';
  }
  // [近似] 每個時間事件用 1.8 秒教學播放，不代表真機工時。
  // 每幀從事件起點投影，終點仍派送原事件，避免幀率改變事件紀錄或加工結果。
  // 引擎自行處理確認關卡；播放器不改寫 progress、截面或材料。
  function pump(run,ms){
    const t=run.transition;if(!t)return;
    try{
      while(t.position<t.events.length){
        const event=t.events[t.position],s=t.base.state;
        // 与人工描形共用事务和画面；示范单步仍提交原子 TRACE，保持原有重放结果。
        if(event.type==='TRACE'&&ms!==Infinity){
          if(!t.traceBeginning){
            t.traceBeginning=S.dispatch(t.base,{...event,type:'TRACE_BEGIN'});
            if(!s.tracer&&!(event.holdMs>=3000)&&t.traceBeginning.state.scan?.status==='scanning'){
              const source=event.source||'FRAME',eye=source==='DUMMY'?(event.side==='L'?'R':'L'):event.side==='L'?'L':'R';
              t.traceInstall=S.dispatch(t.base,{type:'TRACE_INSTALL',source,eye,mount:s.caseData.frame.tracing?.mount||'standard',rigidity:s.caseData.frame.tracing?.rigidity||'normal'});
              if(t.traceInstall.state.traceRig?.status==='installing'){
                let prepared=S.dispatch(t.traceInstall,{type:'TRACE_FINISH'});if(prepared.state.traceRig.mount==='goggle')prepared=S.dispatch(prepared,{type:'TRACE_SUPPORT'});
                const acquired=S.dispatch(prepared,{...event,type:'TRACE_RUN',source});if(acquired.state.scan?.mechanical)t.traceBeginning=acquired;else t.traceInstall=null;
              }else t.traceInstall=null;
            }
          }
          const beginning=t.traceBeginning,duration=t.traceInstall?1800+LAB.tracing.displayDuration(beginning.state)*1000:1800;
          if(LAB.tracing.active(beginning.state)){
            const used=Math.min(ms,duration-t.elapsed);t.elapsed+=used;ms-=used;
            if(t.elapsed<duration){
              const installing=t.traceInstall&&t.elapsed<1800,base=installing?t.traceInstall:beginning;
              const delta=installing?base.state.traceRig.duration*t.elapsed/1800:t.traceInstall?LAB.tracing.clockDelta(base.state,(t.elapsed-1800)/1000):base.state.scan.duration*t.elapsed/duration;
              run.controller=S.dispatch(base,{type:'TRACE_TICK',delta});return;
            }
          }
        }
        const timed=(event.type==='DRESS_TICK'&&(s.maintenance.dressing.running||s.maintenance.dressing.coasting>0))||(['TICK','FINISH'].includes(event.type)&&s.phase==='running')||
          (event.type==='SECTION_TICK'&&s.phase==='awaiting'&&s.simulation.rotation);
        if(timed&&ms!==Infinity){
          const used=Math.min(ms,1800-t.elapsed);t.elapsed+=used;ms-=used;
          if(t.elapsed<1800){
            const delta=event.type==='FINISH'?1-s.progress:event.delta;
            run.controller=S.dispatch(t.base,{type:event.type==='FINISH'?'TICK':event.type,delta:delta*t.elapsed/1800});
            return;
          }
        }
        run.controller=S.dispatch(t.base,event);observe(run,t.base,event,run.controller);t.base=run.controller;t.position++;t.elapsed=0;t.traceBeginning=null;t.traceInstall=null;
      }
      if(!run.definition.steps[t.index].expect(run.controller.state))throw Error('设备没有达到此步预期状态。');
      run.index=t.index;run.transition=null;
      if(run.index===run.definition.steps.length-1)run.status='complete';
    }catch(error){fail(run,error);}
  }
  function advance(run,ms){
    if(run.status!=='playing'||!Number.isFinite(ms)||ms<=0)return false;
    pump(run,ms);return run.status!=='error';
  }
  function next(run){
    if(!begin(run))return false;
    pump(run,Infinity);return run.status!=='error';
  }
  function practice(id){
    const run=create(id);
    for(let i=0;i<run.definition.checkpoint;i++){next(run);if(run.status==='error')throw Error(run.error);}
    run.status='practice';return run;
  }
  // Reading pauses belong to the demonstration UI, not to device time. Repeated
  // key presses retain individual steps for Pause/Next and numerical inspection.
  function pacing(run){
    const step=run.definition.steps[run.index];
    if(!step)return {pause:false,delay:0};
    if(step.repeat)return {pause:!!step.repeat.first,delay:450};
    return {pause:true,delay:0};
  }
  LAB.demoPlayer={create,begin,advance,next,practice,pacing,observe,check};
  // #endregion AUDIT:PLAYER-01
})(typeof globalThis!=='undefined'?globalThis:this);
