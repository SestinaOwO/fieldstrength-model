/* Roof surfaces derive from the registered floor outlines, not bounding boxes. */
(function(root){
'use strict';
function cross(a,b,p){return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);}
function clip(poly,a,b,inside){var out=[];for(var i=0;i<poly.length;i++){var p=poly[i],q=poly[(i+1)%poly.length],u=cross(a,b,p),v=cross(a,b,q),ok=inside?u>=-1e-7:u<=1e-7,next=inside?v>=-1e-7:v<=1e-7;if(ok)out.push(p);if(ok!==next){var t=u/(u-v);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}}return out;}
function area(p){return Math.abs(p.reduce(function(s,a,i){var b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0];},0))/2;}
function subtract(poly,tri){var t=tri.slice();if(cross(t[0],t[1],t[2])<0)t.reverse();var rest=poly,out=[];for(var i=0;i<3&&rest.length>=3;i++){var outside=clip(rest,t[i],t[(i+1)%3],false);if(outside.length>=3&&area(outside)>1e-6)out.push(outside);rest=clip(rest,t[i],t[(i+1)%3],true);}return out;}
function triangulate(T,poly,holes){var contour=poly.map(function(p){return new T.Vector2(p[0],p[1]);}),hh=(holes||[]).map(function(h){return h.map(function(p){return new T.Vector2(p[0],p[1]);});}),all=poly.concat.apply(poly,holes||[]);return T.ShapeUtils.triangulateShape(contour,hh).map(function(ids){return ids.map(function(i){return all[i];});});}
function difference(T,poly,holes,cover){var pieces=triangulate(T,poly,holes);if(!cover)return pieces;triangulate(T,cover,[]).forEach(function(tri){var x0=Math.min(...tri.map(p=>p[0])),x1=Math.max(...tri.map(p=>p[0])),y0=Math.min(...tri.map(p=>p[1])),y1=Math.max(...tri.map(p=>p[1]));pieces=pieces.flatMap(function(p){if(p.every(q=>q[0]<=x0)||p.every(q=>q[0]>=x1)||p.every(q=>q[1]<=y0)||p.every(q=>q[1]>=y1))return [p];return subtract(p,tri);});});return pieces;}
function build(ctx){var T=root.THREE,o=ctx.outline,g=new T.Group();g.name='roof';
 function add(polys,level,name,glass){var group=new T.Group();group.name=name;group.userData.roofLevel=level;var mat=new T.MeshStandardMaterial(glass?{color:0x9ac8cf,roughness:.25,transparent:true,opacity:.5,side:T.DoubleSide,depthWrite:false}:{color:0xc8c9be,roughness:.95,side:T.DoubleSide});
  polys.forEach(function(poly){if(area(poly)<1e-6)return;var shape=new T.Shape();poly.forEach(function(p,i){var x=ctx.wx(p[0],p[1]),z=-ctx.wz(p[0],p[1]);i?shape.lineTo(x,z):shape.moveTo(x,z);});shape.closePath();var geo=glass?new T.ShapeGeometry(shape):new T.ExtrudeGeometry(shape,{depth:.28,bevelEnabled:false}),mesh=new T.Mesh(geo,mat);mesh.rotation.x=-Math.PI/2;mesh.position.y=ctx.floorY(level)+ctx.height+(glass?.1:-.18);group.add(mesh);});g.add(group);
 }
 add(difference(T,o['6'].poly,o['6'].atria||[]),6,'六层顶部屋面',false);
 add(difference(T,o['5'].poly,(o['5'].holes||[]).concat(o['5'].atria||[]),o['6'].poly),5,'五层南北翼外露屋面',false);
 (o['5'].holes||[]).forEach(function(h,i){add(difference(T,h,(o['4'].atria||[]).filter(function(a){return a.every(p=>p[0]>=Math.min(...h.map(q=>q[0]))&&p[0]<=Math.max(...h.map(q=>q[0]))&&p[1]>=Math.min(...h.map(q=>q[1]))&&p[1]<=Math.max(...h.map(q=>q[1])));})),4,'四层顶部露台地面 '+(i+1),false);});
 [6,4].forEach(function(level){(o[String(level)].interior.atria||[]).filter(function(a){return level===6?/[AB]/.test(a.id):/[CD]/.test(a.id);}).forEach(function(a){add([a.poly],level,a.id+' 中庭玻璃顶',true);});});
 g.visible=true;return g;
}
root.LabRoof={build:build,difference:difference,area:area};
})(globalThis);
