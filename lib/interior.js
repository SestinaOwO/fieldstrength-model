/* Registered interior geometry is shared by rendering, route checks and import.
 * Dimensions marked schematic in plans/interior.json are not surveyed values.
 */
(function(root){
  'use strict';
  var I=root.INTERIOR;
  if(!I)throw new Error('缺少 plans/interior.js，请把 plans 和 lib 文件夹一起上传。');
  function attach(outline){
    Object.keys(I.floors).forEach(function(f){
      var d=I.floors[f],o=outline[f];
      if(d.footprint)o.poly=d.footprint;
      o.interior=d;
      o.atria=d.atria.map(function(a){return a.poly;});
      o.excluded=d.excluded;
      o.barriers=d.walls.concat(d.partitions).filter(function(w){return w.kind!=='railing';});
      o.scale=.10339;
    });
  }
  function pointSegment(p,a,b){
    var dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy;
    var t=den?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)):0;
    return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
  }
  function build(ctx,level){
    var T=root.THREE,d=I.floors[level],o=ctx.outline[level],group=new T.Group();group.name='室内结构';
    var walls=new T.Group(),stairs=new T.Group(),labels=new T.Group();
    walls.name='墙、幕墙与栏杆';stairs.name='楼梯与平台';labels.name='楼梯编号';
    var base=ctx.floorY(level),h=ctx.height,scale=ctx.scale;
    var mat={wall:new T.MeshStandardMaterial({color:0xe6dcc9,roughness:.9,transparent:true,opacity:.85,side:T.DoubleSide}),
      service:new T.MeshStandardMaterial({color:0xb2bfc0,roughness:.9,transparent:true,opacity:.78}),
      core:new T.MeshStandardMaterial({color:0xc3c7bc,roughness:.9,transparent:true,opacity:.78}),
      glass:new T.MeshStandardMaterial({color:0x88b7c5,roughness:.24,metalness:.08,transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide}),
      frame:new T.MeshStandardMaterial({color:0x506d76,roughness:.75}),
      stair:new T.MeshStandardMaterial({color:0xc7b99b,roughness:.8}),
      door:new T.MeshStandardMaterial({color:0x8ba7ab,roughness:.7,transparent:true,opacity:.38,depthWrite:false})};
    mat.exterior=new T.MeshStandardMaterial({color:0xb97564,roughness:.9,transparent:true,opacity:.64,side:T.DoubleSide,depthWrite:false});
    function beam(parent,a,b,y,height,width,m){
      var x=ctx.wx(a[0],a[1]),z=ctx.wz(a[0],a[1]),u=ctx.wx(b[0],b[1]),v=ctx.wz(b[0],b[1]);
      var len=Math.hypot(u-x,v-z);if(len<.005||height<.005)return;
      var mesh=new T.Mesh(new T.BoxGeometry(len,height,width),m);
      mesh.position.set((x+u)/2,y+height/2,(z+v)/2);mesh.rotation.y=-Math.atan2(v-z,u-x);parent.add(mesh);return mesh;
    }
    function frame(a,b,y,hh){
      beam(walls,a,b,y,.05,.08,mat.frame);beam(walls,a,b,y+hh-.05,.05,.08,mat.frame);
      var n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])*scale/2.4));
      for(var k=0;k<=n;k++){var t=k/n,p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
        var x=ctx.wx(p[0],p[1]),z=ctx.wz(p[0],p[1]);
        var m=new T.Mesh(new T.BoxGeometry(.06,hh,.06),mat.frame);m.position.set(x,y+hh/2,z);walls.add(m);}
    }
    function drawWall(w){
      var a=w.a,b=w.b;
      if(w.kind==='glass'){
        beam(walls,a,b,base,h,.065,mat.glass);frame(a,b,base,h);return;
      }
      if(w.kind==='railing'){
        frame(a,b,base,1.2);
        beam(walls,a,b,base+.5,.035,.05,mat.frame);return;
      }
      // Photo 3353 shows windows in the western A/B walls. Exact sizes are
      // unavailable: use a schematic central window per floor, stated in the UI.
      var west=/中庭/.test(w.name)&&Math.abs(a[1]-b[1])<.02 &&
        a[1]>Math.max.apply(null,d.partitions.filter(function(p){return p.name===w.name;}).map(function(p){return p.a[1];}))-.02;
      if(west&&Math.hypot(a[0]-b[0],a[1]-b[1])*scale>5){
        var p=[a[0]+(b[0]-a[0])*.27,a[1]],q=[a[0]+(b[0]-a[0])*.73,b[1]];
        beam(walls,a,p,base,h,w.width,mat.wall);beam(walls,q,b,base,h,w.width,mat.wall);
        beam(walls,p,q,base,1.0,w.width,mat.wall);beam(walls,p,q,base+2.25,Math.max(.1,h-2.25),w.width,mat.wall);
        beam(walls,p,q,base+1,1.25,.06,mat.glass);frame(p,q,base+1,1.25);
      }else beam(walls,a,b,base,h,w.width||.2,mat[w.kind]||mat.wall);
    }
    // Thin perimeter walls preserve the old translucent brick envelope.
    // Only the confirmed eastern central curtain wall is treated as glass;
    // do not invent glass bands around every facade.
    o.poly.forEach(function(a,k){var b=o.poly[(k+1)%o.poly.length];
      var eastCentral=Number(level)>1&&Math.abs(a[1]-b[1])<1.5&&Math.abs(a[1]-271)<2&&Math.min(a[0],b[0])>645&&Math.max(a[0],b[0])<835;
      beam(walls,a,b,base,h,eastCentral?.06:.24,eastCentral?mat.glass:mat.exterior);
      if(eastCentral)frame(a,b,base,h);
    });
    d.walls.concat(d.partitions).forEach(drawWall);
    d.doors.forEach(function(door){
      var hh=Math.min(h-.15,door.height||2.1);
      if(door.kind==='glass'){
        beam(walls,door.a,door.b,base+hh,h-hh,.065,mat.glass);frame(door.a,door.b,base,h);
        var a=door.a,b=door.b,dx=b[0]-a[0],dz=b[1]-a[1];
        // Part-open glass leaf makes the terrace entrance distinct from glazing.
        var end=[a[0]+dx*.85-dz*.45,a[1]+dz*.85+dx*.45];
        var leaf=beam(walls,a,end,base,hh,.065,mat.glass);if(leaf)leaf.name=door.name;
        beam(walls,a,end,base+hh,.05,.08,mat.frame);
        var handle=[a[0]+(end[0]-a[0])*.82,a[1]+(end[1]-a[1])*.82];
        beam(walls,handle,[handle[0]+dx*.08,handle[1]+dz*.08],base+1,.06,.06,mat.frame);return;
      }
      beam(walls,door.a,door.b,base+hh,h-hh,.22,mat.wall);
      // A short leaf indicates an entrance without sealing the whole doorway.
      var a=door.a,b=door.b,p=[a[0]+(b[0]-a[0])*.2,a[1]+(b[1]-a[1])*.2];
      beam(walls,a,p,base,hh,.045,mat.door);
    });
    function platform(poly,y,m,parent){
      var shape=new T.Shape();poly.forEach(function(p,k){var x=ctx.wx(p[0],p[1]),z=ctx.wz(p[0],p[1]);k?shape.lineTo(x,-z):shape.moveTo(x,-z);});shape.closePath();
      var mesh=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.10,bevelEnabled:false}),m);
      mesh.rotation.x=-Math.PI/2;mesh.position.y=y-.1;(parent||stairs).add(mesh);
    }
    function label(text,p,y){
      var c=document.createElement('canvas');c.width=256;c.height=80;var g=c.getContext('2d');
      g.fillStyle='rgba(15,23,42,.92)';g.fillRect(0,0,256,80);g.strokeStyle='#e7b661';g.lineWidth=3;g.strokeRect(2,2,252,76);
      g.fillStyle='#ffe1a3';g.font='bold 29px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text,128,40);
      var tex=new T.CanvasTexture(c),spr=new T.Sprite(new T.SpriteMaterial({map:tex,depthTest:false}));
      spr.position.set(ctx.wx(p[0],p[1]),y,ctx.wz(p[0],p[1]));spr.scale.set(4.5,1.4,1);spr.renderOrder=8;labels.add(spr);
    }
    d.stairs.forEach(function(s){
      var p=s.flight,x0=Math.min.apply(null,p.map(function(p){return p[0];})),x1=Math.max.apply(null,p.map(function(p){return p[0];})),
          y0=Math.min.apply(null,p.map(function(p){return p[1];})),y1=Math.max.apply(null,p.map(function(p){return p[1];}));
      // Two parallel flights, 14 treads each, and a half-floor landing. The
      // tread run is fitted to the guide drawing; only the vertical 28x.12 is confirmed.
      var alongX=s.axis==='x',start=alongX?x0:y0,end=alongX?x1:y1;
      var mid=alongX?(y0+y1)/2:(x0+x1)/2;
      var stairBase=Number(level)===6?base-h:base;
      for(var flight=0;flight<2;flight++)for(var k=0;k<14;k++){
        var t0=flight===0?k/16:(13-k)/16,t1=flight===0?(k+1)/16:(14-k)/16;
        var lo=start+(end-start)*t0,hi=start+(end-start)*t1;
        var q=alongX?[[lo,flight?mid:y0],[hi,flight?mid:y0],[hi,flight?y1:mid],[lo,flight?y1:mid]]:
          [[flight?mid:x0,lo],[flight?x1:mid,lo],[flight?x1:mid,hi],[flight?mid:x0,hi]];
        platform(q,stairBase+(flight*14+k+1)*h/28,mat.stair);
      }
      var land=alongX?[[start+(end-start)*.875,y0],[end,y0],[end,y1],[start+(end-start)*.875,y1]]:
        [[x0,start+(end-start)*.875],[x1,start+(end-start)*.875],[x1,end],[x0,end]];
      platform(land,stairBase+h/2,mat.stair);
      var center=[(s.poly[0][0]+s.poly[2][0])/2,(s.poly[0][1]+s.poly[2][1])/2];
      label(s.id,center,base+.65);
    });
    if(d.spiral){
      var sp=d.spiral,xc=ctx.wx(sp.center[0],sp.center[1]),zc=ctx.wz(sp.center[0],sp.center[1]);
      for(var j=0;j<28;j++){
        var a0=j/28*Math.PI*2,a1=(j+1)/28*Math.PI*2,sh=new T.Shape();
        sh.moveTo(.25*Math.cos(a0),.25*Math.sin(a0));sh.lineTo(sp.radius*Math.cos(a0),sp.radius*Math.sin(a0));
        sh.absarc(0,0,sp.radius,a0,a1,false);sh.lineTo(.25*Math.cos(a1),.25*Math.sin(a1));sh.closePath();
        var tread=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:.08,bevelEnabled:false}),mat.stair);
        tread.rotation.x=-Math.PI/2;tread.position.set(xc,base+(j+1)*h/28,zc);stairs.add(tread);
      }
      var pole=new T.Mesh(new T.CylinderGeometry(.15,.15,h,12),mat.frame);pole.position.set(xc,base+h/2,zc);stairs.add(pole);
      label('D · 旋梯',sp.center,base+.65);
    }
    labels.visible=false;
    group.add(walls,stairs,labels);group.userData={walls:walls,stairs:stairs,labels:labels};
    return group;
  }
  function overlay(ctx,outline,level,w,h){
    var d=I.floors[level];
    function xy(p){var q=root.LabMeasure.toImage(outline,p);return [q[0]*w,q[1]*h];}
    function fill(poly,color){ctx.beginPath();poly.forEach(function(p,k){var q=xy(p);k?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]);});ctx.closePath();ctx.fillStyle=color;ctx.fill();}
    d.atria.forEach(function(a){fill(a.poly,'rgba(14,165,233,.23)');});
    d.excluded.filter(function(e){return e.kind==='service'||e.kind==='core';}).forEach(function(e){fill(e.poly,'rgba(100,116,139,.22)');});
    d.walls.concat(d.partitions).forEach(function(s){var a=xy(s.a),b=xy(s.b);ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
      ctx.strokeStyle=s.kind==='glass'?'#00a7c8':s.kind==='railing'?'#087d8b':'#b96515';ctx.lineWidth=s.kind==='railing'?2:2.5;
      ctx.setLineDash(s.kind==='railing'?[5,4]:[]);ctx.stroke();ctx.setLineDash([]);});
    d.stairs.forEach(function(s){fill(s.poly,'rgba(245,158,11,.26)');var a=xy(s.poly[0]),b=xy(s.poly[2]);
      ctx.fillStyle='#78350f';ctx.font='bold 12px sans-serif';ctx.textAlign='center';ctx.fillText(s.id,(a[0]+b[0])/2,(a[1]+b[1])/2);});ctx.textAlign='start';
  }
  root.LabInterior={attach:attach,build:build,overlay:overlay,pointSegment:pointSegment};
})(typeof globalThis!=='undefined'?globalThis:this);
