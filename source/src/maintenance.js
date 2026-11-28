/* @audit
 * AUDIT:MODULE-MAINTENANCE｜轴位、定位校正及 Type PC 砂轮修整。
 * [手册] 4-59、8-1～8-4、8-16～8-19；补偿方向、材料分组与修整顺序。
 * [教学] 设备误差独立于补偿；轴位 ±5°/0.05°、PD ±3mm/0.05mm 为教学输入域。
 * 平磨倾角按 cos 投影作公开几何近似，非原机固件公式；正常初值不引入误差。
 */
(function(global){
  'use strict';
  const LAB=global.LAB=global.LAB||{},clone=x=>JSON.parse(JSON.stringify(x));
  const screens=['AXIS_ADJUST','PD_ADJUST','DRESSING'];
  // 手册 8-1 的修整画面列出实体按键，没有可移动光标或可调数值。
  const dressingNavigationHint='本页没有方向光标或可调数值。直接按 START／SFB／STOP／SELECT；RETOUCH 切换清洗喷嘴。选砂轮、润湿和接触请打开「修整准备与手动动作」。';
  const axisItems=['PC','GLS','PLA'].flatMap(material=>['bevel','flat'].map(shape=>({id:material+'_'+shape,label:material+' AXS const. ('+shape+')',min:-5,max:5,step:.05}))).concat(LAB.secondaryCalibration.axes);
  const pdItems=[{id:'pd',label:'PD constant',min:-3,max:3,step:.05},{id:'tilt',label:'Frame Tilt Angle(flat)',min:0,max:30,step:.5}];
  const wheels={GLASS:{label:'玻璃粗磨轮',tool:'WA80K',color:'橙色'},FINISH:{label:'精磨轮',tool:'WA320K',color:'白色'},SFB:{label:'安全倒角轮',tool:'WA320K',color:'白色'},POLISH:{label:'抛光轮',tool:'WA4000',color:'浅蓝色'}};
  // Contact guidance is shared by live feedback, the study panel and demonstrations.
  // The five-second simulation timer does not establish a manual duration for every wheel.
  function dressingContactHint(wheel){
    if(wheel==='SFB')return '安全倒角轮：用湿棒端面轻触倒角刃，不可用力压；本版接触计时为 5 秒。';
    if(wheel==='POLISH')return '抛光轮：用湿棒端面轻触，避免划伤工作面；本版接触计时为 5 秒。';
    return '玻璃粗磨／精磨轮：用湿棒端面稍加压力，接触约 5 秒。';
  }
  function dressingInstructions(wheel){
    const w=wheels[wheel]||wheels.FINISH,polish=wheel==='POLISH',sfb=wheel==='SFB';
    return '确认空载、夹具张开，打开隔音罩，佩戴护目镜。'+w.label+'使用'+w.color+' '+w.tool+(polish?' RH-20；提前浸泡 10 分钟，长度至少 5 cm。':' 修整棒。')+
      (sfb?'SFB 伸出并启动倒角轮':'START 启动砂轮及供水')+' → 润湿棒 → START 停水 → '+dressingContactHint(wheel)+' 撤棒后 START 供水冲洗。'+(polish?'重复四至五轮。':sfb?'':'根据检查结果重复操作。')+
      'STOP 停水停转'+(sfb?'并收回倒角轮':'')+'；停稳后 SELECT 返回。'+(polish?'STOP 后禁止接触惯性转动的砂轮；1.5 秒停转为教学时序。':'')+
      '双手持棒，手指距棒端 2～3 cm，勿用棱角接触；棒体过短时更换。RETOUCH 单独切换加工室清洗喷嘴，不执行镜片修边。塑料粗磨轮禁止修整，开槽轮无需修整。';
  }
  const bank=s=>(['PC','TRX'].includes(s.material)?'PC':s.material==='GLS'?'GLS':'PLA')+'_'+(['MTL','CEL'].includes(s.frame)?'bevel':'flat');
  const wrap=a=>((a%180)+180)%180,axisError=(actual,target)=>((actual-target+270)%180+180)%180-90;
  const defaults=()=>({axis:Object.fromEntries(axisItems.map(i=>[i.id,0])),pd:0,tilt:5,cursor:axisItems[0].id,entry:null,
    secondary:LAB.secondaryCalibration.defaults(),secondaryEntry:null,
    rig:{secondary:LAB.secondaryCalibration.defaults(),axis:Object.fromEntries(axisItems.map(i=>[i.id,0])),pd:0,tilt:5},measurements:[],
    dressing:{wheel:'FINISH',tool:'WA320K',running:false,water:false,chamber:true,wet:false,contact:false,elapsed:0,passes:0,washed:0,extended:false,turn:0,log:[]}});
  const config=s=>s.maintenance||defaults();
  function offsets(s){
    const m=config(s),b=bank(s.settings),flat=b.endsWith('flat'),pd=s.settings.pdForm==='BIN'?s.settings.pd/2:s.settings.monoPD[s.eye];
    // PD 常数作为总距补偿等分到两眼，是教学约定；不改输入及病例真值。
    const tilt=flat?pd*(Math.cos(m.rig.tilt*Math.PI/180)/Math.cos(m.tilt*Math.PI/180)-1):0;
    // 设备误差用正面 TABO 角表示；几何引擎以佩戴者坐标 CCW 为正，两者反号。
    return {axis:m.axis[b]-m.rig.axis[b],pd:(m.rig.pd+m.pd)/2+tilt,bank:b,tilt};
  }
  function trial(run,kind){
    if(!['AXIS','PD'].includes(kind))return LAB.secondaryCalibration.trial(run,kind);
    if(!run?.snapshot?.complete||!run.result?.geometry?.valid||!run.result.geometry.coverage?.covered)return null;
    const s=run.snapshot,g=run.result.geometry,m=config(s),b=bank(s.settings),rx=s.caseData.lens.prescription[s.eye];
    if(kind==='AXIS'&&(!rx||!rx.cylinder))return null;
    const target=kind==='AXIS'?rx.axis:s.settings.pdForm==='BIN'?s.settings.pd/2:s.settings.monoPD[s.eye];
    if(kind==='PD'&&s.settings.fpdForm==='EYEPOINT')return null;
    let actual=kind==='AXIS'?wrap(target-g.angle):target+(g.actualReference.x-g.inputReference.x)*(s.eye==='R'?1:-1);
    if(kind==='AXIS'&&target===180&&Math.abs(actual)<1e-9)actual=180;
    return {runId:run.runId,workpieceId:run.workpieceId,eye:s.eye,kind,bank:b,target,actual,
      correction:kind==='AXIS'?m.axis[b]:m.pd,tilt:m.tilt,error:kind==='AXIS'?axisError(actual,target):actual-target};
  }
  function same(a,b){const x=config(a),y=config(b);return JSON.stringify([x.axis,x.pd,x.tilt,x.rig,x.secondary])===JSON.stringify([y.axis,y.pd,y.tilt,y.rig,y.secondary]);}
  // #region AUDIT:MAINT-STATE 唯一状态处理器；DOM 禁用不是验证边界
  function handle(s,event,type,note){
    const m=s.maintenance,d=m.dressing,editing=screens.includes(s.screen),locked=['running','stopped','awaiting'].includes(s.phase);
    const ownEvent=type.startsWith('MAINT_')||type.startsWith('DRESS_');
    if(locked){if(ownEvent){note('加工快照锁定，不能修改维护设置。');return true;}return false;}
    if(type==='MAINT_SETUP'){
      if(editing||s.mounted||LAB.stateAccess.isChuckClosed(s)){note('教学误差须在退出维护、取片并张开夹具后设置。');return true;}
      const v=event.value,field=event.field;
      const secondary=LAB.secondaryCalibration.items.find(i=>i.id===field),special=['grooveAxis','sfbAxis'].includes(field);
      if(secondary||special){if(!Number.isFinite(v)||Math.abs(v)>(special?5:1)){note('教学设备误差超出范围。');return true;}if(secondary)m.rig.secondary[field]=v;else m.rig.axis[LAB.secondaryCalibration.bank(s.settings)+(field==='grooveAxis'?'_GROOVE':'_SFB')]=v;note('已设置独立设备偏差，请加工新试片检查。');return true;}
      if(!Number.isFinite(v)||!['axis','pd','tilt'].includes(field)||Math.abs(v)>(field==='tilt'?30:field==='pd'?3:5)||field==='tilt'&&v<0){note('教学设备误差输入无效。');return true;}
      if(field==='axis')m.rig.axis[bank(s.settings)]=v;else m.rig[field]=v;
      note('已设置独立教学设备误差；补偿、病例处方及旧成品均未改变。请用新试片验证。');return true;
    }
    if(type==='MAINT_MEASURE'){
      const t=trial(s.runs.find(r=>r.runId===event.runId),event.kind),v=typeof event.value==='number'?event.value:typeof event.value==='string'&&event.value.trim()!==''?Number(event.value):NaN;
      const hidden=s.practiceMode==='independent'&&!s.reviewedRunIds.includes(event.runId);
      if(editing||s.mounted||LAB.stateAccess.isChuckClosed(s)||hidden||!['AXIS','PD',...LAB.secondaryCalibration.kinds.map(k=>k.id)].includes(event.kind)||!t||!Number.isFinite(v)||v<(['AXIS','PD'].includes(event.kind)?0:-10)||v>(event.kind==='AXIS'?180:event.kind==='PD'?100:10)){note('完成适用试片并取出、提交检查后，输入有效测量值；空白、缺料或无柱镜轴位不能记录。');return true;}
      const row={...t,measured:v,error:event.kind==='AXIS'?axisError(v,t.target):v-t.target};
      m.measurements=m.measurements.filter(x=>x.runId!==t.runId||x.kind!==t.kind).concat([row]).slice(-64);
      note('已记录 '+t.eye+' 眼 '+(t.kind==='AXIS'?'轴位':t.kind==='PD'?'单眼 PD':LAB.secondaryCalibration.kinds.find(k=>k.id===t.kind).label)+'；这是冻结试片的测量。请排除输入与制块错误再校正。');return true;
    }
    if(s.screen==='MENU'&&type==='FORM'&&screens.includes(s.menuCursor)){
      if(s.menuCursor==='DRESSING'&&(s.mounted||LAB.stateAccess.isChuckClosed(s))){note('修整要求取出工件并张开夹具；空载合拢也不能进入。');return true;}
      s.screen=s.menuCursor;m.entry={axis:clone(m.axis),pd:m.pd,tilt:m.tilt};m.cursor=s.screen==='AXIS_ADJUST'?bank(s.settings):'pd';
      if(s.screen==='DRESSING')Object.assign(d,{running:false,water:false,chamber:true,contact:false,wet:false,elapsed:0,passes:0,washed:0,extended:false,turn:0});
      note(s.screen==='DRESSING'?'维护模式：开罩、确认砂轮与修整棒；START 转动并供水，SFB 伸出倒角轮；STOP 停水停转并收回。':'↑／↓ 选项，−／＋ 修改；SELECT 保留返回，屏外可撤销。必须换新试片复测。');return true;
    }
    if(!editing){if(ownEvent){note('请先进入对应维护页面。');return true;}return false;}
    if(type==='POWER_CYCLE'){Object.assign(d,{running:false,water:false,contact:false,extended:false,wet:false});m.entry=null;return false;}
    if(type==='MAINT_CANCEL'&&s.screen!=='DRESSING'){
      if(m.entry)Object.assign(m,clone(m.entry));m.entry=null;s.screen='MENU';note('已撤销本次维护修改。');return true;
    }
    if(type==='FORM'||type==='SCREEN'){
      if(d.running||d.coasting>0){note('先按 STOP，并等待砂轮完全停止，再退出修整。');return true;}
      d.extended=false;d.contact=false;d.water=false;m.entry=null;s.screen='MENU';note('维护值已保留，返回 MENU；两次 MENU 回布局。');return true;
    }
    if(s.screen!=='DRESSING'){
      const items=s.screen==='AXIS_ADJUST'?LAB.polishing.rows(s,'AXIS_ADJUST',axisItems):pdItems;
      if(type==='CURSOR'){m.cursor=items[(items.findIndex(i=>i.id===m.cursor)+(event.direction<0?-1:1)+items.length)%items.length].id;return true;}
      if(type==='ADJUST'){
        const spec=items.find(i=>i.id===m.cursor),obj=s.screen==='AXIS_ADJUST'?m.axis:m;
        obj[spec.id]=Math.round(Math.max(spec.min,Math.min(spec.max,obj[spec.id]+spec.step*(event.direction<0?-1:1)))*100)/100;
        note(spec.label+' = '+obj[spec.id].toFixed(2)+(spec.id==='pd'?' mm':'°')+'；只用于后续新试片，旧结果不变。');return true;
      }
      if(!['TICK','SECTION_TICK'].includes(type))note('先保存返回或撤销维护修改，再操作工件。');return true;
    }
    if(type==='CURSOR'||type==='ADJUST'){
      const key=type==='CURSOR'?(event.direction<0?'↑':'↓'):(event.direction<0?'←／−':'→／＋');
      note(key+'：'+dressingNavigationHint);return true;
    }
    if(type==='COVER'){
      if(d.running||d.contact||d.coasting>0){note('修整运转中保持罩盖打开；先 STOP 再关罩。');return true;}
      s.coverClosed=typeof event.closed==='boolean'?event.closed:!s.coverClosed;note(s.coverClosed?'已关罩；开始修整前重新打开。':'已开罩；维护专用流程允许空载开罩转动。');return true;
    }
    if(type==='DRESS_SELECT'){
      if(d.running||d.coasting>0){note('先 STOP 并等停稳，再更换砂轮或修整棒。');return true;}
      if(!wheels[event.wheel]||!['WA80K','WA320K','WA4000'].includes(event.tool)||!LAB.polishing.isPLB(s)&&(event.wheel==='POLISH'||event.tool==='WA4000')){note('Type PC 不提供塑料粗磨、开槽或抛光轮修整。');return true;}
      Object.assign(d,{...(LAB.polishing.isPLB(s)?{soaked:false,length:10,coasting:0}:{}),wheel:event.wheel,tool:event.tool,wet:false,contact:false,extended:false,passes:0,washed:0,elapsed:0});note(wheels[d.wheel].label+'：需要 '+wheels[d.wheel].color+' '+wheels[d.wheel].tool+'。');return true;
    }
    if(type==='DRESS_SOAK'){
      if(!LAB.polishing.isPLB(s)||d.wheel!=='POLISH'||d.running||d.coasting>0){note('停止砂轮并选抛光轮后确认浸泡。');return true;}d.soaked=true;note('已确认浸泡 10 分钟；这是教学确认，不是实际计时。');return true;
    }
    if(type==='DRESS_LENGTH'){
      if(!LAB.polishing.isPLB(s)||d.running||d.coasting>0||!Number.isFinite(event.value)||event.value<0||event.value>30){note('停止后输入 0～30 cm 的工具长度。');return true;}d.length=event.value;note('已记录修整棒长度；抛光棒短于 5 cm 必须更换。');return true;
    }
    if(type==='START'||type==='SFB'){
      if(d.coasting>0||d.wheel==='POLISH'&&(!d.soaked||(d.length??10)<5)){note('等待停稳；抛光棒需提前浸泡 10 分钟且长度至少 5 cm。');return true;}
      if(s.coverClosed||s.mounted||LAB.stateAccess.isChuckClosed(s)||d.tool!==wheels[d.wheel].tool){note('修整前须开罩、空载张开夹具，使用对应修整棒。');return true;}
      if(type==='SFB'){
        if(d.running){note('先 STOP，再选择倒角轮。');return true;}
        if(d.wheel!=='SFB'){note('先在修整准备中选安全倒角轮与白色 WA320K。');return true;}
        d.extended=true;d.running=true;d.water=true;
      }else{
        if(d.wheel==='SFB'&&!d.extended){note('倒角轮须先按 SFB 伸出并启动。');return true;}
        if(d.contact){note('先撤回修整棒，再供水冲洗。');return true;}
        if(!d.running){d.running=true;d.water=true;}else d.water=!d.water;
        if(d.water&&d.passes>d.washed)d.washed=d.passes;
      }
      note('维护运行：'+(d.water?'供水中；润湿修整棒或冲洗砂轮。':'已停水；'+dressingContactHint(d.wheel))+' STOP 停转。');return true;
    }
    if(type==='DRESS_WET'){
      if(!d.running||!d.water){note('先启动供水，再润湿修整棒。');return true;}d.wet=true;note('修整棒已润湿。先 START 停水。'+dressingContactHint(d.wheel)+' 勿用棱角。');return true;
    }
    if(type==='RETOUCH'){
      d.chamber=!d.chamber;note('加工室清洗喷嘴已'+(d.chamber?'启用；供水时恢复清洗。':'关闭；再按 RETOUCH 恢复。')+' 这是修整模式的喷嘴开关，不执行镜片修边。');return true;
    }
    if(type==='DRESS_CONTACT'){
      if(d.contact){d.contact=false;d.wet=false;if(d.elapsed>=5){d.passes++;note('本次接触练习完成；START 供水冲洗。接触时长为教学计时。');}else note('已提前撤棒；尚未完成本轮约 5 秒接触练习。');return true;}
      if(!d.running||d.water||!d.wet||d.tool!==wheels[d.wheel].tool){note('必须转动、停水、使用已润湿的对应修整棒，才能接触。');return true;}
      d.contact=true;d.elapsed=0;note('端面接触中。'+dressingContactHint(d.wheel)+' 本轮教学计时 5 秒后撤棒，再供水冲洗。');return true;
    }
    if(type==='DRESS_TICK'){
      if(d.coasting>0&&Number.isFinite(event.delta)&&event.delta>0&&event.delta<=60){const dt=Math.min(d.coasting,event.delta);d.turn=(d.turn+dt*40)%360;d.coasting=Math.max(0,d.coasting-event.delta);}
      if(d.running&&Number.isFinite(event.delta)&&event.delta>0&&event.delta<=60){d.turn=(d.turn+event.delta*120)%360;if(d.contact)d.elapsed=Math.min(60,d.elapsed+event.delta);}return true;
    }
    if(type==='STOP'){
      const completed=d.washed>=(d.wheel==='POLISH'?4:1);if(d.wheel==='POLISH'&&d.running)d.coasting=1.5;Object.assign(d,{running:false,water:false,contact:false,extended:false,wet:false});
      if(completed){d.log=d.log.concat([{wheel:d.wheel,tool:d.tool,passes:d.washed}]).slice(-32);if(d.wheel==='FINISH')s.service.wheel=0;if(s.service.fault===d.wheel){s.service.fault=null;s.service.timeout=false;}LAB.service.refresh(s);}
      d.passes=0;d.washed=0;
      note(d.coasting>0?'已停水、驱动停止；砂轮仍惯性转动，禁止接触。'+(completed?'已记录四轮以上修整顺序，仍须试加工检查。':'未满四轮冲洗，不记作完成。'):completed?'停水停转，倒角轮已收回；已记录修整流程。记录不代表真实砂轮锋利度，需试加工检查。':'已停水停转并收回；未完成接触和冲洗，不记作完成。');return true;
    }
    if(!['TICK','SECTION_TICK'].includes(type))note('修整模式只能操作维护按键；先 STOP、SELECT 退出，再装片加工。');return true;
  }
  // #endregion AUDIT:MAINT-STATE
  LAB.maintenance={screens,dressingNavigationHint,dressingContactHint,dressingInstructions,axisItems,pdItems,wheels,bank,wrap,axisError,defaults,config,offsets,trial,same,handle};
})(typeof globalThis!=='undefined'?globalThis:this);
