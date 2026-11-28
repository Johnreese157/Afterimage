/* Immutable v3 plate + authored silhouettes + deterministic observation ink.
 * These are teaching distance planes, not a reconstructed three-dimensional room.
 * v1/v2 live in their original renderers so old comparisons remain reproducible.
 */
(() => {
 'use strict';
 const O=globalThis.OpticsLab,D=O.domain.freeze(O.domain.clone(O.data['office-art']));
 const W=D.width,H=D.height,targets=D.targets.map(id=>{
   const l=D.layers.find(l=>l.id===id);
   return {id,uv:[l.anchor[0]/D.logicalWidth,(l.anchor[1]-D.cropTop)/D.logicalHeight],distanceM:l.distanceM};
 });
 let ownership=null,plate=null,loading=null,decodes=0;
 const xy=p=>[p[0]*W/D.logicalWidth,(p[1]-D.cropTop)*H/D.logicalHeight];
 // Pixel-centre scan conversion, with later visible surfaces owning overlap.
 // No 8-bit depth quantisation: bytes identify surfaces, distances remain floats.
 function owners(){
   if(ownership)return ownership;
   const map=new Uint8Array(W*H);
   D.layers.forEach((layer,index)=>layer.polygons.forEach(raw=>{
     const p=raw.map(xy),low=Math.max(0,Math.ceil(Math.min(...p.map(v=>v[1]))-.5)),high=Math.min(H,Math.ceil(Math.max(...p.map(v=>v[1]))-.5));
     for(let y=low;y<high;y++){
       const scan=y+.5,xs=[];
       for(let i=0,j=p.length-1;i<p.length;j=i++){
         const a=p[j],b=p[i];
         if((a[1]<=scan&&b[1]>scan)||(b[1]<=scan&&a[1]>scan))xs.push(a[0]+(scan-a[1])*(b[0]-a[0])/(b[1]-a[1]));
       }
       xs.sort((a,b)=>a-b);
       for(let i=0;i+1<xs.length;i+=2){const a=Math.max(0,Math.ceil(xs[i]-.5)),b=Math.min(W,Math.ceil(xs[i+1]-.5));if(b>a)map.fill(index+1,y*W+a,y*W+b);}
     }
   }));
   ownership=map;return map;
 }
 function indexAt(u,v){return Math.max(0,Math.min(H-1,Math.floor(v*H)))*W+Math.max(0,Math.min(W-1,Math.floor(u*W)));}
 function ownerAt(u,v){return D.layers[owners()[indexAt(u,v)]-1]?.id||'room';}
 function sampler(scene){
   const map=owners(),depths=[10,...D.layers.map(l=>scene.targets.find(t=>t.id===l.id)?.distanceM??l.distanceM)],floor=D.layers.findIndex(l=>l.id==='floor')+1;
   return (u,v)=>{const id=map[indexAt(u,v)];if(id===floor){const f=Math.max(0,Math.min(1,(v-.56)/.24));return 1/((1-f)/6+f/1.2);}return depths[id];};
 }
 // Vector optotypes are part of the stimulus, independent of UI font/locale.
 const glyphs={E:[[0,0],[5,0],[5,1],[1,1],[1,2],[4,2],[4,3],[1,3],[1,4],[5,4],[5,5],[0,5]],F:[[0,0],[5,0],[5,1],[1,1],[1,2],[4,2],[4,3],[1,3],[1,5],[0,5]],T:[[0,0],[5,0],[5,1],[3,1],[3,5],[2,5],[2,1],[0,1]],L:[[0,0],[1,0],[1,4],[5,4],[5,5],[0,5]],Z:[[0,0],[5,0],[5,1],[1,4],[5,4],[5,5],[0,5],[0,4],[4,1],[0,1]],C:[[5,0],[5,1],[1,1],[1,4],[5,4],[5,5],[0,5],[0,0]]};
 function glyph(g,ch,x,y,size){g.save();g.translate(x,y);g.scale(size/5,size/5);if(ch==='O'||ch==='P'){
   g.beginPath();g.rect(0,0,5,ch==='P'?3:5);g.rect(1,1,3,ch==='P'?1:3);g.fill('evenodd');if(ch==='P')g.fillRect(0,3,1,2);
 }else{const p=glyphs[ch]||glyphs.E;g.beginPath();p.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.closePath();g.fill();}g.restore();}
 function row(g,text,y,size,width=600){const span=(text.length-1)*size*1.7+size;for(let i=0;i<text.length;i++)glyph(g,text[i],(width-span)/2+i*size*1.7,y,size);}
 function pattern(kind){
   const c=document.createElement('canvas');c.width=600;c.height=360;const g=c.getContext('2d');g.fillStyle='rgba(36,43,35,.84)';g.strokeStyle='rgba(45,52,39,.65)';g.lineWidth=1.2;
   if(kind==='reading'){
     g.beginPath();g.moveTo(66,46);g.lineTo(534,46);g.moveTo(66,310);g.lineTo(534,310);g.stroke();
     row(g,'E',72,45);row(g,'FP',143,31);row(g,'TOZ',195,23);row(g,'LPEC',238,16);row(g,'EFTOLC',274,10);
   }else if(kind==='label'){
     row(g,'EF',65,74);row(g,'TOZ',207,39);
   }else{
     g.strokeStyle='rgba(56,72,59,.24)';g.lineWidth=1;g.strokeRect(32,26,536,308);g.beginPath();g.moveTo(302,26);g.lineTo(302,334);g.stroke();
     row(g,'E',54,43,300);row(g,'FP',121,27,300);row(g,'TOZ',171,18,300);row(g,'LPEC',212,12,300);
     g.save();g.translate(436,136);g.strokeStyle='rgba(36,43,35,.82)';g.lineWidth=1.5;
     for(let i=0;i<12;i++){g.rotate(Math.PI/12);g.beginPath();g.moveTo(-75,0);g.lineTo(75,0);g.stroke();}g.restore();
     for(let k=0;k<3;k++)for(let j=0;j<12;j++)g.fillRect(336+k*73+j*(4-k),260,Math.max(.8,2-k*.5),34);
     g.beginPath();g.moveTo(56,267);g.lineTo(244,267);g.moveTo(56,291);g.lineTo(244,291);g.stroke();
   }return c;
 }
 // Homography preserves the four authored paper/screen corners. Inverse
 // sampling avoids antialiased seams from individually clipped triangles.
 function homography(q,source=[[0,0],[1,0],[1,1],[0,1]]){
   const a=[];source.forEach(([u,v],i)=>{const [x,y]=q[i];a.push([u,v,1,0,0,0,-x*u,-x*v,x],[0,0,0,u,v,1,-y*u,-y*v,y]);});
   for(let c=0;c<8;c++){let pivot=c;for(let r=c+1;r<8;r++)if(Math.abs(a[r][c])>Math.abs(a[pivot][c]))pivot=r;[a[c],a[pivot]]=[a[pivot],a[c]];const n=a[c][c];if(Math.abs(n)<1e-12)throw Error('scene:surface');for(let j=c;j<9;j++)a[c][j]/=n;for(let r=0;r<8;r++)if(r!==c){const f=a[r][c];for(let j=c;j<9;j++)a[r][j]-=f*a[c][j];}}
   const m=a.map(r=>r[8]);return (u,v)=>{const z=m[6]*u+m[7]*v+1;return [(m[0]*u+m[1]*v+m[2])/z,(m[3]*u+m[4]*v+m[5])/z];};
 }
 function project(g,im,quad){
   const q=quad.map(xy),inverse=homography([[0,0],[1,0],[1,1],[0,1]],q),left=Math.max(0,Math.floor(Math.min(...q.map(p=>p[0])))),top=Math.max(0,Math.floor(Math.min(...q.map(p=>p[1]))));
   const c=document.createElement('canvas');c.width=Math.min(W,Math.ceil(Math.max(...q.map(p=>p[0]))))-left;c.height=Math.min(H,Math.ceil(Math.max(...q.map(p=>p[1]))))-top;
   const ctx=c.getContext('2d'),pixels=ctx.createImageData(c.width,c.height),ink=im.getContext('2d').getImageData(0,0,im.width,im.height).data;
   for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
     const [u,v]=inverse(x+left+.5,y+top+.5);if(u<0||u>1||v<0||v>1)continue;
     const sx=u*(im.width-1),sy=v*(im.height-1),ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy;let alpha=0,r=0,b=0,green=0;
     for(let j=0;j<2;j++)for(let i=0;i<2;i++){const n=(Math.min(im.height-1,iy+j)*im.width+Math.min(im.width-1,ix+i))*4,w=(i?fx:1-fx)*(j?fy:1-fy)*ink[n+3];alpha+=w;r+=ink[n]*w;green+=ink[n+1]*w;b+=ink[n+2]*w;}
     if(alpha){const n=(y*c.width+x)*4;pixels.data.set([r/alpha,green/alpha,b/alpha,alpha],n);}
   }
   ctx.putImageData(pixels,0,0);g.drawImage(c,left,top);
 }
 async function prepareArtwork(){
   if(plate)return plate;if(loading)return loading;
   loading=(async()=>{
     const data=O.assets?.officeV3;if(typeof data!=='string'||!data.startsWith('data:image/png;base64,'))throw Error('scene:image');
     const im=await O.scene.decode(data);if(im.width!==D.asset.width||im.height!==D.asset.height)throw Error('scene:alignment');
     const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(im,0,D.cropTop,D.logicalWidth,D.logicalHeight,0,0,W,H);
     for(const [id,quad] of Object.entries(D.surfaces))project(g,pattern(id),quad);
     decodes++;plate=c;return c;
   })();try{return await loading;}finally{loading=null;}
 }
 function artwork(){if(!plate)throw Error('scene:artworkNotReady');return plate;}
 // Diagnostics return only counters/IDs, never the writable cached ownership map.
 O.officeArt={width:W,height:H,assetHash:D.asset.sha256,targets:O.domain.freeze(targets),sampler,ownerAt,prepareArtwork,artwork,homography,diagnostics:()=>({decoded:decodes,ownerBytes:ownership?.byteLength||0,ready:!!plate})};
})();
