/* Authored, versioned 2.5-D workshop. No optical blur is baked into the artwork.
   One set of silhouettes owns painting, depth masks and observation anchors.
   Distances are teaching planes, not a measured photographic reconstruction. */
(() => {
 'use strict';const O=globalThis.OpticsLab,W=960,H=600;
 const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
 const disk=(x,y,r)=>Array.from({length:96},(_,i)=>[x+r*Math.cos(i*Math.PI/48),y+r*Math.sin(i*Math.PI/48)]);
 const cardMatrix=[Math.cos(-.105),Math.sin(-.105),-Math.sin(-.105),Math.cos(-.105),263,510];
 const transform=(p,m)=>[p[0]*m[0]+p[1]*m[2]+m[4],p[0]*m[1]+p[1]*m[3]+m[5]];
 const layers=[
  {id:'clock',distanceM:9.5,anchor:[514,115],shapes:[disk(514,115,31)]},
  {id:'shelf',distanceM:7,anchor:[823,183],shapes:[rect(742,67,169,267),[[911,67],[925,76],[925,337],[911,334]]]},
  {id:'bench',distanceM:4,anchor:[483,332],shapes:[[[317,319],[626,319],[652,337],[296,337]],rect(296,337,356,13),[[314,350],[325,350],[321,462],[311,462]],[[621,350],[631,350],[637,462],[626,462]],rect(383,272,113,47)]},
  {id:'label',distanceM:1.5,anchor:[158,356],shapes:[rect(87,307,142,96),rect(153,403,8,63),[[128,466],[184,466],[192,473],[119,473]]]},
  {id:'desk',distanceM:.8,shapes:[[[51,431],[908,431],[1025,600],[-67,600]]]},
  {id:'screen',distanceM:.7,anchor:[700,387],shapes:[rect(533,290,340,218),rect(689,508,23,33),[[655,536],[751,536],[779,548],[632,548]]]},
  {id:'reading',distanceM:.3,anchor:transform([-15,0],cardMatrix),shapes:[rect(-150,-65,300,130).map(p=>transform(p,cardMatrix))]}
 ];
 for(const l of layers)l.parts=l.shapes.map(points=>({points,x0:Math.min(...points.map(p=>p[0])),x1:Math.max(...points.map(p=>p[0])),y0:Math.min(...points.map(p=>p[1])),y1:Math.max(...points.map(p=>p[1]))}));
 const targets=['reading','screen','label','bench','shelf','clock'].map(id=>{const l=layers.find(l=>l.id===id);return {id,uv:[l.anchor[0]/W,l.anchor[1]/H],distanceM:l.distanceM};});
 function inside(part,x,y){if(x<part.x0||x>part.x1||y<part.y0||y>part.y1)return false;const p=part.points;let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>y)!==(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])hit=!hit;return hit;}
 function owner(x,y){for(let i=layers.length-1;i>=0;i--)if(layers[i].parts.some(p=>inside(p,x,y)))return layers[i].id;return 'room';}
 function sampler(scene){const distances=Object.fromEntries(scene.targets.map(t=>[t.id,t.distanceM]));return (u,v)=>{const x=u*W,y=v*H;for(let i=layers.length-1;i>=0;i--){const l=layers[i];if(l.parts.some(p=>inside(p,x,y)))return distances[l.id]??l.distanceM;}return y>350?Math.min(10,1120/(y-238)):10;};}
 function path(g,points){g.beginPath();points.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();}
 function poly(g,p,fill,stroke,width=1){path(g,p);g.fillStyle=fill;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}}
 function box(g,x,y,w,h,fill,stroke,width=1){poly(g,rect(x,y,w,h),fill,stroke,width);}
 function line(g,p,colour,width=1){g.beginPath();p.forEach((a,i)=>i?g.lineTo(...a):g.moveTo(...a));g.strokeStyle=colour;g.lineWidth=width;g.stroke();}
 function gradient(g,x0,y0,x1,y1,colours){const a=g.createLinearGradient(x0,y0,x1,y1);colours.forEach((c,i)=>a.addColorStop(i/(colours.length-1),c));return a;}
 function ellipse(g,x,y,rx,ry,colour){g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=colour;g.fill();}
 function text(g,value,x,y,size=12,colour='#354743',font='sans-serif'){g.font=size+'px '+font;g.fillStyle=colour;g.fillText(value,x,y);}
 function shadow(g,points,dx=4,dy=5){poly(g,points.map(([x,y])=>[x+dx,y+dy]),'#28342c14');}
 function room(g){
  box(g,0,0,W,H,gradient(g,0,0,820,480,['#f1eee3','#e3e4da','#becbc4']));
  poly(g,[[0,0],[287,0],[287,350],[0,445]],gradient(g,0,0,287,320,['#d5dfd4','#e8e9db']));
  poly(g,[[921,0],[960,0],[960,423],[921,350]],'#a8b8ae');
  box(g,287,0,634,350,gradient(g,300,60,850,370,['#edece2','#d5ddd5']));
  line(g,[[287,0],[287,350],[921,350],[921,0]],'#aab6a961');
  // The floor's transverse joints follow reciprocal distance to one horizon.
  poly(g,[[287,350],[921,350],[960,423],[960,600],[0,600],[0,445]],gradient(g,480,350,480,600,['#c2c6b5','#cdd0bd','#b0b9a5']));
  g.save();path(g,[[287,350],[921,350],[960,423],[960,600],[0,600],[0,445]]);g.clip();
  for(let x=-700;x<=1600;x+=150)line(g,[[480+(x-480)*112/362,350],[x,600]],'#71857530',.9);
  for(let d=3.2;d<10;d+=.9){const y=238+1120/d;line(g,[[0,y],[960,y]],'#7a897b35',.9);}
  poly(g,[[0,397],[228,335],[660,495],[315,600],[0,600]],'#fff6ce29');g.restore();
  line(g,[[0,445],[287,350],[921,350],[960,423]],'#e8eade',7);
  line(g,[[0,450],[287,355],[921,355],[960,428]],'#8b9b8a66',1.5);
  // Recessed frosted window: bright surface, without artificial depth-of-field.
  const outer=[[26,40],[251,67],[251,259],[26,294]],inner=[[38,54],[239,77],[239,248],[38,279]];
  shadow(g,outer,8,5);poly(g,outer,'#566d62');poly(g,inner,gradient(g,30,60,210,260,['#f9f6df','#dfebd6','#c4d8c8']));
  g.save();path(g,inner);g.clip();
  for(let i=1;i<=2;i++){const x=38+i*201/3;line(g,[[x,54+(x-38)*23/201],[x,279-(x-38)*31/201]],'#82988a',5);line(g,[[x-1,54],[x-1,279]],'#eff1de',1);}
  line(g,[[38,166],[239,163]],'#7e9585',5);line(g,[[38,163],[239,160]],'#f4f1da',1.5);
  poly(g,[[38,54],[124,64],[239,213],[239,248],[207,253]],'#fffef123');g.restore();
  poly(g,[[20,294],[252,258],[268,266],[26,307]],'#c3d0bd','#91a591');
  line(g,[[26,307],[268,266]],'#f0eddb',2);
  // A small plant remains background decoration on the window ledge.
  ellipse(g,76,290,28,5,'#455b4a20');poly(g,[[61,269],[87,265],[83,287],[67,291]],'#ac8768');
  for(const [x,y,a] of [[68,247,-.6],[88,240,.6],[77,229,.1],[60,256,-.7],[90,254,.7]]){line(g,[[76,273],[x,y]],'#627f62',1.3);g.save();g.translate(x,y);g.rotate(a);ellipse(g,0,0,5,12,'#698569');g.restore();}
 }
 function paintClock(g){ellipse(g,517,119,33,33,'#59695815');ellipse(g,514,115,31,31,'#788d80');ellipse(g,514,115,28,28,'#f6f3df');
  for(let i=0;i<60;i++){const a=i*Math.PI/30,major=i%5===0,r=major?21:24;line(g,[[514+r*Math.sin(a),115-r*Math.cos(a)],[514+26*Math.sin(a),115-26*Math.cos(a)]],major?'#344c43':'#6f8274',major?1.4:.6);}
  line(g,[[501,106],[514,115],[529,95]],'#304940',2);ellipse(g,514,115,2,2,'#304940');
 }
 function paintShelf(g){
  box(g,742,67,169,267,gradient(g,742,60,925,330,['#8f9b85','#788b78','#617b6c']));poly(g,[[911,67],[925,76],[925,337],[911,334]],'#536f61');
  box(g,751,77,151,245,'#425c50');
  const palette=['#d4c3a0','#a8b9aa','#d9d5c3','#b9a78c','#859e94','#c4d0ba'];
  for(let row=0;row<4;row++){const y=82+row*58;for(let col=0;col<9;col++){const x=755+col*16,h=34+(col*13+row*7)%15,w=10+(col%3);box(g,x,y+46-h,w,h,palette[(col+row*2)%palette.length]);line(g,[[x+2,y+46-h+3],[x+2,y+42]],'#ffffff28');box(g,x+2,y+34,w-4,2,'#354d4345');if(col%3===0)box(g,x+2,y+38,w-4,1,'#e8e3cd');}box(g,749,y+47,157,6,'#98aa94');line(g,[[749,y+47],[906,y+47]],'#d3d8c0');}
  box(g,746,319,162,9,'#7a907b');line(g,[[742,67],[911,67],[911,334]],'#c0cbb5',1.4);
 }
 function paintBench(g){
  poly(g,layers[2].shapes[2],gradient(g,311,350,325,350,['#334d45','#5f7466']));poly(g,layers[2].shapes[3],'#526b5c');
  poly(g,layers[2].shapes[0],gradient(g,320,320,600,337,['#bfaf8c','#d1c29d']),'#a09277');box(g,296,337,356,13,gradient(g,0,337,0,350,['#a89b7e','#897e66']));line(g,[[297,338],[651,338]],'#e0d2b2',1.5);
  box(g,383,272,113,47,'#546d61');box(g,387,276,105,39,gradient(g,390,277,490,315,['#d5ddd0','#acbfb0']));
  box(g,411,303,60,10,'#b1baa7');for(let i=0;i<5;i++)line(g,[[418+i*11,305],[418+i*11,311]],'#6c8474');
  // Thin instrument tray, safely inside the bench top's shared silhouette.
  poly(g,[[523,322],[594,322],[600,330],[518,330]],'#6b7d6c');line(g,[[531,325],[583,325]],'#d8dcc7',1.5);
 }
 function paintLabel(g){box(g,153,403,8,63,'#52695c');poly(g,layers[3].shapes[2],'#496154');box(g,87,307,142,96,'#6e8170');box(g,91,311,134,88,'#eae9d9');
  line(g,[[101,322],[215,322]],'#9fae98');text(g,'01 / 02 / 03',102,337,10,'#46594c','monospace');
  for(let i=0;i<5;i++){const x=103+i*23;box(g,x,348,15,2,'#354a3d');box(g,x,348,3,22,'#354a3d');box(g,x,358,12,2,'#354a3d');box(g,x,368,15,2,'#354a3d');}
  line(g,[[103,384],[211,384]],'#71846e',.8);
 }
 function paintDesk(g){poly(g,layers[4].shapes[0],gradient(g,480,431,480,600,['#c4ae88','#ddc5a0','#c8ad87']));
  for(let i=0;i<21;i++){const y=435+i*8;line(g,[[0,y],[960,y+4]],i%3?'#7e644213':'#f5dfb52c',i%3?.7:1.5);}
  line(g,[[51,431],[908,431]],'#f3e1bc',2);line(g,[[51,434],[908,434]],'#987c5530');
  ellipse(g,702,541,102,12,'#503f2716');poly(g,rect(-150,-65,300,130).map(p=>transform(p,cardMatrix)).map(([x,y])=>[x+4,y+5]),'#58462920');
  // Pencil gives scale without adding another selectable observation target.
  line(g,[[451,538],[493,526]],'#4e655b',4);line(g,[[454,536],[490,526]],'#c6d0b6',.8);line(g,[[493,526],[500,524]],'#ad9371',3);line(g,[[498,524],[502,523]],'#3c493e',1.5);
 }
 function stripes(g,x,y,w,h,vertical,gap){for(let a=0;a<(vertical?w:h);a+=gap)box(g,x+(vertical?a:0),y+(vertical?0:a),vertical?gap/2:w,vertical?h:gap/2,'#40594f');}
 function paintScreen(g){poly(g,layers[5].shapes[2],gradient(g,630,536,780,548,['#566b62','#293f39']));box(g,689,508,23,33,gradient(g,689,0,712,0,['#233e35','#78897a','#425d51']));
  box(g,533,290,340,218,gradient(g,533,290,873,508,['#425b50','#223d34']),'#20382f',1.5);box(g,539,296,328,200,'#101f1b');box(g,543,300,320,192,'#edf0e5');
  box(g,543,300,320,27,'#d8e2d5');text(g,'AFTERIMAGE',556,318,10,'#486052','monospace');text(g,'01   02   03',778,318,8,'#486052','monospace');
  line(g,[[556,336],[848,336]],'#bdcbb8');
  text(g,'0.25   0.50   1.00   2.00',558,356,15,'#2d493b','monospace');
  for(let i=0;i<4;i++){const x=557+i*74;box(g,x,367,65,65,'#fcfcf2','#cad5c4',.7);stripes(g,x+10,379,45,40,i%2===0,3+i);}
  text(g,'E F P T O Z   2 4 6 8',558,453,13,'#2d493b','monospace');text(g,'+  −  ×  ÷     0 1 2 3 4 5 6 7 8 9',558,475,9,'#627663','monospace');
  line(g,[[534,291],[872,291]],'#8c9c8c',1);ellipse(g,702,502,1.4,1.4,'#c8d4b2');
 }
 function paintCard(g){g.save();g.transform(...cardMatrix);box(g,-150,-65,300,130,gradient(g,-150,-65,150,65,['#fff9e9','#f1e8d0']),'#c3b391');
  box(g,-136,-51,3,102,'#789083');text(g,'E  F  P  T  O  Z',-123,-24,22,'#344d42','serif');line(g,[[-123,-13],[132,-13]],'#a6b49d',.7);
  text(g,'F P T O Z   L P E D',-122,7,16,'#344d42','serif');text(g,'2  4  6  8  0    1  3  5  7  9',-122,27,11,'#455848','monospace');
  for(let i=0;i<5;i++)stripes(g,-121+i*51,36,40,13,i%2===0,2+i*.7);
  g.restore();}
 const paints={clock:paintClock,shelf:paintShelf,bench:paintBench,label:paintLabel,desk:paintDesk,screen:paintScreen,reading:paintCard};
 function artwork(scene){const c=document.createElement('canvas');c.width=scene.asset.width;c.height=scene.asset.height;const g=c.getContext('2d');g.scale(c.width/W,c.height/H);room(g);
  for(const l of layers){g.save();g.beginPath();for(const points of l.shapes){points.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();}g.clip();paints[l.id](g);g.restore();}return c;
 }
 O.office={version:'2.0',width:1440,height:900,targets,artwork,sampler,owner,layers};
})();
