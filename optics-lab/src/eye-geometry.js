/* Shared teaching geometry. Only the central optical surfaces are physical. */
(() => {
 'use strict';const P=globalThis.OpticsLab.optics;
 function eyeGeometry(r,angle=Math.PI/2){
   const sf=r.eye.surfaces,Pole=r.eye.axialM,corneaRadius=.0055,globeRadius=.012,lensRadius=.0049,cut=.004;
   const sample=(fn,a,b,n=64)=>Array.from({length:n+1},(_,i)=>fn(a+(b-a)*i/n));
   const curve=(i,y)=>[sf[i].zM+P.surfaceSag(sf[i],Math.cos(angle)*y,Math.sin(angle)*y),y];
   const cubic=(a,b,c,d)=>sample(t=>a.map((v,j)=>(1-t)**3*v+3*(1-t)**2*t*b[j]+3*(1-t)*t*t*c[j]+t**3*d[j]),0,1,20);
   const front=sample(y=>curve(2,y),-cut,cut),back=sample(y=>curve(3,y),-cut,cut);
   const equatorZ=(front.at(-1)[0]+back.at(-1)[0])/2,equator=[equatorZ,lensRadius];
   const slope=(i)=>sf[i].kind==='biconic'?(curve(i,cut+1e-7)[0]-curve(i,cut-1e-7)[0])/2e-7:cut/(sf[i].rM-(1+sf[i].q)*(curve(i,cut)[0]-sf[i].zM));
   const f=front.at(-1),b=back.at(-1),step=(lensRadius-cut)*.5,capWidth=(b[0]-f[0])*.25;
   const fc=cubic(f,[f[0]+slope(2)*step,f[1]+step],[equatorZ-capWidth,lensRadius],equator);
   const bc=cubic(b,[b[0]+slope(3)*step,b[1]+step],[equatorZ+capWidth,lensRadius],equator);
   const reflect=ps=>ps.map(([z,y])=>[z,-y]);
   const lensFront=[...reflect(fc).reverse(),...front.slice(1),...fc.slice(1)];
   const lensBack=[...reflect(bc).reverse(),...back.slice(1),...bc.slice(1)];
   const corneaFront=sample(y=>curve(0,y),-corneaRadius,corneaRadius),corneaBack=sample(y=>curve(1,y),-corneaRadius,corneaRadius);
   // Fit each globe arc to its actual corneal endpoint and posterior pole.
   // This replaces independent hand-drawn contours and floating junctions.
   const fit=(limbus,pole,radius)=>{
     const k=Math.sqrt(1-(limbus[1]/radius)**2),a=(pole-limbus[0])/(1+k),centre=pole-a,angle=Math.acos(-k);
     return {a,b:radius,centre,angle,at:t=>[centre+a*Math.cos(t),radius*Math.sin(t)]};
   };
   const outer=fit(corneaFront.at(-1),Pole+.0005,globeRadius),inner=fit(corneaBack.at(-1),Pole,globeRadius-.0006);
   const outerArc=sample(outer.at,outer.angle,-outer.angle,128),innerArc=sample(inner.at,inner.angle,-inner.angle,128);
   // Axisymmetric teaching boundary, not a measured ora serrata or a normal
   // anatomical angle. Real nasal/temporal margins differ. Keep it explicit
   // and shared by the wall, ciliary join and retinal sheet in both views.
   const oraAngle=130*Math.PI/180,retina=sample(inner.at,oraAngle,-oraAngle,96),ora=retina[0];
   const irisZ=sf[2].zM-.0006,rootY=.0052,root=[curve(1,rootY)[0]+.0004,rootY];
   const support=[Math.max(equatorZ+.0008,ora[0]),.0062];
   // Draw the iris clear of the existing 3-D ray bundle. This is a positional
   // guide, not a calibrated physical pupil or an extra ray-clipping surface.
   let bundleRadius=0;
   for(const ray of r.rays)for(let i=1;i<ray.length;i++){
     const a=ray[i-1],b=ray[i];if(a[2]<=irisZ&&b[2]>irisZ){const t=(irisZ-a[2])/(b[2]-a[2]);bundleRadius=Math.max(bundleRadius,Math.hypot(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])));break;}
   }
   const opening=Math.max(.0007,bundleRadius*1.08);
   const irisTop=cubic([irisZ,opening],[irisZ+.0002,.0035],[root[0]-.0002,rootY],root);
   const irisBottom=reflect(irisTop);
   const ciliaryTop=[corneaBack.at(-1),...sample(inner.at,inner.angle,oraAngle,24).slice(1),support,root];
   const ciliaryBottom=reflect(ciliaryTop);
   const vitreous=[...retina,[support[0],-support[1]],...lensBack,support];
   // Shared edges with the ciliary body, lens and vitreous prevent colour
   // leakage into adjacent compartments. Iris sits inside this aqueous region.
   const aqueous=[...corneaBack,root,support,...lensFront.slice().reverse(),[support[0],-support[1]],[root[0],-root[1]]];
   const zonules=[];
   for(const sign of [-1,1])for(const fraction of [0,.5,1]){
     const start=[root[0]+(support[0]-root[0])*(.65+.35*fraction),sign*(root[1]+(support[1]-root[1])*(.65+.35*fraction))];
     const attachment=fraction===0?fc.at(-3):fraction===1?bc.at(-3):equator;
     zonules.push([start,[attachment[0],sign*attachment[1]]]);
   }
   return {corneaFront,corneaBack,cornea:[...corneaFront,...corneaBack.slice().reverse()],lensFront,lensBack,lens:[...lensFront,...lensBack.slice().reverse()],outerArc,innerArc,globe:[...outerArc,...corneaFront],retina,ora,oraAngle,vitreous,aqueous,ciliaryTop,ciliaryBottom,irisTop,irisBottom,zonules,outer,inner,irisZ,opening,equator,centralRadius:cut};
 }
 globalThis.OpticsLab.eyeGeometry=eyeGeometry;
})();
