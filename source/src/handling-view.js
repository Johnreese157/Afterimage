/* @audit
 * AUDIT:MODULE-HANDLING｜手动操作辅助显示器（教学示意，非原机屏幕）
 * 只读装夹、加工阶段与进度；机械运动为教学近似，不参与设备计算或存档。
 * 固定 SVG 节点 + 可取消的 Web Animations；不派发设备事件、不使用循环计时器。
 */
(function(global){
  'use strict';
  const LAB=global.LAB=global.LAB||{};
  const handSvg=`<path d="M28 73V20C28 7 46 7 46 20V11C46 -3 64 -3 64 11V15C64 1 82 1 82 16V30C82 16 100 16 100 30V82C100 110 84 120 59 120C38 120 27 114 18 99L1 70C-7 56 6 46 16 59Z"/><path d="M46 20V53M64 15V53M82 30V56" fill="none"/>`;
  const clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
  const names={MEASURE:'镜片测量',REMEASURE:'粗磨后复测',ROUGH:'粗磨',FINISH:'精磨',POLISH:'抛光',GROOVE:'开槽',SFB:'安全倒角',RETOUCH:'修边'};
  // #region AUDIT:HANDLING-01 状态投影与固定图形
  function project(state){
    const phase=state.phase,p=clamp(state.progress),stage=LAB.engine.processingStage(state);
    const working=['running','stopped','awaiting'].includes(phase),waiting=phase==='awaiting';
    const plan=state.workflow?.plan||[],op=state.snapshot?.operation;
    let local=0;
    // 复用引擎工序；以下比例只把其教学进度映射到机构姿态，不推进设备时间。
    if(op==='ADD')local=p*plan.length-plan.indexOf(stage);
    else if(stage==='MEASURE')local=p/.2;
    else if(stage==='ROUGH')local=(p-(plan.includes('MEASURE')?.2:0))/(.75-(plan.includes('MEASURE')?.2:0));
    else if(stage==='RETOUCH')local=p/.75;
    else {const tail=plan.filter(s=>!['MEASURE','ROUGH','RETOUCH'].includes(s));local=(p-.75)*4*tail.length-tail.indexOf(stage);}
    local=clamp(local);
    const measuring=working&&!waiting&&['MEASURE','REMEASURE'].includes(stage);
    const grinding=working&&!waiting&&['ROUGH','FINISH','POLISH','GROOVE','SFB','RETOUCH'].includes(stage);
    const oldPiece=['processed','partial'].includes(state.workpieces?.[state.eye]?.status)||['ADD','RETOUCH','RETOUCH_ADD'].includes(op);
    // 与尺寸维护使用同一粗磨余量；显示插值为示意，不模拟真实切削包络。
    const roughEnd=1-LAB.sizeAdjustment.roughMargin(state.snapshot||state)/70;
    const cut=oldPiece||phase==='complete'?1:stage==='ROUGH'?local*roughEnd:stage==='FINISH'?roughEnd+(1-roughEnd)*local:working?clamp((p-.2)/.55):0;
    const rough=LAB.engine.roughingMotion(state);
    return {cover:!!state.coverClosed,mounted:!!state.mounted,clamped:!!state.clamped,chuckClosed:LAB.engine.isChuckClosed(state),
      supported:!!state.mounted&&!state.clamped,
      eye:state.mountedEye||state.eye,sequence:state.sequence,
      phase,progress:p,stage,working,waiting,measuring,grinding,local,cut,plb:LAB.polishing.isPLB(state),material:state.snapshot?.settings.material||state.settings.material,contactSide:rough.contactSide,
      probe:measuring?Math.min(clamp(local/.16),clamp((1-local)/.16)):0,
      turn:measuring?clamp((local-.16)/.68)*360:stage==='ROUGH'?rough.turnProgress*1440:stage==='RETOUCH'?local*1440:grinding?1440+local*1440:0,
      wheelTurn:grinding?local*2880:0,reverseRough:rough.enabled,
      event:state.history?.at(-1)?.type||'',feedback:state.feedback?.text||''};
  }
  // Display-only stock projection. Reconstruct from frozen input, never from
  // rendered frame count. Millimetres stay in the same cup-centred coordinates.
  const wrap=t=>((t%1)+1)%1;
  function sweepCoverage(progress,angle,reverse=false){
    const phase=wrap((angle+90)/360),time=clamp(progress)*4;
    let visits=0;
    for(let pass=0;pass<4;pass++){
      const u=reverse&&pass>=2?wrap(1-phase):phase;
      const t=clamp((time-pass-u*.96)/.04);
      visits+=t*t*(3-2*t);
    }
    return visits/4;
  }
  function rayRadius(points,origin,angle){
    const dx=Math.cos(angle),dy=Math.sin(angle),hits=[];
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length],ex=b.x-a.x,ey=b.y-a.y,det=dx*ey-dy*ex;
      if(Math.abs(det)<1e-10)continue;
      const ax=a.x-origin.x,ay=a.y-origin.y,t=(ax*ey-ay*ex)/det,u=(ax*dy-ay*dx)/det;
      if(t>1e-8&&u>=-1e-8&&u<=1+1e-8)hits.push(t);
    }
    const distinct=hits.filter((t,i)=>!hits.slice(0,i).some(other=>Math.abs(other-t)<1e-7));
    return distinct.length===1?distinct[0]:NaN;
  }
  function stockView(g,model,history=[]){
    if(!g?.valid||!g.outputPoints?.length)return null;
    const origin=g.cupCenter,theta=g.angle*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta);
    const physical=p=>({x:(p.x-g.actualReference.x)*c+(p.y-g.actualReference.y)*s,y:-(p.x-g.actualReference.x)*s+(p.y-g.actualReference.y)*c});
    const toWorld=p=>({x:g.actualReference.x+p.x*c-p.y*s,y:g.actualReference.y+p.x*s+p.y*c});
    const old=history.map(h=>h.points?.map(toWorld)).filter(ps=>ps?.length>2);
    if(g.oldLensPoints?.length)old.push(g.oldLensPoints);
    const blank=g.blankDiameter/2,offset={x:g.blankCenter.x-origin.x,y:g.blankCenter.y-origin.y};
    const samples=Array.from({length:240},(_,i)=>{
      const angle=i*Math.PI/120,dx=Math.cos(angle),dy=Math.sin(angle),along=offset.x*dx+offset.y*dy;
      const disc=blank*blank-offset.x**2-offset.y**2+along**2;
      const initial=disc>=0?along+Math.sqrt(disc):NaN;
      const stock=Math.min(initial,...old.map(ps=>rayRadius(ps,origin,angle)));
      const target=rayRadius(g.outputPoints,origin,angle);
      return {angle,stock,target:Math.min(stock,target)};
    });
    // A radial stock animation is valid only for a cup inside a star-shaped
    // outline. Other geometry retains the exact static contour, not invented stock.
    const supported=Math.hypot(offset.x,offset.y)<blank&&samples.every(q=>Number.isFinite(q.stock)&&Number.isFinite(q.target)&&q.stock>0&&q.target>0);
    const extent=Math.max(blank+Math.hypot(offset.x,offset.y),...g.outputPoints.map(p=>Math.hypot(p.x-origin.x,p.y-origin.y)));
    const scale=.65*Math.min(1,48/Math.max(48,extent));
    return {g,model,origin,physical,samples,supported,scale,history:old.length};
  }
  function stockRadius(view,q,next,roughMargin){
    if(next.phase==='complete')return q.target;
    if(!next.working)return q.stock;
    const rough=Math.min(q.stock,q.target+roughMargin/2);
    if(next.waiting)return next.progress<=.2?q.stock:rough;
    if(next.stage==='MEASURE')return q.stock;
    if(next.stage==='ROUGH')return q.stock+(rough-q.stock)*sweepCoverage(next.local,q.angle*180/Math.PI,next.reverseRough);
    if(next.stage==='RETOUCH')return q.stock+(q.target-q.stock)*sweepCoverage(next.local,q.angle*180/Math.PI);
    if(next.stage==='REMEASURE')return rough;
    if(next.stage==='FINISH')return rough+(q.target-rough)*sweepCoverage(next.local,q.angle*180/Math.PI);
    return q.target;
  }
  // Orthographic side projection, in the same coordinates as the horizontal
  // chuck axis. Wheel widths/radii are schematic, not manufacturer dimensions.
  // Machine coordinates stay fixed. The lens carriage selects a wheel along
  // its shaft and feeds towards it; the main wheel bank only rotates.
  const wheelBands=[{id:'plastic',x:0,width:12},{id:'glass',x:14,width:12},{id:'finish',x:28,width:13},{id:'polish',x:43,width:13}];
  function wheelView(next,contact){
    const secondary=['GROOVE','SFB'].includes(next.stage);
    const active=next.stage==='ROUGH'?(next.material==='GLS'?'glass':'plastic'):['FINISH','RETOUCH'].includes(next.stage)?'finish':next.stage==='POLISH'&&next.plb?'polish':null;
    const band=wheelBands.find(b=>b.id===active)||wheelBands[2];
    const offset=next.stage==='ROUGH'?(next.contactSide==='LEFT'?-1:next.contactSide==='RIGHT'?1:0)*band.width*.22:0;
    const touching=next.grinding&&!secondary&&!!active;
    const x=164,y=162;
    const carriage=touching?{x:x+band.x+band.width/2-offset-contact.x,y:y-contact.y}:{x:0,y:0};
    return {active,secondary,touching,x,y,carriage,width:next.plb?56:41};
  }
  // 右侧独立留出镜片正面视区；设备最右端 x=364，正面参考圆最左端 x=401。
  const drawing=`<svg viewBox="0 0 480 224" role="img" aria-label="设备侧视与镜片正面加工示意">
    <defs><pattern id="handling-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="currentColor" stroke-opacity=".08"/></pattern><clipPath id="handling-shaft-guide"><rect x="170" y="110" width="111" height="40"/></clipPath></defs>
    <rect width="480" height="224" fill="url(#handling-grid)"/>
    <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
      <path class="handling-dim" d="M24 22H40M24 22V38M376 22H360M376 22V38M24 202H40M24 202V186M376 202H360M376 202V186"/>
      <path data-handling-part="base" d="M48 169H352L364 190H36ZM53 190V198H98V190M302 190V198H347V190"/>
      <path class="handling-dim" d="M76 169V87M61 104H90M310 169V156M91 130H308" stroke-dasharray="3 5"/>
      <g data-handling-part="rig">
      <g data-handling-part="carriage-motion">
      <g data-handling-part="carriage">
      <!-- 左轴为装片定位基准，端头固定插入镜片杯；只有右夹轴执行装夹进退。
           固定轴座遮住右侧伸缩轴尾，全行程保留插入量，不能移离支架。 -->
      <g data-handling-part="adapter"><path data-handling-part="adapter-shaft" d="M98 120H155V145H98ZM155 124H182V141H155"/><path d="M140 120V145M148 120V145"/></g>
      <g data-handling-part="lens"><path data-handling-part="edge" fill="currentColor" fill-opacity=".12"/><path d="M190 124H176V140H190M182 124V140"/><path data-handling-part="spin" d="M199 110V151" stroke-opacity=".7"/></g>
      <g clip-path="url(#handling-shaft-guide)"><g data-handling-part="chuck"><path data-handling-part="chuck-shaft" d="M242 119H340V146H242V140H226V125H242Z" fill="currentColor" fill-opacity=".06"/><path d="M250 120V145M260 120V145"/></g></g>
      <g data-handling-part="bearings" fill="var(--handling-bg)">
        <path data-handling-part="adapter-bearing" d="M87 169V112H128V155H140V169Z"/>
        <path data-handling-part="chuck-bearing" d="M272 169V112H313V169Z"/>
        <path d="M119 112V155M281 112V169" fill="none" stroke-opacity=".45"/>
      </g>
      <path class="handling-dim" d="M173 131H183M217 131H227"/>
      <g data-handling-part="hand" aria-label="手掌扶住镜片下缘" stroke-linecap="round" stroke-linejoin="round" fill="var(--handling-bg)">
        <!-- 正面手掌符号：圆头四指、外展拇指与完整掌缘；外层保留装夹动画，内层只定位图形。 -->
        <g transform="translate(174 151) scale(.48)" stroke-width="5">
          ${handSvg}
        </g>
      </g>
      </g>
      </g>
      <g data-handling-part="probes" stroke-width="2"><path data-handling-part="front-probe"/><path data-handling-part="rear-probe"/><circle cx="144" cy="57" r="3"/><circle cx="256" cy="57" r="3"/></g>
      </g>
      <g data-handling-part="cover"><path d="M76 82H294Q324 82 324 109V164H76" fill="currentColor" fill-opacity=".045"/><path d="M95 91H289Q313 91 313 111V150H101" stroke-opacity=".45"/><path d="M290 113H310" stroke-width="3"/></g>
      <circle cx="76" cy="82" r="5" fill="var(--handling-bg)"/><circle cx="76" cy="82" r="1.5" fill="currentColor"/>
      <path class="handling-dim" d="M175 74H225M200 68V80"/>
      <g data-handling-part="process">
        <path d="M65 139V204H278V139M75 204V210H269V204" stroke-opacity=".4"/>
        <g data-handling-part="wheel">
          <path data-handling-part="wheel-shaft" stroke-opacity=".65"/>
          <g data-handling-part="wheel-bank" aria-label="加工砂轮组">
            ${wheelBands.map(b=>`<rect data-wheel="${b.id}"${b.id==='polish'?' data-handling-part="polish-tool"':''} x="${b.x}" y="0" width="${b.width}" height="36" fill="var(--handling-bg)"/>`).join('')}
          </g>
          <path data-handling-part="wheel-spin" stroke-width=".8" stroke-opacity=".4"/>
          <path data-handling-part="wheel-axis" stroke-width=".7" stroke-dasharray="4 3" stroke-opacity=".35"/>
        </g>
        <g data-handling-part="secondary-tool">
          <path data-handling-part="secondary-arm" stroke-opacity=".5"/>
          <g data-handling-part="secondary-head" fill="var(--handling-bg)">
            <path data-handling-part="groove-tool" d="M-8 5H-1V0H1V5H8V25H-8Z"/>
            <path data-handling-part="sfb-tool" d="M-8 5L0 0L8 5V25H-8Z"/>
            <path data-handling-part="secondary-spin" stroke-opacity=".5" fill="none"/>
          </g>
        </g>
        <circle data-handling-part="wheel-contact" r="1.5" fill="currentColor" stroke="none"/>
        <text data-handling-part="wheel-label" x="200" y="220" text-anchor="middle" fill="currentColor" stroke="none" font-size="10">砂轮选择示意</text>
        <path data-handling-part="coolant" stroke-dasharray="3 5" stroke-opacity=".45"/>
        <g data-handling-part="face-view" transform="translate(430 154)" role="img" aria-label="镜片正面加工视图">
          <circle r="29" stroke-dasharray="2 4" stroke-opacity=".3"/>
          <g data-handling-part="face-spin"><path data-handling-part="face" fill="currentColor" fill-opacity=".09"/><path data-handling-part="treatment" fill="none" stroke-width="2.3"/><path d="M0 0H21M0 -3V3M-3 0H3" stroke-opacity=".6"/></g>
          <circle data-handling-part="contact" r="2.2" fill="currentColor"/>
          <path data-handling-part="ruler" d="M-5 -38H5M-5 -40V-36M5 -40V-36"/>
          <text x="0" y="-43" text-anchor="middle" fill="currentColor" stroke="none" font-size="8">10 mm</text>
          <g fill="currentColor" stroke="none" text-anchor="middle">
            <text y="46" font-size="16" font-family="sans-serif">镜片正面</text>
            <text y="60" font-size="10" font-family="monospace">LENS FRONT VIEW</text>
          </g>
        </g>
      </g>
    </g>
    <text data-handling-part="caption" x="46" y="220" fill="currentColor" font-size="9" font-family="monospace" letter-spacing="1">SIDE VIEW / SCHEMATIC</text>
  </svg>`;
  // #endregion AUDIT:HANDLING-01
  // #region AUDIT:HANDLING-02 可中断运动与示范隔离
  function create(root){
    root.querySelector('.handling-viewport').innerHTML=drawing+LAB.maintenanceView.svg+LAB.tracingView.svg;
    const parts=Object.fromEntries(['cover','lens','chuck','hand','rig','carriage-motion','carriage','base','edge','spin','probes','front-probe','rear-probe','process','wheel','wheel-spin','wheel-shaft','wheel-axis','wheel-contact','secondary-tool','secondary-arm','secondary-head','secondary-spin','groove-tool','sfb-tool','coolant','face-spin','face','treatment','contact','ruler','caption','wheel-bank','wheel-label'].map(name=>[name,root.querySelector('[data-handling-part="'+name+'"]')]));
    parts.cover.style.transformOrigin='76px 82px';
    const labels=Object.fromEntries(['eye','cover-state','lens-state','chuck-state','message'].map(name=>[name,root.querySelector('.handling-'+name)]));
    // RAF 会反复投影相同状态；保持已有文字节点与属性，避免无效 DOM 写入。
    const attr=(node,name,value)=>{const text=String(value);if(node.getAttribute(name)!==text)node.setAttribute(name,text);};
    const text=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
    const fallbackOutline=Array.from({length:48},(_,i)=>({x:24*Math.cos(i*Math.PI/24),y:18*Math.sin(i*Math.PI/24)}));
    const animations=new Map();let previous=null,epoch=null,geometry=null,stock=null,stockModel=null,outline=[],drawnOutline=null,drawnCut=null,lastClamp=null;
    let lastCarriage=null;
    function moveCarriage(next,wheel,options){
      const node=parts['carriage-motion'],target=wheel.carriage;
      const key=wheel.touching?wheel.active+'/'+(next.stage==='ROUGH'?next.contactSide:''):next.working?'clear':'home';
      if(lastCarriage&&key!==lastCarriage.key&&!options.instant){
        // Keep the current on-screen pose when a stage interrupts another move.
        // Only the transfer offset is animated. Live contour-following targets
        // continue updating underneath it, without restarting the animation.
        const m=new DOMMatrixReadOnly(getComputedStyle(node).transform);
        const dx=lastCarriage.x+m.e-target.x,dy=lastCarriage.y+m.f-target.y;
        for(const name of ['carriage-motion','wheel-contact','coolant','contact']){
          animations.get(name)?.cancel();animations.delete(name);
        }
        if(options.animate&&typeof node.animate==='function'&&Math.hypot(dx,dy)>.01){
          const pose=(x,y,offset)=>({transform:`translate(${x}px,${y}px)`,offset});
          const frames=[pose(dx,dy,0)];
          // Main-wheel selection first clears the wheel face, then traverses.
          // Clearance and duration are display conventions, not CNC timings.
          if(lastCarriage.touching&&wheel.touching){const clear=Math.min(dy,0)-10;frames.push(pose(dx,clear,.25),pose(0,clear,.7));}
          frames.push(pose(0,0,1));
          const timing={duration:620,fill:'backwards',easing:'ease-in-out'};
          animations.set('carriage-motion',node.animate(frames,timing));
          // Do not draw a contact flash or coolant on a lens still approaching.
          for(const name of ['wheel-contact','coolant','contact'])animations.set(name,parts[name].animate([{opacity:0,offset:0},{opacity:0,offset:.999},{opacity:next.grinding?1:0,offset:1}],timing));
        }
      }
      node.style.transform='translate(0px,0px)';
      attr(parts.carriage,'transform',`translate(${target.x},${target.y})`);
      lastCarriage={...target,key,touching:wheel.touching};
    }
    // 缓存真实目标轮廓。材料逐步显露是教学插值，不宣称模拟磨轮包络或材料去除量。
    function drawProcess(next,options){
      if(geometry!==options.geometry||stockModel!==options.model){
        geometry=options.geometry;stockModel=options.model;stock=stockView(geometry,stockModel,options.materialHistory);
        const points=geometry?.outputPoints||geometry?.points,origin=stock?.origin||{x:0,y:0},scale=stock?.scale||.65;
        outline=points?.map(p=>({x:(p.x-origin.x)*scale,y:-(p.y-origin.y)*scale}))||[];
      }
      const turn=options.reducedMotion?0:next.turn,angle=turn*Math.PI/180;
      const radii=stock?.supported?stock.samples.map(q=>stockRadius(stock,q,next,Number.isFinite(options.roughMargin)?options.roughMargin:.5)):null;
      const radius=radii?Math.max(...radii)*stock.scale:39-9*next.cut;
      let y=131-radius*(.55+.2*Math.sin(angle));
      const x=10*Math.sqrt(Math.max(0,1-((y-131)/radius)**2));
      const reach=options.reducedMotion&&next.measuring?1:next.probe;
      let frontX=200-x,rearX=200+x,surface=null,contactX=200,sideRadius=radius;
      if(stock&&stockModel?.surface){
        const at=(a,r)=>stock.physical({x:stock.origin.x+r*Math.cos(a),y:stock.origin.y+r*Math.sin(a)});
        const contactAngle=angle-Math.PI/2,ci=Math.round(wrap(contactAngle/(Math.PI*2))*240)%240;
        const contactRadius=rayRadius(geometry.outputPoints,stock.origin,contactAngle);
        surface=LAB.machining.surfaceAt(stockModel.surface,at(contactAngle,contactRadius));
        const anchor=LAB.machining.surfaceAt(stockModel.surface,stock.physical(stock.origin));
        if(surface&&anchor&&surface.thickness>0){
          y=131+contactRadius*stock.scale;
          frontX=190+(surface.front-anchor.front)*stock.scale;rearX=190+(surface.back-anchor.front)*stock.scale;
          const coords=[],back=[];
          const topIndex=(ci+120)%240,top=radii?radii[topIndex]:contactRadius,bottom=radii?radii[ci]:contactRadius;
          sideRadius=bottom*stock.scale;
          const bottomSurface=LAB.machining.surfaceAt(stockModel.surface,at(contactAngle,bottom));
          if(bottomSurface){
            let z=(bottomSurface.front+bottomSurface.back)/2;
            if(next.stage==='SFB'){
              const c=stockModel.settings||{},edges=[];
              if(c.sfbFront>0&&(stockModel.kind!=='bevel'||c.sfbMode!=='R'))edges.push(bottomSurface.front);
              if(c.sfbRear>0)edges.push(bottomSurface.back);
              // Front/rear pass timing is illustrative; the configured edges
              // are authoritative. A rear-only chamfer never visits the front.
              if(edges.length)z=edges[Math.min(edges.length-1,Math.floor(next.local*edges.length))];
            }
            contactX=190+(z-anchor.front)*stock.scale;
          }
          for(let i=0;i<=32;i++){
            const r=-top+(top+bottom)*i/32,q=LAB.machining.surfaceAt(stockModel.surface,at(contactAngle,r));
            if(!q||q.thickness<=0)continue;
            coords.push([190+(q.front-anchor.front)*stock.scale,131+r*stock.scale]);back.push([190+(q.back-anchor.front)*stock.scale,131+r*stock.scale]);
          }
          attr(parts.edge,'d','M'+coords.concat(back.reverse()).map(p=>p.join(',')).join('L')+'Z');
          attr(parts.edge,'data-thickness',surface.thickness);
        }else surface=null;
      }
      if(!surface)attr(parts.edge,'d',`M190 ${131-radius}A10 ${radius} 0 1 0 210 ${131-radius}A10 ${radius} 0 1 0 190 ${131-radius}Z`);
      const fy=57+(y-57)*reach,fx=144+(frontX-144)*reach,rx=256+(rearX-256)*reach;
      attr(parts['front-probe'],'d',`M144 57V${fy}H${fx}`);
      attr(parts['rear-probe'],'d',`M256 57V${fy}H${rx}`);
      parts.probes.style.opacity=next.working?1:0;
      const middle=(frontX+rearX)/2,half=(rearX-frontX)/2;
      attr(parts.spin,'d',`M${middle} 131L${middle+half*Math.cos(angle)} ${131+radius*Math.sin(angle)}`);
      parts.base.style.opacity=next.working?.13:1;
      // Only the carriage feeds/selects a main wheel. Both chuck shafts and
      // the seated lens share its transform; the cover and wheel axis do not.
      // Measurement, GUI waiting and completion withdraw the lens instead.
      const contactIndex=Math.round(wrap((angle-Math.PI/2)/(2*Math.PI))*240)%240;
      const contactRadius=radii?radii[contactIndex]*stock.scale:sideRadius;
      const localContact={x:contactX,y:131+contactRadius-(next.working?28:0)},wheel=wheelView(next,localContact);
      moveCarriage(next,wheel,options);
      const contact={x:localContact.x+wheel.carriage.x,y:localContact.y+wheel.carriage.y};
      attr(parts.wheel,'transform',`translate(${wheel.x},${wheel.y})`);
      attr(parts['wheel-shaft'],'d',`M-18 15H0V21H-18ZM${wheel.width} 15H${wheel.width+18}V21H${wheel.width}M-15 11V25M${wheel.width+15} 11V25`);
      attr(parts['wheel-axis'],'d',`M-22 18H${wheel.width+22}`);
      attr(parts.wheel,'opacity',wheel.secondary?'.3':'1');
      parts['wheel-bank'].querySelectorAll('[data-wheel]').forEach(n=>{
        n.style.display=n.dataset.wheel==='polish'&&!next.plb?'none':'';
        // Keep the existing polishing-tool identity on the actual wheel segment.
        if(n.dataset.wheel==='polish')n.style.opacity=wheel.active==='polish'?'1':'.6';
        attr(n,'fill',n.dataset.wheel===wheel.active?'currentColor':'var(--handling-bg)');
        attr(n,'fill-opacity',n.dataset.wheel===wheel.active?'.18':'1');attr(n,'stroke-opacity',n.dataset.wheel===wheel.active?'1':'.45');
      });
      text(parts['wheel-label'],next.stage==='GROOVE'?'开槽轮':next.stage==='SFB'?'安全倒角轮':next.stage==='POLISH'?'抛光轮 · 尖／平边':next.stage==='ROUGH'?(next.material==='GLS'?'玻璃粗磨轮':'塑料粗磨轮'):['FINISH','RETOUCH'].includes(next.stage)?'精磨轮':'加工砂轮组');
      const wa=(options.reducedMotion?0:next.wheelTurn)*Math.PI/180;
      // Surface seams travel around a cylinder; no fictitious radial spokes.
      const seams=[];
      for(let i=0;i<4;i++){const a=(wheel.secondary?0:wa)+i*Math.PI/2;if(Math.cos(a)<0)continue;const y=18+16*Math.sin(a);for(const b of wheelBands.slice(0,next.plb?4:3))seams.push(`M${b.x+2} ${y}H${b.x+b.width-2}`);}
      attr(parts['wheel-spin'],'d',seams.join(''));
      parts['secondary-tool'].style.display=wheel.secondary&&next.grinding?'':'none';
      attr(parts['secondary-head'],'transform',`translate(${contact.x},${contact.y})`);
      attr(parts['secondary-arm'],'d',`M${contact.x+8} ${contact.y+15}H254V194H326V204`);
      attr(parts['secondary-spin'],'d',`M-6 ${15+8*Math.sin(wa)}H6`);
      parts['groove-tool'].style.display=next.stage==='GROOVE'?'':'none';
      parts['sfb-tool'].style.display=next.stage==='SFB'?'':'none';
      attr(parts['wheel-contact'],'cx',contact.x);attr(parts['wheel-contact'],'cy',contact.y);
      parts['wheel-contact'].style.opacity=next.grinding?1:0;
      attr(parts.coolant,'d',`M${contact.x-18} ${contact.y-18}L${contact.x-2} ${contact.y-2}M${contact.x+9} ${contact.y-9}L${contact.x+2} ${contact.y-2}`);
      parts.coolant.style.opacity=next.grinding?1:0;
      attr(parts.coolant,'stroke-dashoffset',options.reducedMotion?0:-next.wheelTurn/40);
      attr(parts['face-spin'],'transform',`rotate(${turn})`);
      const points=radii?stock.samples.map((q,i)=>({x:radii[i]*Math.cos(q.angle)*stock.scale,y:-radii[i]*Math.sin(q.angle)*stock.scale})):outline.length&&(stock||next.working||next.phase==='complete')?outline:fallbackOutline;
      // 旋转由父组 transform 表示；只有目标轮廓或去料比例改变才重算路径。
      if(drawnOutline!==points||drawnCut!==next.cut){
        attr(parts.face,'d',points.map((p,i)=>(i?'L':'M')+p.x.toFixed(3)+','+p.y.toFixed(3)).join('')+'Z');
        drawnOutline=points;drawnCut=next.cut;
      }
      attr(parts.ruler,'d',`M${-5*(stock?.scale||.65)} -38H${5*(stock?.scale||.65)}`);
      attr(parts.contact,'cy',contactRadius);parts.contact.style.opacity=next.grinding?1:0;
      // Secondary tools mark only their swept perimeter; no global shrinkage.
      const secondary=next.grinding&&['FINISH','POLISH','GROOVE','SFB'].includes(next.stage);
      let treatment='';
      if(secondary&&stock?.supported)for(let i=0;i<points.length;i++){
        if(sweepCoverage(next.local,stock.samples[i].angle*180/Math.PI)>0){const p=points[i],q=points[(i+1)%points.length];treatment+=`M${p.x},${p.y}L${q.x},${q.y}`;}
      }
      attr(parts.treatment,'d',treatment);attr(parts.treatment,'stroke-dasharray',next.stage==='GROOVE'?'2 2':next.stage==='SFB'?'1 2':'none');
      attr(root,'data-stock-projection',stock?.supported?'contact-sweep':'schematic');
      attr(root,'data-model-surface',!!surface);
      attr(root,'data-mm-scale',stock?.scale||.65);
      text(parts.caption,next.plb&&next.working?'':next.working?'CUTAWAY / SCHEMATIC':'SIDE VIEW / SCHEMATIC');
      attr(root,'data-stage',next.waiting?'WAIT':next.stage||next.phase);
      attr(root,'data-contact',next.grinding);
      attr(root,'data-probe',reach);
    }
    function cancelAll(){animations.forEach(a=>a.cancel());animations.clear();}
    function remaining(name){const a=animations.get(name);return a&&a.playState!=='finished'?Math.max(0,a.effect.getComputedTiming().endTime-(a.currentTime||0)):0;}
    // 快速连续操作可跳过上一动作剩余帧，但先完成接住／装入，绝不把镜片悬空。
    function finishParts(names){names.forEach(name=>{const a=animations.get(name);if(a){a.finish();a.cancel();animations.delete(name);}});}
    function move(name,transform,opacity,animate,delay=0){
      const node=parts[name],old=animations.get(name);
      const from=animate&&typeof getComputedStyle==='function'?getComputedStyle(node):node.style;
      const start={transform:from.transform||'none',opacity:from.opacity||'1'};
      if(old){old.cancel();animations.delete(name);}
      node.style.transform=transform;node.style.opacity=String(opacity);
      if(animate&&typeof node.animate==='function'){
        // 先采样当前视觉姿态再取消旧动画，快速反向操作可从中途连续接续。
        const animation=node.animate([start,{transform,opacity:String(opacity)}],{duration:name==='cover'?780:620,delay,fill:'backwards',easing:'cubic-bezier(.22,.7,.25,1)'});
        animations.set(name,animation);
      }
    }
    const maintenance=LAB.maintenanceView.create(root);
    function update(state,options={}){
      const hidden=!!(options.hidden||root.closest('[hidden]')||root.closest('.workspace-layer-panel')?.hidden);
      if(hidden){cancelAll();options={...options,hidden:true};}
      if(maintenance.update(state,options)){cancelAll();previous=null;return;}
      // Routine handling is already reported by the readouts and main feedback.
      // Only calibration/maintenance owns a visible explanatory caption.
      const heading=root.querySelector('h2');
      if(!heading.hidden)heading.hidden=true;
      if(!labels.message.hidden)labels.message.hidden=true;
      const next=project(state),reset=epoch!==options.epoch||!previous;
      // A hidden view still receives terminal/physical state changes. Only its
      // repeated progress frames are skipped; reopening projects current state.
      if(hidden&&!reset&&geometry===options.geometry&&stockModel===options.model&&['phase','stage','cover','mounted','clamped','chuckClosed','eye'].every(key=>next[key]===previous[key]))return;
      const instant=reset||options.reducedMotion||options.hidden;
      if(instant)cancelAll();
      const changed=reset||next.cover!==previous.cover||next.mounted!==previous.mounted||next.chuckClosed!==previous.chuckClosed||next.eye!==previous.eye;
      const animate=!instant&&!options.paused;
      const clampChanged=!reset&&next.clamped!==previous.clamped;
      if(clampChanged||!reset&&next.working&&!previous.working)finishParts(['lens','hand','cover','chuck']);
      if(!reset&&previous.mounted&&!next.mounted)finishParts(['hand','chuck','cover']);
      if(reset||next.working!==previous.working||instant){
        move('rig',next.working?'translate(0px,-28px)':'translate(0px,0px)',1,animate);
        move('process','translate(0px,0px)',next.working?1:0,animate);
      }
      if(reset||next.mounted!==previous.mounted||next.eye!==previous.eye||instant)move('lens',next.mounted?'translate(0px,0px)':'translate(-48px,-58px)',next.mounted?1:0,animate);
      if(reset||next.supported!==previous.supported||instant){
        // 装片时手与镜片一起进入；夹紧完成再撤手，松夹前先伸手接住。
        const delay=animate&&clampChanged&&next.clamped?620:0;
        move('hand',next.supported?'translate(0px,0px)':'translate(-48px,24px)',next.supported?1:0,animate,delay);
      }
      let clampPosition=-16;
      const g=options.geometry,model=options.model;
      if(g?.valid&&model?.surface){
        const a=g.angle*Math.PI/180,dx=g.cupCenter.x-g.actualReference.x,dy=g.cupCenter.y-g.actualReference.y;
        const s=LAB.machining.surfaceAt(model.surface,{x:dx*Math.cos(a)+dy*Math.sin(a),y:-dx*Math.sin(a)+dy*Math.cos(a)});
        const extent=g.blankDiameter/2+Math.hypot(g.blankCenter.x-g.cupCenter.x,g.blankCenter.y-g.cupCenter.y),scale=.65*Math.min(1,48/Math.max(48,extent));
        if(s?.thickness>0)clampPosition=190+s.thickness*scale-226;
      }
      if(reset||next.chuckClosed!==previous.chuckClosed||next.mounted!==previous.mounted||lastClamp!==clampPosition||instant){
        const delay=animate&&clampChanged&&!next.clamped?remaining('hand'):0;
        // 左侧定位轴不参与装夹补间，随镜片承载架共同进给与选轮。
        // 右轴空载时接触固定左轴，装片时停在镜片右侧。行程仅为示意。
        move('chuck',next.chuckClosed?(next.mounted?`translate(${clampPosition}px,0px)`:'translate(-44px,0px)'):'translate(0px,0px)',1,animate,delay);
        lastClamp=clampPosition;
      }
      // 罩盖铰点固定在机壳；快速点击关罩也必须等撤手动画结束。
      if(reset||next.cover!==previous.cover||next.working!==previous.working||instant)move('cover',next.cover?'rotate(0deg)':next.working?'rotate(-10deg)':'rotate(-18deg)',1,animate,next.cover?Math.max(remaining('hand'),remaining('chuck')):0);
      drawProcess(next,{...options,instant,animate});
      animations.forEach((a,key)=>{
        const paused=options.paused||(next.phase==='stopped'&&['rig','process','carriage-motion','wheel-contact','coolant','contact'].includes(key))||(next.waiting&&['rig','process'].includes(key));
        if(a.playState==='finished'){a.cancel();animations.delete(key);}
        else if(paused&&a.playState==='running'){const time=a.currentTime;a.pause();a.currentTime=time;}
        else if(!paused&&a.playState==='paused')a.play();
      });
      attr(root,'data-cover',next.cover?'closed':'open');
      attr(root,'data-mounted',next.mounted);attr(root,'data-clamped',next.clamped);
      attr(root,'data-chuck-closed',next.chuckClosed);
      attr(root,'data-hand-supported',next.supported);
      text(labels.eye,next.eye+' / '+(next.mounted?'IN':'EMPTY'));
      text(labels['cover-state'],'罩盖 '+(next.cover?'关闭':'打开'));
      text(labels['lens-state'],next.supported?'工件 手扶中':next.mounted?'工件 已装入':'工件 未装入');
      text(labels['chuck-state'],'夹具 '+(next.clamped?'夹紧':next.chuckClosed?'空载合拢':'松开'));
      const manual=['COVER','MOUNT','CLAMP','CHUCK'].includes(next.event);
      const rejected=manual&&next.sequence!==previous?.sequence&&!changed;
      let note;
      if(reset)note='操作示意 · 罩盖 / 镜片 / 夹具';
      else if(rejected)note='状态未改变 · '+next.feedback;
      else if(changed)note=next.cover!==previous.cover?(next.cover?'关闭隔音罩':'打开隔音罩'):next.mounted!==previous.mounted?(next.mounted?'手扶镜片插入适配器 · 请按 CHUCK 夹紧':'手持镜片退出夹持位置'):!next.mounted?(next.chuckClosed?'空载合拢 · 未夹持镜片，再按 CHUCK 张开':'空载张开 · 开罩后可装片'):(next.clamped?'夹具夹紧后手退出 · 随后可关罩':'先伸手接住镜片，再松夹 · 请保持手扶取出');
      if(next.supported&&!rejected)note='保持手扶镜片 · CHUCK 夹紧后撤手关罩，或取出工件';
      if(note)text(labels.message,note);
      if(!rejected&&!next.supported&&(next.working||next.phase==='complete')){
        const status=next.waiting?'等待面板确认 · 探针与磨轮退开':next.phase==='complete'?'加工完成 · 机构退回，等待松夹取片':(next.phase==='stopped'?'已停止 · ':options.paused?'示范暂停 · ':'')+(names[next.stage]||'加工准备')+(next.measuring?' · 双探针接触测量后收回':next.grinding?' · 镜片旋转 / 磨轮接触':'');
        text(labels.message,status);
      }
      previous=next;epoch=options.epoch;
    }
    return {update,destroy:cancelAll};
  }
  LAB.handlingView={project,create,handSvg,stockView,stockRadius,sweepCoverage,wheelView};
  // #endregion AUDIT:HANDLING-02
})(typeof globalThis!=='undefined'?globalThis:this);
