/* Schematic site coordinates: east +X, south +Z, ground elevation from 1F=0. */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LabSite=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
var cfg={west:-36,east:64,north:-62,south:62,high:3.36,low:-1.59,roadWidth:5,extent:{xmin:-60,xmax:100,zmin:-90,zmax:90},notice:'地形连接关系来自现场说明；路宽、侧坡形状、停车范围与路线距离为示意，未测绘。'};
function height(x){var t=Math.max(0,Math.min(1,(x-cfg.west)/(cfg.east-cfg.west)));return cfg.high+(cfg.low-cfg.high)*t;}
function sector(x,z){if(z>58)return '南侧下坡';if(x>60)return '东侧平台一';if(z< -58)return '北侧上坡';return '西门外高地';}
function norm(x,z){var b=cfg.extent;return [(x-b.xmin)/(b.xmax-b.xmin),(z-b.zmin)/(b.zmax-b.zmin)];}
function loop(){
 var vertices=[[cfg.west,0],[cfg.west,cfg.south],[cfg.east,cfg.south],[cfg.east,cfg.north],[cfg.west,cfg.north],[cfg.west,0]],lengths=[],total=0;
 for(var i=1;i<vertices.length;i++){var n=Math.hypot(vertices[i][0]-vertices[i-1][0],vertices[i][1]-vertices[i-1][1]);lengths.push(n);total+=n;}
 var turns=[];lengths.reduce(function(s,n,i){s+=n;if(i<lengths.length-1)turns.push(s);return s;},0);
 var distances=new Set([0]);for(var d=2;d<total-.01;d+=2)distances.add(d);
 turns.forEach(function(t){for(var dd=t-5;dd<=t+5+.001;dd+=.5)if(dd>0&&dd<total)distances.add(Number(dd.toFixed(3)));});
 // Replace coarse samples within a corner zone with 0.5 m samples anchored on that corner.
 var samples=Array.from(distances).filter(function(d){return !turns.some(function(t){return Math.abs(d-t)<=5.001&&Math.abs((d-(t-5))*2-Math.round((d-(t-5))*2))>.001;});}).sort(function(a,b){return a-b;});
 function at(s){var acc=0;for(var i=0;i<lengths.length;i++){if(s<=acc+lengths[i]+1e-8){var t=(s-acc)/lengths[i],a=vertices[i],b=vertices[i+1];return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];}acc+=lengths[i];}return vertices[0];}
 var points=samples.map(function(s,i){var p=at(s),xy=norm(p[0],p[1]);return {id:'LOOP-CCW-P'+String(i+1).padStart(3,'0'),seq:i+1,x:xy[0],y:xy[1],coordSpace:'site',worldEast:p[0],worldSouth:p[1],elevation:height(p[0]),distance:s,sector:sector(p[0],p[1]),dense:turns.some(function(t){return Math.abs(s-t)<=5.001;})};});
 return {id:'LX-PRE-LOOP-CCW',code:'LOOP-CCW',floor:2,kind:'outside',coordSpace:'site',elevation:null,priority:'环楼',freqs:[107.8,514],step:2,seconds:40,length:total,closed:true,vertices:vertices,title:'逆时针环楼 · 西门出发',name:'逆时针环楼 · 西→南→东→北→西',facade:'环楼',line:'阴影衰落',purpose:'比较四侧与转角的电平变化；记录坡地、树木、停车影响，后续分段分析。',anchor:'从西门外横向参照线出发，先向南，沿南侧下坡到东侧平台一（DUT立牌），再经北侧上坡回西门。路线与路宽为示意；现场用门框/墙角、道路边和卷尺校核，点位累计距离按实际路线更新。首末复测同一参考位置，闭合点不计新空间样本。',points:points};
}
function map(ctx,outline,route,active){
 var w=ctx.canvas.width,h=ctx.canvas.height,b=cfg.extent;function P(x,z){var p=norm(x,z);return [p[0]*w,p[1]*h];}function rect(x,z,dx,dz,color){var p=P(x,z);ctx.fillStyle=color;ctx.fillRect(p[0],p[1],dx/(b.xmax-b.xmin)*w,dz/(b.zmax-b.zmin)*h);}
 ctx.fillStyle='#eaf0e5';ctx.fillRect(0,0,w,h);rect(-44,58,133,27,'#d7dee4');rect(-46,-81,135,23,'#dce8e0');rect(55,-58,18,116,'#e8dcc8');
 ctx.strokeStyle='#b6c1ca';ctx.lineWidth=26;ctx.beginPath();route.vertices.forEach(function(p,i){var q=P(...p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.stroke();
 var o=outline['2'],cx=o.bbox[0]+o.bbox[2]/2,cy=o.bbox[1]+o.bbox[3]/2;ctx.beginPath();o.poly.forEach(function(p,i){var q=P(-(p[1]-cy)*.10339,(p[0]-cx)*.10339);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.closePath();ctx.fillStyle='#466077';ctx.fill();ctx.strokeStyle='#183950';ctx.lineWidth=3;ctx.stroke();
 function text(t,x,z,color,size){var p=P(x,z);ctx.font=(size||19)+'px Microsoft YaHei';ctx.fillStyle=color||'#244358';ctx.fillText(t,...p);}
 text('北 N ↑',-55,-84,'#16324a',25);text('东 E →',70,-84);text('令希图书馆',-17,0,'white',25);text('西门起点 +3.36 m',-58,6,'#a13a18',16);text('南侧：开阔停车区（范围示意）',-28,79);text('北侧：道路 / 绿地（示意）',-28,-76);text('平台一',67,5,'#6b4c20',17);text('DUT立牌',67,11,'#6b4c20',16);text('−1.59 m',67,17,'#6b4c20',16);
 route.points.forEach(function(p,i){var q=[p.x*w,p.y*h];ctx.fillStyle=p.dense?'#b45309':'#0369a1';ctx.beginPath();ctx.arc(...q,3,0,7);ctx.fill();if(i%15===0){ctx.font='13px sans-serif';ctx.fillStyle='#183950';ctx.fillText(String(p.seq),q[0]+5,q[1]-5);}});
 for(var j=10;j<route.points.length;j+=35){var p=route.points[j],n=route.points[(j+2)%route.points.length],a=Math.atan2(n.y-p.y,n.x-p.x),x=p.x*w,y=p.y*h;ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(-7,-6);ctx.lineTo(-7,6);ctx.closePath();ctx.fillStyle='#dc2626';ctx.fill();ctx.restore();}
 if(active){ctx.strokeStyle='#dc2626';ctx.lineWidth=4;ctx.beginPath();ctx.arc(active.x*w,active.y*h,12,0,7);ctx.stroke();}
 ctx.font='17px Microsoft YaHei';ctx.fillStyle='#6b4d28';ctx.fillText('示意总平面 · 非卫星地图 / 非测绘 · 转角棕点为0.5m加密候选',20,h-20);
}
function build(env){
 var T=env.THREE,g=new T.Group(),labels=new T.Group(),bottom=Number.isFinite(env.base)?env.base:-5.49;g.name='schematic-site';labels.name='场地说明';labels.visible=false;g.add(labels);g.userData.labels=labels;
 function patch(x0,x1,z0,z1,color,yfun,surface){var yy=yfun||height,vs=[x0,yy(x0),z0,x1,yy(x1),z0,x1,yy(x1),z1,x0,yy(x0),z1],indices=[0,2,1,0,3,2];if(!surface){vs.push(x0,bottom,z0,x1,bottom,z0,x1,bottom,z1,x0,bottom,z1);indices.push(0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7,4,5,6,4,6,7);}var geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vs,3));geo.setIndex(indices);geo=geo.toNonIndexed();geo.computeVertexNormals();var mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:color,side:T.DoubleSide,roughness:1}));mesh.name=surface?'道路铺面':'落地地形实体';g.add(mesh);}
 patch(-90,cfg.west,-110,110,0xa8bb9a,function(){return cfg.high;});
 // Fill the west approach up to the actual recessed facade, not a fixed x=-27.
 // Sweep the registered footprint from north to south. Each closed prism stops
 // at the westernmost wall, leaving the enclosed 1F and its atria untouched.
 var footprint=env.footprint;
 if(footprint&&footprint.length>2){
  var westGround=new T.Group();westGround.name='西门至建筑轮廓连续落地地面';g.add(westGround);
  var cuts=Array.from(new Set([-54,54].concat(footprint.map(function(p){return p[1];}).filter(function(z){return z> -54&&z<54;})))).sort(function(a,b){return a-b;});
  function boundary(edge,z){var a=edge[0],b=edge[1];return a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]);}
  for(var k=1;k<cuts.length;k++){
   var za=cuts[k-1],zb=cuts[k],zm=(za+zb)/2;if(zb-za<1e-7)continue;
   var edges=footprint.map(function(a,i){return [a,footprint[(i+1)%footprint.length]];}).filter(function(e){return Math.min(e[0][1],e[1][1])<zm&&Math.max(e[0][1],e[1][1])>zm;});
   edges.sort(function(a,b){return boundary(a,zm)-boundary(b,zm);});
   var xa=edges.length?boundary(edges[0],za):-27,xb=edges.length?boundary(edges[0],zb):-27;
   var poly=[[cfg.west,za],[xa,za],[xb,zb],[cfg.west,zb]],shape=new T.Shape();
   poly.forEach(function(p,i){i?shape.lineTo(p[0],-p[1]):shape.moveTo(p[0],-p[1]);});shape.closePath();
   var mesh=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:cfg.high-bottom,bevelEnabled:false}),new T.MeshStandardMaterial({color:Math.abs(zm)<10?0xd7d2c7:0xa8bb9a,roughness:.95}));
   mesh.rotation.x=-Math.PI/2;mesh.position.y=bottom;mesh.name='西侧地面实体';westGround.add(mesh);
  }
 }else patch(cfg.west,-27,-54,54,0xa8bb9a,function(){return cfg.high;});
 patch(cfg.west,cfg.east,-100,-54,0xb5c5a8);patch(cfg.west,cfg.east,54,100,0xbfc7c2);
 [-1,1].forEach(function(s){patch(cfg.west,cfg.east,s*62-2.5,s*62+2.5,0xc9ceca,function(x){return height(x)+.035;},true);});
 patch(-38.5,-33.5,-65,65,0xc9ceca,function(){return cfg.high+.04;},true);
 patch(61.5,66.5,-65,65,0xd6cdbb,function(){return cfg.low;});
 patch(cfg.east,125,-110,-33,0xb5c5a8,function(){return cfg.low;});patch(cfg.east,125,33,110,0xbfc7c2,function(){return cfg.low;});
 // South parking stripes are an environmental cue only; no invented surrounding building volumes.
 for(var x=-25;x<51;x+=6){var vs=[new T.Vector3(x,height(x)+.06,74),new T.Vector3(x,height(x)+.06,80)];g.add(new T.Line(new T.BufferGeometry().setFromPoints(vs),new T.LineBasicMaterial({color:0xd8dbd6})));}
 function label(text,x,y,z){var c=document.createElement('canvas');c.width=768;c.height=96;var a=c.getContext('2d');a.fillStyle='rgba(255,255,255,.94)';a.fillRect(0,0,768,96);a.strokeStyle='#cbd8dd';a.strokeRect(1,1,766,94);a.fillStyle='#365965';a.font='28px Microsoft YaHei';a.textAlign='center';a.fillText(text,384,59);var spr=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),depthTest:false}));spr.position.set(x,y,z);spr.scale.set(35,4.4,1);labels.add(spr);}
 label('南侧开阔停车区 · 范围示意',10,height(10)+3,87);label('北侧道路 / 绿地 · 未建周边楼栋',10,height(10)+3,-85);label('西门高地 +3.36 m',-43,7,0);label('平台一 · DUT立牌 −1.59 m',64,2,-20);
 return g;
}
return {config:cfg,height:height,loop:loop,map:map,build:build};
});
