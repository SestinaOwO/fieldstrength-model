/* Route planning and measured points. Geometry stays in index.html. */
'use strict';
var LM = LabMeasure;
var PLAN_ROUTES = [], PLAN_ACTIVE = null;
var MEASURED = { rows: [], rejected: {}, total: 0, building: '', sid: '*', freq: '', meshes: [] };
function escapeUI(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function node(id){return document.getElementById(id);}
function unique(a){return Array.from(new Set(a));}
function notice(text){node('workflowStatus').textContent=text;document.dispatchEvent(new CustomEvent('lab4:notice',{detail:text}));}
function downloadText(text,name,mime){
  var url=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'}));
  var a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(function(){URL.revokeObjectURL(url);},1500);
}
function disposeGroup(group){
  if(!group)return;scene.remove(group);
  group.traverse(function(o){if(o.geometry)o.geometry.dispose();if(o.material){if(o.material.map)o.material.map.dispose();o.material.dispose();}});
}
function floorSync(group){
  if(!group)return;
  group.children.forEach(function(p){var f=p.userData.floor;p.visible=p.userData.ground||!!ST.floorOn[f-1];p.position.y=p.userData.baseY+(p.userData.ground?0:ST.explode*(f-1));});
}
function focusFloor(f){
  ST.floorOn=ST.floorOn.map(function(_,i){return i===f-1?1:0;});
  Array.from(floorsEl.children).forEach(function(el,i){el.classList.toggle('on',i===f-1);});
  if(ST.roof){ST.roof.visible=false;node('bRoof').classList.remove('on');}
  refresh();cam.phi=0.05;cam.theta=0;cam.dist=180;
  cam.target.set(0,floorY(f)+ST.explode*(f-1),0);applyCam();
}
function pointMesh(p,color,radius){
  var mat=new THREE.MeshBasicMaterial({color:color});
  var mesh=new THREE.Mesh(new THREE.SphereGeometry(radius||0.65,12,8),mat);
  var base=p.kind==='indoor'?floorY(p.floor)+0.7:p.elevation+0.7;
  mesh.position.set(wx(p.px,p.py),base,wz(p.px,p.py));mesh.userData={floor:p.floor,baseY:base,row:p,ground:p.kind==='outside'};return mesh;
}
function renderPlanned(){
  disposeGroup(ST.planGroup);ST.planGroup=new THREE.Group();
  PLAN_ROUTES.filter(function(r){return window.LAB_OFFLINE_PREVIEW||!window.LabCandidates||!LabCandidates.isBuiltin(r);}).filter(validStoredRoute).forEach(function(r){r.points.forEach(function(p){
    var pp=r.coordSpace==='site'?[O.ox+p.worldSouth/G.S,O.oy-p.worldEast/G.S]:LM.toPage(OUTLINE[String(r.floor)],p.x,p.y);
    ST.planGroup.add(pointMesh({floor:r.floor,kind:r.kind,elevation:Number.isFinite(p.elevation)?p.elevation:r.elevation,px:pp[0],py:pp[1]},0xf472b6,0.45));
  });});
  scene.add(ST.planGroup);floorSync(ST.planGroup);ST.needs=true;
}
function validStoredRoute(r){
  try{
    if(!r.points||!r.points.length)return false;
    if(r.coordSpace==='site')return r.kind==='outside'&&r.points.every(function(p){return Number.isFinite(p.worldEast)&&Number.isFinite(p.worldSouth)&&Number.isFinite(p.elevation)&&LM.area(OUTLINE['2'],[O.ox+p.worldSouth/G.S,O.oy-p.worldEast/G.S])==='outside';});
    var first=r.points[0],last=r.points[r.points.length-1],o=OUTLINE[String(r.floor)];
    if(r.points.length>1)LM.route(o,[first.x,first.y],[last.x,last.y],r.step,G.S,r.kind);
    return r.points.every(function(p){return LM.area(o,LM.toPage(o,p.x,p.y))===r.kind;});
  }catch(e){return false;}
}
function exportablePlan(){
  if(!PLAN_ROUTES.length){alert('请先把至少一条路线加入计划。');return false;}
  if(PLAN_ROUTES.some(function(r){return !validStoredRoute(r);})){alert('有旧路线与新增内墙、挑空或楼梯冲突。请在计划列表移除并重画后导出；旧计划文件仍可保留备份。');return false;}
  return true;
}
function openPlan(){
  var m=sheet('<h3>布点向导 · 在原图上确定实际路线</h3>'+
    '<p>先选楼层与测量条件，再在图上依次点<strong>起点、终点</strong>。每条线单独加入计划，粉色点是计划点，尚无实测读数。</p>'+
    '<div class="wf-grid"><label>楼层<select id="plFloor">'+[1,2,3,4,5,6].map(function(f){return '<option'+(f===2?' selected':'')+'>'+f+'F</option>';}).join('')+'</select></label>'+
    '<label>立面<select id="plFacade"><option>东-玻璃幕墙</option><option>东-北翼砖墙</option><option>东-南翼砖墙</option><option>东-门厅</option><option>西</option><option>北</option><option>南</option><option>其他</option></select></label>'+
    '<label>测线名称<select id="plLine"><option>窗边</option><option>中部</option><option>深处</option><option>室外参考</option><option>其他</option></select></label>'+
    '<label>位置类型<select id="plKind"><option value="indoor">室内</option><option value="outside">室外参考</option><option value="terrace">5F 露台</option></select></label>'+
    '<label>频率 MHz<input id="plFreq" value="107.8, 514" placeholder="用逗号分隔"></label>'+
    '<label>点距 m<input id="plStep" type="number" min="0.1" max="20" step="0.05" value="2"></label>'+
    '<label>每点总用时 s<input id="plTime" type="number" min="1" max="600" value="20"></label>'+
    '<label>室外/露台标高 m<input id="plHeight" type="number" step="0.01" placeholder="以 1F 楼面为 0"></label></div>'+
    '<p id="plHint" class="wf-muted"></p><p>距离按模型比例估算，现场需校核。蓝色＝挑空；灰色＝附属房间/核心；金色＝楼梯。标出的墙体、幕墙、挑空、楼梯与附属房间均不能穿越布点。门洞位置和宽度为图示估计，家具与开放情况需现场确认。</p>'+
    '<div class="btns"><button class="btn" id="plZoomOut">缩小底图</button><button class="btn" id="plZoomIn">放大底图</button></div>'+
    '<p class="wf-muted">原图上方是东，左侧是北。手机可先放大底图，再滚动到测量区域点选。</p>'+
    '<div class="wf-map-scroll" id="plMap"><canvas id="plCanvas" class="wf-plan" aria-label="楼层路线编辑器"></canvas></div>'+
    '<p id="plPreview" role="status">请选择路线起点。</p>'+
    '<div class="btns"><button class="btn" id="plRestart">重选起终点</button><button class="btn" id="plAdd">加入计划</button></div>'+
    '<div id="plRoutes"></div><div class="btns"><button class="btn" id="plCSV">导出逐点 CSV</button><button class="btn" id="plJSON">导出采集计划 JSON</button><button class="btn" id="plClose">关闭</button></div>');
  m.querySelector('.box').classList.add('wf-wide');
  var a=null,b=null,proposal=null,img=null,epoch=0,zoom=1;
  var cv=node('plCanvas'),ctx=cv.getContext('2d');
  function floor(){return Number(node('plFloor').value.replace('F',''));}
  function frequencies(){
    var list=node('plFreq').value.split(/[,，\s]+/).filter(Boolean).map(Number);
    if(!list.length||list.some(function(f){return !Number.isFinite(f)||f<47||f>870;}))throw new Error('频率请填 47–870 MHz，多个用逗号分隔；以仪器现场确认结果为准。');
    return unique(list);
  }
  function draw(){
    ctx.clearRect(0,0,cv.width,cv.height);if(img)ctx.drawImage(img,0,0,cv.width,cv.height);
    LabInterior.overlay(ctx,OUTLINE[String(floor())],String(floor()),cv.width,cv.height);
    PLAN_ROUTES.filter(function(r){return r.floor===floor()&&r.coordSpace!=='site';}).forEach(function(r){r.points.forEach(function(p){dot(p,'#be185d',p.seq,4);});});
    if(a&&b){ctx.beginPath();ctx.moveTo(a[0]*cv.width,a[1]*cv.height);ctx.lineTo(b[0]*cv.width,b[1]*cv.height);ctx.strokeStyle='#2563eb';ctx.lineWidth=3;ctx.stroke();}
    if(proposal)proposal.points.forEach(function(p){dot(p,'#0f766e',p.seq,5);});
    if(a)dot({x:a[0],y:a[1]},'#2563eb','起',7);if(b)dot({x:b[0],y:b[1]},'#b45309','终',7);
  }
  function dot(p,color,label,r){
    var x=p.x*cv.width,y=p.y*cv.height;ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
    ctx.font='bold 14px sans-serif';ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.strokeText(label,x+7,y-6);ctx.fillText(label,x+7,y-6);
  }
  function validate(){
    proposal=null;var f=floor(),kind=node('plKind').value;
    node('plHint').textContent='λ/2：'+(function(){try{return frequencies().map(function(fr){return fr+' MHz ≈ '+(149.896229/fr).toFixed(2)+' m';}).join('；');}catch(e){return '请确认频率';}})()+
      '。参考标高：2F 平台三/西侧地面 +3.36 m；东广场 −4.29 m。高楼层没有自动匹配的室外参考。';
    if(!a||!b){node('plPreview').textContent=a?'已选起点，请点击终点。':'请选择路线起点。';draw();return;}
    try{
      frequencies();var z=Number(node('plHeight').value);
      if(kind!=='indoor'&&(!node('plHeight').value.trim()||!Number.isFinite(z)))throw new Error('室外/露台请填写实际参考标高，以 1F 楼面为 0。');
      if(kind==='terrace'&&f!==5)throw new Error('当前模型仅 5F 有露台。');
      var sec=Number(node('plTime').value);if(!Number.isFinite(sec)||sec<1||sec>600)throw new Error('每点总用时请填 1–600 秒。');
      proposal=LM.route(OUTLINE[String(f)],a,b,Number(node('plStep').value),G.S,kind);
      node('plPreview').textContent=proposal.points.length+' 个点；首末测点跨度 '+proposal.span.toFixed(2)+' m（'+(proposal.points.length-1)+' 个间隔）；所选路线 '+proposal.length.toFixed(2)+' m；纯读数约 '+Math.ceil(proposal.points.length*sec/60)+' 分钟。终点不足一个间隔的余段不另加点。';
    }catch(e){node('plPreview').textContent=e.message;}
    draw();
  }
  function loadFloor(){
    a=b=proposal=null;img=null;var f=floor(),o=OUTLINE[String(f)],token=++epoch;
    cv.width=o.page[0];cv.height=o.page[1];var im=new Image();
    im.onload=function(){if(!m.isConnected||token!==epoch)return;img=im;draw();};im.onerror=function(){if(m.isConnected&&token===epoch)node('plPreview').textContent='楼层图读取失败，请确认 plans/f'+f+'.jpg 已上传。';};
    im.src='plans/f'+f+'.jpg';validate();
  }
  cv.onclick=function(e){var r=cv.getBoundingClientRect(),p=[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];if(!a||b){a=p;b=null;}else b=p;validate();};
  function zoomMap(factor){zoom=Math.max(1,Math.min(4,zoom*factor));cv.style.width=(zoom*100)+'%';cv.style.minWidth=zoom>1?'600px':'0';}
  node('plZoomIn').onclick=function(){zoomMap(1.5);};node('plZoomOut').onclick=function(){zoomMap(1/1.5);};
  ['plStep','plFreq','plTime','plHeight'].forEach(function(id){node(id).oninput=validate;});
  node('plKind').onchange=validate;
  node('plLine').onchange=function(){if(node('plLine').value==='室外参考')node('plKind').value='outside';validate();};
  node('plFloor').onchange=loadFloor;
  node('plRestart').onclick=function(){a=b=proposal=null;validate();};
  function routeList(){
    var count=PLAN_ROUTES.reduce(function(s,r){return s+r.points.length;},0),secs=PLAN_ROUTES.reduce(function(s,r){return s+r.points.length*r.seconds;},0);
    node('plRoutes').innerHTML='<h4>已加入 '+PLAN_ROUTES.length+' 条线 / '+count+' 个点 / 纯读数约 '+Math.ceil(secs/60)+' 分钟</h4>'+
      '<p>还需另计走动、换层和摆放仪器时间。计划已保存在本机，请导出 JSON 备份。</p>'+
      PLAN_ROUTES.map(function(r,i){return '<div class="wf-route">'+escapeUI(r.name)+' · '+r.points.length+' 点'+(validStoredRoute(r)?'':' · ⚠ 与当前结构冲突，请重画')+' <button class="btn" data-route="'+i+'">移除此线</button></div>';}).join('');
    node('plRoutes').querySelectorAll('[data-route]').forEach(function(btn){btn.onclick=function(){PLAN_ROUTES.splice(Number(btn.dataset.route),1);persistPlan();renderPlanned();routeList();draw();};});
  }
  node('plAdd').onclick=function(){
    validate();if(!proposal)return;
    var id='LX-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,6),f=floor();
    var r={id:id,floor:f,facade:node('plFacade').value,line:node('plLine').value,kind:node('plKind').value,
      elevation:node('plKind').value==='indoor'?null:Number(node('plHeight').value),freqs:frequencies(),
      step:Number(node('plStep').value),seconds:Number(node('plTime').value),length:proposal.length,
      points:proposal.points.map(function(p){return Object.assign({},p,{id:id+'-P'+String(p.seq).padStart(3,'0')});})};
    r.name=r.floor+'F · '+r.facade+' · '+r.line;PLAN_ROUTES.push(r);persistPlan();renderPlanned();routeList();a=b=proposal=null;validate();
  };
  node('plCSV').onclick=function(){
    if(!exportablePlan())return;
    var table=[['计划点ID','测线ID','楼栋/路段','楼层','立面','深度线','位置类型','参考标高m','序号','距起点m','点距m','频率MHz','平面图x','平面图y','模型东向m','模型南向m','模型标高m','坐标系','环楼分段']];
    PLAN_ROUTES.forEach(function(r){r.points.forEach(function(p){var site=r.coordSpace==='site',q=site?[O.ox+p.worldSouth/G.S,O.oy-p.worldEast/G.S]:LM.toPage(OUTLINE[String(r.floor)],p.x,p.y),z=Number.isFinite(p.elevation)?p.elevation:r.elevation;table.push([p.id,r.id,'令希图书馆',r.floor+'F',r.facade,r.line,r.kind,z,p.seq,p.distance.toFixed(2),r.step,r.freqs.join('/'),p.x,p.y,wx(q[0],q[1]),wz(q[0],q[1]),r.kind==='indoor'?floorY(r.floor):z,site?'site':'floorplan',p.sector||'']);});});
    downloadText(LM.csv(table),'令希_逐点布设计划.csv','text/csv');
  };
  node('plJSON').onclick=async function(){
    if(!exportablePlan())return;
    this.disabled=true;
    try{
      var data={app:'lab4-fieldstrength',ver:'1.2.0',kind:'measurement-plan',exported:Date.now(),sessions:[],points:[],blobs:[]};
      var floors=unique(PLAN_ROUTES.filter(function(r){return r.coordSpace!=='site';}).map(function(r){return r.floor;}));
      for(var i=0;i<floors.length;i++){
        var fl=floors[i],image=new Image();image.src='plans/f'+fl+'.jpg';
        await image.decode();var c=document.createElement('canvas');c.width=image.naturalWidth;c.height=image.naturalHeight;c.getContext('2d').drawImage(image,0,0);
        LabInterior.overlay(c.getContext('2d'),OUTLINE[String(fl)],String(fl),c.width,c.height);
        data.blobs.push({id:'plan-image-'+fl+'-'+data.exported,data:c.toDataURL('image/jpeg',0.9)});
      }
      if(PLAN_ROUTES.some(function(r){return r.coordSpace==='site';})){
        var siteCanvas=document.createElement('canvas');siteCanvas.width=1500;siteCanvas.height=1060;LabSite.map(siteCanvas.getContext('2d'),OUTLINE,LabSite.loop());data.blobs.push({id:'plan-site-'+data.exported,data:siteCanvas.toDataURL('image/jpeg',.92)});
      }
      PLAN_ROUTES.forEach(function(r){data.sessions.push({id:r.id,created:data.exported,site:'令希图书馆 · '+r.name,building:'令希图书馆',floor:r.floor+'F',scene:r.kind==='indoor'?'室内':'室外',
        freqs:r.freqs,flabels:[],operator:'',weather:'',note:r.coordSpace==='site'?r.purpose+'；'+r.anchor+'；逐点标高随示意地形变化，以 1F 楼面为 0。':'计划路线已检查已标墙体/挑空/楼梯/附属房间；门宽、家具与可达性仍需现场确认。'+(r.kind==='indoor'?'':'参考标高 '+r.elevation+' m，以 1F 楼面为 0；不自动等同于同高度室外参考。'),
        tags:[r.facade,r.line],customTags:[r.facade,r.line],floorplanId:r.coordSpace==='site'?'plan-site-'+data.exported:'plan-image-'+r.floor+'-'+data.exported,
        plan:r.points,planMeta:{facade:r.facade,line:r.line,kind:r.kind,elevation:r.elevation,step:r.step,coordSpace:r.coordSpace||'floorplan',extent:r.coordSpace==='site'?LabSite.config.extent:null},xy:null});});
      data.ver='1.3.0';downloadText(JSON.stringify(data),'令希_采集计划.json','application/json');
    }catch(e){alert('计划导出失败：'+e.message+'。请用部署后的网址打开，并确认楼层图能显示。');}
    finally{this.disabled=false;}
  };
  node('plClose').onclick=function(){epoch++;m.remove();};loadFloor();routeList();
}
function persistPlan(){try{localStorage.setItem('lab4.model.routes.v2',JSON.stringify(PLAN_ROUTES));}catch(e){notice('计划暂未保存到浏览器，请立即导出计划 JSON。');}}

function rejectSummary(report){return Object.keys(report.rejected).map(function(k){return k+' '+report.rejected[k]+' 行';}).join('；');}
function renderMeasured(){
  disposeGroup(ST.ptGroup);ST.ptGroup=new THREE.Group();MEASURED.meshes=[];
  var selected=MEASURED.rows.filter(function(r){return r.building===MEASURED.building&&r.freq===MEASURED.freq&&(MEASURED.sid==='*'||r.sid===MEASURED.sid);});
  if(window.LabResults)selected=LabResults.filterRows(selected);
  var rows=selected.filter(function(r){return LM.area(OUTLINE[r.floor],LM.toPage(OUTLINE[r.floor],r.x,r.y))===r.kind;});
  var rawCount=rows.length;
  if(window.LabResults)rows=LabResults.aggregate(rows);
  var scaleRows=window.LabResults?LabResults.scaleRows():rows;
  var mn=scaleRows.length?Math.min.apply(null,scaleRows.map(function(r){return r.v;})):0,mx=scaleRows.length?Math.max.apply(null,scaleRows.map(function(r){return r.v;})):0;
  rows.forEach(function(r){var t=mx===mn?0.5:(r.v-mn)/(mx-mn);var color=new THREE.Color().setHSL(0.62-0.62*t,0.85,0.55);
    var mesh=pointMesh(r,color);ST.ptGroup.add(mesh);MEASURED.meshes.push(mesh);});
  scene.add(ST.ptGroup);floorSync(ST.ptGroup);ST.needs=true;
  node('measuredLegend').textContent=(rows.length?rows.length+' 个位置 / '+rawCount+' 条读数 · '+MEASURED.freq+' MHz · 蓝 '+mn.toFixed(1)+' → 红 '+mx.toFixed(1)+' dBμV（本楼栋本频率统一色标）':'当前筛选没有读数。')+(selected.length>rawCount?'；'+(selected.length-rawCount)+' 条旧读数与当前结构冲突，已隐藏，原始记录保留。':'');
  node('pointDetail').textContent='点击彩色测点查看详情。';
  if(window.LabResults)LabResults.render(rows);
}
function selectorOptions(el,values,current,all){
  el.innerHTML=(all?'<option value="*">全部测段</option>':'')+values.map(function(s){return '<option value="'+escapeUI(s)+'">'+escapeUI(s)+'</option>';}).join('');
  if(values.includes(current)||(all&&current==='*'))el.value=current;
}
function setFilters(){
  selectorOptions(node('ptBuilding'),unique(MEASURED.rows.map(function(r){return r.building;})),MEASURED.building);
  var rr=MEASURED.rows.filter(function(r){return r.building===MEASURED.building;});
  selectorOptions(node('ptSession'),unique(rr.map(function(r){return r.sid;})),MEASURED.sid,true);
  MEASURED.sid=node('ptSession').value;
  rr=rr.filter(function(r){return MEASURED.sid==='*'||r.sid===MEASURED.sid;});
  var frequencies=unique(rr.map(function(r){return r.freq;})).sort(function(a,b){return Number(a)-Number(b);});
  selectorOptions(node('ptFrequency'),frequencies,MEASURED.freq);MEASURED.freq=node('ptFrequency').value;
  renderMeasured();
}
function persistMeasured(){
  try{localStorage.setItem('lab4.model.readings.v2',JSON.stringify({rows:MEASURED.rows,total:MEASURED.total,rejected:MEASURED.rejected}));}
  catch(e){notice('本次读数已显示，但浏览器存储不足。刷新后需重新导入原 CSV。');}
}
function acceptReadings(report,building){
  MEASURED.rows=report.rows;MEASURED.total=report.total;MEASURED.rejected=report.rejected;
  MEASURED.building=building;MEASURED.sid='*';MEASURED.freq='';
  if(window.LabResults)LabResults.resetSelection();
  node('measuredControls').classList.remove('hide');setFilters();persistMeasured();
  notice('已读取 '+report.rows.length+' 条有效读数；原文件 '+report.total+' 行。'+rejectSummary(report));
}
function importMeasurements(file){
  if(!file)return;
  if(/\.json$/i.test(file.name)&&window.LabResults)return LabResults.importFile(file);
  var reader=new FileReader();reader.onerror=function(){alert('文件读取失败，请重新选择。');};
  reader.onload=function(){
    var report;try{report=LM.readings(reader.result,OUTLINE);}catch(e){return alert(e.message);}
    if(!report.rows.length)return alert('没有可放置的测点。'+rejectSummary(report));
    var buildings=unique(report.rows.map(function(r){return r.building;})),preferred=buildings.find(function(b){return /令希/.test(b);})||buildings[0];
    var dialog=sheet('<h3>核对导入数据</h3><p>文件 '+report.total+' 行，有效 '+report.rows.length+' 条读数。多频点在导入后分开查看，不会叠加比较。</p>'+
      '<p>'+escapeUI(rejectSummary(report))+'</p><label>选择在令希模型中展示的楼栋<select id="confirmBuilding"></select></label>'+
      '<p>本模型只对应令希图书馆。请确认所选楼栋与原图一致；未标楼栋时由你核对，其他楼栋不要映射到这里。</p>'+
      '<div class="btns"><button class="btn" id="confirmImport">确认并替换当前实测点</button><button class="btn" id="cancelImport">取消</button></div>');
    selectorOptions(node('confirmBuilding'),buildings,preferred);
    node('confirmImport').onclick=function(){acceptReadings(report,node('confirmBuilding').value);dialog.remove();};
    node('cancelImport').onclick=function(){dialog.remove();};
  };reader.readAsText(file,'utf-8');
}
function describePoint(r){
  node('pointDetail').textContent=[r.building+' · '+r.floor+'F',r.freq+' MHz · '+r.v+' dBμV',
    '测段 '+r.sid+' · #'+r.seq,(r.planId?'计划点 '+r.planId:''),r.time,r.tags,r.note].filter(Boolean).join('\n');
  if(window.LabResults)LabResults.select(r);
}
function installWorkflow(){
  var panel=node('panel'),area=document.createElement('div');
  area.innerHTML='<p id="workflowStatus" class="wf-muted" role="status">粉色＝计划点；彩色＝导入实测。CSV 可拖入页面。</p>'+
    '<div id="measuredControls" class="hide"><h2>实测点筛选</h2><label>楼栋<select id="ptBuilding"></select></label><label>测段<select id="ptSession"></select></label>'+
    '<label>频率 MHz<select id="ptFrequency"></select></label><div id="measuredLegend" class="wf-muted"></div>'+
    '<div class="wf-colorbar"></div><div id="pointDetail" aria-live="polite"></div><div class="btns"><button class="btn" id="ptClear">移除显示</button></div></div>';
  panel.appendChild(area);
  var loopButton=document.createElement('button');loopButton.className='btn';loopButton.id='bLoopPlan';loopButton.textContent='预览所有候选';loopButton.style.marginTop='10px';loopButton.setAttribute('aria-pressed','false');panel.prepend(loopButton);
  loopButton.onclick=function(){if(window.LabCandidates)LabCandidates.toggle();};
  node('bPlan').onclick=openPlan;node('bPts').onclick=function(){node('filePts').value='';node('filePts').click();};
  node('filePts').onchange=function(e){importMeasurements(e.target.files[0]);};
  ['ptBuilding','ptSession','ptFrequency'].forEach(function(id){node(id).onchange=function(){
    if(id==='ptBuilding'){MEASURED.building=this.value;MEASURED.sid='*';MEASURED.freq='';setFilters();}
    else if(id==='ptSession'){MEASURED.sid=this.value;setFilters();}
    else {MEASURED.freq=this.value;renderMeasured();}
  };});
  node('ptClear').onclick=clearImportedMeasurements;
  function clearImportedMeasurements(){disposeGroup(ST.ptGroup);ST.ptGroup=null;MEASURED.rows=[];MEASURED.meshes=[];MEASURED.total=0;MEASURED.rejected={};MEASURED.building='';MEASURED.sid='*';MEASURED.freq='';
    if(window.LabResults)LabResults.resetSelection();
    try{localStorage.removeItem('lab4.model.readings.v2');localStorage.setItem('lab4.model.publicMuted','1');}catch(e){}document.body.classList.remove('present');node('measuredControls').classList.add('hide');node('pointDetail').textContent='';notice('本机已导入数据已清除。原 CSV、手机记录与预选计划保留；本浏览器暂停自动加载已发布成果。');ST.needs=true;if(window.LabResults)LabResults.render([]);}
  window.clearImportedMeasurements=clearImportedMeasurements;
  window.addEventListener('dragover',function(e){if(Array.from(e.dataTransfer.types).includes('Files'))e.preventDefault();});
  window.addEventListener('drop',function(e){if(!e.dataTransfer.files.length)return;e.preventDefault();var f=e.dataTransfer.files[0];
    if(!/\.(csv|json)$/i.test(f.name))return alert('请选择测量 CSV 或成果 published.json。');importMeasurements(f);});
  var start=null;
  canvas.addEventListener('pointerdown',function(e){start={x:e.clientX,y:e.clientY,time:Date.now(),id:e.pointerId};});
  canvas.addEventListener('pointerup',function(e){
    if(!start||start.id!==e.pointerId||Math.hypot(start.x-e.clientX,start.y-e.clientY)>6||Date.now()-start.time>600)return;
    start=null;var rect=canvas.getBoundingClientRect(),ray=new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera);
    var hits=ray.intersectObjects(MEASURED.meshes.filter(function(m){return m.visible;}));if(hits.length)describePoint(hits[0].object.userData.row);else if(window.LabResults)LabResults.clearSelection();
  });
  try{var routes=JSON.parse(localStorage.getItem('lab4.model.routes.v2')||'[]');
    if(Array.isArray(routes))PLAN_ROUTES=routes.filter(function(r){return r&&LM.floorNumber(r.floor)&&Array.isArray(r.points)&&r.points.length;});
    var data=JSON.parse(localStorage.getItem('lab4.model.readings.v2')||'null');
    if(data&&Array.isArray(data.rows)&&data.rows.length){MEASURED.rows=data.rows;MEASURED.total=data.total;MEASURED.rejected=data.rejected||{};MEASURED.building=data.rows.find(function(r){return /令希/.test(r.building);})?.building||data.rows[0].building;}
  }catch(e){notice('上次显示记录未能恢复，请重新导入 CSV。');}
  function restore(){
    if(!ST.groups.length)return setTimeout(restore,100);
    if(PLAN_ROUTES.length)renderPlanned();if(MEASURED.rows.length){node('measuredControls').classList.remove('hide');setFilters();}
  }restore();
}
installWorkflow();
