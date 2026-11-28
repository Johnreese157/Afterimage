/* SI units; propagation +z, clinical axis viewed from object towards eye,
   counterclockwise from +x in the x/y pupil plane (screen y is inverted).
   Eye surfaces: exact conics/Snell. External optics dispatch by explicit model:
   legacy equivalent sheet, or shared finite front/back spectacle surfaces. */
(() => {
 'use strict';const O=globalThis.OpticsLab,EPS=1e-12,TAU=2*Math.PI;
 const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),norm=v=>Math.sqrt(dot(v,v)),unit=v=>{const n=norm(v);return v.map(x=>x/n);};
 const add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,t)=>a.map(x=>x*t);
 function axis(a){return ((a%Math.PI)+Math.PI)%Math.PI;}
 function power(s,c,a){a=axis(a);const co=Math.cos(a),si=Math.sin(a);return [s+c*si*si,-c*si*co,s+c*co*co];}
 function applyP(p,v){return [p[0]*v[0]+p[1]*v[1],p[1]*v[0]+p[2]*v[1]];}
 function ident(){return [[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]];}
 function mmul(a,b){return a.map(row=>b[0].map((_,j)=>row.reduce((s,v,k)=>s+v*b[k][j],0)));}
 function mv(a,v){return a.map(row=>dot(row,v));}
 function transfer(d,n=1){const a=ident();a[0][2]=a[1][3]=d/n;return a;}
 function refraction(p){const a=ident();a[2][0]=-p[0];a[2][1]=a[3][0]=-p[1];a[3][1]=-p[2];return a;}
 function eye(accommodationD=0,axialM=.024){
   if(!Number.isFinite(accommodationD)||accommodationD<0||accommodationD>10)throw Error('range:responseD');
   const A=accommodationD,l=Math.log1p(A),m=O.data.models,rs=[m.radiiM[0],m.radiiM[1],(.0102-.00175*l),(-.006+.0002294*l)],qs=[-.26,0,-3.1316-.34*l,-1-.125*l];
   const ds=[.00055,.00305-.00005*l,.004+.0001*l],ns=[1,m.indices[1],m.indices[2],1.42+.00009*(10*A+A*A),m.indices[4]];
   let z=0;const surfaces=rs.map((r,i)=>{const s={id:['corneaFront','corneaBack','lensFront','lensBack'][i],zM:z,rM:r,q:qs[i],n1:ns[i],n2:ns[i+1],apertureM:i<2?.0055:.005};if(i<3)z+=ds[i];return s;});
   return {surfaces,axialM,nRetina:ns[4],aperturePlaneM:0,accommodationD};
 }
 function eyeMatrix(e){if(e.modelId==='structural-v2')return O.eyeRefraction.matrix(e);let a=ident(),z=0;for(const s of e.surfaces){a=mmul(transfer(s.zM-z,s.n1),a);a=mmul(refraction([(s.n2-s.n1)/s.rM,0,(s.n2-s.n1)/s.rM]),a);z=s.zM;}return a;}
 function equivalent(e){const m=eyeMatrix(e);return {powerD:-m[2][0],backFocalM:-e.nRetina*m[0][0]/m[2][0],matrix:m};}
 // Stable intersection with x²+y²−2R(z−z0)+(1+Q)(z−z0)²=0.
 function intersect(p,v,s){
   const z=p[2]-s.zM,k=1+s.q,a=v[0]**2+v[1]**2+k*v[2]**2,b=2*(p[0]*v[0]+p[1]*v[1]+k*z*v[2]-s.rM*v[2]),c=p[0]**2+p[1]**2+k*z*z-2*s.rM*z;
   let roots=[];if(Math.abs(a)<EPS){if(Math.abs(b)<EPS)return {error:'parallel'};roots=[-c/b];}else{const disc=b*b-4*a*c;if(disc<-EPS)return {error:'miss'};const d=Math.sqrt(Math.max(0,disc)),q=-.5*(b+(b>=0?d:-d));roots=Math.abs(q)<EPS?[-b/(2*a)]:[q/a,c/q];}
   const hits=roots.filter(t=>t>1e-10).sort((a,b)=>a-b).map(t=>add(p,mul(v,t))).filter(h=>Math.hypot(h[0],h[1])<=s.apertureM+EPS&&Math.abs(h[2]-s.zM)<Math.abs(s.rM)*.95);
   if(!hits.length)return {error:'aperture-or-behind'};
   const h=hits[0],normal=unit([h[0],h[1],k*(h[2]-s.zM)-s.rM]);return {point:h,normal};
 }
 function snell(v,normal,n1,n2){let n=normal;if(dot(v,n)>0)n=mul(n,-1);const eta=n1/n2,cos=-dot(v,n),k=1-eta*eta*(1-cos*cos);if(k<0)return {error:'total-internal-reflection'};return {direction:unit(add(mul(v,eta),mul(n,eta*cos-Math.sqrt(Math.max(0,k)))))};}
 function sag(r,q,x,y){const rr=x*x+y*y,c=1/r,d=1-(1+q)*c*c*rr;if(d<0)return NaN;return c*rr/(1+Math.sqrt(d));}
 function capacity(age){return 7.083/(1+Math.exp(.2031*(age-36.2)-.6109));}
 function activePower(s,py=0){
   if(!s.corrected)return [0,0,0];
   let extra=0;if(s.design==='single')extra=s.addD;else if(s.design==='bifocal')extra=(py+s.gazeYM<-.003)?s.addD:0;
   // Progressive is a declared conceptual local-power distribution, not a manufacturer design.
   else extra=s.addD*Math.min(1,Math.max(0,(-py-s.gazeYM+.003)/.016));
   return power(s.sphereD+extra,s.cylinderD,s.axisRad);
 }
 function retinalPosition(s){
   if(O.eyeModel.active(s))return O.eyeModel.compile(s,0).axialM;
   if(s.authority==='geometry')return s.axialM;
   // Prescription-driven eye: find paraxial retina conjugate through the entered
   // spherical correcting sheet, with anterior eye fixed. This is not calibration.
   // Eye Rx is defined at a fixed 12 mm reference plane. Moving the external
   // correcting lens must not silently change the eye's axial geometry.
   const e=eye(0),m=mmul(eyeMatrix(e),mmul(transfer(.012),refraction(power(s.eyeSphereD,0,0)))),r=mv(m,[1,0,0,0]);
   const z=e.surfaces[3].zM-e.nRetina*r[0]/r[2];if(z<.021||z>.029||!Number.isFinite(z))throw Error('geometry:noSolution');return z;
 }
 // Inverse of retinalPosition's relaxed, spherical reference construction.
 // This is a model coordinate conversion, not a patient's measured refraction.
 function sphereFromAxial(axialM){
   const e=eye(0,axialM),m=mmul(transfer(axialM-e.surfaces[3].zM,e.nRetina),eyeMatrix(e));
   const sphere=m[0][0]/(.012*m[0][0]+m[0][2]);
   if(!Number.isFinite(sphere))throw Error('eye:conversionRange');return sphere;
 }
 function defineEye(s,authority){
   if(!['geometry','prescription'].includes(authority))throw Error('choice:authority');
   if(authority===s.authority)return {};
   const value=authority==='geometry'?retinalPosition(s):sphereFromAxial(s.axialM),key=authority==='geometry'?'axialM':'eyeSphereD';
   const [lo,hi]=O.domain.ranges[key];if(value<lo-1e-10||value>hi+1e-10)throw Error('eye:conversionRange');
   return {authority,[key]:Math.min(hi,Math.max(lo,value))};
 }
 function eyeDefinition(s){
   if(O.eyeModel.active(s)){const axialM=s.structAxialM;return {axialM,referenceM:O.eyeModel.defaults().structAxialM,deltaM:axialM-O.eyeModel.defaults().structAxialM,...O.eyeRefraction.read(s)};}
   const axialM=retinalPosition(s),referenceM=retinalPosition({...s,authority:'prescription',eyeSphereD:0});
   return {axialM,referenceM,deltaM:axialM-referenceM,sphereD:s.authority==='prescription'?s.eyeSphereD:sphereFromAxial(axialM)};
 }
 // UI prescriptions share one vertex plane. Legacy state keeps its corneal
 // cylinder: converting at the boundary preserves existing files and results.
 const atCornea=(f,d)=>f/(1-d*f),atVertex=(f,d)=>f/(1+d*f);
 const boundNoise=(value,key)=>{const [lo,hi]=O.domain.ranges[key];return value<lo&&value>lo-1e-10?lo:value>hi&&value<hi+1e-10?hi:value;};
 function eyePrescription(s,vertexM=.012){
   if(O.eyeModel.active(s)){const {sphereD,cylinderD,axisRad}=O.eyeRefraction.read(s,vertexM);return {sphereD,cylinderD,axisRad};}
   const sphere=eyeDefinition(s).sphereD,first=atCornea(sphere,.012),second=first+s.eyeCylinderD;
   return {sphereD:boundNoise(atVertex(first,vertexM),'sphereD'),cylinderD:boundNoise(atVertex(second,vertexM)-atVertex(first,vertexM),'cylinderD'),axisRad:s.eyeAxisRad};
 }
 function eyePrescriptionBounds(s){
   const rx=eyePrescription(s),first=atCornea(rx.sphereD,.012),lower=O.domain.ranges.eyeCylinderD[0];
   const cylinderD=[atVertex(first+lower,.012)-rx.sphereD,0];
   // Sphere editing preserves the displayed cylinder, so its available upper
   // bound depends on that cylinder in the same 12 mm reference plane.
   let [lo,hi]=O.domain.ranges.eyeSphereD;
   const valid=f=>atCornea(f+rx.cylinderD,.012)-atCornea(f,.012)>=lower;
   if(!valid(hi)){let a=lo,b=hi;for(let i=0;i<50;i++){const m=(a+b)/2;if(valid(m))a=m;else b=m;}hi=a;}
   return {sphereD:[lo,hi],cylinderD};
 }
 function eyePrescriptionPatch(s,patch){
   const rx={...eyePrescription(s),...patch},first=atCornea(rx.sphereD,.012),second=atCornea(rx.sphereD+rx.cylinderD,.012);
   if(!Number.isFinite(first)||!Number.isFinite(second)||rx.cylinderD>0)throw Error('eye:prescriptionRange');
   const out={eyeCylinderD:boundNoise(second-first,'eyeCylinderD')};
   if(Object.hasOwn(patch,'sphereD'))Object.assign(out,{authority:'prescription',eyeSphereD:rx.sphereD});
   if(Object.hasOwn(patch,'axisRad'))out.eyeAxisRad=rx.axisRad;
   O.domain.make({...s,...out});return out;
 }
 function correctionFromEye(s){
   const rx=eyePrescription(s,s.vertexM),patch={...rx,lensAuthority:'prescription',corrected:true};
   O.domain.make({...s,...patch});return patch;
 }
 function requiredAccommodation(s){if(O.eyeModel.active(s))return structuralResponse({...s,responseMode:'auto',capacityMode:'manual',capacityD:10}).demandD;const f=a=>trace(s,a,fixation(s).distanceM,65,fixation(s).infinity).rmsM;return minimise(f,0,10);}
 function fixation(s){return s.targetMode==='nearTarget'?{distanceM:s.nearDistanceM,infinity:false}:{distanceM:s.distanceM,infinity:s.infinity};}
 const quadratureCache=new Map();
 function gauss(n){
   if(quadratureCache.has(n))return quadratureCache.get(n);
   const nodes=[];for(let i=1;i<=n;i++){let z=Math.cos(Math.PI*(i-.25)/(n+.5)),derivative;
     for(let k=0;k<30;k++){let p=1,last=0;for(let j=1;j<=n;j++){const next=((2*j-1)*z*p-(j-1)*last)/j;last=p;p=next;}derivative=n*(z*p-last)/(z*z-1);const next=z-p/derivative;if(Math.abs(next-z)<1e-14){z=next;break;}z=next;}
     nodes.push({x:z,w:2/((1-z*z)*derivative*derivative)});
   }if(quadratureCache.size>=12)quadratureCache.delete(quadratureCache.keys().next().value);quadratureCache.set(n,nodes);return nodes;
 }
 function pupilSamples(s,count){
   const radius=s.pupilM/2,cut=-.003-s.gazeYM;
   if(!s.corrected||s.design!=='bifocal'||s.addD===0||cut<=-radius||cut>=radius)return Array.from({length:count},(_,i)=>{const r=i===0?0:radius*Math.sqrt((i-.5)/(count-1)),a=i*2.399963229728653;return {x:r*Math.cos(a),y:r*Math.sin(a),weight:1/count};});
   // Integrate each segment separately: no samples straddle the discontinuity.
   // Exact segment areas preserve energy even for a tiny near/distance zone.
   // 8 y x 4 x nodes per zone is the minimum; higher requests converge upward.
   const budget=Math.max(65,count),ny=Math.max(8,Math.floor(Math.sqrt(budget-1))),nx=Math.max(4,Math.floor((budget-1)/(2*ny))),gx=gauss(nx),gy=gauss(ny),nodes=[{x:0,y:0,weight:0}];
   const area=y=>y*Math.sqrt(Math.max(0,radius*radius-y*y))+radius*radius*Math.asin(Math.max(-1,Math.min(1,y/radius)));
   for(const [lo,hi] of [[-radius,cut],[cut,radius]]){const segment=[];let total=0;for(const yq of gy){const y=(lo+hi)/2+yq.x*(hi-lo)/2,half=Math.sqrt(Math.max(0,radius*radius-y*y));for(const xq of gx){const weight=yq.w*(hi-lo)/2*xq.w*half;total+=weight;segment.push({x:xq.x*half,y,weight});}}
     const fraction=(area(hi)-area(lo))/(Math.PI*radius*radius);for(const p of segment){p.weight*=fraction/total;nodes.push(p);}
   }return nodes;
 }
 function trace(s,A,distanceM=fixation(s).distanceM,samples=193,infinity=fixation(s).infinity){
   if(!infinity&&(!Number.isFinite(distanceM)||distanceM<.05||distanceM>1000))throw Error('range:objectDistance');
   const physical=s.traceModel==='surfaces',spectacle=physical&&s.corrected?O.spectacle.compile(s):null;
   const fieldX=physical?s.fieldXRad:0,fieldY=physical?s.fieldYRad:0;
   if(Math.abs(fieldX)>.55||Math.abs(fieldY)>.45)throw Error('surface:field');
   const structural=O.eyeModel.active(s),e=structural?O.eyeModel.compile(s,A):eye(A,retinalPosition(s)),points=[],rays=[],rejected={};let surfaceResidualM=0;
   const matrix=mmul(transfer(e.axialM-e.surfaces[3].zM,e.nRetina),eyeMatrix(e)),angularScaleM=Math.abs(matrix[0][2]);
   const angularDet=matrix[0][2]*matrix[1][3]-matrix[0][3]*matrix[1][2];if(structural&&Math.abs(angularDet)<1e-12)throw Error('structural:refraction');
   const own=power(0,-s.eyeCylinderD,s.eyeAxisRad); // astigmatic error has opposite sign to correcting Rx
   const vertex=s.corrected?s.vertexM:0,start=-vertex-1e-6;
   const aperture=pupilSamples(s,samples);
   for(let i=0;i<aperture.length;i++){
     const {x,y,weight}=aperture[i];
     // Sample the virtual entrance aperture at the corneal tangent plane;
     // back-project through the correction sheet, guaranteeing uniform pupil coverage.
     const incoming=infinity?0:1/(distanceM-vertex),p=physical?[0,0,0]:activePower(s,y);
     const aa=1+vertex*(incoming-p[0]),bb=-vertex*p[1],dd=1+vertex*(incoming-p[2]),det=aa*dd-bb*bb;
     if(Math.abs(det)<1e-8){rejected.singular=(rejected.singular||0)+1;continue;}
     const lx=(dd*x-bb*y)/det,ly=(aa*y-bb*x)/det,fx=applyP(p,[lx,ly]);
     let pos=[lx,ly,-vertex],v=unit([incoming*lx-fx[0],incoming*ly-fx[1],1]),path=[[lx,ly,start],pos.slice()];
     if(physical){
       if(spectacle){const launched=O.spectacle.launch(spectacle,x,y,fieldX,fieldY,distanceM,infinity);if(launched.error){if(launched.error==='cutout'){rejected.cutout=(rejected.cutout||0)+1;continue;}throw Error(launched.error);}pos=launched.pos;v=launched.direction;path=launched.path;surfaceResidualM=Math.max(surfaceResidualM,launched.residual);}
       else{pos=[x,y,0];v=unit([Math.tan(fieldX)+(infinity?0:x/distanceM),Math.tan(fieldY)+(infinity?0:y/distanceM),1]);path=[add(pos,mul(v,-.005)),pos.slice()];}
     }
     // Corneal error sheet is explicitly a low-order teaching perturbation.
     if(!structural&&s.eyeCylinderD!==0){const d=-pos[2]/v[2];pos=add(pos,mul(v,d));path.push(pos.slice());const f=applyP(own,pos);v=unit([v[0]/v[2]-f[0],v[1]/v[2]-f[1],1]);pos=add(pos,mul(v,-1e-7));}
     // Start behind the tangent plane even for a naked central ray, whose
     // first surface intersection would otherwise have t = 0.
     if(pos[2]===0)pos=add(pos,mul(v,-1e-7));
     let fail='';for(const surface of e.surfaces){const hit=structural?O.eyeModel.intersect(pos,v,surface):intersect(pos,v,surface);if(hit.error){fail=hit.error;break;}path.push(hit.point);const bent=snell(v,hit.normal,surface.n1,surface.n2);if(bent.error){fail=bent.error;break;}pos=hit.point;v=bent.direction;}
     if(fail){rejected[fail]=(rejected[fail]||0)+1;continue;}
     if(v[2]<=0){rejected.backward=(rejected.backward||0)+1;continue;}
     const hit=add(pos,mul(v,(e.axialM-pos[2])/v[2]));path.push(hit);
     // Inverse chief-ray mapping to a fixed object-angle scene. Finite object
     // distance is measured from the cornea, not the spectacle sheet. Apply the
     // full 2-D power matrix, including oblique cylinder and each local zone.
     const h=vertex*(infinity?1:1-vertex/distanceM);
     const angleX=structural?(matrix[1][3]*hit[0]-matrix[0][3]*hit[1])/angularDet:hit[0]/angularScaleM,angleY=structural?(-matrix[1][2]*hit[0]+matrix[0][2]*hit[1])/angularDet:hit[1]/angularScaleM;
     points.push({xM:hit[0],yM:hit[1],weight,...(physical?{sampleIndex:i}:{}),angularXRad:(structural?((1-h*p[0])*angleX-h*p[1]*angleY):((1-h*p[0])*hit[0]-h*p[1]*hit[1])/angularScaleM)-(physical?Math.tan(fieldX):0),angularYRad:(structural?((1-h*p[2])*angleY-h*p[1]*angleX):((1-h*p[2])*hit[1]-h*p[1]*hit[0])/angularScaleM)-(physical?Math.tan(fieldY):0),origin:pos,direction:v});if(i%Math.max(1,Math.floor((aperture.length-1)/24))===0&&rays.length<25)rays.push(path);
   }
   // The current PSF assumes an unvignetted uniform entrance pupil. Never pad
   // missing rays with zero offsets, which would invent a sharp central core.
   if(!physical&&points.length!==aperture.length)throw Error('optics:aperture');
   if(points.length<3)throw Error('surface:blocked');
   const throughput=points.reduce((n,p)=>n+p.weight,0);if(!(throughput>0))throw Error('surface:blocked');
   if(physical)for(const point of points)point.weight/=throughput;
   const mean=k=>points.reduce((n,p)=>n+p[k]*p.weight,0),cx=mean('xM'),cy=mean('yM'),ax=mean('angularXRad'),ay=mean('angularYRad');
   let xx=0,yy=0,xy=0,angularVariance=0;for(const p of points){p.xM-=cx;p.yM-=cy;p.angularXRad-=ax;p.angularYRad-=ay;xx+=p.xM**2*p.weight;yy+=p.yM**2*p.weight;xy+=p.xM*p.yM*p.weight;angularVariance+=(p.angularXRad**2+p.angularYRad**2)*p.weight;}
   // Least-squares geometrical best plane, including transverse coupling.
   let numerator=0,denominator=0;const dirs=points.map(p=>[p.direction[0]/p.direction[2],p.direction[1]/p.direction[2]]),mx=dirs.reduce((n,v,i)=>n+v[0]*points[i].weight,0),my=dirs.reduce((n,v,i)=>n+v[1]*points[i].weight,0);
   points.forEach((p,i)=>{const vx=dirs[i][0]-mx,vy=dirs[i][1]-my;numerator+=(p.xM*vx+p.yM*vy)*p.weight;denominator+=(vx*vx+vy*vy)*p.weight;});
   // Eigen-directions of the pupil slope covariance give two least-squares
   // focal-line planes; these are not asserted to be perfect line images.
   let vx2=0,vy2=0,vxy=0;dirs.forEach((v,i)=>{const w=points[i].weight;vx2+=(v[0]-mx)**2*w;vy2+=(v[1]-my)**2*w;vxy+=(v[0]-mx)*(v[1]-my)*w;});const angle=.5*Math.atan2(2*vxy,vx2-vy2);
   const focalLinesM=[angle,angle+Math.PI/2].map(a=>{const co=Math.cos(a),si=Math.sin(a);let top=0,bot=0;points.forEach((p,i)=>{const v=(dirs[i][0]-mx)*co+(dirs[i][1]-my)*si;top+=(p.xM*co+p.yM*si)*v*p.weight;bot+=v*v*p.weight;});return bot>1e-14?e.axialM-top/bot:null;});
   return {points,rays,eye:e,covarianceM2:[xx,xy,yy],rmsM:Math.sqrt(xx+yy),angularScaleM,angularRmsRad:Math.sqrt(angularVariance),bestPlaneM:e.axialM-(denominator?numerator/denominator:0),focalLinesM,focalAxisRad:angle,rejected,samples:points.length,pupilSamples:aperture.length,throughput,centroidM:[cx,cy],meanSlope:[mx,my],imageShiftRad:physical?[ax,ay]:[0,0],spectacle,surfaceResidualM};
 }
 // Display directions use retinal position covariance. Legacy focalLinesM
 // retains its slope-covariance definition for existing numeric consumers.
 const spotDirectionCache=new WeakMap();
 function spotDirections(r){
   if(spotDirectionCache.has(r))return spotDirectionCache.get(r);
   const [xx,xy,yy]=r.covarianceM2,variance=xx+yy,anisotropy=variance>0?Math.hypot(xx-yy,2*xy)/variance:0;
   const angleRad=.5*Math.atan2(2*xy,xx-yy),slope=r.meanSlope;
   const planesM=[angleRad,angleRad+Math.PI/2].map(a=>{const co=Math.cos(a),si=Math.sin(a);let top=0,bot=0;for(const p of r.points){const v=(p.direction[0]/p.direction[2]-slope[0])*co+(p.direction[1]/p.direction[2]-slope[1])*si;top+=(p.xM*co+p.yM*si)*v*p.weight;bot+=v*v*p.weight;}return bot>1e-14?r.eye.axialM-top/bot:null;});
   // Five per cent is a display stability threshold, not an astigmatism diagnosis.
   const result={angleRad,planesM,anisotropy,defined:variance>1e-20&&anisotropy>=.05&&planesM.every(Number.isFinite)};
   spotDirectionCache.set(r,result);return result;
 }
 function* goldenSearch(lo,hi){const g=(Math.sqrt(5)-1)/2;let c=hi-g*(hi-lo),d=lo+g*(hi-lo),fc=yield c,fd=yield d;for(let i=0;i<32;i++){if(fc<fd){hi=d;d=c;fd=fc;c=hi-g*(hi-lo);fc=yield c;}else{lo=c;c=d;fc=fd;d=lo+g*(hi-lo);fd=yield d;}}const candidates=[lo,hi,(lo+hi)/2,0].filter(a=>a>=0&&a<=hi);let best=candidates[0];for(const a of candidates)if((yield a)<(yield best))best=a;return best;}
 async function searchAsync(it,fn,current){let n=it.next(),start=performance.now();while(!n.done){if(!current())return null;n=it.next(fn(n.value));if(performance.now()-start>6){await O.light.yieldTask();start=performance.now();}}return current()?n.value:null;}
 function minimise(fn,lo,hi){const g=(Math.sqrt(5)-1)/2;let c=hi-g*(hi-lo),d=lo+g*(hi-lo),fc=fn(c),fd=fn(d);for(let i=0;i<32;i++){if(fc<fd){hi=d;d=c;fd=fc;c=hi-g*(hi-lo);fc=fn(c);}else{lo=c;c=d;fc=fd;d=lo+g*(hi-lo);fd=fn(d);}}const candidates=[lo,hi,(lo+hi)/2,0].filter(a=>a>=0&&a<=hi);return candidates.reduce((best,a)=>fn(a)<fn(best)?a:best,candidates[0]);}
 function surfaceSag(sf,x,y){return sf.kind==='biconic'?(O.eyeModel.sag(sf,x,y)?.z??NaN):sag(sf.rM,sf.q,x,y);}
 function* boundedSearch(hi){
   if(hi<=0)return 0;const count=Math.max(2,Math.ceil(hi/.5)),values=[];for(let i=0;i<=count;i++){const a=hi*i/count;values.push({a,v:yield a});}
   let best=values.reduce((a,b)=>b.v<a.v?b:a);
   // A minimum may sit just inside either bound even when the endpoint is
   // the lowest coarse sample. Refine those boundary intervals as well.
   for(let i=0;i<=count;i++)if((i===0||values[i].v<=values[i-1].v)&&(i===count||values[i].v<=values[i+1].v)){let lo=values[Math.max(0,i-1)].a,up=values[Math.min(count,i+1)].a;for(let j=0;j<22;j++){const a=lo+(up-lo)/3,b=up-(up-lo)/3;if((yield a)<=(yield b))up=b;else lo=a;}const a=(lo+up)/2,v=yield a;if(v<best.v-1e-12)best={a,v};}
   return best.a;
 }
 function boundedMinimum(fn,hi){const it=boundedSearch(hi);let n=it.next();while(!n.done)n=it.next(fn(n.value));return n.value;}
 async function boundedMinimumAsync(fn,hi,current){return searchAsync(boundedSearch(hi),fn,current);}
 function responseObjective(s){const samples=new Map(),f=fixation(s);return a=>{if(!samples.has(a))samples.set(a,trace(s,a,f.distanceM,65,f.infinity).rmsM);return samples.get(a);};}
 const responseCache=new Map();
 function structuralResponse(s){
   const cap=s.capacityMode==='age'?capacity(s.age):s.capacityD,geometry=O.eyeModel.limit(s),upper=Math.min(cap,geometry);
   if(s.responseMode==='relaxed')return {responseD:0,capacityD:cap,effectiveCapacityD:upper,demandD:null,limited:false};
   if(s.responseMode==='manual'){if(s.responseD>upper+1e-8)throw Error('structural:response');return {responseD:s.responseD,capacityD:cap,effectiveCapacityD:upper,demandD:null,limited:false};}
   const key=O.domain.opticalKey(s);if(responseCache.has(key))return responseCache.get(key);
   const f=responseObjective(s),demand=boundedMinimum(f,geometry),actual=upper===geometry?demand:boundedMinimum(f,upper);
   const r={responseD:actual,capacityD:cap,effectiveCapacityD:upper,demandD:demand,limited:demand>upper+.02};responseCache.set(key,r);if(responseCache.size>32)responseCache.delete(responseCache.keys().next().value);return r;
 }
 async function responseAsync(s,current=()=>true){
   if(s.responseMode!=='auto')return response(s);
   const key=O.domain.opticalKey(s);if(responseCache.has(key))return responseCache.get(key);
   if(!O.eyeModel.active(s)){
     const cap=s.capacityMode==='age'?capacity(s.age):s.capacityD,f=responseObjective(s);
     const demand=await searchAsync(goldenSearch(0,10),f,current);if(demand===null||!current())return null;
     const actual=await searchAsync(goldenSearch(0,Math.min(10,cap)),f,current);if(actual===null||!current())return null;
     const r={responseD:actual,capacityD:cap,demandD:demand,limited:demand>cap+.02};responseCache.set(key,r);if(responseCache.size>32)responseCache.delete(responseCache.keys().next().value);return r;
   }
   const cap=s.capacityMode==='age'?capacity(s.age):s.capacityD,geometry=O.eyeModel.limit(s),upper=Math.min(cap,geometry),f=responseObjective(s);
   const demand=await boundedMinimumAsync(f,geometry,current);if(demand===null||!current())return null;
   const actual=upper===geometry?demand:await boundedMinimumAsync(f,upper,current);if(actual===null||!current())return null;
   const r={responseD:actual,capacityD:cap,effectiveCapacityD:upper,demandD:demand,limited:demand>upper+.02};responseCache.set(key,r);if(responseCache.size>32)responseCache.delete(responseCache.keys().next().value);return r;
 }
 async function requiredAccommodationAsync(s,current=()=>true){if(!O.eyeModel.active(s))return searchAsync(goldenSearch(0,10),responseObjective(s),current);const r=await responseAsync({...s,responseMode:'auto',capacityMode:'manual',capacityD:10},current);return r?.demandD??null;}
 function normaliseResponse(s,patch={}){
   if(!O.eyeModel.active(s))return s;O.eyeModel.compile(s,0);
   const cap=Math.min(s.capacityMode==='age'?capacity(s.age):s.capacityD,O.eyeModel.limit(s));
   if(s.responseMode==='manual'&&s.responseD>cap+1e-8){if(Object.hasOwn(patch,'responseD'))throw Error('structural:response');return {...s,responseD:cap};}return s;
 }
 function response(s){if(O.eyeModel.active(s))return structuralResponse(s);const cap=s.capacityMode==='age'?capacity(s.age):s.capacityD;if(s.responseMode==='relaxed')return {responseD:0,capacityD:cap,demandD:null,limited:false};if(s.responseMode==='manual')return {responseD:s.responseD,capacityD:cap,demandD:null,limited:s.responseD>cap};const key=O.domain.opticalKey(s);if(responseCache.has(key))return responseCache.get(key);const f=responseObjective(s),demand=minimise(f,0,10),actual=minimise(f,0,Math.min(10,cap)),r={responseD:actual,capacityD:cap,demandD:demand,limited:demand>cap+.02};responseCache.set(key,r);if(responseCache.size>32)responseCache.delete(responseCache.keys().next().value);return r;}
 function kernel(t){return t.points.map(p=>[p.angularXRad,p.angularYRad,p.weight]);}
 function solve(s,samples=193){
   O.domain.validate(s);const f=fixation(s),r=response(s),t=trace(s,r.responseD,f.distanceM,samples,f.infinity);
   const metadata={kind:'approximation',validation:'analytic/reference',modelId:O.data.models.id,modelVersion:O.data.models.version,solverVersion:'1.2',samples:t.samples,domain:'2–5 mm entrance pupil; axial monochromatic model; 0–10 D accommodation parameter',sources:['NAV1985','NAV-CHECK'],limitations:['Geometric optics; no diffraction or retinal/neural processing.','Exact eye surfaces with paraxial correcting sheet.','Scene kernels are axial and normalised to fixed object-angle framing; no off-axis field or whole-image magnification prediction.']};
   if(s.traceModel==='surfaces')Object.assign(metadata,{solverVersion:'surfaces-1',domain:'Monochromatic finite single-vision lens; field <= 0.55 rad horizontally / 0.45 vertically; uniform virtual entrance pupil; tangent retinal receiver.',limitations:['Spherical/conic front and biconic back; no progressive or bifocal surface design.','Eye astigmatism remains a declared equivalent corneal perturbation.','Scene uses a sampled local field/depth PSF and first-order centroid displacement, not a physiological view or clinical prediction.','No diffraction, spectral aberration, neural processing or retinal disease.']});
   if(O.eyeModel.active(s))Object.assign(metadata,{modelId:'structural-v2',modelVersion:'1.0',solverVersion:'structural-1',domain:O.data['structural-eye'].definition,limitations:['Centred biconic surfaces; a homogeneous lens index and a tangent retinal receiver.','Accommodation increments on a custom base are an educational extension.','No diffraction, spectral or neural model; not a clinical prescription.']});
   const ageExtrapolated=s.capacityMode==='age'&&s.age>70;
   const capacityMetadata={kind:s.capacityMode==='age'?'statistical':'input',validation:s.capacityMode==='age'?(ageExtrapolated?'extrapolated':'published-fit'):'user-specified',sources:s.capacityMode==='age'?['AND2008']:[],domain:s.capacityMode==='age'?'Published population fit: ages 3–70; interface ages 20–75.':'Explicit teaching capacity override: 0–10 D.',limitations:['Population amplitude used as a schematic-eye parameter limit, not an individual prediction.']};
   return {...r,...t,input:O.domain.clone(s),key:O.domain.key(s),ageExtrapolated,metadata,outputMetadata:{retina:metadata,geometry:metadata,accommodationResponse:{...metadata,kind:s.responseMode==='auto'?'approximation':'input',method:s.responseMode},accommodationCapacity:capacityMetadata}};
 }
 function correctionPair(s,mode='fixed'){if(!['fixed','independentAuto'].includes(mode))throw Error('comparison:mode');const a={...s,corrected:false},b={...s,corrected:true};if(mode==='independentAuto'){a.responseMode=b.responseMode='auto';}else{const value=response(a).responseD;a.responseMode=b.responseMode='manual';a.responseD=b.responseD=value;}return {a,b,mode};}
 O.optics={spotDirections,responseAsync,requiredAccommodationAsync,structuralResponse,normaliseResponse,surfaceSag,axis,power,applyP,ident,mmul,mv,transfer,refraction,eye,eyeMatrix,equivalent,intersect,snell,sag,capacity,activePower,retinalPosition,sphereFromAxial,defineEye,eyeDefinition,eyePrescription,eyePrescriptionBounds,eyePrescriptionPatch,correctionFromEye,requiredAccommodation,trace,minimise,response,kernel,solve,fixation,correctionPair};
})();
