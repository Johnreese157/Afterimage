/* Read-only device projection. State/model accessors belong to the single app
 * controller; this module owns no controller, timers, DOM or saved state. */
(function (global) {
  'use strict';
  const LAB=global.LAB;
  const n=(v,p=2)=>Number.isFinite(v)?v.toFixed(p):'—';
  function sectionPerimeter(model) {
    const points=model.sections.map(s=>s.outlinePoint||s.point),distance=[0];
    points.forEach((p,i)=>{const q=points[(i+1)%points.length];distance.push(distance[i]+Math.hypot(q.x-p.x,q.y-p.y));});
    const total=distance[distance.length-1]||1;
    return {points,positions:distance.map(d=>d/total),total};
  }
  // Display-only monotone Hermite interpolation: each segment remains within
  // its endpoint range. Known EX boundary crossings stay linear, never rounded.
  function sectionChartPath(points,breaks=[]) {
    const slopes=points.slice(1).map((p,i)=>Math.abs(p.x-points[i].x)>1e-10?(p.y-points[i].y)/(p.x-points[i].x):0);
    const tangents=points.map((p,i)=>{
      if(i===0)return slopes[0]||0;
      if(i===points.length-1)return slopes[i-1]||0;
      const a=slopes[i-1],b=slopes[i];
      const before=Math.abs(p.x-points[i-1].x),after=Math.abs(points[i+1].x-p.x),w1=2*after+before,w2=after+2*before;
      return breaks[i-1]||breaks[i]||a*b<=0?0:(w1+w2)/(w1/a+w2/b);
    });
    let d='M '+n(points[0].x,4)+' '+n(points[0].y,4);
    for(let i=0;i<points.length-1;i++){
      const a=points[i],b=points[i+1],h=(b.x-a.x)/3;
      if(breaks[i]||Math.abs(b.x-a.x)<1e-10){d+=' L '+n(b.x,4)+' '+n(b.y,4);continue;}
      const lo=Math.min(a.y,b.y),hi=Math.max(a.y,b.y),bound=v=>Math.max(lo,Math.min(hi,v));
      d+=' C '+n(a.x+h,4)+' '+n(bound(a.y+h*tangents[i]),4)+' '+n(b.x-h,4)+' '+n(bound(b.y-h*tangents[i+1]),4)+' '+n(b.x,4)+' '+n(b.y,4);
    }
    return d;
  }
  // One metric viewport per immutable model. Rotation never changes its ruler.
  const detailViews=new WeakMap();
  function detailView(model){
    if(!model?.sections?.length)return null;
    if(detailViews.has(model))return detailViews.get(model);
    let low=Infinity,high=-Infinity,depth=.8;
    for(const s of model.sections){
      for(const z of [s.front,s.back,model.kind==='flat'?NaN:s.apex])if(Number.isFinite(z)){low=Math.min(low,z);high=Math.max(high,z);}
      for(const p of [...(s.profilePieces||[s.profile||[]]).flat(),...(s.requestedProfile||[])]){
        if(Number.isFinite(p.z)){low=Math.min(low,p.z);high=Math.max(high,p.z);}
        if(Number.isFinite(p.x))depth=Math.max(depth,p.x);
      }
    }
    if(!Number.isFinite(low)||!Number.isFinite(high))return null;
    const view=Object.freeze({low,high,depth,center:(low+high)/2,scale:Math.min(276/Math.max(high-low,.2),126/depth)});
    detailViews.set(model,view);return view;
  }
  // Continuous *display* interpolation, with an analytical surface-error gate.
  // Historical voids, EX steps and changing polygon topology remain sampled.
  function sectionAt(model,edge,t){
    const a=model.sections[edge],b=model.sections[(edge+1)%model.sections.length];
    t=Math.max(0,Math.min(1,t));
    if(t===0)return a;if(t===1)return b;
    const fallback=t<.5?a:b;
    if(model.residual?.historyCount||a.profilePieces||b.profilePieces||a.profile?.length!==b.profile?.length||!a.profile?.length)return fallback;
    if(model.surface?.segment&&((a.point.y<=model.surface.segment.boundaryY)!==(b.point.y<=model.surface.segment.boundaryY)))return fallback;
    const mix=(x,y)=>x+(y-x)*t,point={x:mix(a.point.x,b.point.x),y:mix(a.point.y,b.point.y)};
    const exact=LAB.machining.surfaceAt(model.surface,point);
    if(!exact||Math.max(Math.abs(exact.front-mix(a.front,b.front)),Math.abs(exact.back-mix(a.back,b.back)))>.01)return fallback;
    // Corners appearing/disappearing indicate clipping topology, not smooth motion.
    if(a.profile.some((p,i)=>Math.abs(p.x-b.profile[i].x)>.1))return fallback;
    const s={...a,point,outlinePoint:{x:mix(a.outlinePoint.x,b.outlinePoint.x),y:mix(a.outlinePoint.y,b.outlinePoint.y)}};
    for(const k of ['front','back','thickness','apex','frontMargin','rearMargin','radius'])s[k]=mix(a[k],b[k]);
    for(const key of ['profile','baseProfile'])if(a[key]?.length===b[key]?.length)s[key]=a[key].map((p,i)=>({x:mix(p.x,b[key][i].x),z:mix(p.z,b[key][i].z)}));
    if(a.groove&&b.groove){s.groove={...a.groove};for(const k of ['depth','width','frontWall','rearWall'])s.groove[k]=mix(a.groove[k],b.groove[k]);}
    return s;
  }
  function create({readState,readModel,readFixture,engine:E}) {
    if(typeof readState!=='function'||typeof readModel!=='function'||typeof readFixture!=='function'||!E)throw new TypeError('LCD view requires live read accessors and the active engine');
  function sectionIndex(model) {
    const state=readState();
    if (!model?.sections?.length) return 0;
    const index = Number(state.simulation?.index);
    return Number.isFinite(index) ? Math.max(0, Math.min(model.sections.length - 1, index)) : model.thinIndex || 0;
  }
  function simulationOutline(g, model) {
    const state=readState();
    if (!g.valid) return miniOutline(g);
    const drawingPoints=g.outputPoints||g.points,view=LAB.lcd.viewport(drawingPoints,[],155),map=view.map;
    const path=g.outputCurve?LAB.curves.path(g.outputCurve,map):'M '+drawingPoints.map(p=>{
      const q=map(p);
      return q.x+' '+q.y;
    }).join(' L ')+' Z';
    if(state.workflow?.step==='SIZE_WARNING'){
      const missing=drawingPoints.map((p,i)=>{
        const q=drawingPoints[(i+1)%drawingPoints.length],outside=v=>Math.hypot(v.x-g.blankCenter.x,v.y-g.blankCenter.y)>g.blankDiameter/2;
        if(!outside(p)&&!outside(q))return '';
        const a=map(p),b=map(q);
        return 'M '+a.x+' '+a.y+' L '+b.x+' '+b.y;
      }).join(' ');
      return '<svg viewBox="0 0 200 155" role="img" aria-label="尺寸不足：加粗亮线为缺料轮廓"><path d="'+path+'" fill="none" stroke="currentColor" stroke-width="1"/><path data-lcd-mark="insufficient-outline" class="measurement-warning" d="'+missing+'" fill="none" stroke="currentColor" stroke-width="3"/></svg>';
    }
    const marker=(index,size)=>{
      const section=model?.sections?.[index],p=section?.outlinePoint||section?.point;
      if(!p)return '';
      const q=map(p);
      return '<rect x="'+(q.x-size/2)+'" y="'+(q.y-size/2)+'" width="'+size+'" height="'+size+'" fill="currentColor"/>';
    };
    const section=model?.sections?.[sectionIndex(model)], point=section?.outlinePoint||section?.point;
    const scan=LAB.lcd.scanPoint(drawingPoints,state.simulation?.angle,point),chosen=scan?map(scan):null;
    const base=E.simulationStops(state,model).find(stop=>stop.id==='BASE'),basePoint=base&&model?.sections?.[base.index];
    const tilt=basePoint?map(basePoint.outlinePoint||basePoint.point):null;
    const tiltMark=tilt?'<rect data-lcd-mark="tilt-base" x="'+(tilt.x-3)+'" y="'+(tilt.y-3)+'" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1"/>':'';
    return '<svg viewBox="0 0 200 155" role="img" aria-label="截面位置线以及最薄、最厚点"><path d="'+path+'" fill="none" stroke="currentColor" stroke-width="1.2"/>'+marker(model?.thinIndex,3)+marker(model?.thickIndex,6)+tiltMark+(chosen?'<path data-lcd-mark="section-line" d="M 100 77.5 L '+chosen.x+' '+chosen.y+'" stroke="currentColor" stroke-width=".8"/>':'')+'<path d="M 87 77.5H113M100 64.5V90.5" stroke="currentColor" stroke-width=".6"/><circle cx="100" cy="77.5" r="3" fill="none" stroke="currentColor" stroke-width=".6"/></svg>';
  }
  function simulationLCD(g) {
    const state=readState();
    const model=readModel(),section=model?.residual?.supported===false?null:model?.sections?.[sectionIndex(model)];
    return LAB.lcd.section({
      state,model,E,profile:LAB.lcd.sectionProfile(model,section),outline:simulationOutline(g,model)
    });
  }
  function miniOutline(g) {
    const state=readState();
    if (!(g.layoutValid??g.valid) || !Number.isFinite(g.inputReference.x) || !Number.isFinite(g.inputReference.y)) return '';
    // Model limitations are explained outside the device LCD.
    // Device view is opposite the teaching plan's wearer-right x coordinate.
    // Mirror the entire device drawing, including imported/FC outlines and guides.
    const activeFrame=E.activeCase(state).frame,layoutFrame=activeFrame.layoutReferenceFrame||activeFrame;
    const points=E.contour(layoutFrame,state.eye),curve=layoutFrame.contourCurves?.[state.eye]||null,bounds=E.bounds(points);
    const view=LAB.lcd.viewport(points,[g.inputReference,g.cupCenter].concat(g.oldLensPoints||[])),scale=view.scale;
    const map=view.map,p=map(g.inputReference),cup=map(g.cupCenter);
    const xy=q=>{
      const v=map(q);
      return n(v.x,3)+' '+n(v.y,3);
    };
    const linePath=ps=>'M '+ps.map(xy).join(' L ')+' Z';
    const path=curve?LAB.curves.path(curve,map):linePath(points);
    const verticalIntersections=x=>points.reduce((ys,a,i)=>{
      const b=points[(i+1)%points.length];
      if(Math.abs(a.x-b.x)<1e-9){
        if(Math.abs(x-a.x)<1e-7)ys.push(a.y,b.y);
      }
      else if(x>=Math.min(a.x,b.x)-1e-9&&x<=Math.max(a.x,b.x)+1e-9){
        const t=(x-a.x)/(b.x-a.x);
        if(t>=0&&t<=1)ys.push(a.y+t*(b.y-a.y));
      }
      return ys;
    },[]);
    const refIntersections=verticalIntersections(g.inputReference.x),topY=refIntersections.length?Math.max(...refIntersections):bounds.maxY;
    const top=map({
      x:g.inputReference.x,y:topY
    }),heightForm=state.settings.fpdForm==='EYEPOINT'?'PD':state.settings.heightForm;
    const lower=curve?LAB.curves.lowerBoundary(curve,g.inputReference.x):E.lowerBoundary(points,g.inputReference.x);
    const halfEye=state.loaded&&readFixture()?.requiresHalfEye;
    const reference=state.settings.layout==='BF'?'<path d="M '+(p.x-13)+' '+p.y+' h 26 q -1 12 -13 12 q -12 0 -13 -12 M '+p.x+' '+(p.y-3)+' v 6" fill="none" stroke="currentColor" stroke-width="1.2"/>':(halfEye?'<rect x="'+(p.x-9)+'" y="'+(p.y-3)+'" width="18" height="6" fill="none" stroke="currentColor" aria-label="半眼（浅框）夹具检查标记"/>':'<circle data-lcd-mark="reference" cx="'+p.x+'" cy="'+p.y+'" r="3.4" fill="none" stroke="currentColor"/>');
    const arrow=(x,y,down)=>'<path d="M '+(x-2.7)+' '+(y+(down?-4:4))+' L '+x+' '+y+' L '+(x+2.7)+' '+(y+(down?-4:4))+' Z" fill="currentColor"/>';
    const horizontalHits=[];
    points.forEach((a,i)=>{
      const b=points[(i+1)%points.length],y=g.inputReference.y;
      if(Math.abs(a.y-b.y)<1e-9){
        if(Math.abs(y-a.y)<1e-7)horizontalHits.push(a.x,b.x);
      }
      else if(y>=Math.min(a.y,b.y)&&y<=Math.max(a.y,b.y))horizontalHits.push(a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y));
    });
    const crossLeft=map({
      x:horizontalHits.length?Math.max(...horizontalHits):bounds.maxX,y:g.inputReference.y
    }),crossRight=map({
      x:horizontalHits.length?Math.min(...horizontalHits):bounds.minX,y:g.inputReference.y
    });
    const hline='<path data-lcd-mark="reference-horizontal" d="M '+crossLeft.x+' '+p.y+' H '+(p.x+(crossRight.x-p.x)*.72)+'" stroke="currentColor" stroke-width=".7"/>';
    let measurement='';
    if(heightForm==='PD'&&Number.isFinite(lower)){
      const bottom=map({
        x:g.inputReference.x,y:lower
      });
      measurement='<g data-height-guide="PD" data-start-y="'+g.inputReference.y+'" data-end-y="'+lower+'"><path d="M '+p.x+' '+p.y+' V '+bottom.y+'" stroke="currentColor" stroke-width=".8"/>'+arrow(p.x,bottom.y,true)+'</g>';
    }
    else if(heightForm==='BT'){
      const lowest=points.reduce((a,b)=>b.y<a.y?b:a,points[0]),bottom=map({
        x:lowest.x,y:bounds.minY
      });
      measurement='<g data-height-guide="BT" data-start-y="'+g.inputReference.y+'" data-end-y="'+bounds.minY+'"><path d="M '+Math.min(p.x,bottom.x)+' '+p.y+' H '+Math.max(p.x,bottom.x)+' M '+bottom.x+' '+p.y+' V '+bottom.y+'" fill="none" stroke="currentColor" stroke-width=".8"/>'+arrow(bottom.x,bottom.y,true)+'</g>';
    }
    else {
      measurement='<g data-height-guide="CENTER" data-start-y="0" data-end-y="'+g.inputReference.y+'"><path d="M '+p.x+' '+Math.min(46,p.y-10)+' V '+Math.max(94,p.y+10)+'" stroke="currentColor" stroke-width=".7"/></g>';
    }
    const oldPath=g.oldLensPoints?.length?linePath(g.oldLensPoints):null;
    const overlay=oldPath&&state.settings.fc&&state.settings.layout==='ACT'&&state.fcTrace?.[state.eye]?'<path d="'+oldPath+'" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>':'';
    // The top mark belongs to the expected CUP, not the optical reference (PAS: C=G).
    const cupYs=verticalIntersections(g.cupCenter.x),cupTop=map({
      x:g.cupCenter.x,y:cupYs.length?Math.max(...cupYs):bounds.maxY
    });
    const upY=cup.y+(cupTop.y-cup.y)*.64;
    const upMark='<g data-lcd-mark="up-direction" data-cup-x="'+g.cupCenter.x+'" data-cup-y="'+g.cupCenter.y+'"><path d="M '+cup.x+' '+(upY+5)+' V '+(cup.y-5)+'" stroke="currentColor" stroke-width=".7" stroke-dasharray="7 5"/><rect x="'+(cup.x-1.5)+'" y="'+(upY-2)+'" width="3" height="4" fill="currentColor"/></g>';
    const topReference='<path data-lcd-mark="reference-vertical" d="M '+top.x+' '+top.y+' V '+p.y+'" stroke="currentColor" stroke-width=".7"/>';
    return '<svg viewBox="0 0 200 145" role="img" aria-label="LCD 设备视向：屏幕右方为佩戴者左方；描形轮廓、几何中心与'+(state.settings.layout==='BF'?'双光子片顶线':g.referenceKind==='fitting'?'远用配镜定位点':'输入光学参考点')+'"><path data-lcd-mark="outline" d="'+path+'" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>'+overlay+'<path data-lcd-mark="frame-center" d="M 96 72.5 h 8 M 100 68.5 v 8" stroke="currentColor" stroke-width=".8"/>'+hline+topReference+measurement+upMark+reference+'</svg>';
  }
    function render(g) {
      const state=readState(),menu=LAB.lcd.menuFor(state,E);
      return menu || (['BEVEL','GROOVE'].includes(state.screen)?simulationLCD(g):LAB.lcd.layout({
        state,g,E,outline:state.loaded?miniOutline(g):''
      }));
    }
    return Object.freeze({render,sectionIndex,miniOutline,simulationOutline,simulationLCD});
  }
  LAB.lcdView=Object.freeze({create,sectionPerimeter,sectionChartPath,detailView,sectionAt});
})(typeof globalThis!=='undefined'?globalThis:this);
