(() => {
 'use strict';const O=globalThis.OpticsLab;
 const linear=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4,srgb=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
 function* fieldLut(s,responseD,bins,samples,projection){
   const near=s.targetMode==='nearTarget';if(near)bins=2;
   const grid=projection&&projection.eyeField!=='local'?(projection.sampling==='smooth'&&!projection.preview?5:3):1,rows=grid*grid*bins,values=new Float32Array(rows*samples*2),sampleWeights=new Float32Array(rows*samples),flux=new Float32Array(rows),shifts=new Float32Array(rows*2),tangent=projection?Math.tan(projection.horizontalFovRad/2):0,aspect=projection?.aspect||1;
   for(let gy=0;gy<grid;gy++)for(let gx=0;gx<grid;gx++)for(let b=0;b<bins;b++){
     const at={...s,fieldXRad:s.fieldXRad-(grid>1?Math.atan((gx/(grid-1)-.5)*2*tangent):0),fieldYRad:s.fieldYRad+(grid>1?Math.atan((gy/(grid-1)-.5)*2*tangent/aspect):0)},v=b/(bins-1)*5;
     const row=(gy*grid+gx)*bins+b;let t;try{t=O.optics.trace(at,responseD,near?s.nearDistanceM:v?1/v:1000,samples,near?false:v===0);}catch(e){if(!['surface:blocked','surface:field','surface:intersection','surface:domain'].includes(e.message))throw e;flux[row]=e.message==='surface:blocked'?0:-1;yield;continue;}flux[row]=t.throughput;shifts[row*2]=t.imageShiftRad[0];shifts[row*2+1]=-t.imageShiftRad[1];
     for(const p of t.points){const i=row*samples+p.sampleIndex;values[i*2]=p.angularXRad+t.imageShiftRad[0];values[i*2+1]=-p.angularYRad-t.imageShiftRad[1];sampleWeights[i]=p.weight;}
     yield;
   }
   const table={values,sampleWeights,flux,shifts,bins,samples,grid,rows,model:'surfaces-1',invalidCount:flux.filter(v=>v<0).length};
   return grid===5?yield* refineField(table):table;
 }
 // Reconstruct smooth ray fields from five exact samples per axis, then
 // rasterise a dense lookup grid. Clipped/unsupported neighbourhoods use
 // bounded linear interpolation; polynomial weights never blend pupil masks.
 function lagrange(x,n){const start=Math.max(0,Math.min(n-4,Math.floor(x)-1)),out=[];for(let i=start;i<start+4;i++){let w=1;for(let j=start;j<start+4;j++)if(i!==j)w*=(x-j)/(i-j);out.push([i,w]);}return out;}
 function* refineField(t){
   const grid=17,rows=grid*grid*t.bins,N=t.samples,values=new Float32Array(rows*N*2),sampleWeights=new Float32Array(rows*N),flux=new Float32Array(rows),shifts=new Float32Array(rows*2);
   for(let y=0;y<grid;y++)for(let x=0;x<grid;x++)for(let b=0;b<t.bins;b++){
     const u=x/(grid-1),v=y/(grid-1),row=(y*grid+x)*t.bins+b,poly=[];
     for(const [xx,wx] of lagrange(u*(t.grid-1),t.grid))for(const [yy,wy] of lagrange(v*(t.grid-1),t.grid))if(Math.abs(wx*wy)>1e-12)poly.push([(yy*t.grid+xx)*t.bins+b,wx*wy]);
     const full=poly.every(([i])=>Math.abs(t.flux[i]-1)<1e-5),a=full?poly:addresses(t,u,v,b?1/(b/(t.bins-1)*5):Infinity);
     const invalid=a.some(([i,w])=>w>1e-8&&t.flux[i]<0);flux[row]=invalid?-1:a.reduce((n,[i,w])=>n+t.flux[i]*w,0);
     if(!invalid){for(const [i,w] of a){shifts[row*2]+=t.shifts[i*2]*w;shifts[row*2+1]+=t.shifts[i*2+1]*w;}
       for(let j=0;j<N;j++){const k=row*N+j;let w=0,xx=0,yy=0;for(const [i,aWeight] of a){const q=i*N+j,weight=t.sampleWeights[q]*aWeight;w+=weight;xx+=t.values[q*2]*weight;yy+=t.values[q*2+1]*weight;}sampleWeights[k]=Math.max(0,w);if(w>1e-12){values[k*2]=xx/w;values[k*2+1]=yy/w;}}
     }
     if(b===t.bins-1)yield;
   }return {...t,grid,rows,values,sampleWeights,flux,shifts,sourceGrid:5};
 }
 function lut(s,responseD,bins=41,samples=33,projection=null){
   if(s.traceModel==='surfaces'){const it=fieldLut(s,responseD,bins,samples,projection);let r;do{r=it.next();}while(!r.done);return r.value;}
   const near=s.targetMode==='nearTarget';if(near)bins=2;let values,weights,count;
   for(let b=0;b<bins;b++){const v=b/(bins-1)*5,t=O.optics.trace(s,responseD,near?s.nearDistanceM:v?1/v:1000,samples,near?false:v===0);
     if(b===0){count=t.points.length;values=new Float32Array(bins*count*2);weights=Float32Array.from(t.points,p=>p.weight);}if(t.points.length!==count)throw Error('kernel:sampling');
     t.points.forEach((p,i)=>{values[(b*count+i)*2]=p.angularXRad;values[(b*count+i)*2+1]=-p.angularYRad;});
   }return {values,weights,bins,samples:count};
 }
 async function lutAsync(s,responseD,bins,samples,projection,current){if(s.traceModel!=='surfaces')return lut(s,responseD,bins,samples);const it=fieldLut(s,responseD,bins,samples,projection);let start=performance.now();while(current()){const r=it.next();if(r.done)return r.value;if(performance.now()-start>8){await O.light.yieldTask();start=performance.now();}}it.return();return null;}
 // Identical field/depth interpolation for both CPU paths and the GL shader.
 function addresses(t,u,v,d){const n=t.grid||1,x=Math.max(0,Math.min(1,u))*(n-1),y=Math.max(0,Math.min(1,v))*(n-1),ix=Math.floor(x),iy=Math.floor(y),z=Math.min(t.bins-1,1/d/5*(t.bins-1)),iz=Math.floor(z),out=[];
   for(const [xx,wx] of [[ix,1-x+ix],[Math.min(n-1,ix+1),x-ix]])for(const [yy,wy] of [[iy,1-y+iy],[Math.min(n-1,iy+1),y-iy]])for(const [zz,wz] of [[iz,1-z+iz],[Math.min(t.bins-1,iz+1),z-iz]]){const w=wx*wy*wz;if(w)out.push([(yy*n+xx)*t.bins+zz,w]);}return out;}
 function sample(t,a,j){let x=0,y=0,w=0;for(const [row,k] of a){const i=row*t.samples+j,weight=t.sampleWeights?.[i]??t.weights?.[j]??1/t.samples;x+=t.values[i*2]*weight*k;y+=t.values[i*2+1]*weight*k;w+=weight*k;}return [w?x/w:0,w?y/w:0,w];}
 // Object depths are supplied by each scene sample, not the fixation ruler.
 function responseKey(s,responseD){return O.domain.opticalKey({...s,distanceM:1,infinity:false,responseMode:'manual',responseD});}
 function shade(s){if(!s.corrected)return {gain:1,blue:1};const m=O.lens.mechanisms(s),base=(1-m.baseReflectance)**2;return {gain:s.mechanism==='blue'?base:['photo','polar'].includes(s.mechanism)?base*m.transmission:m.transmission,blue:s.mechanism==='blue'?m.transmission:1};}
 const vs='#version 300 es\nin vec2 position;out vec2 uv;void main(){uv=(position+1.)*.5;gl_Position=vec4(position,0,1);}';
 const fs=`#version 300 es
 precision highp float;in vec2 uv;out vec4 colour;
 uniform sampler2D sourceImage,depthImage,kernelImage,lightImage;uniform vec2 imageSize;uniform float focalPixels,gain,blue;uniform int bins,samples,hasLight,toneMode,fieldGrid,kernelBlocks;uniform float exposure;
 vec3 fieldKernel(int i,float depthBin,vec2 coord){vec2 f=clamp(coord,vec2(0),vec2(1))*float(fieldGrid-1);ivec2 base=ivec2(floor(f));vec3 sum=vec3(0);for(int y=0;y<2;y++)for(int x=0;x<2;x++)for(int z=0;z<2;z++){float w=(x==0?1.-fract(f.x):fract(f.x))*(y==0?1.-fract(f.y):fract(f.y))*(z==0?1.-fract(depthBin):fract(depthBin));ivec2 cell=min(base+ivec2(x,y),ivec2(fieldGrid-1));int row=(cell.y*fieldGrid+cell.x)*bins+min(int(depthBin)+z,bins-1);vec3 k=texelFetch(kernelImage,ivec2((row%kernelBlocks)*(samples+1)+i,row/kernelBlocks),0).rgb;if(i==samples&&k.b<0.&&w>0.00001)return vec3(0,0,-1);sum+=vec3(k.rg*k.b,k.b)*w;}return vec3(sum.b>0.?sum.rg/sum.b:vec2(0),sum.b);}
 vec3 source(vec2 p){vec2 q=clamp(p,vec2(0),imageSize-1.);ivec2 a=ivec2(floor(q)),b=min(a+1,ivec2(imageSize)-1);vec2 f=fract(q);return mix(mix(texelFetch(sourceImage,a,0).rgb,texelFetch(sourceImage,ivec2(b.x,a.y),0).rgb,f.x),mix(texelFetch(sourceImage,ivec2(a.x,b.y),0).rgb,texelFetch(sourceImage,b,0).rgb,f.x),f.y);}
 vec3 encode(vec3 c){return mix(12.92*c,1.055*pow(max(c,vec3(0)),vec3(1./2.4))-.055,step(vec3(.0031308),c));}
 vec3 sourceLight(vec2 p){vec2 q=clamp(p,vec2(0),imageSize-1.);ivec2 a=ivec2(floor(q)),b=min(a+1,ivec2(imageSize)-1);vec2 f=fract(q);return mix(mix(texelFetch(lightImage,a,0).rgb,texelFetch(lightImage,ivec2(b.x,a.y),0).rgb,f.x),mix(texelFetch(lightImage,ivec2(a.x,b.y),0).rgb,texelFetch(lightImage,b,0).rgb,f.x),f.y);}
 void main(){vec2 p=vec2(uv.x,1.-uv.y)*imageSize-.5;float distance=texelFetch(depthImage,ivec2(clamp(p,vec2(0),imageSize-1.)),0).r;float idx=clamp(1./distance/5.*float(bins-1),0.,float(bins-1));vec3 mapping=fieldKernel(samples,idx,(p+.5)/imageSize);if(mapping.b<0.){float stripe=step(6.,mod(p.x+p.y,12.));colour=vec4(vec3(mix(.20,.29,stripe)),1.);return;}vec2 centre=clamp(p+mapping.rg*focalPixels,vec2(0),imageSize-1.);distance=texelFetch(depthImage,ivec2(centre),0).r;int b=int(floor(idx));vec3 sum=vec3(0);float weight=0.;
 for(int i=0;i<samples;i++){vec3 kernel=fieldKernel(i,idx,(p+.5)/imageSize);vec2 offset=kernel.rg*focalPixels;vec2 q=clamp(p+offset,vec2(0),imageSize-1.);float other=texelFetch(depthImage,ivec2(q),0).r;float w=other>=distance*.97?kernel.b:0.;sum+=source(q)*w;weight+=w;}
 vec3 c=mapping.b>0.?(weight>0.?sum/weight:source(centre)):vec3(0);if(hasLight==1)c+=sourceLight(p);c*=vec3(gain,gain,gain*blue);if(toneMode==1)c=c*exposure/(vec3(1)+c*exposure);colour=vec4(encode(c),1.);}`;
 class Renderer{
  constructor(canvas){this.canvas=canvas;this.gl=null;this.resource=null;this.last=null;this.mode='cpu';this.lost=false;
   this.eventCanvas=canvas;this.handleLost=e=>{if(this.disposed)return;e.preventDefault();this.lost=true;this.onLost?.();};this.handleRestored=()=>{if(this.disposed)return;this.lost=false;this.init();if(this.resource)this.upload(this.resource);if(this.onRestored)this.onRestored();else if(this.last)this.draw(...this.last);};canvas.addEventListener('webglcontextlost',this.handleLost);canvas.addEventListener('webglcontextrestored',this.handleRestored);this.init();
  }
  init(){try{const gl=this.canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true});if(!gl)return;this.gl=gl;
   const shader=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;};const a=shader(gl.VERTEX_SHADER,vs),b=shader(gl.FRAGMENT_SHADER,fs),p=gl.createProgram();gl.attachShader(p,a);gl.attachShader(p,b);gl.linkProgram(p);gl.deleteShader(a);gl.deleteShader(b);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));this.program=p;gl.useProgram(p);const buffer=gl.createBuffer();this.buffer=buffer;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(p,'position');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);this.textures=[0,1,2,3].map(()=>gl.createTexture());this.mode='webgl2';
  }catch(e){this.error=e.message;this.mode='cpu';this.gl?.getExtension('WEBGL_lose_context')?.loseContext();this.gl=null;const fallback=this.canvas.cloneNode(false);this.canvas.replaceWith(fallback);this.canvas=fallback;}}
  texture(unit,width,height,internal,format,data){const g=this.gl;g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,this.textures[unit]);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);g.texImage2D(g.TEXTURE_2D,0,internal,width,height,0,format,g.FLOAT,data);}
  async drawAsync(s,result,table,current=()=>true){
   const r=this.resource,ticket=this.drawTicket=(this.drawTicket||0)+1,valid=()=>!this.disposed&&!this.lost&&this.resource===r&&this.drawTicket===ticket&&current();if(!r||!valid())return false;
   if(r.scene.render&&r.lights?.length){const key=responseKey(s,result.responseD)+'/'+!!table.original+'/'+(table.preview?'preview':'final');if(key!==this.lightKey){const pixels=await O.light.renderAsync(r,s,result,!!table.original,table.preview?129:r.scene.render.lightSamples,valid);if(!valid())return false;this.lightPixels=pixels;this.lightKey=key;}}
   if(!valid())return false;
   if(this.mode==='cpu'&&table.original){this.last=[s,result,table];return this.originalCPU(s);}
   if(this.mode==='cpu'&&(r.scene.render||table.grid)){this.last=[s,result,table];return O.cpu.denseAsync(this,s,table,r.width/(2*Math.tan(r.scene.projection.horizontalFovRad/2)),shade(s),valid);}
   return this.draw(s,result,table);
  }
  outputSize(){const r=this.resource,box=this.canvas.isConnected?this.canvas.getBoundingClientRect():null;if(!r.scene.render)return [r.width,r.height];const ratio=box?.width&&box?.height?Math.min(1,(globalThis.devicePixelRatio||1)*Math.min(box.width/r.width,box.height/r.height)):(this.displayScale||1);this.displayScale=ratio;const gcd=(a,b)=>b?gcd(b,a%b):a,divisor=gcd(r.width,r.height),unit=r.width/divisor,w=Math.min(r.width,Math.max(unit,Math.ceil(r.width*ratio/unit)*unit));return [w,w*r.height/r.width];}
  upload(r){this.resource=r;this.linear=new Float32Array(r.width*r.height*4);for(let i=0;i<this.linear.length;i+=4){for(let c=0;c<3;c++)this.linear[i+c]=linear(r.pixels.data[i+c]/255);this.linear[i+3]=1;}if(r.scene.render)O.light.removeSources(this.linear,r);this.lightKey=null;this.lightPixels=null;if(this.mode!=='webgl2')return;const g=this.gl;this.texture(0,r.width,r.height,g.RGBA32F,g.RGBA,this.linear);this.texture(1,r.width,r.height,g.R32F,g.RED,r.depth);}
  draw(s,result,table){this.last=[s,result,table];if(this.lost||!this.resource)return false;const r=this.resource,sh=shade(s),f=r.width/(2*Math.tan(r.scene.projection.horizontalFovRad/2));
   if(r.scene.render&&r.lights?.length){const key=responseKey(s,result.responseD)+'/'+!!table.original+'/'+(table.preview?'preview':'final');if(key!==this.lightKey){this.lightPixels=O.light.render(r,s,result,!!table.original,table.preview?129:r.scene.render.lightSamples);this.lightKey=key;}}
   if(this.mode==='webgl2'){const g=this.gl;if(this.lightPixels)this.texture(3,r.width,r.height,g.RGBA32F,g.RGBA,this.lightPixels);else this.texture(3,1,1,g.RGBA32F,g.RGBA,new Float32Array(4));const [width,height]=this.outputSize();this.canvas.width=width;this.canvas.height=height;g.viewport(0,0,width,height);g.useProgram(this.program);const columns=table.samples+1,rows=table.rows||table.bins,blocks=Math.ceil(rows/g.getParameter(g.MAX_TEXTURE_SIZE)),textureHeight=Math.ceil(rows/blocks),packed=new Float32Array(columns*blocks*textureHeight*4),offset=(row,j)=>(Math.floor(row/blocks)*columns*blocks+(row%blocks)*columns+j)*4;for(let row=0;row<rows;row++){for(let j=0;j<table.samples;j++){const i=row*table.samples+j,k=offset(row,j);packed[k]=table.values[i*2];packed[k+1]=table.values[i*2+1];packed[k+2]=table.sampleWeights?.[i]??table.weights?.[j]??1/table.samples;}const k=offset(row,table.samples);packed[k]=table.shifts?.[row*2]||0;packed[k+1]=table.shifts?.[row*2+1]||0;packed[k+2]=table.flux?.[row]<0?-1:table.flux&&table.flux[row]===0?0:1;}this.texture(2,columns*blocks,textureHeight,g.RGBA32F,g.RGBA,packed);for(const [k,v] of Object.entries({sourceImage:0,depthImage:1,kernelImage:2,lightImage:3,hasLight:this.lightPixels?1:0,toneMode:r.scene.render?.tone==='reinhard'?1:0,bins:table.bins,fieldGrid:table.grid||1,kernelBlocks:blocks,samples:table.samples}))g.uniform1i(g.getUniformLocation(this.program,k),v);g.uniform2f(g.getUniformLocation(this.program,'imageSize'),r.width,r.height);for(const [k,v] of Object.entries({focalPixels:f,exposure:r.scene.render?.exposure??1,...sh}))g.uniform1f(g.getUniformLocation(this.program,k),v);g.drawArrays(g.TRIANGLE_STRIP,0,4);return true;}
   if(table.original)return this.originalCPU(s);return r.scene.render||table.grid?O.cpu.dense(this,s,table,f,sh):this.cpu(s,table,f,sh);
  }
  originalCPU(s){const r=this.resource,[w,h]=this.outputSize(),ctx=this.canvas.getContext('2d'),sh=shade(s),c=document.createElement('canvas');c.width=r.width;c.height=r.height;const g=c.getContext('2d'),im=g.createImageData(r.width,r.height);for(let i=0;i<im.data.length;i+=4){for(let k=0;k<3;k++){const v=this.linear[i+k]+(this.lightPixels?.[i+k]||0);im.data[i+k]=Math.round(Math.max(0,Math.min(1,srgb(O.light.tone(v*sh.gain*(k===2?sh.blue:1),r.scene.render))))*255);}im.data[i+3]=255;}g.putImageData(im,0,0);this.canvas.width=w;this.canvas.height=h;ctx.drawImage(c,0,0,w,h);return true;}
  cpu(s,t,f,sh){const r=this.resource,scale=Math.min(1,480/r.width),w=Math.round(r.width*scale),h=Math.round(r.height*scale);this.canvas.width=w;this.canvas.height=h;const ctx=this.canvas.getContext('2d');if(!ctx)return false;const im=ctx.createImageData(w,h);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const px=(x+.5)/scale-.5,py=(y+.5)/scale-.5,index=Math.min(r.height-1,Math.round(py))*r.width+Math.min(r.width-1,Math.round(px)),d=r.depth[index],bin=Math.min(t.bins-1,1/d/5*(t.bins-1)),lo=Math.floor(bin),frac=bin-lo,sum=[0,0,0];let weight=0;
     for(let j=0;j<t.samples;j++){const offset=c=>{const a=(lo*t.samples+j)*2+c,b=(Math.min(t.bins-1,lo+1)*t.samples+j)*2+c;return (t.values[a]*(1-frac)+t.values[b]*frac)*f;},qx=Math.max(0,Math.min(r.width-1,px+offset(0))),qy=Math.max(0,Math.min(r.height-1,py+offset(1))),ix=Math.floor(qx),iy=Math.floor(qy),other=r.depth[iy*r.width+ix];if(other<d*.97)continue;const sampleWeight=t.weights?.[j]??1/t.samples;weight+=sampleWeight;for(let c=0;c<3;c++){const dx=qx-ix,dy=qy-iy;const at=(xx,yy)=>this.linear[(Math.min(r.height-1,yy)*r.width+Math.min(r.width-1,xx))*4+c];sum[c]+=((at(ix,iy)*(1-dx)+at(ix+1,iy)*dx)*(1-dy)+(at(ix,iy+1)*(1-dx)+at(ix+1,iy+1)*dx)*dy)*sampleWeight;}}
     const i=(y*w+x)*4;for(let c=0;c<3;c++){const v=(weight?sum[c]/weight:this.linear[index*4+c])+(this.lightPixels?.[index*4+c]||0);im.data[i+c]=Math.round(Math.max(0,Math.min(1,srgb(O.light.tone(v*sh.gain*(c===2?sh.blue:1),r.scene.render))))*255);}im.data[i+3]=255;
   }ctx.putImageData(im,0,0);return true;
  }
  dispose(){if(this.disposed)return;this.disposed=true;this.eventCanvas.removeEventListener('webglcontextlost',this.handleLost);this.eventCanvas.removeEventListener('webglcontextrestored',this.handleRestored);if(this.gl&&!this.lost){this.textures?.forEach(t=>this.gl.deleteTexture(t));this.gl.deleteProgram(this.program);this.gl.deleteBuffer(this.buffer);this.gl.getExtension('WEBGL_lose_context')?.loseContext();}this.resource=null;this.linear=null;this.lightPixels=null;this.lightKey=null;this.last=null;}
 }
 O.render={linear,srgb,responseKey,lut,lutAsync,addresses,sample,shade,Renderer};
})();

