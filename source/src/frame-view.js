/* Read-only frame presentation. No device commands, archive fields or geometry edits. */
(function(global){
  'use strict';
  const LAB=global.LAB=global.LAB||{};
  const skins=Object.freeze({
    'metal-oval':{tone:'bronze',rim:.85,bridge:'arch'},'acetate-rect':{tone:'ink',rim:2.4,bridge:'saddle'},
    'nylor-brow':{tone:'slate',rim:1.5,bridge:'bar'},'rimless-drop':{tone:'silver',rim:.25,bridge:'arch'},
    'metal-round':{tone:'bronze',rim:.75,bridge:'arch'},'acetate-cat':{tone:'havana',rim:2.6,bridge:'keyhole'},
    'metal-wide':{tone:'slate',rim:1,bridge:'double'},'metal-shallow':{tone:'silver',rim:.8,bridge:'bar'},
    'metal-wrap':{tone:'slate',rim:.9,bridge:'bar'}
  });
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num=v=>Number(v.toFixed(3));
  const bounds=ps=>({minX:Math.min(...ps.map(p=>p.x)),maxX:Math.max(...ps.map(p=>p.x)),minY:Math.min(...ps.map(p=>p.y)),maxY:Math.max(...ps.map(p=>p.y))});
  const path=ps=>ps.length?'M'+ps.map(p=>num(p.x)+' '+num(p.y)).join('L')+'Z':'';
  let serial=0,dialog=null,returnFocus=null;
  function geometry(frame){
    const out={};
    for(const eye of ['R','L']){
      const points=frame.contours?.[eye];
      if(!Array.isArray(points)||points.length<3||!points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))return null;
      const box=bounds(points),a=box.maxX-box.minX,b=box.maxY-box.minY;
      const centre=(eye==='R'?-1:1)*(Number(frame.dbl)/2+a/2);
      if(!Number.isFinite(centre)||a<=0||b<=0)return null;
      // Frontal view: wearer's right is screen left. Each eye keeps its own shape.
      const map=p=>({x:centre-(p.x-(box.minX+box.maxX)/2),y:-(p.y-(box.minY+box.maxY)/2)});
      const ps=points.map(map),curve=frame.contourCurves?.[eye];
      out[eye]={a,b,centre,points:ps,map,d:curve?LAB.curves.path(curve,map):path(ps)};
    }
    return out;
  }
  function anchor(eye,nasal){
    const y=-eye.b*.19,intersections=[];
    eye.points.forEach((p,i)=>{const q=eye.points[(i+1)%eye.points.length];if((p.y<=y&&q.y>y)||(q.y<=y&&p.y>y))intersections.push(p.x+(q.x-p.x)*(y-p.y)/(q.y-p.y));});
    const inward=eye.centre<0;
    return {x:(nasal===inward?Math.max:Math.min)(...intersections),y};
  }
  // These outlines describe decorative frame stock, never a new lens aperture.
  // Radial expansion is bounded and masked against the original analytic curve.
  function stock(eye,rim,sculpted){
    return path(eye.points.map(p=>{
      const x=(p.x-eye.centre)/(eye.a/2),y=p.y/(eye.b/2),upper=Math.max(0,-y);
      const temporal=Math.max(0,x*Math.sign(eye.centre));
      const width=rim*(sculpted?1+.55*upper+.35*temporal*upper:1);
      return {x:p.x+x*width,y:p.y+y*width};
    }));
  }
  function fittings(g,type,skin,id){
    const r=anchor(g.R,true),l=anchor(g.L,true),cx=(r.x+l.x)/2,y=Math.min(r.y,l.y),style=skin?.bridge||'arch';
    const metal=`url(#${id}-metal)`,body=`url(#${id}-rim)`;
    let pads='',temples='',bridge='';
    // Draw the short, receding temple starts behind the front and hinge barrels.
    for(const e of ['R','L']){
      const eye=g[e],p=anchor(eye,false),n=anchor(eye,true),side=Math.sign(eye.centre),thick=type==='CEL';
      temples+=`<g data-frame-fitting="temple" transform="translate(${num(p.x)} ${num(p.y)}) scale(${side} 1)"><path d="M5 1Q9 .8 12 5L11 6Q8 2.6 5 3Z" fill="var(--frame-deep)"/><path d="M5 1Q9 .8 12 5" fill="none" stroke="var(--frame-body)" stroke-width=".55"/><path d="${thick?'M-2 -2.3Q2 -2.6 6 -1.8L7 1.6Q2 1 -2 2Z':'M-.7 -.65L6 -.65Q7 0 6 1L-.7 1Z'}" fill="${thick?body:metal}"/><rect x="5.3" y="${thick?-1.6:-1}" width="1.5" height="${thick?3:2.3}" rx=".35" fill="${metal}"/><path d="M6 -1v2" stroke="var(--frame-deep)" stroke-width=".3"/>${thick?'<path d="M1.2 -.2l1.3 -.65 1.3 .65-1.3 .65Z" fill="var(--frame-highlight)"/>':''}</g>`;
      if(type==='CEL'){
        // Integral nose bearing: stays outside the lens cut-out via the shared mask.
        pads+=`<path data-frame-fitting="nose" d="M${num(n.x)} ${num(n.y+2)}q${-side*3} 4 ${-side*2.5} 9" fill="none" stroke="${body}" stroke-width="2.6" stroke-linecap="round" mask="url(#${id}-outside)"/>`;
      }else{
        const x=n.x-side*3.2,py=n.y+7;
        pads+=`<g data-frame-fitting="nose"><path d="M${num(n.x)} ${num(n.y)}Q${num(x-side*1.8)} ${num(n.y+1)} ${num(x)} ${num(py)}" fill="none" stroke="${metal}" stroke-width=".6"/><g transform="translate(${num(x)} ${num(py)}) rotate(${side*17})"><ellipse rx="1.55" ry="3.25" fill="var(--frame-glass)" fill-opacity=".2" stroke="${metal}" stroke-width=".35"/><ellipse cx="-.35" cy="-.6" rx=".8" ry="2" fill="var(--frame-highlight)" opacity=".22"/></g></g>`;
      }
    }
    if(type==='CEL'){
      const top=y-(style==='keyhole'?6:4),under=y-(style==='keyhole'?2.3:.8);
      bridge=`<path data-frame-fitting="bridge" d="M${num(r.x-1)} ${num(r.y-2)}C${num(r.x+3)} ${num(r.y-2)} ${num(cx-4)} ${num(top)} ${num(cx)} ${num(top)}S${num(l.x-3)} ${num(l.y-2)} ${num(l.x+1)} ${num(l.y-2)}L${num(l.x+1)} ${num(l.y+2)}C${num(l.x-4)} ${num(l.y+2)} ${num(cx+3.3)} ${num(under)} ${num(cx)} ${num(under)}S${num(r.x+4)} ${num(r.y+2)} ${num(r.x-1)} ${num(r.y+2)}Z" fill="${body}"/>`;
      bridge+=`<path d="M${num(r.x)} ${num(r.y-1.5)}C${num(r.x+3)} ${num(r.y-1.5)} ${num(cx-4)} ${num(top+.5)} ${num(cx)} ${num(top+.5)}S${num(l.x-3)} ${num(l.y-1.5)} ${num(l.x)} ${num(l.y-1.5)}" fill="none" stroke="var(--frame-highlight)" stroke-opacity=".6" stroke-width=".45"/>`;
    }else{
      const rise=style==='bar'?1.8:5;
      bridge=`<path data-frame-fitting="bridge" d="M${num(r.x)} ${num(r.y)}C${num(r.x+3)} ${num(r.y)} ${num(cx-4)} ${num(y-rise)} ${num(cx)} ${num(y-rise)}S${num(l.x-3)} ${num(l.y)} ${num(l.x)} ${num(l.y)}" fill="none" stroke="${metal}" stroke-width="${type==='NYL'?1.2:.95}" stroke-linecap="round"/>`;
      if(style==='double')bridge+=`<path d="M${num(r.x-2)} ${num(r.y-5)}Q${num(cx)} ${num(y-7)} ${num(l.x+2)} ${num(l.y-5)}" fill="none" stroke="${metal}" stroke-width=".75"/>`;
    }
    return {behind:temples+pads,front:bridge};
  }
  function finishDefs(id,left,w,h){
    return `<linearGradient id="${id}-rim" x1="0" y1="0" x2=".15" y2="1"><stop stop-color="var(--frame-highlight)"/><stop offset=".15" stop-color="var(--frame-body)"/><stop offset=".7" stop-color="var(--frame-deep)"/><stop offset="1" stop-color="var(--frame-body)"/></linearGradient>
      <linearGradient id="${id}-metal" x1="0" y1="0" x2=".25" y2="1"><stop stop-color="var(--frame-highlight)"/><stop offset=".22" stop-color="var(--frame-body)"/><stop offset=".45" stop-color="var(--frame-highlight)"/><stop offset=".62" stop-color="var(--frame-deep)"/><stop offset="1" stop-color="var(--frame-body)"/></linearGradient>
      <linearGradient id="${id}-glass" x2=".4" y2="1"><stop stop-color="var(--frame-glass)" stop-opacity=".1"/><stop offset=".45" stop-color="var(--frame-glass)" stop-opacity=".015"/><stop offset="1" stop-color="var(--frame-glass)" stop-opacity=".055"/></linearGradient>
      <radialGradient id="${id}-resin"><stop stop-color="#30241d"/><stop offset=".65" stop-color="#463025"/><stop offset="1" stop-color="#80532f"/></radialGradient>
      <pattern id="${id}-tortoise" width="27" height="23" patternUnits="userSpaceOnUse" patternTransform="rotate(14)"><rect width="27" height="23" fill="#a27445"/><path d="M-2 3Q5 -1 8 5T5 14Q-1 15-2 8ZM16 13Q21 6 28 10L30 20Q23 25 17 21ZM12 -2Q19 -1 20 3T14 8L10 5Z" fill="url(#${id}-resin)"/><path d="M8 14Q12 8 16 11L15 16 11 19Z" fill="#d4a96c" opacity=".35"/></pattern>
      <clipPath id="${id}-brow"><rect x="${left}" y="${-h/2}" width="${w}" height="${h/2-1}"/></clipPath>`;
  }
  function svg(frame,{commonScale=false,oblique=false}={}){
    const g=geometry(frame);if(!g)return '';
    const skin=skins[frame.id],tone=skin?.tone||'slate',type=frame.type||'MTL',rim=skin?.rim||({CEL:2,NYL:1.2,PNT:.25}[type]||.85);
    const id='frame-art-'+(++serial),bb=bounds([...g.R.points,...g.L.points]),w=commonScale?176:Math.max(100,bb.maxX-bb.minX+32),h=commonScale?76:Math.max(62,bb.maxY-bb.minY+24),left=commonScale?-w/2:(bb.minX+bb.maxX-w)/2;
    // A fixed orthographic oblique view uses the declared 3D trace, without Z exaggeration.
    if(oblique){
      const lines=[],projected=[];
      for(const eye of ['R','L']){
        const source=frame.curve3D?.[eye]?.points;
        if(!source?.length||!source.every(p=>Number.isFinite(p.z)))return '';
        const yaw=Math.PI/3,pitch=Math.PI/12;
        const points=source.map(p=>{const q=g[eye].map(p);return {x:q.x*Math.cos(yaw)+p.z*Math.sin(yaw),y:q.y*Math.cos(pitch)+(q.x*Math.sin(yaw)-p.z*Math.cos(yaw))*Math.sin(pitch)};});
        projected.push(...points);
        lines.push(`<path d="${path(points)}" fill="none" stroke="currentColor" stroke-width=".8"/>`);
      }
      const pb=bounds(projected),pw=Math.max(80,pb.maxX-pb.minX+20),ph=Math.max(50,pb.maxY-pb.minY+20);
      return `<svg class="frame-art frame-art--${tone}" viewBox="${(pb.minX+pb.maxX-pw)/2} ${(pb.minY+pb.maxY-ph)/2} ${pw} ${ph}" aria-hidden="true" focusable="false">${lines.join('')}</svg>`;
    }
    const holes=['R','L'].map(e=>`<path d="${g[e].d}" fill="black"/>`).join('');
    const defs=`<defs>${finishDefs(id,left,w,h)}<mask id="${id}-outside" maskUnits="userSpaceOnUse" x="${left}" y="${-h/2}" width="${w}" height="${h}"><rect x="${left}" y="${-h/2}" width="${w}" height="${h}" fill="white"/>${holes}</mask></defs>`;
    const hardware=fittings(g,type,skin,id);
    const outside=content=>type==='PNT'?content:`<g mask="url(#${id}-outside)">${content}</g>`;
    let drawing=outside(hardware.behind);
    for(const eye of ['R','L']){
      const d=g[eye].d;
      drawing+=`<path data-frame-aperture="${eye}" d="${d}" fill="url(#${id}-glass)" stroke="var(--frame-body)" stroke-opacity="${type==='PNT'?.6:1}" stroke-width="${type==='PNT'?.28:.35}"/>`;
      if(type!=='PNT'){
        const thick=type==='CEL',outline=stock(g[eye],rim,thick||type==='NYL');
        drawing+=`<g data-frame-stock="${eye}" mask="url(#${id}-outside)"${type==='NYL'?` clip-path="url(#${id}-brow)"`:''}><path d="${outline}" fill="var(--frame-deep)" transform="translate(.35 .65)"/><path d="${outline}" fill="url(#${id}-${thick?'rim':'metal'})"/>${tone==='havana'?`<path d="${outline}" fill="url(#${id}-tortoise)" opacity=".72"/>`:''}<path d="${outline}" fill="none" stroke="var(--frame-highlight)" stroke-opacity="${thick?.45:.7}" stroke-width="${thick?.35:.2}"/><path d="${d}" fill="none" stroke="var(--frame-deep)" stroke-width="${thick?1:.35}"/><path d="${d}" fill="none" stroke="var(--frame-highlight)" stroke-opacity=".45" stroke-width=".3" transform="translate(0 .45)"/></g>`;
        if(type==='NYL')drawing+=`<path data-frame-nylon d="${d}" fill="none" stroke="var(--frame-highlight)" stroke-opacity=".65" stroke-width=".2"/>`;
      }
      if(type==='PNT'){
        const n=anchor(g[eye],true),o=anchor(g[eye],false);
        for(const [p,dir] of [[n,eye==='R'?-1:1],[o,eye==='R'?1:-1]])drawing+=`<g data-frame-fitting="mount" transform="translate(${num(p.x)} ${num(p.y)}) scale(${dir} 1)"><rect x="-.5" y="-1" width="3.7" height="1.8" rx=".7" fill="url(#${id}-metal)"/><circle cx="2.3" cy="-.1" r=".55" fill="var(--frame-deep)"/><path d="M2 -.35l.6 .5" stroke="var(--frame-highlight)" stroke-width=".2"/></g>`;
      }
    }
    return `<svg class="frame-art frame-art--${tone}" viewBox="${left} ${-h/2} ${w} ${h}" aria-hidden="true" focusable="false">${defs}${drawing}${outside(hardware.front)}</svg>`;
  }
  function dimensions(frame){
    const g=geometry(frame);if(!g)return '';
    return `<dl class="frame-dimensions"><div><dt>右眼 · 宽 × 高</dt><dd>${g.R.a.toFixed(1)} × ${g.R.b.toFixed(1)} <span>毫米</span></dd></div><div><dt>左眼 · 宽 × 高</dt><dd>${g.L.a.toFixed(1)} × ${g.L.b.toFixed(1)} <span>毫米</span></dd></div><div><dt>方框法鼻梁距</dt><dd>${Number(frame.dbl).toFixed(1)} <span>毫米</span></dd></div></dl>`;
  }
  function open(frame){
    if(!dialog){
      dialog=document.createElement('dialog');dialog.className='frame-dialog';dialog.id='frame-dialog';dialog.setAttribute('aria-labelledby','frame-dialog-title');document.body.appendChild(dialog);
      dialog.addEventListener('click',e=>{if(e.target.closest('[data-frame-close]'))dialog.close();});
      dialog.addEventListener('contextmenu',e=>{if(e.target.closest('input,textarea,select'))return;e.preventDefault();dialog.close();});
      dialog.addEventListener('close',()=>{if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});});
    }
    returnFocus=document.activeElement;
    dialog.innerHTML=`<header class="dialog-heading"><h2 id="frame-dialog-title">${esc(frame.name||'自定义镜框')}</h2><button type="button" class="dialog-close afterimage-close" data-frame-close aria-label="关闭镜框预览">×</button></header><figure class="frame-portrait">${svg(frame)}<figcaption>正面 · 从镜框前方观察</figcaption></figure>${dimensions(frame)}${frame.curve3D?`<figure class="frame-oblique">${svg(frame,{oblique:true})}<figcaption>框弯斜侧视图 · 使用声明的三维轮廓，深度未放大</figcaption></figure>`:''}<p class="micro">镜片边界取自当前工单；框圈、鼻托和连接件为外观示意，不用于装配计算。</p>`;
    dialog.showModal();
  }
  function mount(root,initial,{choose=null}={}){
    if(!root)return {update(){}};
    let current=initial;
    root.classList.add('frame-widget');
    root.innerHTML=`<div class="frame-selected"></div>${choose?`<details class="frame-catalogue"><summary>浏览镜框样本</summary><p class="micro">样本按统一比例显示；选择只修改当前草稿。</p><div class="frame-cards">${LAB.data.frames.map(f=>`<button type="button" class="frame-card" data-frame-choice="${esc(f.id)}" aria-pressed="false">${svg(f,{commonScale:true})}<span>${esc(f.name)}</span></button>`).join('')}</div></details>`:''}`;
    const selected=root.querySelector('.frame-selected');
    const update=frame=>{
      current=frame;
      selected.innerHTML=`<button type="button" class="frame-preview" data-frame-open>${svg(frame)}<span>查看完整镜框</span></button>${dimensions(frame)}`;
      root.querySelectorAll('[data-frame-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.frameChoice===frame.id)));
    };
    root.addEventListener('click',e=>{
      const pick=e.target.closest('[data-frame-choice]');
      if(pick){choose?.(pick.dataset.frameChoice);return;}
      if(e.target.closest('[data-frame-open]'))open(current);
    });
    update(initial);return {update};
  }
  LAB.frameView=Object.freeze({geometry,svg,dimensions,mount,open});
})(globalThis);
