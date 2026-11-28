/* v4 full-frame authored depth. Shares v3 pixels; preserves v3 distance rules.
 * Distance belongs to a visible surface, never to the presence of a HUD marker.
 */
(() => {
 'use strict';const O=globalThis.OpticsLab,D=O.domain.freeze(O.domain.clone(O.data['office-depth']));
 if(D.assetSha256!==O.officeArt.assetHash||D.layers.length>254)throw Error('scene:depthAsset');
 const W=D.width,H=D.height,sx=W/D.logicalWidth,sy=H/D.logicalHeight;let ownership=null,counts=null;
 function xy(p){return [p[0]*sx,(p[1]-D.cropTop)*sy];}
 function owners(){
   if(ownership)return ownership;const map=new Uint8Array(W*H);
   D.layers.forEach((l,i)=>{
     for(const raw of l.polygons){
       const p=raw.map(xy),a=Math.max(0,Math.ceil(Math.min(...p.map(v=>v[1]))-.5)),b=Math.min(H,Math.ceil(Math.max(...p.map(v=>v[1]))-.5));
       for(let y=a;y<b;y++){const hits=[],scan=y+.5;for(let j=0,k=p.length-1;j<p.length;k=j++){
         const a=p[k],b=p[j];if((a[1]<=scan&&b[1]>scan)||(b[1]<=scan&&a[1]>scan))hits.push(a[0]+(scan-a[1])*(b[0]-a[0])/(b[1]-a[1]));
       }hits.sort((a,b)=>a-b);for(let k=0;k+1<hits.length;k+=2){const left=Math.max(0,Math.ceil(hits[k]-.5)),right=Math.min(W,Math.ceil(hits[k+1]-.5));if(right>left)map.fill(i+1,y*W+left,y*W+right);}}
     }
     // Stored native-pixel runs are authored leaf masks. Pixel-centre mapping
     // leaves the genuine gaps owned by the visible wall/window/shelf beneath.
     for(const row of l.spans||[]){const top=Math.max(0,Math.ceil((row[0]-D.cropTop)*sy-.5)),bottom=Math.min(H,Math.ceil((row[0]+1-D.cropTop)*sy-.5));
       for(let y=top;y<bottom;y++)for(let j=1;j<row.length;j+=2){const a=Math.max(0,Math.ceil(row[j]*sx-.5)),b=Math.min(W,Math.ceil(row[j+1]*sx-.5));if(b>a)map.fill(i+1,y*W+a,y*W+b);}
     }
   });
   counts=new Uint32Array(D.layers.length+1);for(const id of map)counts[id]++;
   if(counts[0])throw Error('scene:unassignedDepth');ownership=map;return map;
 }
 function model(d){
   if(d.metres!==undefined){if(!(d.metres>=.2&&d.metres<=1000))throw Error('scene:surfaceDistance');return ()=>d.metres;}
   const p=d.inversePlane;if(!Array.isArray(p)||![2,3].includes(p.length)||p.some(v=>v.length!==3||v.some(n=>!Number.isFinite(n))||v[2]<.2||v[2]>1000))throw Error('scene:depthPlane');
   const [x,y,z]=p[0],[u,v,w]=p[1],dx=u-x,dy=v-y,delta=1/w-1/z;let a,b;
   if(p.length===2){const n=dx*dx+dy*dy;if(n<1e-12)throw Error('scene:depthPlane');a=delta*dx/n;b=delta*dy/n;}
   else{const [r,s,t]=p[2],ex=r-x,ey=s-y,det=dx*ey-dy*ex;if(Math.abs(det)<1e-12)throw Error('scene:depthPlane');a=(delta*ey-(1/t-1/z)*dy)/det;b=((1/t-1/z)*dx-delta*ex)/det;}
   const c=1/z-a*x-b*y;return (x,y)=>1/Math.max(.001,a*x+b*y+c);
 }
 const models=D.layers.map(l=>model(l.distance));
 const defaults=Object.fromEntries(O.officeArt.targets.map(t=>[t.id,t.distanceM]));
 function indexAt(u,v){if(!Number.isFinite(u)||!Number.isFinite(v))throw Error('scene:coordinate');return Math.min(H-1,Math.max(0,Math.floor(v*H)))*W+Math.min(W-1,Math.max(0,Math.floor(u*W)));}
 function surfaceAt(u,v){return D.layers[owners()[indexAt(u,v)]-1].id;}
 function sampler(scene){
   const map=owners(),targets=Object.fromEntries(scene.targets.map(t=>[t.id,t.distanceM])),ratios=D.layers.map(l=>l.target?targets[l.target]/defaults[l.target]:1);
   if(ratios.some(v=>!Number.isFinite(v)||v<=0))throw Error('scene:targets');
   return (u,v)=>{const i=map[indexAt(u,v)]-1,x=Math.max(0,Math.min(1,u))*D.logicalWidth,y=Math.max(0,Math.min(1,v))*D.logicalHeight+D.cropTop;
     return Math.max(D.limitsM[0],Math.min(D.limitsM[1],models[i](x,y)*ratios[i]));};
 }
 function coverage(){owners();return {width:W,height:H,unassigned:counts[0],bytes:ownership.byteLength,surfaces:D.layers.map((l,i)=>({id:l.id,pixels:counts[i+1],target:l.target||null}))};}
 O.officeDepth={sampler,surfaceAt,coverage,version:D.version};
})();
