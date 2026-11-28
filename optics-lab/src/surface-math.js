/* Pure, SI geometry shared by calculation and display. No state or UI imports. */
(() => {
 'use strict';const O=globalThis.OpticsLab;
 const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(v,t)=>v.map(x=>x*t),unit=v=>mul(v,1/Math.hypot(...v));
 const axis=a=>((a%Math.PI)+Math.PI)%Math.PI;
 function snell(v,normal,n1,n2){let n=normal;if(dot(v,n)>0)n=mul(n,-1);const eta=n1/n2,c=-dot(v,n),k=1-eta*eta*(1-c*c);return k<0?{error:'total-internal-reflection'}:{direction:unit(add(mul(v,eta),mul(n,eta*c-Math.sqrt(k))))};}
 // Rotate about local x, then world y. The pivot is the back optical vertex.
 function rotation(x,y){const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y);return [[c,d*b,d*a],[0,a,-b],[-d,c*b,c*a]];}
 const mv=(m,v)=>m.map(row=>dot(row,v)),transpose=m=>m[0].map((_,i)=>m.map(row=>row[i]));
 O.surfaceMath={dot,add,mul,unit,axis,snell,rotation,mv,transpose};
})();
