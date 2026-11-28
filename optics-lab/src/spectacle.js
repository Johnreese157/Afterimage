/* Finite, monochromatic two-surface spectacle. Cutout and wearing displacement
   are different coordinates. Geometry has a single compiler for rays and mesh. */
(() => {
 'use strict';const O=globalThis.OpticsLab,M=O.surfaceMath,L=O.lens,cache=new Map();
 const geometryKeys=['sphereD','cylinderD','axisRad','addD','material','frontRadiusM','centreM','edgeM','frameWidthM','frameHeightM','frameShape','decentreXM','decentreYM','lensAuthority','backRadiusXM','backRadiusYM','conic'];
 function compile(s){
   if(s.design!=='single')throw Error('surface:design');
   const key=JSON.stringify(geometryKeys.map(k=>s[k]));let shape=cache.get(key);
   if(!shape){const solved=L.solve(s);shape={state:Object.fromEntries(geometryKeys.map(k=>[k,s[k]])),n:solved.material.n,t:solved.centreM,sf:solved.surfaces,powersD:solved.powersD};cache.set(key,shape);if(cache.size>16)cache.delete(cache.keys().next().value);}
   const rotation=M.rotation(s.tiltXRad,s.tiltYRad),inverse=M.transpose(rotation),origin=[s.wearXM,s.wearYM,-s.vertexM];
   return {...shape,rotation,inverse,origin,version:'spectacle-surfaces-1'};
 }
 function sag(g,side,x,y){
   const a=side==='front'?0:g.state.axisRad,co=Math.cos(a),si=Math.sin(a),u=co*x+si*y,v=-si*x+co*y;
   const cx=side==='front'?1/g.state.frontRadiusM:g.sf.cx,cy=side==='front'?cx:g.sf.cy,k=side==='front'?1+g.state.conic:1;
   const disc=1-k*(cx*cx*u*u+cy*cy*v*v);if(disc<=1e-14)return null;
   const root=Math.sqrt(disc),den=1+root,n=cx*u*u+cy*v*v,z=n/den+(side==='front'?-g.t:0);
   const du=2*cx*u/den+n*k*cx*cx*u/(root*den*den),dv=2*cy*v/den+n*k*cy*cy*v/(root*den*den);
   return {z,dx:co*du-si*dv,dy:si*du+co*dv};
 }
 const world=(g,p)=>M.add(g.origin,M.mv(g.rotation,p));
 const local=(g,p)=>M.mv(g.inverse,M.add(p,M.mul(g.origin,-1)));
 function inside(g,x,y){const s=g.state; x+=s.decentreXM;y+=s.decentreYM;const w=s.frameWidthM/2,h=s.frameShape==='round'?w:s.frameHeightM/2;return s.frameShape==='rectangle'?Math.abs(x)<=w&&Math.abs(y)<=h:(x/w)**2+(y/h)**2<=1+1e-10;}
 function intersect(g,side,p,v,aperture=true){
   const q=local(g,p),d=M.mv(g.inverse,v);if(Math.abs(d[2])<1e-9)return {error:'surface:parallel'};
   let t=((side==='front'?-g.t:0)-q[2])/d[2],h,f;
   for(let i=0;i<24;i++){h=M.add(q,M.mul(d,t));f=sag(g,side,h[0],h[1]);if(!f)return {error:'surface:domain'};const residual=h[2]-f.z;if(Math.abs(residual)<1e-12)break;const derivative=d[2]-f.dx*d[0]-f.dy*d[1];if(Math.abs(derivative)<1e-10)return {error:'surface:tangent'};t-=residual/derivative;}
   if(!f||Math.abs(h[2]-f.z)>1e-9||t<=1e-10)return {error:'surface:intersection'};
   if(aperture&&!inside(g,h[0],h[1]))return {error:'cutout'};
   return {point:world(g,h),normal:M.unit(M.mv(g.rotation,[-f.dx,-f.dy,1])),residual:Math.abs(h[2]-f.z),local:h};
 }
 // Backward shooting from each uniform entrance-pupil sample. This avoids
 // changing the pupil weighting when a thick or tilted lens is introduced.
 function launch(g,x,y,fieldX,fieldY,distance,infinity){
   const tx=Math.tan(fieldX),ty=Math.tan(fieldY),target=[-distance*tx,-distance*ty,-distance];
   const test=(u,v,clip=false)=>{
     let pos=[x,y,0],dir=M.unit([-u,-v,-1]);const reverse=[pos];let residual=0;
     for(const [side,n1,n2] of [['back',1,g.n],['front',g.n,1]]){const h=intersect(g,side,pos,dir,clip);if(h.error)return h;if(h.point[2]>=-1e-5)return {error:'surface:overlap'};residual=Math.max(residual,h.residual);const bend=M.snell(dir,h.normal,n1,n2);if(bend.error)return {error:'surface:tir'};pos=h.point;dir=bend.direction;reverse.push(pos);}
     const wanted=infinity?[-tx,-ty,-1]:M.add(target,M.mul(pos,-1));
     if(wanted[2]>=0)return {error:'surface:object'};
     return {errorVector:[dir[0]/dir[2]-wanted[0]/wanted[2],dir[1]/dir[2]-wanted[1]/wanted[2]],reverse,dir,residual};
   };
   let u=tx+(infinity?0:x/distance)-g.powersD[0]*x,v=ty+(infinity?0:y/distance)-g.powersD[1]*y,last;
   for(let i=0;i<12;i++){
     last=test(u,v);if(last.error)return last;const e=last.errorVector;if(Math.hypot(...e)<1e-10)break;
     const h=1e-5,a=test(u+h,v),b=test(u,v+h);if(a.error||b.error)return {error:'surface:aim'};
     const aa=(a.errorVector[0]-e[0])/h,bb=(b.errorVector[0]-e[0])/h,cc=(a.errorVector[1]-e[1])/h,dd=(b.errorVector[1]-e[1])/h,det=aa*dd-bb*cc;
     if(Math.abs(det)<1e-9)return {error:'surface:aim'};u-=(dd*e[0]-bb*e[1])/det;v-=(-cc*e[0]+aa*e[1])/det;
   }
   if(Math.hypot(...last.errorVector)>1e-8)return {error:'surface:aim'};
   last=test(u,v,true);if(last.error)return last;
   const incident=M.mul(last.dir,-1),front=last.reverse.at(-1),path=[M.add(front,M.mul(incident,-.005)),...last.reverse.slice().reverse()];
   return {pos:[x,y,0],direction:M.unit([u,v,1]),path,residual:last.residual};
 }
 function mesh(g,rings=64,sectors=256){
   const vertices={front:[],back:[]},indices=[];
   for(let j=0;j<=rings;j++)for(let i=0;i<=sectors;i++){const a=i/sectors*2*Math.PI,r=L.boundary(g.state,a)*j/rings,x=r*Math.cos(a)-g.state.decentreXM,y=r*Math.sin(a)-g.state.decentreYM;
     for(const side of ['front','back']){const f=sag(g,side,x,y);if(!f)throw Error('surface:domain');vertices[side].push(world(g,[x,y,f.z]));}
     if(j&&i){const q=j*(sectors+1)+i;indices.push(q,q-1,q-sectors-1,q-1,q-sectors-2,q-sectors-1);}
   }return {vertices,indices,rings,sectors};
 }
 // Optical meridian section, not an illustrative lens-shaped ellipse.
 function section(g,angle,count=129){const co=Math.cos(angle),si=Math.sin(angle),ps={front:[],back:[]},extent=Math.max(g.state.frameWidthM,g.state.frameHeightM)/2+.022;
   for(let i=0;i<count;i++){const h=(i/(count-1)*2-1)*extent,x=co*h,y=si*h;if(!inside(g,x,y))continue;for(const side of ['front','back']){const f=sag(g,side,x,y);if(f)ps[side].push(world(g,[x,y,f.z]));}}
   return ps;
 }
 O.spectacle={geometryKeys,compile,sag,world,local,inside,intersect,launch,mesh,section};
})();
