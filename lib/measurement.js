/* Shared geometry and CSV rules. Works offline in the browser and in Node checks. */
(function(root, factory){
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LabMeasure = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function(){
  'use strict';
  function finite(v){ return typeof v === 'number' && Number.isFinite(v); }
  function floorNumber(v){
    var m = String(v == null ? '' : v).trim().match(/^(?:F\s*)?([1-6])\s*(?:F|层|楼)?$/i);
    return m ? Number(m[1]) : null;
  }
  function toPage(o, x, y){
    var f = o.fit || [1,0,0];
    return [x * o.page[0] * f[0] + f[1], y * o.page[1] * f[0] + f[2]];
  }
  function toImage(o, p){
    var f = o.fit || [1,0,0];
    return [(p[0] - f[1]) / f[0] / o.page[0], (p[1] - f[2]) / f[0] / o.page[1]];
  }
  function inPolygon(p, poly){
    var hit = false;
    for (var i=0,j=poly.length-1; i<poly.length; j=i++){
      var a=poly[j], b=poly[i], cross=(p[0]-a[0])*(b[1]-a[1])-(p[1]-a[1])*(b[0]-a[0]);
      if (Math.abs(cross)<1e-6 && p[0]>=Math.min(a[0],b[0])-1e-6 && p[0]<=Math.max(a[0],b[0])+1e-6 && p[1]>=Math.min(a[1],b[1])-1e-6 && p[1]<=Math.max(a[1],b[1])+1e-6) return true;
      if ((a[1]>p[1]) !== (b[1]>p[1]) && p[0] < (b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]) hit=!hit;
    }
    return hit;
  }
  function area(o,p){
    if (!inPolygon(p,o.poly)) return 'outside';
    if ((o.holes||[]).some(function(h){return inPolygon(p,h);})) return 'terrace';
    if ((o.atria||[]).some(function(h){return inPolygon(p,h);})) return 'void';
    var reserved=(o.excluded||[]).find(function(e){return inPolygon(p,e.poly);});
    if(reserved)return reserved.kind;
    if((o.barriers||[]).some(function(w){return segmentDistance(p,w.a,w.b)<(w.width||.2)/(o.scale||.10339)/2;}))return 'wall';
    return 'indoor';
  }
  function segmentDistance(p,a,b){
    var dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy;
    var t=den?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)):0;
    return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
  }
  function accepts(o,p,kind){ return area(o,p) === kind; }
  function cross(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
  function segmentGap(a,b,c,d){
    var ab1=cross(a,b,c),ab2=cross(a,b,d),cd1=cross(c,d,a),cd2=cross(c,d,b);
    if(ab1*ab2<0&&cd1*cd2<0)return 0;
    return Math.min(segmentDistance(a,c,d),segmentDistance(b,c,d),segmentDistance(c,a,b),segmentDistance(d,a,b));
  }
  function route(o,a,b,step,scale,kind){
    if (!a || !b) throw new Error('请先在图上依次点击起点、终点。');
    if (!finite(step) || step<0.1 || step>20) throw new Error('点距请填 0.1–20 m。');
    var pa=toPage(o,a[0],a[1]), pb=toPage(o,b[0],b[1]);
    var length=Math.hypot(pb[0]-pa[0],pb[1]-pa[1])*scale;
    if (length<0.1 || length>300) throw new Error('路线长度需要在 0.1–300 m 之间。');
    if(kind==='indoor'&&(o.barriers||[]).some(function(w){return segmentGap(pa,pb,w.a,w.b)<(w.width||.2)/(o.scale||.10339)/2;}))
      throw new Error('路线穿过墙体或玻璃幕墙，请从门洞通过或分段重画。');
    // Check between samples too, so a line cannot bridge a narrow courtyard or terrace.
    var count=Math.max(1,Math.ceil(length/0.15));
    for(var i=0;i<=count;i++){
      var t=i/count, p=[pa[0]+(pb[0]-pa[0])*t,pa[1]+(pb[1]-pa[1])*t];
      if(!accepts(o,p,kind)) throw new Error(kind==='indoor' ? '路线经过楼外、挑空、墙体、楼梯或附属房间，请分段重画。' : '路线与所选位置类型不符，请检查起终点或拆成多条线。');
    }
    var n=Math.floor((length+1e-8)/step)+1, points=[];
    for(var k=0;k<n;k++){
      var f=k*step/length;
      points.push({seq:k+1,x:a[0]+(b[0]-a[0])*f,y:a[1]+(b[1]-a[1])*f,distance:k*step});
    }
    return {points:points,length:length,span:(n-1)*step};
  }
  function csvTable(text){
    var rows=[],row=[],cell='',quoted=false;
    text=String(text).replace(/^\ufeff/,'');
    for(var i=0;i<text.length;i++){
      var c=text[i];
      if(quoted){
        if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else quoted=false;}else cell+=c;
      }else if(c==='"' && cell==='') quoted=true;
      else if(c===','){row.push(cell);cell='';}
      else if(c==='\n'||c==='\r'){
        if(c==='\r'&&text[i+1]==='\n')i++;
        row.push(cell); if(row.some(function(s){return s.trim();}))rows.push(row); row=[];cell='';
      }else cell+=c;
    }
    if(quoted)throw new Error('CSV 引号没有闭合，请重新从采集工具导出。');
    row.push(cell);if(row.some(function(s){return s.trim();}))rows.push(row);
    return rows;
  }
  function readings(text,outline){
    var table=csvTable(text), head=table.shift()||[];
    head=head.map(function(s){return s.trim();});
    var required=['楼层','平面图x','平面图y','电平dBμV'];
    if(required.some(function(k){return head.indexOf(k)<0;}))throw new Error('请选择采集工具导出的测量 CSV；布点清单没有实测电平，不能导入为实测数据。');
    function get(c,key){var i=head.indexOf(key);return i<0?'':String(c[i]||'').trim();}
    function num(s){return s===''?NaN:Number(s);}
    var rows=[],rejected={};
    function reject(reason){rejected[reason]=(rejected[reason]||0)+1;}
    table.forEach(function(c,index){
      var fl=floorNumber(get(c,'楼层')),x=num(get(c,'平面图x')),y=num(get(c,'平面图y')),v=num(get(c,'电平dBμV'));
      if(!fl){reject('楼层不明确（需 1F–6F）');return;}
      var coord=get(c,'坐标系')||'floorplan',we=num(get(c,'模型东向m')),ws=num(get(c,'模型南向m')),siteX=x,siteY=y;
      if(!['floorplan','site'].includes(coord)){reject('坐标系无效');return;}
      if(coord==='site'){
        if(!finite(we)||!finite(ws)||Math.abs(we)>500||Math.abs(ws)>500){reject('场地坐标无效');return;}
        var b=outline['2'].bbox,pp=[b[0]+b[2]/2+ws/.10339,b[1]+b[3]/2-we/.10339],xy=toImage(outline[String(fl)],pp);x=xy[0];y=xy[1];
      }else if(!finite(x)||!finite(y)||x<0||x>1||y<0||y>1){reject('缺少有效的平面图位置');return;}
      if(!finite(v)){reject('缺少有效电平');return;}
      var o=outline[String(fl)],p=toPage(o,x,y),kind=get(c,'位置类型')||'indoor';
      var aliases={'室内':'indoor','室外参考':'outside','露台':'terrace'};kind=aliases[kind]||kind;
      if(!['indoor','outside','terrace'].includes(kind)){reject('位置类型无效');return;}
      var z=num(get(c,'参考标高m'));
      if(coord==='site'&&kind!=='outside'){reject('场地坐标只接受室外测点');return;}
      if(kind!=='indoor'&&!finite(z)){reject('室外或露台缺少参考标高');return;}
      if(!accepts(o,p,kind)){reject('位置不在对应楼层的有效区域');return;}
      var freqText=get(c,'频率MHz'),freq=num(freqText);
      if(freqText&&(!finite(freq)||freq<=0)){reject('频率无效');return;}
      rows.push({floor:fl,x:x,y:y,px:p[0],py:p[1],v:v,freq:freqText?String(freq):'未标频率',
        building:get(c,'楼栋/路段')||get(c,'地点')||'未标楼栋',site:get(c,'地点'),
        sid:get(c,'测段ID')||'未标测段',seq:get(c,'序号')||String(index+1),
        planId:get(c,'计划点ID'),time:get(c,'时间'),note:get(c,'点备注'),tags:get(c,'标签'),sessionNote:get(c,'测段备注'),
        kind:kind,elevation:finite(z)?z:null,coordSpace:coord,worldEast:finite(we)?we:null,worldSouth:finite(ws)?ws:null,siteX:coord==='site'?siteX:null,siteY:coord==='site'?siteY:null,distance:finite(num(get(c,'沿线累计距离m')))?num(get(c,'沿线累计距离m')):null,sector:get(c,'环楼分段')});
    });
    return {rows:rows,rejected:rejected,total:table.length};
  }
  function cell(s){s=s==null?'':String(s);return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}
  function csv(rows){return '\ufeff'+rows.map(function(r){return r.map(cell).join(',');}).join('\r\n');}
  return {floorNumber:floorNumber,toPage:toPage,toImage:toImage,inPolygon:inPolygon,area:area,route:route,csvTable:csvTable,readings:readings,csv:csv};
});
