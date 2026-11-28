// #region AUDIT:MAINTENANCE-VIEW-API maintenance-view state and public interface
/* @audit
 * AUDIT:MODULE-MAINTENANCE-VIEW｜维护屏为同一状态的只读投影，无独立运行计时器。
 * 选中菜单仅预览；读取冻结测量，不把隐藏设备误差显示成已经测得的数据。
 */
(function(global){
  'use strict';
  const LAB=global.LAB=global.LAB||{
  },A=LAB.maintenance;
  const titles={
    SFB_SETTINGS:'沟槽／倒角校正',AXIS_ADJUST:'轴位校正',PD_ADJUST:'定位校正',DRESSING:'砂轮修整'
  };
  const topic={
    SFB_SETTINGS:'sfb',AXIS_ADJUST:'axisAdjustment',PD_ADJUST:'pdAdjustment',DRESSING:'wheelDressing'
  };
  const instructions={
    SFB_SETTINGS:'前七项为加工初值，后六项为独立设备补偿。PNT补偿前后偏移，轮高补偿槽深，四组倒角轮位置对应尖边／平边的前后缘。试加工并取片测量后再调整：槽位置用曲线 5:5、偏移 0；倒角轮位置将对应宽度设为 0 检查接触。用上下键选项、加减键调整、SELECT 保留退出。复测必须用新毛坯，旧试片不会改变。',
    AXIS_ADJUST:'先核对处方、刻线、制块和装夹，再用散光试片检查成品轴位。↑／↓ 选材料及 bevel/flat，−／＋ 修改常数；SELECT 保留返回，MENU 两次回布局。PC 含 TRX，PLA 含 HPL/ACR，其余为 GLS。常数增加使本模型轴位负向修正；180°→1° 应加 1.00，180°→179° 应减 1.00。开槽深度不均选 PLA / PC GROOVE AXS const；倒角量不均选 PLA / PC SFB AXS const，PC 含 TRX，其余用 PLA。专用常数只影响该工序的周向切口，不旋转整片处方。正面观察 +1° 加 1，倒角背面 +1° 减 1。更换新试片复测，不能把处方轴位改成错误读数。',
    PD_ADJUST:'PD constant 用于设备定位补偿，不是患者瞳距。输入 66.0、成品 65.5 mm 时，原常数增加 0.50 mm。这里记录单眼读数，必须结合左右眼和装夹误差判断总距；两眼各小 0.25 mm 才对应此例。↑／↓ 可选 Frame Tilt Angle(flat)：平磨模板无法取得镜框倾角时输入实测角，范围 0～30°、步长 0.5°、出厂 5°；特殊镜框加工后恢复原值。SELECT 保留返回，MENU 两次回布局。',
    DRESSING:LAB.maintenance.dressingInstructions('FINISH')
  };
  const scope='教学范围：槽位、轮高及倒角轮位置为 ±1 mm，步长 0.05 mm。专用轴差以 y×tan(轴差) 近似周向切入偏差，负值视为未切入。轴位为 ±5°、步长 0.05°；瞳距为 ±3 mm、步长 0.05 mm。总瞳距补偿由两眼等分，倾角使用 cos(实际倾角)/cos(输入倾角)。输入、制块与设备误差分别保留。虚拟读数不能代替实测，修整动画不预测锋利度、磨耗或寿命。';
  // Construct once in wheel-local coordinates. Reflected curls are circles
  // tangent to the OUTSIDE of the wheel, not paths drawn through its interior.
  // This is a pressure/flow illustration, not a fluid-dynamics calculation.
  const waterTracks=kind=>[-1,1].map(side=>Array.from({length:kind==='upper'?3:2},(_,i)=>{
    const angle=(kind==='upper'?-66+i*12:44+i*8)*Math.PI/180,n={x:Math.cos(angle),y:Math.sin(angle)},radius=49.6;
    const p={x:radius*n.x,y:radius*n.y},xy=q=>(side*q.x).toFixed(3)+' '+q.y.toFixed(3);
    let d;
    if(kind==='upper'){
      // Manual pp. 3-3/3-4 identifies the upper chamber-cleaning nozzle;
      // these three lanes illustrate its flow, not a physical hole count.
      // Offset lanes perpendicular to ONE common direction, rather than
      // assigning each lane a different angle (which made a converging fan).
      const a=-54*Math.PI/180,axis={x:Math.cos(a),y:Math.sin(a)},lane=(i-1)*8;
      const onAxis=distance=>({x:axis.x*distance-axis.y*lane,y:axis.y*distance+axis.x*lane});
      d=`M${xy(onAxis(radius+28))}L${xy(onAxis(Math.sqrt(radius*radius-lane*lane)))}`;
    }else{
      const curl=8+i*4,center={x:p.x+curl*n.x,y:p.y+curl*n.y},start=angle+Math.PI;
      const around=a=>({x:center.x+curl*Math.cos(a),y:center.y+curl*Math.sin(a)});
      const sweep=side===1?1:0;
      d=`M${xy({x:p.x+25*n.x,y:p.y+25*n.y})}L${xy(p)}`+
        `A${curl} ${curl} 0 0 ${sweep} ${xy(around(start+Math.PI))}`+
        `A${curl} ${curl} 0 0 ${sweep} ${xy(around(start+Math.PI*1.65))}`+
        `Q${xy({x:p.x+24,y:52+i*2})} ${xy({x:68+i*6,y:61})}`;
    }
    return `<path data-water-kind="${kind}" data-water-side="${side===1?'R':'L'}" data-water-lane="${i}"${kind==='lower'?' stroke-dasharray="4 4" stroke-width="1.7"':''} d="${d}"/>`;
  }).join('')).join('');
  const waterSvg=`<g data-mv="water" transform="translate(175 108)" stroke-width="1.5" stroke-linecap="round" stroke-dasharray="2.5 5.5" clip-path="url(#maintenance-water-outside)">
    <g data-mv="chamber">${waterTracks('upper')}</g>${waterTracks('lower')}
  </g>`;
  const svg=`<svg class="maintenance-svg" viewBox="0 0 480 224" role="img" aria-label="维护操作示意" style="display:none">
    <defs><pattern id="maintenance-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="currentColor" stroke-opacity=".08"/></pattern><clipPath id="maintenance-water-outside" clipPathUnits="userSpaceOnUse"><path clip-rule="evenodd" d="M-100 -100H100V100H-100Z M49 0A49 49 0 1 0 -49 0A49 49 0 1 0 49 0Z"/></clipPath></defs>
    <rect width="480" height="224" fill="url(#maintenance-grid)"/>
    <g data-mv="axis" fill="none" stroke="currentColor" stroke-width="1.7"><ellipse cx="160" cy="110" rx="99" ry="65"/><path d="M45 110H275M160 30V190" stroke-opacity=".4" stroke-dasharray="4 4"/><path data-mv="axis-line" d="M65 110H255" stroke-width="3"/><circle cx="160" cy="110" r="4"/><path d="M300 60H440M300 160H440" stroke-opacity=".4"/></g>
    <g data-mv="secondary" fill="none" stroke="currentColor" stroke-width="2"><path d="M80 45H230V180H80ZM300 45V180M390 45V180"/><path d="M155 40V185" stroke-dasharray="4 4" stroke-opacity=".5"/><path data-mv="secondary-cut" d="M140 45V90H170V45"/><path data-mv="secondary-edge" d="M300 75L330 45M360 180L390 150"/><text x="55" y="200" fill="currentColor" stroke="none" font-size="15">镜片截面 · 虚线为中心参考</text></g>
    <g data-mv="polishing" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="150" cy="108" r="65" stroke-opacity=".4" stroke-dasharray="4 4"/><circle data-mv="pol-size" cx="150" cy="108" r="65"/><path d="M65 108H235M150 28V185" stroke-opacity=".2"/><path d="M290 58H425V94H385L357 136L330 94H290Z" fill="currentColor" fill-opacity=".06"/><path data-mv="pol-bevel" d="M312 144L357 100L402 144"/><text x="290" y="175" stroke="none" fill="currentColor" font-size="14">侧视：抛光轮接触位置</text></g>
    <g data-mv="pd" fill="none" stroke="currentColor" stroke-width="1.7"><ellipse cx="130" cy="104" rx="76" ry="53"/><ellipse cx="350" cy="104" rx="76" ry="53"/><path d="M130 40V165M350 40V165M130 174H350M130 169V179M350 169V179" stroke-dasharray="4 4"/><path data-mv="pd-left" d="M120 104H140M130 94V114" stroke-width="3"/><path data-mv="pd-right" d="M340 104H360M350 94V114" stroke-width="3"/></g>
    <g data-mv="tilt" fill="none" stroke="currentColor" stroke-width="2"><path d="M70 100H410" stroke-dasharray="4 4" stroke-opacity=".5"/><path data-mv="tilt-line" d="M80 100H240L400 100" stroke-width="4"/><path d="M240 70V170" stroke-dasharray="3 5"/><text x="65" y="190" fill="currentColor" stroke="none" font-size="15">俯视 · 虚线为未倾斜参考 / 图形角度示意</text></g>
    <g data-mv="wheel" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M50 175H235L250 185H35ZM85 175V100"/>
      <g data-mv="main-disc"><path d="M85 108H125"/><circle cx="175" cy="108" r="48"/><circle cx="175" cy="108" r="31" stroke-opacity=".45"/><path data-mv="wheel-turn" d="M127 108H223M175 60V156M141 74L209 142M141 142L209 74"/></g>
      ${waterSvg}<path data-mv="contact" d="M225 98L236 94M225 108H239M225 118L236 122"/>
      <g data-mv="sfb"><path d="M145 175H205" stroke-width="3"/><path data-mv="sfb-stem" d="M168 175V145H182V175"/><g data-mv="sfb-head"><circle cx="175" cy="108" r="24" fill="var(--handling-bg)"/><path d="M175 84L198 108L175 132L152 108Z"/><path data-mv="sfb-spin" d="M151 108H199M175 84V132"/></g></g>
      <g data-mv="stick">
        <path data-mv="stick-body" d="M260 95H404V119H260Z" fill="var(--screen-bg)" stroke-width="1.6"/>
        <path d="M264 99H400M264 115H400" stroke-opacity=".2" stroke-width="1"/>
        <path data-mv="stick-end" d="M260 95V119" stroke-width="3"/>
        <g data-mv="hands" transform="translate(318 102) scale(.45)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" fill="var(--screen-bg)">${LAB.handlingView.handSvg}</g>
        <path data-mv="end-leader" d="M260 122V161H279" stroke-width="1" stroke-opacity=".65"/>
        <text x="285" y="166" fill="currentColor" stroke="none" font-size="13">接触端面</text>
      </g>

      <text data-mv="tool-label" x="20" y="202" fill="currentColor" stroke="none" font-size="14"/>
    </g>
    <g fill="currentColor" font-size="15"><text data-mv="top" x="20" y="20"/><text data-mv="one" x="295" y="82"/><text data-mv="two" x="295" y="125"/><text data-mv="bottom" x="20" y="215"/></g>
  </svg>`;
  const property=(node,key,value)=>{
    if(node[key]!==value)node[key]=value;
  };
  function create(root){
    const viewport=root.querySelector('.handling-viewport');
    const canvas=viewport.querySelector('.maintenance-svg'),normal=viewport.querySelector('svg'),heading=root.querySelector('h2');
    const nodes=Object.fromEntries(Array.from(canvas.querySelectorAll('[data-mv]')).map(n=>[n.dataset.mv,n]));
    const text=(n,v)=>{
      if(n.textContent!==v)n.textContent=v;
    },attr=(n,k,v)=>{
      if(n.getAttribute(k)!==String(v))n.setAttribute(k,String(v));
    };
    const set=(key,v)=>text(nodes[key],v),label=(key,v)=>text(root.querySelector('.handling-'+key),v);
    function update(s,options={
    }){
      const kind=s.screen==='MENU'?s.menuCursor:s.screen,polId=s.screen==='SIZE_ADJUST'?s.sizeAdjustment.cursor:s.screen==='BEVEL_ADJUST'?s.polishing?.cursor:null,polItem=LAB.polishing.isPLB(s)?LAB.polishing.items.find(x=>x.id===polId&&x.screen===kind):null,polView=!!polItem,active=(!!titles[kind]||polView)&&!['running','stopped','awaiting'].includes(s.phase);
      property(canvas.style,'display',active?'block':'none');
      property(normal.style,'display',active?'none':'block');
      if(!active){
        if(heading.dataset.maintenance){
          heading.textContent='';
          property(heading,'hidden',true);
          delete heading.dataset.maintenance;
        }
        return false;
      }
      property(heading.dataset,'maintenance','true');
      property(heading,'hidden',false);
      property(root.querySelector('.handling-message'),'hidden',false);
      text(heading,(polView?'抛光校准':titles[kind])+' · MAINTENANCE');
      const m=s.maintenance,d=m.dressing,preview=s.screen==='MENU',tilt=kind==='PD_ADJUST'&&!preview&&m.cursor==='tilt';
      attr(nodes.bottom,'y',kind==='DRESSING'?220:215);
      attr(nodes.bottom,'font-size',kind==='DRESSING'?13:15);
      for(const [id,on] of Object.entries({
        polishing:polView,secondary:kind==='SFB_SETTINGS',axis:kind==='AXIS_ADJUST',pd:kind==='PD_ADJUST'&&!tilt,tilt,wheel:kind==='DRESSING'
      }))property(nodes[id].style,'display',on?'':'none');
      const selected=preview?A.bank(s.settings):m.cursor,specialAxis=kind==='AXIS_ADJUST'&&/_(GROOVE|SFB)$/.test(selected);
      const measured=m.measurements.filter(x=>x.kind===(kind==='AXIS_ADJUST'?(specialAxis?selected.split('_')[1]:'AXIS'):'PD')&&x.eye===s.eye&&(!options.answersHidden)&&(kind!=='AXIS_ADJUST'||x.bank===(preview?A.bank(s.settings):m.cursor))).at(-1);
      const polAxis=kind==='AXIS_ADJUST'&&selected.startsWith('POL_AXIS_'),polMeasurement=!options.answersHidden&&polAxis?s.polishing.measurements.filter(x=>x.kind==='axis'&&x.bank===selected&&(s.practiceMode!=='independent'||s.reviewedRunIds.includes(x.runId))).at(-1):null;
      const error=polAxis?(polMeasurement?.measured||0):(measured?.error||0);
      if(kind!=='SFB_SETTINGS')set('top',preview?'项目预览 · 未启动':kind==='DRESSING'?'维护专用 · 空载开罩':kind==='AXIS_ADJUST'?s.eye+' 镜片正面 · TABO 轴差示意':'定位复测 · 测量记录与当前设定分开');
      if(kind!=='AXIS_ADJUST'){
        set('one','');
        set('two','');
      }
      if(polView){
        const v=LAB.polishing.value(s,polItem.id),size=polItem.kind==='size',bevel=polItem.kind==='bevel';
        attr(nodes['pol-size'],'r',65+(size?v*8:0));
        attr(nodes['pol-bevel'],'transform',`translate(${bevel?v*12:0} ${polItem.kind==='level'?-v*24:0})`);
        set('top',polItem.label);set('one','');set('two','');
        set('bottom',polItem.readonly?'作用待核；只读，不产生计算效果':'输入位置变化已放大示意；新试片生效');
        label('cover-state',polItem.readonly?'只读待核':'补偿 '+v.toFixed(2)+' '+polItem.unit);
        label('lens-state','旧试片冻结');label('chuck-state','SELECT 保留');
      }
      else if(kind==='SFB_SETTINGS'){
        const i=LAB.secondaryCalibration.items.find(i=>i.id===s.simulation.cursor),v=i?m.secondary[i.id]:0,shift=v*35;
        attr(nodes['secondary-cut'],'d',`M${140+(i?.id==='groovePosition'?shift:0)} 45V${90+(i?.id==='wheelHeight'?shift:0)}H${170+(i?.id==='groovePosition'?shift:0)}V45`);
        const frontShift=i?.id.startsWith('sfb')&&i.id.endsWith('F')?shift:0,rearShift=i?.id.startsWith('sfb')&&i.id.endsWith('R')?shift:0;
        attr(nodes['secondary-edge'],'d',`M300 ${75+frontShift}L${330+frontShift} 45M${360-rearShift} 180L390 ${150-rearShift}`);
        set('top',i?i.label+' · 当前补偿示意':'加工初值与设备补偿分开');
        set('bottom','输入变化示意 / 不是试片实测或真实轮轨迹');
        label('cover-state',i?'补偿 '+v.toFixed(2)+' mm':'初值设置');
        label('lens-state','新试片生效');
        label('chuck-state','SELECT 保存');
      }
      else if(kind==='AXIS_ADJUST'){
        attr(nodes['axis-line'],'transform',`rotate(${-error} 160 110)`);
        set('one',measured||polMeasurement?'轴差 '+error.toFixed(2)+'°':'等待试片测量');
        set('two',polAxis?'抛光接触 / □45':specialAxis?'周向深浅差':'180° 周期');
        set('bottom',polAxis?'抛光专用轴位 / 不旋转镜片处方':'实线：上次实测轴线 / 虚线：目标参考');
        label('cover-state','组 '+(preview?A.bank(s.settings):m.cursor));
        label('lens-state','补偿 '+(polAxis?LAB.polishing.value(s,selected):m.axis[preview?A.bank(s.settings):m.cursor]).toFixed(2)+'°');
        label('chuck-state',polAxis?(polMeasurement?polMeasurement.runId:'尚无读数'):measured?measured.runId:'尚无读数');
      }
      else if(kind==='PD_ADJUST'){
        const shift=Math.max(-25,Math.min(25,error*20));
        attr(nodes['pd-left'],'transform',`translate(${measured?.eye==='L'?0:-shift} 0)`);
        attr(nodes['pd-right'],'transform',`translate(${measured?.eye==='R'?0:shift} 0)`);
        const rise=160*Math.sin(m.tilt*Math.PI/180);
        attr(nodes['tilt-line'],'d',`M80 ${100+rise}L240 100L400 ${100+rise}`);
        set('bottom',tilt?'Frame Tilt Angle(flat) '+m.tilt.toFixed(1)+'° / 平磨适用':measured?`${measured.eye} 单眼误差 ${error.toFixed(2)} mm · 局部位移放大示意`:'虚线：目标定位 / 尚无测量，未判断合格');
        // 单眼测量只移动该眼，另一眼不能被假定已经测量。
        label('cover-state','PD '+m.pd.toFixed(2)+' mm');
        label('lens-state','倾角 '+m.tilt.toFixed(1)+'°');
        label('chuck-state',polAxis?(polMeasurement?polMeasurement.runId:'尚无读数'):measured?measured.runId:'尚无读数');
      }
      else{
        const run=!preview&&d.running;
        attr(nodes['wheel-turn'],'transform',`rotate(${options.reducedMotion?0:d.turn} 175 108)`);
        const sf=d.wheel==='SFB',lift=!preview&&d.extended?0:37;
        property(nodes['main-disc'].style,'display',sf?'none':'');
        property(nodes.sfb.style,'display',sf?'':'none');
        attr(nodes['sfb-head'],'transform',`translate(0 ${lift})`);
        attr(nodes['sfb-stem'],'d',`M168 175V${108+lift}H182V175`);
        attr(nodes['sfb-spin'],'transform',`rotate(${options.reducedMotion?0:d.turn} 175 108)`);
        // Both hands, the stick and its contact label move together. No fixed
        // support is drawn beneath a hand-held dressing tool (manual 8-2).
        attr(nodes.stick,'transform',`translate(${!preview&&d.contact?(sf?-61:-37):0} 0)`);
        attr(nodes.contact,'transform',`translate(${sf?-24:0} ${sf?lift:0})`);
        attr(nodes.water,'transform',`translate(175 ${108+(sf?lift:0)}) scale(${sf?.5:1})`);
        // Use the existing dressing clock; 360 degrees is 9 whole dash
        // periods, so the wheel's wraparound cannot jump the water pattern.
        attr(nodes.water,'stroke-dashoffset',options.reducedMotion?0:-d.turn*.2);
        property(nodes.water.style,'display',run&&d.water?'':'none');
        property(nodes.chamber.style,'display',run&&d.water&&d.chamber?'':'none');
        property(nodes.contact.style,'display',run&&d.contact?'':'none');
        attr(nodes.stick,'stroke',d.wheel==='POLISH'?'var(--maintenance-stick,#a6cdd8)':'currentColor');
        set('tool-label',A.wheels[d.wheel].label+' / 修整棒 '+d.tool);
        set('bottom',preview?'用途预览 · 实际操作须双手握持':d.contact?'双手握持 · 端面接触 '+d.elapsed.toFixed(1)+' s':run?'双手握持 · '+(d.water?'供水':'停水'):d.coasting>0?'惯性转动 · 禁止接触':'砂轮已停止 · 实际操作须双手握持');
        label('cover-state',s.coverClosed?'罩盖关闭':'罩盖打开');
        label('lens-state',run?(d.water?'供水':'停水'):d.coasting>0?'停水 · 惯性转动':'停水停转');
        label('chuck-state',d.extended?'倒角轮伸出':'砂轮就位');
      }
      label('eye',preview?'PREVIEW':s.deviceType||'TYPE PC');
      label('message',preview?'SELECT 进入操作；此画面不会启动设备。':kind==='DRESSING'?s.feedback.text:polView?'当前补偿的示意，不是实测结果；取片、测量后再校正。':'修改后用新试片复测；示意线为上次测量，不是当前加工结果。');
      return true;
    }
    return {
      update
    };
  }
  LAB.maintenanceView={
    create,titles,topic,instructions,scope,svg
  };
})(typeof globalThis!=='undefined'?globalThis:this);

// #endregion AUDIT:MAINTENANCE-VIEW-API
