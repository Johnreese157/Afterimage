(() => {
 'use strict';const O=globalThis.OpticsLab;
 const material=id=>{const m=O.data.materials.find(x=>x.id===id);if(!m)throw Error('choice:material');return m;};
 function vertex(F1,F2,t,n){return F2+F1/(1-t*F1/n);}
 function equivalent(F1,F2,t,n){return F1+F2-t*F1*F2/n;}
 function biconic(cx,cy,q,x,y){const delta=1-(1+q)*(cx*cx*x*x+cy*cy*y*y);if(delta < -1e-12)return NaN;return (cx*x*x+cy*y*y)/(1+Math.sqrt(Math.max(0,delta)));}
 function boundary(s,a){const w=s.frameWidthM/2,h=s.frameShape==='round'?w:s.frameHeightM/2,co=Math.cos(a),si=Math.sin(a);return s.frameShape==='rectangle'?Math.min(w/(Math.abs(co)||1e-20),h/(Math.abs(si)||1e-20)):1/Math.sqrt(co*co/(w*w)+si*si/(h*h));}
 function surfaces(s,n,t){const F1=(n-1)/s.frontRadiusM;
   if(s.lensAuthority==='geometry')return {t,F1,cx:1/s.backRadiusXM,cy:1/s.backRadiusYM,targets:[vertex(F1,(1-n)/s.backRadiusXM,t,n),vertex(F1,(1-n)/s.backRadiusYM,t,n)]};
   const p=[s.sphereD+s.addD,s.sphereD+s.addD+s.cylinderD];
   return {t,F1,cx:(p[0]-F1/(1-t*F1/n))/(1-n),cy:(p[1]-F1/(1-t*F1/n))/(1-n),targets:p};
 }
 function thickness(s,sf,x,y){x-=s.decentreXM;y-=s.decentreYM;const a=s.axisRad,co=Math.cos(a),si=Math.sin(a),u=co*x+si*y,v=-si*x+co*y;
   return sf.t+biconic(sf.cx,sf.cy,0,u,v)-biconic(1/s.frontRadiusM,1/s.frontRadiusM,s.conic,x,y);
 }
 // Extremal sag-domain quadratic on the actual cutout. A convex quadratic
 // attains its maximum on the boundary (at a corner for a rectangle).
 function maximumQuadratic(s,a,b,c){
   const w=s.frameWidthM/2,h=s.frameShape==='round'?w:s.frameHeightM/2;
   const value=(x,y)=>{x-=s.decentreXM;y-=s.decentreYM;return a*x*x+2*b*x*y+c*y*y;};
   if(s.frameShape==='rectangle')return Math.max(...[-w,w].flatMap(x=>[-h,h].map(y=>value(x,y))));
   const f=t=>value(w*Math.cos(t),h*Math.sin(t)),n=64,step=2*Math.PI/n,vs=Array.from({length:n},(_,i)=>f(i*step));let max=Math.max(...vs);
   if(max-Math.min(...vs)<1e-14*Math.max(1,max))return max;
   for(let i=0;i<n;i++)if(vs[i]>=vs[(i+n-1)%n]&&vs[i]>=vs[(i+1)%n]){
     let lo=(i-1)*step,hi=(i+1)*step;for(let j=0;j<36;j++){const l=lo+(hi-lo)/3,r=hi-(hi-lo)/3;if(f(l)<f(r))lo=l;else hi=r;}max=Math.max(max,f((lo+hi)/2));
   }return max;
 }
 function domainMaximum(s,sf){const co=Math.cos(s.axisRad),si=Math.sin(s.axisRad),x=sf.cx**2,y=sf.cy**2;return maximumQuadratic(s,x*co*co+y*si*si,(x-y)*co*si,x*si*si+y*co*co);}
 function integrate(s,sf,angles=192,rings=40){let volume=0,min=Infinity,max=-Infinity,minAt=null,maxAt=null,invalid=false;const edge=[];
   const inspect=(x,y)=>{const t=thickness(s,sf,x,y);if(!Number.isFinite(t)){invalid=true;return t;}if(t<min){min=t;minAt=[x,y];}if(t>max){max=t;maxAt=[x,y];}return t;};
   for(let j=0;j<angles;j++){const a=2*Math.PI*(j+.5)/angles,co=Math.cos(a),si=Math.sin(a),R=boundary(s,a);for(let i=0;i<=rings;i++){
     // Equal-area annuli: each interior sample has exactly equal area in a wedge.
     const r=R*Math.sqrt(i===rings?1:(i+.5)/rings),x=r*co,y=r*si,t=inspect(x,y);
     if(!Number.isFinite(t))continue;if(i===rings){edge.push({xM:x,yM:y,thicknessM:t});}else volume+=t*R*R*Math.PI/(angles*rings);
   }}
   const w=s.frameWidthM/2,h=s.frameShape==='round'?w:s.frameHeightM/2;
   inspect(0,0);for(const [x,y] of [[w,0],[-w,0],[0,h],[0,-h]])inspect(x,y);
   if(s.frameShape==='rectangle')for(const x of [-w,w])for(const y of [-h,h])inspect(x,y);
   const ocRadius=Math.hypot(s.decentreXM,s.decentreYM);if(ocRadius<=boundary(s,Math.atan2(s.decentreYM,s.decentreXM)))inspect(s.decentreXM,s.decentreYM);
   // Refine sampled extrema continuously, including points between boundary
   // samples. These extra points have no area weight in the volume quadrature.
   const project=(x,y)=>{if(s.frameShape==='rectangle')return [Math.max(-1,Math.min(1,x)),Math.max(-1,Math.min(1,y))];const r=Math.max(1,Math.hypot(x,y));return [x/r,y/r];};
   if(!invalid)for(const sign of [1,-1]){let p=(sign===1?minAt:maxAt).map((v,i)=>v/(i?h:w)),best=thickness(s,sf,p[0]*w,p[1]*h),step=.125;
     for(let j=0;j<180&&step>1e-7;j++){let next=p,nextValue=best;for(const dx of [-1,0,1])for(const dy of [-1,0,1]){if(!dx&&!dy)continue;const q=project(p[0]+dx*step,p[1]+dy*step),v=inspect(q[0]*w,q[1]*h);if(sign*v<sign*nextValue){next=q;nextValue=v;}}if(next===p)step/=2;else{p=next;best=nextValue;}}
   }
   return {volumeM3:volume,minM:min,maxM:max,maxAtM:maxAt,edge,invalid};
 }
 function solve(s,resolution=192){const m=material(s.material),n=m.n;let t=s.centreM,sf=surfaces(s,n,t),stats;
   if(s.conic>-1&&maximumQuadratic(s,1,0,1)*(1+s.conic)/s.frontRadiusM**2>1+1e-12)throw Error('geometry:domain');
   if(s.lensAuthority==='prescription'&&s.sphereD+s.addD>0){
     // In the common front-vertex-power coordinate K, the back-surface domain
     // is a convex intersection of quadratic constraints, hence one interval.
     // Find that interval before testing thickness; 30 mm itself need not exist.
     const F1=sf.F1,kAt=t0=>F1/(1-t0*F1/n),tAt=k=>n/F1*(1-F1/k),ka=kAt(.0002),kb=kAt(.03);
     const domain=k=>domainMaximum(s,{cx:(k-sf.targets[0])/(n-1),cy:(k-sf.targets[1])/(n-1)});
     let a=ka,b=kb;for(let i=0;i<45;i++){const l=a+(b-a)/3,r=b-(b-a)/3;if(domain(l)<domain(r))b=r;else a=l;}
     const km=(a+b)/2;if(domain(km)>1)throw Error('geometry:domain');
     let kl=ka,kh=kb;
     if(domain(ka)>1){a=ka;b=km;for(let i=0;i<45;i++){const m=(a+b)/2;if(domain(m)>1)a=m;else b=m;}kl=b;}
     if(domain(kb)>1){a=km;b=kb;for(let i=0;i<45;i++){const m=(a+b)/2;if(domain(m)>1)b=m;else a=m;}kh=a;}
     const test=t0=>{const g=integrate(s,surfaces(s,n,t0),resolution,48);if(g.invalid)throw Error('geometry:domain');return g.minM-s.edgeM;};
     let lo=tAt(kl),hi=tAt(kh);if(test(hi)<-1e-10)throw Error('geometry:noSolution');
     if(test(lo)>=0)hi=lo;else for(let i=0;i<38;i++){const mid=(lo+hi)/2;if(test(mid)<0)lo=mid;else hi=mid;}t=hi;sf=surfaces(s,n,t);
   }
   stats=integrate(s,sf,resolution,48);if(stats.invalid||stats.minM<=0||domainMaximum(s,sf)>1+1e-10)throw Error('geometry:domain');
   if(s.lensAuthority==='prescription'&&s.sphereD+s.addD>0&&stats.minM<s.edgeM-1e-9)throw Error('geometry:noSolution');
   const back=[(1-n)*sf.cx,(1-n)*sf.cy],powers=back.map(f=>vertex(sf.F1,f,t,n));
   return {...stats,centreM:t,massKg:stats.volumeM3*m.densityKgM3,material:m,surfaces:sf,powersD:powers,axisRad:s.axisRad,powerErrorD:Math.max(...powers.map((p,i)=>Math.abs(p-sf.targets[i]))),metadata:{kind:'approximation',validation:'analytic',sources:m.sources,domain:'Centred surface powers; spherical front / biconic back; actual decentered cutout integrated.',limitations:['No bevel, groove, coating mass or manufacturability certification.','Off-axis prescription and freeform compensation are not predicted.','Abbe values have different conventions; no spectrum is inferred.']}};
 }
 function compare(s){let baseline=s;if(s.lensAuthority==='geometry'){const r=solve(s),[a,b]=r.powersD;baseline={...s,lensAuthority:'prescription',sphereD:Math.max(a,b)-s.addD,cylinderD:-Math.abs(a-b),axisRad:a>=b?s.axisRad:O.surfaceMath.axis(s.axisRad+Math.PI/2)};}return O.data.materials.map(m=>{try{return {id:m.id,...solve({...baseline,material:m.id},96)};}catch(e){return {id:m.id,error:e.message};}});}
 function mechanisms(s){const n=material(s.material).n,baseR=((n-1)/(n+1))**2;let transmission=(1-baseR)**2,reflectance=baseR,kind='conceptual';
   if(s.mechanism==='ar'){// Normal incidence, ideal quarter-wave single layer at 550 nm.
     const a=(1-s.coatingIndex)/(1+s.coatingIndex),b=(s.coatingIndex-n)/(s.coatingIndex+n);reflectance=((a-b)/(1-a*b))**2;transmission=(1-reflectance)**2;kind='physical';
   }else if(s.mechanism==='polar'){transmission=s.polarInput==='unpolarised'?.5:Math.cos(s.polarAngleRad)**2;kind='physical';}
   else if(s.mechanism==='photo')transmission=1-.65*s.uv*(1-Math.exp(-s.exposureS/60));
   else if(s.mechanism==='blue')transmission=1-.4*s.filterStrength;
   return {transmission,reflectance,baseReflectance:baseR,kind,sources:({ar:['FILM'],polar:['POLAR'],blue:['COCHRANE2023']})[s.mechanism]||[],limitations:s.mechanism==='photo'?['Illustrative activation law, 60 s time constant and 65% attenuation are authored teaching values, not product measurements.']:s.mechanism==='blue'?['Illustrative short-wavelength attenuation; no health or sleep benefit is inferred.']:s.mechanism==='ar'?['Ideal monochromatic normal-incidence film with nondispersive reference indices; not a broadband commercial coating.']:s.mechanism==='polar'?['Ideal polariser and declared input polarisation, not an arbitrary unpolarised scene.']:['Conceptual demonstration unless surface data are specified.']};
 }
 O.lens={material,vertex,equivalent,biconic,boundary,surfaces,thickness,integrate,solve,compare,mechanisms};
})();
