/* @audit AUDIT:TRACING-VIEW｜几何驱动夹具。框槽是测量线，不是装饰外缘；机构尺寸与时长为教学约定。 */
(function(global){
  // #region AUDIT:TRACING-VIEW-01 描形装夹、针路与局部教学图
  'use strict';
  const LAB=global.LAB=global.LAB||{
  },eyes=['R','L'];
  const svg=`<div class="tracing-scene" hidden><svg viewBox="0 0 480 224" role="img" aria-label="描形装夹与采集教学示意">
  <defs><clipPath id="tracer-top-mount-clip"><rect x="28" y="34" width="308" height="150"/></clipPath><clipPath id="tracer-side-mount-clip"><rect x="365" y="48" width="102" height="160"/></clipPath></defs>
  <g fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round">
  <path d="M20 34H344V184H20Z M28 42H336V176H28Z M34 47V169 M330 47V169" opacity=".35"/>
  <path data-tv="cover" d="M20 34V13H344V34"/>
  <g data-tv="rail" opacity=".25"><path d="M35 105H329 M35 111H329 M35 101V115 M329 101V115"/></g>
  <g data-tv="carrier"><circle r="61" fill="var(--screen-bg)" stroke-opacity=".6"/><circle r="58" opacity=".2"/><g data-tv="rotor">
    <g data-tv="frame-guide"><path d="M-54 -4H54V4H-54Z M-54 0H54" opacity=".45"/><path d="M-57 -7V7 M57 -7V7 M0 -58V-54 M0 54V58" opacity=".5"/><g data-tv="slider"><rect x="-6" y="-8" width="12" height="16" rx="2" fill="var(--screen-bg)"/><path d="M-3 -5H3 M-3 5H3" opacity=".5"/></g></g>
    <g data-tv="edge-module"><path data-tv="edge-guide" opacity=".55"/><path d="M51 -8H59V8H51Z M54 -5H56 M54 5H56" fill="var(--screen-bg)"/><g data-tv="edge-slide"><rect x="-4" y="-5" width="8" height="10" rx="2" fill="var(--screen-bg)"/><circle r="2"/><path d="M-2 -7H2" stroke-width="2"/></g></g>
  </g></g>
  <path data-tv="carriage" opacity=".5" stroke-width="1.6"/>
  <path data-tv="object-fill" fill="var(--screen-bg)" fill-opacity=".08" stroke="none"/>
  <path data-tv="object-sheen" fill="currentColor" fill-opacity=".025" stroke="none"/>
  <defs><mask data-tv="rim-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="480" height="224"><rect width="480" height="224" fill="white" stroke="none"/><path data-tv="r-aperture" fill="black" stroke="none"/><path data-tv="l-aperture" fill="black" stroke="none"/></mask></defs>
  <g opacity=".55"><path data-tv="r-rim"/><path data-tv="l-rim"/></g>
  <path data-tv="r-base" opacity=".75"/><path data-tv="l-base" opacity=".75"/><path data-tv="r-scan" pathLength="1" stroke-width="2.8"/><path data-tv="l-scan" pathLength="1" stroke-width="2.8"/>
  <g data-tv="frame"><path data-tv="bridge"/><path data-tv="upper-clips"/><path data-tv="lower-clips"/></g>
  <g clip-path="url(#tracer-top-mount-clip)"><g data-tv="mount-pose">
    <g data-tv="fixture"><path d="M151 155H213L217 171H147Z M147 171H217V176H147Z" fill="var(--screen-bg)"/><path d="M158 157H206V169H158Z M173 120H191V157H173Z" fill="var(--screen-bg)"/><path d="M176 126H188 M176 132H188 M176 151H188" opacity=".45"/><circle cx="162" cy="164" r="3.5"/><circle cx="202" cy="164" r="3.5"/><path data-tv="pins" d="M162 153V164 M202 153V164" stroke-width="2"/><path d="M156 173H164 M200 173H208" opacity=".5"/></g>
    <g data-tv="white-button"><path d="M173 143H191V153H173Z" fill="var(--screen-bg)"/><path d="M171 140Q182 136 193 140V144H171Z" fill="currentColor" fill-opacity=".65"/><path d="M178 145H186V148H178Z"/></g>
  </g></g>
  <g data-tv="pattern-mount"><path d="M178 112V120H186V112" fill="var(--screen-bg)"/><circle cx="182" cy="108" r="4.2" fill="var(--screen-bg)"/><circle cx="182" cy="108" r="1.5"/><circle cx="170" cy="108" r="1.5"/><circle cx="194" cy="108" r="1.5"/></g>
  <g data-tv="lens-cup"><path d="M167 96L182 89L197 96L201 112L191 125H173L163 112Z" fill="var(--screen-bg)"/><circle cx="182" cy="108" r="13"/><circle cx="182" cy="108" r="6"/><path d="M182 95V102 M182 114V121 M169 108H176 M188 108H195 M173 99L178 104 M186 112L191 117 M173 117L178 112 M186 104L191 99 M178 89V94H186V89" opacity=".65"/></g>
  <path data-tv="temple"/><path data-tv="marks" d="M158 108H206 M182 102V114" stroke-dasharray="3 3"/>
  <g data-tv="probe"><g data-tv="stylus"><path d="M-4 -8H4L0 0Z" fill="var(--screen-bg)"/><circle r="1.3" fill="currentColor"/></g><g data-tv="edge-pin"><circle cy="3" r="3" fill="var(--screen-bg)"/><circle cy="3" r="1" fill="currentColor"/></g></g>
  <path data-tv="hand" d="M0 20V-3Q0 -8 4 -8Q8 -8 8 -3V8V-10Q8 -15 12 -15Q16 -15 16 -10V8V-8Q16 -13 20 -13Q24 -13 24 -8V10V-3Q24 -8 28 -8Q32 -8 32 -3V23Q30 37 15 37Q7 37 2 30L-9 13Q-12 7 -7 5Q-3 4 0 10"/>
  <path d="M355 24V181 M365 46H467" opacity=".3"/><path data-tv="detail-baseline" d="M365 160H467" opacity=".3"/>
  <g data-tv="detail-groove"><path data-tv="detail-groove-face" d="M373 116H398L415 133L432 116H459V149H373Z" fill="var(--screen-bg)"/><path data-tv="detail-needle" d="M392 78V109H415V133 M388 78H396 M411 126L415 133L419 126"/><path d="M377 145H455" opacity=".2"/></g>
  <g data-tv="detail-edge">
    <g data-tv="edge-drive">
      <path d="M372.08 149V156A43.92 17.08 0 0 0 459.92 156V149" fill="var(--screen-bg)" opacity=".65"/>
      <ellipse cx="416" cy="149" rx="43.92" ry="17.08" fill="var(--screen-bg)" stroke-opacity=".65"/>
      <ellipse cx="416" cy="149" rx="41.76" ry="16.24" opacity=".25"/>
      <g data-tv="edge-rail"><path d="M-54 -4H54V4H-54Z M-54 0H54 M-57 -7V7 M57 -7V7" opacity=".6"/><circle r="7" opacity=".35"/></g>
    </g>
    <path data-tv="detail-pin-back" fill="none" stroke-dasharray="2 2" opacity=".45"/>
    <g data-tv="detail-object"><path data-tv="edge-section" fill="currentColor" fill-opacity=".035" stroke-width="1.4"/><path data-tv="edge-lower" opacity=".55"/><path data-tv="edge-highlight" opacity=".45"/></g>
    <g clip-path="url(#tracer-side-mount-clip)"><g data-tv="detail-pattern">
      <g data-tv="detail-mount-body">
      <path d="M402 170H430L435 175V180H397V175Z M406 170V127H426V170 M406 127L410 123H430V166L426 170 M426 127L430 123" fill="var(--screen-bg)"/>
      <path d="M409 131H423V162H409Z M397 175H435 M409 166H423 M401 180V183 M431 180V183" opacity=".55"/>
      <circle cx="403" cy="176" r="1.5"/><circle cx="429" cy="176" r="1.5"/>
      <g data-tv="detail-lock"><path d="M406 135H401V147H406 M401 138H397V144H401" fill="var(--screen-bg)"/><path d="M397 137H400V145H397Z" fill="currentColor" fill-opacity=".6"/></g>
      </g><path data-tv="detail-mount-connector" d="M412 123V108H420V123 M410 116H422V119H410Z M414 110V115" fill="var(--screen-bg)"/>
      <path data-tv="detail-cup" d="M404 102Q416 108 428 102L426 108Q416 115 406 108Z M408 108Q416 112 424 108" fill="var(--screen-bg)"/>
      <path data-tv="detail-pattern-seat" d="M406 102H426V107H406Z M409 102V99 M423 102V99" fill="var(--screen-bg)"/>
    </g></g>
    <path data-tv="detail-pin" fill="var(--screen-bg)" stroke-width="1.4"/>
    <path data-tv="edge-lift-arrow" d="M459 122V103M456 108L459 103L462 108" opacity=".6"/>
    <path data-tv="insert-arrow" d="M416 65V78M412 74L416 78L420 74" opacity=".7"/>
  </g>
   <g data-tv="detail-goggle"><path d="M370 97L408 119L459 119 M370 97L375 105L407 125 M423 119V146 M450 119V146 M419 146H454"/><path data-tv="z-profile"/><circle data-tv="z-probe" r="2.5" fill="currentColor"/></g>
  <path data-tv="progress-track" d="M32 199H330" opacity=".25"/><path data-tv="progress" d="M32 199H32" stroke-width="3"/>
  </g><g fill="currentColor" font-family="Consolas,monospace" font-size="14"><text data-tv="r-label" y="29" text-anchor="middle">R · 右眼</text><text data-tv="l-label" y="29" text-anchor="middle">L · 左眼</text><text data-tv="detail-title" x="416" y="36" text-anchor="middle" font-size="13"></text><text data-tv="cutaway-label" x="416" y="196" text-anchor="middle" font-size="10" opacity=".7">透视示意 · 后侧虚线</text><text data-tv="stage" x="181" y="218" text-anchor="middle"></text></g></svg></div>`;
  const bounds=ps=>({
    minX:Math.min(...ps.map(p=>p.x)),maxX:Math.max(...ps.map(p=>p.x)),minY:Math.min(...ps.map(p=>p.y)),maxY:Math.max(...ps.map(p=>p.y))
  });
  const path=ps=>ps.map((p,i)=>(i?'L':'M')+p.x.toFixed(2)+' '+p.y.toFixed(2)).join('')+'Z';
  function pointAt(ps,t){
    const ls=ps.map((p,i)=>Math.hypot(p.x-ps[(i+1)%ps.length].x,p.y-ps[(i+1)%ps.length].y));
    let d=Math.max(0,Math.min(1,t))*ls.reduce((a,b)=>a+b,0);
    for(let i=0;i<ps.length;i++)if(d<=ls[i]||i===ps.length-1){
      const a=ps[i],b=ps[(i+1)%ps.length],f=ls[i]?d/ls[i]:0;
      return {
        x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f
      };
    }
    else d-=ls[i];
  }
  function directionAt(ps,t){
    // The frame stylus reaches OUT from the aperture into the inner rim groove.
    // The external pattern pin uses the same outward axis, with its body ahead
    // of the contact point. These are distinct tools, not travel arrows.
    // Closed sampling keeps the surface direction continuous at the seam.
    const wrap=u=>((u%1)+1)%1,a=pointAt(ps,wrap(t-.002)),b=pointAt(ps,wrap(t+.002));
    const area=ps.reduce((sum,p,i)=>{const q=ps[(i+1)%ps.length];return sum+p.x*q.y-q.x*p.y;},0);
    if(Math.abs(area)<1e-9||Math.hypot(b.x-a.x,b.y-a.y)<1e-9)return 0;
    const winding=Math.sign(area),nx=(b.y-a.y)*winding,ny=-(b.x-a.x)*winding;
    return Math.atan2(ny,nx)*180/Math.PI-90;
  }
  const poseAt=(ps,t)=>({...pointAt(ps,t),angle:directionAt(ps,t)});
  // Ease just the first/last 12% of acquisition; constant speed in between.
  const sweepFraction=t=>{
    const r=.12,u=Math.max(0,Math.min(1,t));
    return u<r?u*u/(2*r*(1-r)):u>1-r?1-(1-u)*(1-u)/(2*r*(1-r)):(u-r/2)/(1-r);
  };
  function cartesian(q){
    const a=q.angle*Math.PI/180,r=q.rotor*Math.PI/180;
    return {...q,x:q.cx+q.slide*Math.cos(r)+q.pinOffset*Math.sin(a),y:q.cy+q.slide*Math.sin(r)-q.pinOffset*Math.cos(a)};
  }
  function blendPose(a,b,t){
    const q={pinOffset:a.pinOffset};
    for(const key of ['angle','rotor']){
      const radians=(b[key]-a[key])*Math.PI/180,turn=Math.atan2(Math.sin(radians),Math.cos(radians))*180/Math.PI;
      q[key]=a[key]+turn*t;
    }
    for(const key of ['cx','cy','lift','slide'])q[key]=a[key]+(b[key]-a[key])*t;
    return cartesian(q);
  }
  // Display-only kinematics. Each stage starts at the previous stage's actual
  // endpoint; a locate after transfer therefore cannot teleport back home.
  // Rail, turntable and lift dimensions are schematic, not service drawings.
  function mechanismAt(g,source,ph,stopAt){
    const frame=source==='FRAME';
    const removal=ph.plan?.[0]?.kind==='detach';
    const pinOffset=frame?-6:3;
    const home=cartesian({cx:182,cy:108,angle:frame?0:-90,lift:0,rotor:0,slide:frame?0:58,pinOffset});
    const polar=a=>{
      const angle=a.angle*Math.PI/180,dx=a.x-a.cx-pinOffset*Math.sin(angle),dy=a.y-a.cy+pinOffset*Math.cos(angle);
      return {...a,pinOffset,slide:Math.hypot(dx,dy),rotor:Math.atan2(dy,dx)*180/Math.PI};
    };
    const contact=(e,t)=>polar({cx:g.centers[e],cy:108,...poseAt(g.paths[e],t),lift:1});
    const clear=a=>{
      const angle=a.angle*Math.PI/180;
      return polar({...a,x:a.x-10*Math.sin(angle),y:a.y+10*Math.cos(angle)});
    };
    const parked=e=>{
      const a=contact(e,0);
      return frame?cartesian({...a,slide:0,lift:0}):{...clear(a),lift:0};
    };
    const fold=a=>frame?cartesian({...a,slide:0,lift:0}):{...clear(a),lift:0};
    const ease=t=>t*t*(3-2*t);
    function advance(a,p){
      const t=ease(Math.max(0,Math.min(1,p.t))),e=p.eye||'R';
      switch(p.kind){
        case 'locate':case 'transfer':return blendPose(a,parked(e),t);
        case 'lowerProbe':return blendPose(a,contact(e,0),t);
        case 'extend':{
          // External pin rises only in free space, then approaches the edge.
          const raised={...a,lift:1};
          return p.t<.4?blendPose(a,raised,ease(p.t/.4)):blendPose(raised,contact(e,0),ease((p.t-.4)/.6));
        }
        case 'sweep':return contact(e,sweepFraction(p.t));
        case 'lift':return blendPose(a,fold(a),t);
        case 'retract':{
          if(removal){
            // Removal clears the saved scan at completion. Finish at the same
            // parked pose before that happens, rather than teleporting there.
            const withdrawn=a.lift>0?{...clear(a),lift:a.lift}:a,lowered={...withdrawn,lift:0};
            return p.t<.3?blendPose(a,withdrawn,ease(p.t/.3)):p.t<.6?blendPose(withdrawn,lowered,ease((p.t-.3)/.3)):blendPose(lowered,home,ease((p.t-.6)/.4));
          }
          const withdrawn={...clear(a),lift:a.lift};
          return p.t<.6?blendPose(a,withdrawn,ease(p.t/.6)):blendPose(withdrawn,{...withdrawn,lift:0},ease((p.t-.6)/.4));
        }
        case 'home':
          // On interruption, retract at the current contact BEFORE translating.
          if(a.lift>0)return p.t<.4?blendPose(a,fold(a),ease(p.t/.4)):blendPose(fold(a),home,ease((p.t-.4)/.6));
          return blendPose(a,home,t);
        default:return a;
      }
    }
    function project(p,start){
      let a=start;
      if(p.plan){
        for(let i=0;i<p.index;i++)a=advance(a,{...p.plan[i],t:1});
      }else if(['lowerProbe','extend','sweep'].includes(p.kind))a=parked(p.eye);
      else if(p.kind==='lift'||p.kind==='retract'&&!stopAt)a=contact(p.eye,1);
      return advance(a,p);
    }
    const start=stopAt?project(stopAt,home):home;
    return project(ph,start);
  }
  // The same mm-to-screen transform places rims, DBL, bridge and clamp contacts.
  function geometry(frame,contours,source){
    const raw={
    },boxes={
    },world={
    };
    for(const e of eyes){
      raw[e]=contours?.[e]||frame.contours?.[e]||frame.eyes?.[e]?.points||[];
      if(raw[e].length<3)throw Error('描形轮廓缺少有效点');
      boxes[e]=bounds(raw[e]);
    }
    for(const e of eyes){
      const b=boxes[e],w=b.maxX-b.minX,c=source==='FRAME'?(e==='R'?-(frame.dbl||0)/2-w/2:(frame.dbl||0)/2+w/2):0;
      world[e]=raw[e].map(p=>({
        x:(source==='DUMMY'?1:-1)*(p.x-(b.minX+b.maxX)/2)+c,y:p.y-(b.minY+b.maxY)/2
      }));
    }
    const b=bounds([...world.R,...world.L]),mid=(b.minX+b.maxX)/2;
    const center=Object.fromEntries(eyes.map(e=>{const q=bounds(world[e]);return [e,(q.minX+q.maxX)/2];}));
    // Reserve actual circular clearance around every contour, including narrow
    // custom shapes and asymmetric eyes. One scale for objects and their DBL.
    const extent=Math.max(...eyes.flatMap(e=>world[e].map(p=>Math.hypot(p.x-center[e],p.y))));
    const travel=Math.max(...eyes.map(e=>Math.abs(center[e]-mid)));
    const scale=Math.min(270/Math.max(1,b.maxX-b.minX),100/Math.max(1,b.maxY-b.minY),45/Math.max(1,extent),87/Math.max(1,travel)),paths={
    },contacts={
    },centers={
    };
    for(const e of eyes){
      const q=paths[e]=world[e].map(p=>({
        x:182+(p.x-(b.minX+b.maxX)/2)*scale,y:108-p.y*scale
      }));
      contacts[e]={
        top:q.reduce((a,p)=>p.y<a.y?p:a),bottom:q.reduce((a,p)=>p.y>a.y?p:a),nasal:q.reduce((a,p)=>(e==='R'?p.x>a.x:p.x<a.x)?p:a)
      };
      const bb=bounds(q);
      centers[e]=(bb.minX+bb.maxX)/2;
    }
    return {
      paths,contacts,centers,scale
    };
  }
  // Read-only presentation shared by the scene and the workbench status. The
  // controller remains authoritative; interpolated scene states are projections
  // only and never enter the session history.
  function presentation(s,options={}){
    const rig=options.preview?null:s.traceRig,scan=options.preview?null:s.scan||(s.pendingTrace?.completed?{
      status:'complete',progress:1,source:s.pendingTrace.source,eyes:s.pendingTrace.eyes,contours:s.pendingTrace.contours
    }:null),source=rig?.source||scan?.source||options.source||'FRAME',frame=source==='FRAME',goggle=frame&&rig?.mount==='goggle',waiting=!!s.tracer?.pendingPlacement;
    let ph=LAB.tracing.phase(s),eye=ph.eye||scan?.eyes?.[0]||rig?.eye||s.eye,p=scan?.progress||0;
    if(scan?.mechanical&&waiting)p=scan.status==='positioning'?0:scan.status==='waiting'?s.tracer.index/s.tracer.eyes.length:(s.tracer.index+p)/s.tracer.eyes.length;
    if(['stopping','stopped'].includes(scan?.status)){
      p=scan.stoppedProgress??scan.progress??0;
      // The controller stores the current acquisition's fraction at STOP and
      // removes the manual-placement transaction. Its frozen stop pose retains
      // the original plan, so recover the same display-only whole-job fraction.
      // A positioning plan has no sweep: moving to the start collects nothing.
      const stopped=scan.stopAt,completed=scan.completedEyes||[],eyes=scan.eyes||[];
      if(scan.mechanical&&stopped){
        if(stopped.plan&&!stopped.plan.some(step=>step.kind==='sweep'))p=0;
        else if(!stopped.plan&&['locate','lowerProbe'].includes(stopped.kind)){
          // After the first eye, the stopped pose names the next waiting eye;
          // before the first eye, scan.eyes can still contain both requested eyes.
          const done=[...new Set([...completed,...(eyes.length===1&&eyes[0]!==stopped.eye?eyes:[])])];
          const all=[...new Set([...done,...eyes,stopped.eye].filter(Boolean))];
          p=all.length?done.length/all.length:0;
        }
        else if(eyes.length===1){
          const all=[...new Set([...completed,...eyes,...(stopped.plan||[]).filter(step=>step.kind==='transfer').map(step=>step.eye)])];
          if(all.length)p=(completed.length+p)/all.length;
        }
      }
    }
    if(!rig){
      const es=scan?.eyes||[s.eye],i=Math.min(es.length-1,Math.floor(p*es.length)),t=p*es.length-i;
      eye=es[i];
      const kind=t<.075?'locate':t<.15?(frame?'lowerProbe':'extend'):t>.85?(frame?'lift':'retract'):'sweep';
      ph={
        kind:scan?.status==='scanning'?kind:waiting?'locate':scan?.status==='complete'?'release':'empty',
        t:Math.max(0,Math.min(1,t<.075?t/.075:t<.15?(t-.075)/.075:t>.85?(t-.85)/.15:(t-.15)/.7)),eye
      };
    }
    const active=!options.preview&&LAB.tracing.active(s);
    if(waiting&&!active)eye=s.tracer.eyes[s.tracer.index];
    const kind=ph.kind,installing=rig?.status==='installing',removing=rig?.status==='removing',preview=!rig&&!scan,empty=rig?.status==='empty';
    let label=LAB.tracing.labels[kind]||'安装完成';
    if(waiting&&!active)label=s.tracer.placed?'已入槽 · 按双框键继续':'等待手动入槽 · 每眼分别确认';
    if(scan?.status==='complete')label=s.pendingTrace?'采集完成 · 等待 DATA SET':'轮廓已调入加工机';
    if(scan?.status==='error')label='描形失败 · 请查看操作提示';
    if(scan?.status==='stopped')label=rig?.status==='held'?'已停止 · 取下夹具后收销':'已停止 · 退针并释放';
    if(preview)label='来源预览 · 尚未开始 · 请先安装';
    if(removing)label=LAB.tracing.labels[kind];
    const progress=installing||removing?(rig.duration>0?rig.elapsed/rig.duration:0):p;
    const hasProgress=!options.preview&&!preview&&!empty&&(installing||removing||waiting||['scanning','positioning','stopping','stopped','complete'].includes(scan?.status));
    return {rig,scan,source,frame,goggle,waiting,phase:ph,eye,scanProgress:p,progress,hasProgress,label,active,installing,removing,preview,empty};
  }
  const property=(node,key,value)=>{
    if(node[key]!==value)node[key]=value;
  };
  let rimSerial=0;
  function create(root){
    const viewport=root.querySelector('.handling-viewport'),scene=root.querySelector('.tracing-scene'),notes=root.parentElement.querySelector('.tracing-notes'),heading=root.querySelector('h2'),nodes=Object.fromEntries([...scene.querySelectorAll('[data-tv]'),...notes.querySelectorAll('[data-tv]')].map(n=>[n.dataset.tv,n]));
    const set=(n,v)=>{
      if(n.textContent!==v)n.textContent=v;
    },attr=(n,k,v)=>{
      if(n.getAttribute(k)!==String(v))n.setAttribute(k,String(v));
    },show=(k,on)=>{
      property(nodes[k].style,'display',on?'':'none');
    };
    const rimId='tracing-rim-'+(++rimSerial);
    attr(nodes['rim-mask'],'id',rimId);
    for(const eye of ['r','l'])attr(nodes[eye+'-rim'],'mask','url(#'+rimId+')');
    let showing=false,fade=null,cache=null,g=null;
    function update(s,o){
      if(!o.reducedMotion&&o.interpolation>0&&LAB.tracing.active(s)){
        const key=['installing','removing'].includes(s.traceRig?.status)?'traceRig':'scan',v=s[key];
        if(v?.duration){
          const elapsed=Math.min(v.duration,v.elapsed+o.interpolation);
          s={
            ...s,[key]:{
              ...v,elapsed,progress:elapsed/v.duration
            }
          };
        }
      }
      const on=o.view==='tracer';
      if(on!==showing){
        fade?.cancel();
        if(!o.reducedMotion&&!o.hidden&&typeof viewport.animate==='function')fade=viewport.animate([{
          opacity:.25
        },{
          opacity:1
        }],{
          duration:220,easing:'ease-out'
        });
        showing=on;
      }
      property(scene,'hidden',!on);
      property(notes,'hidden',!on);
      if(!on){
        if(heading.dataset.tracing){
          heading.textContent='';
          property(heading,'hidden',true);
          delete heading.dataset.tracing;
        }
        return false;
      }
      for(const item of viewport.querySelectorAll(':scope > svg'))property(item.style,'display','none');
      property(heading.dataset,'tracing','true');
      property(heading,'hidden',false);
      set(heading,'描形示意 · TRACER');
      const display=presentation(s,o),{rig,scan,source,frame,goggle,waiting,phase:ph,eye,scanProgress:p,installing,removing,preview,empty}=display;
      const raw=s.caseData.frame.contours,parts=[raw,s.caseData.frame,source];
      if(!cache||cache.some((v,i)=>v!==parts[i])){
        cache=parts;
        g=geometry(s.caseData.frame,raw,source);
      }
      const kind=ph.kind,t=ph.t,dummy=source==='DUMMY',visible=preview||!empty&&(!installing||ph.index>=(frame?2:0));
      // Lens faces the disk below; its rear cup and holder approach from above.
      // Keep the cup attached when inserting or removing the lens assembly.
      const detached=removing?-24*(kind==='detach'?t:1):0;
      const insertOffset=installing&&!frame?(['mark','cup','button'].includes(kind)?14:kind==='insert'?14*(1-t):0):0;
      const cupApproach=kind==='cup'?-8*(1-t):0;
      const offset=!frame?insertOffset+detached:installing&&kind==='upper'?(1-t)*-16:removing&&kind==='withdraw'?-24*t:0;
      show('frame',frame);
      show('fixture',!frame&&!empty);
      show('white-button',!frame&&!empty);
      show('pattern-mount',source==='PATTERN'&&visible);
      show('lens-cup',dummy&&visible&&kind!=='mark');
      for(const k of ['object-fill','object-sheen']){
        show(k,!frame&&visible);
        attr(nodes[k],'d',path(g.paths[rig?.eye||eye]));
        attr(nodes[k],'transform',`translate(0 ${offset})`);
      }
      attr(nodes['pattern-mount'],'transform',`translate(0 ${offset})`);
      attr(nodes['lens-cup'],'transform',`translate(0 ${offset+cupApproach})`);
      // Top view retains the front-mounted fixture in the lower part of the
      // enclosure. Screen Y here is depth, not the side view's vertical height.
      attr(nodes['mount-pose'],'transform',`translate(0 ${!frame?detached:0})`);
      show('marks',source==='DUMMY'&&visible);
      attr(nodes.marks,'transform',`translate(0 ${offset})`);
      show('cover',!empty);
      show('detail-groove',frame&&!goggle);
      show('detail-pattern',!frame&&!empty);
      show('detail-edge',!frame);
      show('cutaway-label',!frame);
      show('detail-object',visible);
      show('detail-cup',dummy&&kind!=='mark');
      show('detail-pattern-seat',source==='PATTERN');
      show('detail-pin',true);
      show('insert-arrow',installing&&['button','insert','cup'].includes(kind));
      show('detail-goggle',goggle);
      for(const e of eyes){
        const id=e.toLowerCase();
        for(const suffix of ['-base','-scan','-label'])show(id+suffix,visible&&(frame||e===(rig?.eye||eye)));
        for(const suffix of ['-base','-scan']){
          attr(nodes[id+suffix],'d',path(g.paths[e]));
        }
        // Exterior decoration shares the contour and mount transform. The mask
        // preserves the opening and the brighter scan remains above the rim.
        show(id+'-rim',visible&&frame&&['MTL','CEL'].includes(s.caseData.frame.type));
        attr(nodes[id+'-rim'],'d',path(g.paths[e]));
        attr(nodes[id+'-aperture'],'d',path(g.paths[e]));
        attr(nodes[id+'-rim'],'stroke-width',g.scale*(s.caseData.frame.type==='CEL'?4.8:1.6));
        attr(nodes[id+'-label'],'x',g.centers[e]);
        let amount=scan?.status==='complete'&&scan.eyes.includes(e)||scan?.completedEyes?.includes(e)?1:0;
        if(ph.plan){
          for(let i=0;i<ph.index;i++)if(ph.plan[i].kind==='sweep'&&ph.plan[i].eye===e)amount=1;
        }
        if(kind==='sweep'&&eye===e)amount=sweepFraction(t);
        attr(nodes[id+'-scan'],'stroke-dasharray',amount+' 1');
        attr(nodes[id+'-label'],'opacity',kind==='retry'&&!o.reducedMotion?(Math.floor(ph.t*8)%2?.25:1):1);
      }
      const centerX=frame&&installing?(['upper','lower'].includes(kind)?-8:kind==='center'?-8*(1-t):0):0;
      for(const e of eyes)for(const suffix of ['-base','-scan','-rim'])attr(nodes[e.toLowerCase()+suffix],'transform',`translate(${centerX} ${offset})`);
      attr(nodes.bridge,'transform',`translate(${centerX} ${offset})`);
      attr(nodes.cover,'d',`M20 34L26 ${34-21*(kind==='cover'?t:1)}H338L344 34`);
      const r=g.contacts.R.nasal,l=g.contacts.L.nasal;
      attr(nodes.bridge,'d',`M${r.x} ${r.y}Q${(r.x+l.x)/2} ${Math.min(r.y,l.y)-9} ${l.x} ${l.y}`);
      show('bridge',visible&&frame);
      const release=['released','empty'].includes(rig?.status)||scan?.status==='complete'||scan?.status==='stopped'?9:kind==='release'?9*t:kind==='clamp'?9*(1-t):0,spread=kind==='slider'?18*t:installing&&['upper','lower'].includes(kind)?18*(kind==='lower'?1-t:1):0;
      for(const where of ['top','bottom']){
        let d='';
        for(const e of eyes){
          if(goggle&&e!==rig.eye)continue;
          const a={
            ...g.contacts[e][where],x:g.contacts[e][where].x+centerX
          },cy=where==='top'?a.y-release:Math.min(166,a.y+release+spread);
          d+=`M${a.x-5} ${cy}H${a.x+5}V${cy+(where==='top'?-7:7)}H${a.x-5}Z M${a.x} ${cy+(where==='top'?-7:7)}V${where==='top'?43:174} `;
        }
        d+=where==='top'?'M34 43H330':'M34 174H330';
        attr(nodes[where==='top'?'upper-clips':'lower-clips'],'d',d);
      }
      attr(nodes.pins,'transform',`translate(0 ${kind==='pins'?-12*(1-t):0})`);
      attr(nodes['white-button'],'transform',`translate(0 ${['button','insert'].includes(kind)?3:0})`);
      attr(nodes['detail-lock'],'transform',`translate(0 ${['button','insert'].includes(kind)?3:0})`);
      attr(nodes['detail-object'],'transform',`translate(0 ${offset})`);
      attr(nodes['detail-pattern'],'transform',`translate(0 ${232+detached}) scale(1 -1)`);
      // Lay the detailed holder horizontally above the lens; only its short
      // end bracket turns down to the rear cup. The disk keeps its own pose.
      attr(nodes['detail-mount-body'],'transform','matrix(0 .65 -.8 0 518.4 -142.4)');
      attr(nodes['detail-mount-connector'],'d','M407 123H419V108H413V117H407Z');
      attr(nodes['detail-cup'],'transform',`translate(0 ${-insertOffset-cupApproach})`);
      attr(nodes['detail-pattern-seat'],'transform',`translate(0 ${-insertOffset})`);
      attr(nodes['edge-drive'],'transform','translate(0 32)');
      attr(nodes['edge-lift-arrow'],'transform','translate(0 32)');
      attr(nodes['insert-arrow'],'d','M454 125V110M450 115L454 110L458 115');
      attr(nodes['detail-baseline'],'d',`M365 ${frame?160:207}H467`);
      attr(nodes['cutaway-label'],'y',218);
      const stopAt=scan?.stopAt&&(scan.status==='stopping'||!frame&&['held','removing'].includes(rig?.status))?scan.stopAt:null;
      const pos=mechanismAt(g,source,{...ph,eye,t},stopAt);
      const probing=pos.lift>0||rig?.status==='held';
      show('probe',probing&&!empty);
      show('stylus',frame);
      show('edge-pin',!frame);
      show('carriage',frame&&probing&&!empty);
      attr(nodes.carrier,'transform',`translate(${pos.cx} ${pos.cy})`);
      const axis=pos.angle*Math.PI/180,pinOffset=frame?-6:3;
      const sx=pos.x-Math.sin(axis)*pinOffset,sy=pos.y+Math.cos(axis)*pinOffset;
      attr(nodes.rotor,'transform',`rotate(${pos.rotor})`);
      attr(nodes.slider,'transform',`translate(${frame?pos.slide:0} 0)`);
      attr(nodes.slider,'opacity',frame?1:.35);
      // The diameter rail belongs to the disk, not to the selected probe.
      // Keep it visible below the teaching cutaway in every source mode.
      show('frame-guide',true);
      show('edge-module',true);
      attr(nodes['edge-module'],'opacity',frame?.4:1);
      attr(nodes['edge-module'],'transform',frame?'rotate(90)':'rotate(0)');
      // An independent outer module, not the frame stylus's full-width slide.
      // Guide envelope adapts to the displayed contour; no real stroke is implied.
      const minRadius=frame?48:Math.min(...g.paths[eye].map(p=>Math.hypot(p.x-g.centers[eye],p.y-108)));
      attr(nodes['edge-guide'],'d',`M${Math.max(4,minRadius-2)} -4H55V4H${Math.max(4,minRadius-2)} M${Math.max(4,minRadius-2)} 0H55`);
      attr(nodes['edge-slide'],'transform',`translate(${frame?55:pos.slide} 0)`);
      attr(nodes.probe,'transform',`translate(${pos.x} ${pos.y}) rotate(${pos.angle})`);
      attr(nodes.probe,'opacity',.35+.65*pos.lift);
      // Only the local shaft is above the deck. The dim diameter rail belongs
      // below the workpiece; translucent teaching fills reveal that depth.
      attr(nodes.carriage,'d',`M${sx} ${sy}v${-7*pos.lift}`);
      // A fixed oblique camera, NOT a radial section that follows the pin.
      // Project the SAME XY contour, shaft center and disk angle as the top
      // view. Screen Y contains depth; physical lift is solely pos.lift.
      const deckY=181;
      const project=(x,y,z)=>({x:416+.72*(x-pos.cx),y:deckY+.28*(y-pos.cy)-z});
      const contour=g.paths[rig?.eye||eye],upper=contour.map(p=>project(p.x,p.y,51)),lower=contour.map(p=>project(p.x,p.y,47));
      attr(nodes['edge-section'],'d',path(upper));
      attr(nodes['edge-lower'],'d',path(lower));
      const ends=[contour.reduce((a,p)=>p.x<a.x?p:a),contour.reduce((a,p)=>p.x>a.x?p:a)];
      attr(nodes['edge-highlight'],'d',ends.map(p=>{const a=project(p.x,p.y,51),b=project(p.x,p.y,47);return `M${a.x} ${a.y}L${b.x} ${b.y}`;}).join(' '));
      const turn=pos.rotor*Math.PI/180,c=Math.cos(turn),sn=Math.sin(turn);
      attr(nodes['edge-rail'],'transform',`matrix(${.72*c} ${.28*sn} ${-.72*sn} ${.28*c} 416 149)`);
      const base=project(sx,sy,0),head=project(sx,sy,8+41*pos.lift),pinX=base.x;
      const pinPath=`M${pinX-4} ${base.y-3}H${pinX+4}V${base.y+2}H${pinX-4}Z M${pinX-2.5} ${base.y-3}V${base.y-6}H${pinX+2.5}V${base.y-3} M${pinX-1} ${base.y-6}V${head.y}H${pinX+1}V${base.y-6} M${pinX+2.16} ${head.y}a2.16 .84 0 1 0 -4.32 0a2.16 .84 0 1 0 4.32 0`;
      for(const id of ['detail-pin','detail-pin-back'])attr(nodes[id],'d',pinPath);
      const front=Math.max(0,Math.min(1,.5+(sy-pos.cy)/6));
      attr(nodes['detail-pin'],'opacity',front);
      attr(nodes['detail-pin-back'],'opacity',.5*(1-front));
      show('edge-lift-arrow',pos.lift<1&&!empty);
      let grip={
        x:pos.x+8,y:pos.y-12
      };
      show('temple',goggle&&!empty&&visible);
      if(goggle){
        const other=rig.eye==='R'?'L':'R',direction=other==='L'?1:-1,a=g.paths[other].reduce((v,q)=>direction*q.x>direction*v.x?q:v),tip={
          x:a.x+centerX+direction*12,y:a.y-20+offset
        };
        attr(nodes.temple,'d',`M${a.x+centerX} ${a.y+offset}L${tip.x} ${tip.y}`);
        grip={
          x:tip.x-8,y:tip.y+6
        };
      }
      show('hand',goggle&&!!rig.handSupported||waiting&&!s.tracer.placed);
      attr(nodes.hand,'transform',`translate(${grip.x} ${grip.y}) scale(.55)`);
      const sectionX=(pos.x-pos.cx)*.1,sectionY=0;
      attr(nodes['detail-groove-face'],'transform',`translate(${sectionX} ${sectionY})`);
      attr(nodes['detail-needle'],'transform',`translate(${sectionX} ${sectionY-22*(1-pos.lift)})`);
      const z=s.caseData.frame.curve3D?.[eye]?.points,heights=z&&LAB.assessment.measureTracePoints(z),hasHeight=!!heights?.available;
      show('z-profile',goggle&&hasHeight);
      show('z-probe',goggle&&hasHeight&&kind==='sweep');
      if(hasHeight){
        const y=z=>82-20*(z-heights.heightMinMm)/Math.max(1,heights.heightSpanMm),points=heights.profile;
        attr(nodes['z-profile'],'d',points.map((q,i)=>(i?'L':'M')+(370+88*q.fraction)+' '+y(q.z)).join(''));
        const fraction=sweepFraction(t);
        let i=1;
        while(i<points.length-1&&points[i].fraction<fraction)i++;
        const a=points[i-1],b=points[i],u=b.fraction>a.fraction?(fraction-a.fraction)/(b.fraction-a.fraction):0;
        attr(nodes['z-probe'],'cx',370+88*fraction);
        attr(nodes['z-probe'],'cy',y(a.z+(b.z-a.z)*u));
      }
      const nasalRight=(rig?.eye||eye)==='R'?source!=='DUMMY':source==='DUMMY';
      // One persistent assembly and camera for mounting, ready and acquisition.
      // Do not replace a detailed fixture with an unrelated local icon at ready.
      show('carrier',true);
      show('rail',true);
      set(nodes['detail-title'],goggle?'单边夹持':frame?'框槽 · 局部截面':'外缘 · 斜侧透视');
      set(nodes['detail-note'],goggle?(hasHeight?'Z 展开 · 高度独立缩放':'侧视姿态示意 · 非实测曲率'):frame?'局部截面：从框内抵入槽壁 · 转盘／滑轨为教学示意':installing?(dummy?'镜片朝下，背面吸盘在上 → 按白钮装到底 → 松钮锁定':'按白钮 → 模板装到底 → 松钮；双定位销入孔并磁吸'):(dummy?'镜片朝下、背面夹具在上；下方直销绕外缘采集':'夹具固定居中；直销随大转盘绕外缘一周')+'，后侧为淡虚线；退出后降销');
      set(nodes.legend,(goggle?'另一侧不入夹具 · 手扶镜腿':frame?'盘内滑轨 · L 型测针从框内抵槽':(nasalRight?'左：颞侧 / 右：鼻侧':'左：鼻侧 / 右：颞侧')+(source==='DUMMY'?' · 反侧键':' · 同侧键')+' · 片体透视显示下方贯通导轨')+' · 机构尺寸为示意');
      set(nodes.stage,display.label);
      attr(nodes.progress,'d','M32 199H'+(32+298*(display.hasProgress?display.progress:0)));
      set(root.querySelector('.handling-eye'),source+' / '+eye);
      set(root.querySelector('.handling-cover-state'),frame?'框槽描形':'外缘描形');
      set(root.querySelector('.handling-lens-state'),installing?'安装中':scan?.status==='scanning'?Math.floor(p*100)+'%':empty?'未安装':waiting?'等待入槽':scan?.status==='complete'?'数据就绪':'');
      set(root.querySelector('.handling-chuck-state'),s.phase==='running'?'加工机同时运行':goggle?(rig.handSupported?'手扶保持':'尚未手扶'):'独立描形单元');
      // Edger feedback (for example the cover state) is not tracer information.
      const message=root.querySelector('.handling-message');
      property(message,'hidden',true);
      set(message,'');
      return true;
    }
    return {
      update
    };
  }
  LAB.tracingView={
    svg,create,geometry,pointAt,directionAt,mechanismAt,presentation
  };
  // #endregion AUDIT:TRACING-VIEW-01
})(typeof globalThis!=='undefined'?globalThis:this);
