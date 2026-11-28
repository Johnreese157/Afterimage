/* @audit AUDIT:TRACING｜描形与装夹事务。旧 TRACE / TRACE_BEGIN 保留原子／3.2 秒语义。
 * 新 UI 使用 TRACE_INSTALL / TRACE_RUN 与共用 TICK / FINISH；数据完成后提交，机构时序为教学近似。
 */
(function(global){
  // #region AUDIT:TRACING-01 描形事务、计时、取消与数据提交
  'use strict';
  const LAB=global.LAB=global.LAB||{
  };
  const secondsPerEye=3.2,active=s=>['scanning','positioning','stopping'].includes(s.scan?.status)||['installing','removing'].includes(s.traceRig?.status),busy=s=>active(s)||!!s.tracer?.pendingPlacement;
  const copy=x=>JSON.parse(JSON.stringify(x)),equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function note(s,event,message,record=true){
    s.feedback={
      kind:'teaching',origin:'teaching',classification:'operation',text:message
    };
    if(record){
      s.sequence++;
      s.history=s.history.concat([{
        n:s.sequence,type:event.type,eye:s.eye,text:message
      }]).slice(-120);
    }
    return s;
  }
  function complete(s,event){
    const scan={
      ...s.scan
    },r=scan.result;
    s.scan=scan;
    scan.elapsed=scan.duration;
    scan.progress=1;
    if(r.pendingChanged){
      s.pendingTrace=r.pending;
      if(!s.loaded&&!s.mounted&&!['running','stopped','awaiting','complete'].includes(s.phase)&&r.pending.completed){
        s.trace=r.pending;
        s.phase='traced';
      }
    }
    if(r.fcChanged)s.fcTrace=r.fc;
    s.tracer=r.tracer;
    scan.status=s.tracer?.pendingPlacement?'waiting':r.pendingChanged&&r.pending.completed===false?'error':'complete';
    if(r.pendingChanged&&r.pending.completed)scan.eyes=r.pending.eyes.slice();
    delete scan.result;
    return note(s,event,r.message);
  }
  // Only these scan-free legacy events may re-enter the engine. Keep both
  // event admission and the two-level dispatch limit explicit across modules.
  function legacyCandidate(previous,event){
    if(Object.prototype.hasOwnProperty.call(previous,'scan')||
        !['TRACE','TRACER_PLACE'].includes(event.type.toUpperCase())){
      const error=new Error('Invalid legacy tracer dispatch boundary');
      error.code='ENGINE_REENTRY';
      throw error;
    }
    return LAB.engine.dispatch(previous,event);
  }
  function dispatch(previous,event){
    const mechanical=mechanics(previous,event);
    if(mechanical)return mechanical;
    const type=event.type.toUpperCase(),s={
      ...previous
    };
    if(type==='TRACE_STOP'&&s.scan){
      s.scan={
        ...s.scan,status:'stopped'
      };
      delete s.scan.result;
      s.tracer=null;
      return note(s,event,'描形已停止，测针退回；未完成数据不提交，已载入加工数据保持不变。');
    }
    if(type==='TRACE_TICK'||type==='TRACE_FINISH'){
      if(!active(s))return previous;
      if(type==='TRACE_TICK'&&(!Number.isFinite(event.delta)||event.delta<=0||event.delta>60))return previous;
      s.scan={
        ...s.scan,elapsed:type==='TRACE_FINISH'?s.scan.duration:Math.min(s.scan.duration,s.scan.elapsed+event.delta)
      };
      s.scan.progress=s.scan.elapsed/s.scan.duration;
      return s.scan.elapsed>=s.scan.duration?complete(s,event):s;
    }
    if(busy(s)&&['LOAD','DATA','DATA_SET','FC'].includes(type)||active(s)&&['TRACE_BEGIN','TRACE','TRACE_SETUP','TRACER_PLACE'].includes(type))return note(s,event,'描形进行中；请等待完成或停止描形，再改来源、落针或调入数据。');
    if(active(s)&&s.scan?.fc&&['MOUNT','CHUCK','CLAMP','START'].includes(type))return note(s,event,'旧镜片正在外部描形；先完成或停止描形，再装入加工室。');
    if(type==='TRACER_PLACE'&&s.scan){
      const base={
        ...s
      };
      delete base.scan;
      const next=legacyCandidate(base,event);
      next.scan={
        ...s.scan
      };
      return next;
    }
    if(type!=='TRACE_BEGIN')return null;
    const base={
      ...s
    };
    delete base.scan;
    const input={
      type:'TRACE',source:event.source,side:event.side,holdMs:event.holdMs
    };
    const candidate=legacyCandidate(base,input);
    const pendingChanged=candidate.pendingTrace!==base.pendingTrace,fcChanged=!equal(candidate.fcTrace,base.fcTrace),tracerChanged=!equal(candidate.tracer,base.tracer);
    // 原引擎负责材料、眼别、半自动、换框与维护页准入；动画不自行放宽规则。
    const source=base.tracer?.source||event.source||'FRAME';
    const side=event.side||'BOTH',eye=source==='DUMMY'?(side==='L'?'R':'L'):side;
    const eyes=base.tracer?.pendingPlacement?[base.tracer.eyes[base.tracer.index]]:side==='BOTH'?['R','L']:[eye];
    const result={
      pendingChanged,pending:candidate.pendingTrace,fcChanged,fc:candidate.fcTrace,tracer:candidate.tracer,message:candidate.feedback.text
    };
    const contours=pendingChanged&&candidate.pendingTrace.completed?candidate.pendingTrace.contours:fcChanged?candidate.fcTrace:null;
    s.scan={
      source,side,eyes,completedEyes:base.tracer?.eyes.slice(0,base.tracer.index)||[],elapsed:0,progress:0,duration:secondsPerEye*eyes.length,fc:fcChanged,contours,status:'scanning',result
    };
    if(!pendingChanged&&!fcChanged&&!tracerChanged){
      s.scan.status=base.tracer?.pendingPlacement?'waiting':'error';
      delete s.scan.result;
      return note(s,event,candidate.feedback.text);
    }
    if(!base.tracer?.pendingPlacement&&candidate.tracer?.pendingPlacement){
      s.tracer=copy(candidate.tracer);
      s.scan.status='waiting';
      delete s.scan.result;
      return note(s,event,candidate.feedback.text);
    }
    return note(s,event,'描形进行中 · '+source+' / '+eyes.join(' → ')+'；完成后才可 DATA SET。动画速度为教学约定。');
  }
  // New physical operations are additive events. Historical TRACE / TRACE_BEGIN
  // retain their recorded timing; no old saved action silently acquires new meaning.
  const labels={
    cover:'打开描形罩',slider:'拉开下滑座',upper:'框上沿放入上夹点',lower:'缓慢松开下滑座',center:'镜框居中',clamp:'夹紧待测框沿',mark:'标记衬片中心与轴向',cup:'凸面制块 · 对齐吸盘槽',button:'按住白色锁定钮',insert:'装到底 · 保持鼻侧方向',lock:'松钮锁定',pins:'定位销对准支座孔',magnet:'磁吸就位',locate:'移至当前眼起点',lowerProbe:'测针进入框槽',extend:'描形销伸出',sweep:'沿轮廓采集',lift:'测针退出框槽',transfer:'测针移向另一眼',retract:'描形销收回',release:'释放镜框',retry:'周长差异常 · 指示灯闪烁',withdraw:'拉开下滑座并取出镜框',detach:'取下模板夹具',home:'测针返回原位',held:'请取下夹具，描形销随后收回',ready:'安装完成 · 选择描形键',empty:'未装对象 · 先完成装夹',support:'单边水平夹持 · 持续手扶另一侧镜腿'
  };
  const steps=(names,eye)=>names.map(kind=>({
    kind,eye,duration:kind==='sweep'?2.4:kind==='retry'?1.2:.55
  }));
  const length=plan=>plan.reduce((n,p)=>n+p.duration,0);
  // Presentation clock only: recorded domain durations and replay stay intact.
  // Integrate across stage boundaries so frame rate cannot change the timing.
  const displayRate=(p,removal=false)=>removal&&p.kind==='retract'?.2:['lift','retract','home','transfer'].includes(p.kind)?.4:1;
  function clockDelta(s,seconds,pending=0){
    if(!Number.isFinite(seconds)||seconds<=0)return 0;
    const owner=['installing','removing'].includes(s.traceRig?.status)?s.traceRig:s.scan;
    if(!owner?.plan)return seconds;
    let at=(owner.elapsed||0)+pending,remaining=seconds,result=0;
    for(const p of owner.plan){
      if(at>=p.duration){at-=p.duration;continue;}
      const rate=displayRate(p,owner.plan[0]?.kind==='detach'),used=Math.min(remaining,(p.duration-at)/rate);
      result+=used*rate;remaining-=used;at=0;
      if(remaining<=0)return result;
    }
    return result+remaining;
  }
  const displayDuration=s=>(s.scan?.plan||[]).reduce((n,p)=>n+p.duration/displayRate(p),0);
  function phase(s){
    const rig=s.traceRig,scan=s.scan,owner=['installing','removing'].includes(rig?.status)?rig:scan?.mechanical?scan:null;
    if(owner?.plan){
      let t=owner.elapsed||0;
      for(let i=0;i<owner.plan.length;i++){
        const p=owner.plan[i];
        if(t<p.duration||i===owner.plan.length-1)return {
          ...p,t:Math.min(1,t/p.duration),index:i,plan:owner.plan
        };
        t-=p.duration;
      }
    }
    return {
      kind:s.tracer?.pendingPlacement?(s.tracer.placed?'lowerProbe':'locate'):rig?.status||'empty',eye:s.tracer?.pendingPlacement?s.tracer.eyes[s.tracer.index]:rig?.eye||s.eye,t:1
    };
  }
  function readyRig(frame,source='FRAME',eye='R',mount,rigidity){
    return {
      version:1,source,eye,mount:mount||frame.tracing?.mount||'standard',rigidity:rigidity||frame.tracing?.rigidity||'normal',status:'empty',handSupported:false,elapsed:0
    };
  }
  function mechanics(previous,event){
    const type=event.type,s={
      ...previous
    },rig=s.traceRig;
    if(type==='TRACE_INSTALL'){
      if(busy(s)||rig&&rig.status!=='empty')return note(s,event,'先完成当前动作并取出描形对象，再重新装夹。');
      const r=readyRig(s.caseData.frame,event.source,event.eye,event.mount,event.rigidity);
      if(LAB.maintenance.screens.includes(s.screen))return note(s,event,'先退出维护页面再安装描形对象。');
      if(r.source==='FRAME'&&(r.rigidity==='flexible'||['NYL','PNT'].includes(s.caseData.frame.type)))return note(s,event,'薄软框或无完整框槽不适合直接描框；请选衬片或模板。这是教学条件，不是真机自动识别。');
      r.plan=steps(r.source==='FRAME'?['cover','slider','upper','lower','center',...(r.mount==='goggle'?['support']:[])]:[...(r.source==='DUMMY'?['mark','cup']:[]),'button','insert','lock','cover','slider','pins','magnet'],r.eye);
      r.status='installing';
      r.duration=length(r.plan);
      s.traceRig=r;
      delete s.scan;
      s.tracer=null;
      return note(s,event,'装夹操作演示开始；完成后再按描形键。外部标记／制块为教学示意，不改变加工机的制块状态。');
    }
    if(type==='TRACE_SUPPORT'){
      if(!rig||rig.mount!=='goggle'||rig.source!=='FRAME'||rig.status==='empty')return note(s,event,'当前对象不需要单边手扶。');
      if(active(s))return note(s,event,'描形运动中须持续扶住镜腿；请先用双框键停止。');
      s.traceRig={
        ...rig,handSupported:!rig.handSupported
      };
      return note(s,event,s.traceRig.handSupported?'已扶住非描形侧镜腿，保持待测侧水平。':'已松开手扶；不能开始高弯框描形。');
    }
    if(type==='TRACE_REMOVE'){
      if(!rig||rig.status==='empty')return note(s,event,'描形器没有待取出的对象。');
      if(busy(s))return note(s,event,'请先用双框描形键停止，再取出对象。');
      const plan=steps(rig.source==='FRAME'?['slider','withdraw']:['detach','retract'],rig.eye);
      s.traceRig={
        ...rig,status:'removing',elapsed:0,duration:length(plan),plan
      };
      return note(s,event,'取出对象；模板／衬片中止后须先拆夹具，描形销再收回。');
    }
    if(type==='TRACE_RUN'){
      if(s.scan?.mechanical&&['scanning','positioning'].includes(s.scan.status)&&event.side==='BOTH'&&!(event.holdMs>=3000))return mechanics(s,{
        type:'TRACE_STOP'
      });
      if(!rig||!['ready','released'].includes(rig.status))return note(s,event,'先安装并定位描形对象；安装完成后再按描形键。');
      if(active(s))return note(s,event,'当前描形尚未结束；按双框键停止。');
      if(event.source!==rig.source)return note(s,event,'已装对象与来源不符，请取出后重新安装。');
      const actual=rig.source==='DUMMY'?(event.side==='L'?'R':'L'):event.side;
      if((rig.source!=='FRAME'||rig.mount==='goggle')&&(event.side==='BOTH'&&!s.tracer?.pendingPlacement||!s.tracer?.pendingPlacement&&actual!==rig.eye))return note(s,event,'按已安装对象的眼别描形；衬片使用反侧键，模板使用同侧键，高弯框只描所夹的一眼。');
      if(rig.mount==='goggle'&&rig.source==='FRAME'&&!rig.handSupported)return note(s,event,'先手扶非描形侧镜腿，保持待测框水平；描形中持续扶住。');
      const resumed=!!s.tracer?.pendingPlacement,next=dispatch(s,{
        ...event,type:'TRACE_BEGIN'
      });
      if(!next.scan||next.scan.status==='error')return next;
      let plan=rig.source==='FRAME'&&rig.status==='released'?steps(['clamp'],rig.eye):[];
      if(next.scan.status==='waiting'&&!resumed){
        plan=steps(['locate'],rig.eye);
        next.scan={
          ...next.scan,status:'positioning'
        };
      }
      else if(next.scan.status!=='scanning')return next;
      else {
        const retry=next.scan.result?.pending?.error==='circumference-difference';
        for(let pass=0;pass<(retry?2:1);pass++){
          if(pass)plan.push(...steps(['retry'],next.scan.eyes[0]));
          next.scan.eyes.forEach((eye,i)=>{
            if(i)plan.push(...steps(['transfer'],eye));
            plan.push(...steps([...(resumed?[]:['locate',rig.source==='FRAME'?'lowerProbe':'extend']),'sweep',rig.source==='FRAME'?'lift':'retract'],eye).map(p=>({
              ...p,pass
            })));
          });
        }
        if(!next.scan.result?.tracer?.pendingPlacement)plan.push(...steps(rig.source==='FRAME'?['home','release']:['home'],next.scan.eyes.at(-1)));
        else plan.push(...steps(['transfer'],next.scan.result.tracer.eyes[next.scan.result.tracer.index]));
      }
      next.scan={
        ...next.scan,mechanical:true,plan,elapsed:0,progress:0,duration:length(plan)
      };
      next.traceRig={
        ...rig,status:'ready'
      };
      return next;
    }
    if(type==='TRACE_STOP'&&rig){
      if(['installing','removing'].includes(rig.status)){
        s.traceRig={
          ...rig,status:'empty',handSupported:false,plan:null
        };
        delete s.scan;
        s.tracer=null;
        return note(s,event,'装卸教学演示已取消，对象回到未安装状态。');
      }
      if(s.scan?.mechanical&&['scanning','positioning','waiting'].includes(s.scan.status)){
        const at=phase(s),plan=steps(rig.source==='FRAME'?['home','release']:['held'],at.eye);
        s.scan={
          ...s.scan,status:'stopping',stopAt:at,stoppedProgress:s.scan.progress,plan,elapsed:0,progress:0,duration:length(plan)
        };
        delete s.scan.result;
        s.tracer=null;
        return note(s,event,rig.source==='FRAME'?'中止：测针返回原位，随后释放镜框。':'中止：请取下模板夹具，描形销随后收回。');
      }
    }
    if(['TRACE_TICK','TRACE_FINISH'].includes(type)&&rig&&active(s)){
      if(type==='TRACE_TICK'&&(!Number.isFinite(event.delta)||event.delta<=0||event.delta>60))return previous;
      const mounting=['installing','removing'].includes(rig.status),key=mounting?'traceRig':'scan';
      if(!mounting&&!s.scan?.mechanical)return null;
      const obj={
        ...s[key]
      };
      s[key]=obj;
      obj.elapsed=type==='TRACE_FINISH'?obj.duration:Math.min(obj.duration,obj.elapsed+event.delta);
      obj.progress=obj.elapsed/obj.duration;
      if(obj.elapsed<obj.duration)return s;
      if(mounting){
        obj.status=rig.status==='removing'?'empty':'ready';
        obj.plan=null;
        if(obj.status==='empty'){
          obj.handSupported=false;
          delete s.scan;
        }
        return note(s,event,obj.status==='ready'?'安装完成。选择正确眼别；高弯框需手扶后描形。':'描形对象已取出，测针已收回。');
      }
      if(obj.status==='positioning'){
        obj.status='waiting';
        obj.plan=null;
        return note(s,event,'测针已到起点；用手放入框槽，再按双框键继续。');
      }
      if(obj.status==='stopping'){
        obj.status='stopped';
        obj.plan=null;
        s.traceRig={
          ...rig,status:rig.source==='FRAME'?'released':'held'
        };
        return note(s,event,rig.source==='FRAME'?'测针回位，镜框已释放，可取出。':'描形已停；请取下夹具，销针随后收回。');
      }
      const done=complete(s,event);
      done.scan.plan=null;
      done.traceRig={
        ...rig,status:rig.source==='FRAME'&&!done.tracer?'released':'ready'
      };
      return done;
    }
    if(rig&&busy(s)&&['DATA','DATA_SET','LOAD','FC'].includes(type))return note(s,event,'装夹或描形尚未完成，不能调入数据。');
    return null;
  }
  LAB.tracing={
    dispatch,active,busy,secondsPerEye,phase,labels,readyRig,clockDelta,displayDuration
  };
  // #endregion AUDIT:TRACING-01
})(typeof globalThis!=='undefined'?globalThis:this);
