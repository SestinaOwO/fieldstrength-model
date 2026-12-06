/* Grouped results, linked chart/model, and explicit read-only publication. */
(function(){
'use strict';
var state={axis:'theme',group:'*',both:true,rows:[],selected:null,hovered:null,labelUntil:0,source:'本机导入',labelsDOM:[],published:null};
var palette=['#167d9b','#c47735','#7963ad','#43806c','#b45b7e','#9c8429'];
function el(id){return document.getElementById(id);}function esc(s){return escapeUI(s);}
function code(r){var m=String(r.planId||'').match(/^(.*)-P\d+$/);return m?m[1]:'';}
function theme(r){var c=code(r),s=r.site||'';if(/^LOOP/.test(c)||r.coordSpace==='site'||/环楼/.test(s))return '环楼遮挡与阴影衰落';if(/^[EW]-[OI]$/.test(c)||/入口/.test(s))return '入口内外';if(/^R[35]-/.test(c)||/近窗|中间带|较深|进深/.test(s))return '阅览区进深';if(/^A[2-6]$/.test(c)||/中庭|北厅/.test(s))return '中庭跨层';if(c==='F1'||r.floor===1)return '一层封闭空间';return '其他测线';}
function key(r){return state.axis==='floor'?r.floor+'F':state.axis==='session'?r.sid:theme(r);}
function baseRows(){return MEASURED.rows.filter(function(r){return r.building===MEASURED.building&&LM.area(OUTLINE[r.floor],LM.toPage(OUTLINE[r.floor],r.x,r.y))===r.kind;});}
function filterRows(rows){return rows.filter(function(r){return state.group==='*'||key(r)===state.group;});}
function positionKey(r){return [r.sid,r.floor,r.freq,r.planId||[r.seq,r.x,r.y].join(':')].join('|');}
function aggregate(rows){
 var map=new Map();rows.forEach(function(r){var k=positionKey(r);if(!map.has(k))map.set(k,[]);map.get(k).push(r);});
 return Array.from(map.values()).map(function(a){var r=Object.assign({},a[0]);r.v=a.reduce(function(s,q){return s+q.v;},0)/a.length;r.n=a.length;r.min=Math.min.apply(null,a.map(function(q){return q.v;}));r.max=Math.max.apply(null,a.map(function(q){return q.v;}));r.raw=a;return r;});
}
function order(r){var m=String(r.planId||'').match(/-P(\d+)$/);return m?Number(m[1]):Number(r.seq)||0;}
function series(rows){var map=new Map();rows.forEach(function(r){var k=[r.sid,r.floor,r.freq].join('|');if(!map.has(k))map.set(k,[]);map.get(k).push(r);});return Array.from(map.values()).map(function(a){return a.sort(function(x,y){return order(x)-order(y);});});}
function title(r){return (r.site||code(r)||r.sid)+(r.coordSpace==='site'?' · 室外':(' · '+r.floor+'F'));}
function groupTitle(){var r=baseRows().find(function(r){return key(r)===state.group;});return state.group==='*'?'全部测线':state.axis==='session'&&r?title(r):state.group;}
function addUI(){
 var rail=document.createElement('aside');rail.id='resultsRail';rail.innerHTML='<h2>测量结果</h2><div id="sourceStatus" class="r-muted">尚未导入实测数据</div><label for="groupAxis">分组方式</label><select id="groupAxis"><option value="theme">按研究主题</option><option value="floor">按楼层</option><option value="session">按测线</option></select><label for="resultFrequency">三维显示频率 MHz</label><select id="resultFrequency"></select><div id="groupList"></div><div class="r-note">选择分组查看趋势；选择折线上的点，定位三维位置。重复读数按同一计划点在 dB 域求均值，竖线表示最小—最大值。</div><button class="r-btn primary editing-action" id="resultImport">导入测量 CSV / 成果 JSON</button><button class="r-btn" id="loadPublished">打开已发布成果</button><button class="r-btn editing-action" id="publishExport">导出待发布成果</button><p class="r-muted">发布后老师直接打开网址即可查看。手机采集仍需导出后更新成果文件。</p>';
 document.body.appendChild(rail);
 var colorScale=document.createElement('div');colorScale.innerHTML='<div class="wf-colorbar"></div><div class="r-muted" id="visibleColorScale"></div>';el('resultFrequency').after(colorScale);
 var actions=document.createElement('div');actions.id='appActions';actions.innerHTML='<button class="r-btn" id="groupsButton">分组</button><button class="r-btn" id="shareButton">发布成果</button><button class="r-btn" id="toolsButton">工具</button>';document.body.appendChild(actions);
 var quick=document.createElement('div');quick.id='quickTools';quick.innerHTML='<button class="r-btn active" id="rotateTool">旋转</button><button class="r-btn" id="panTool">平移</button><button class="r-btn" id="zoomInTool">＋</button><button class="r-btn" id="zoomOutTool">−</button><button class="r-btn" id="focusGroup">聚焦分组</button><button class="r-btn" id="allFloorsTool">全楼</button>';document.body.appendChild(quick);
 var analysis=document.createElement('section');analysis.id='analysis';analysis.innerHTML='<div class="analysis-head"><h2 id="analysisTitle">导入数据后查看分组趋势</h2><div><label><input type="checkbox" id="bothFrequencies" checked>双频折线</label> <label><input type="checkbox" id="valueLabels">常显数值</label> <button class="r-btn" id="tableToggle">数据表</button></div></div><div id="summaryStats"></div><div id="chartWrap"><svg id="trend" role="img" aria-label="测线接收电平折线图"></svg></div><div id="chartLegend"></div><div id="selectedReading" aria-live="polite"></div><div class="table-wrap" id="tableWrap"><table id="dataTable"></table></div>';
 document.body.appendChild(analysis);var caption=document.createElement('div');caption.id='mapCaption';caption.textContent='单指 / 左键旋转 · 平移按钮 / 右键平移 · 双指缩放并移动';document.body.appendChild(caption);
 el('filePts').accept='.csv,.json,text/csv,application/json';
 el('resultImport').onclick=function(){el('bPts').click();};el('groupsButton').onclick=function(){document.body.classList.toggle('groups-open');document.body.classList.remove('tools-open');};el('toolsButton').onclick=function(){document.body.classList.toggle('tools-open');document.body.classList.remove('groups-open');};
 el('groupAxis').onchange=function(){state.axis=this.value;state.group='*';MEASURED.sid='*';renderMeasured();};
 el('resultFrequency').onchange=function(){MEASURED.freq=this.value;renderMeasured();};
 el('bothFrequencies').onchange=function(){state.both=this.checked;renderMeasured();};
 el('valueLabels').parentNode.replaceWith(Object.assign(document.createElement('span'),{className:'label-hint',textContent:'数值仅显示当前点，点选后 3 秒收起'}));
 el('rotateTool').onclick=function(){window.MODEL_TOOL='rotate';this.classList.add('active');el('panTool').classList.remove('active');};el('panTool').onclick=function(){window.MODEL_TOOL='pan';this.classList.add('active');el('rotateTool').classList.remove('active');};
 el('zoomInTool').onclick=function(){cam.dist=Math.max(20,cam.dist*.8);applyCam();};el('zoomOutTool').onclick=function(){cam.dist=Math.min(1200,cam.dist/ .8);applyCam();};el('focusGroup').onclick=focus;
 el('allFloorsTool').onclick=function(){ST.floorOn=[1,1,1,1,1,1];Array.from(floorsEl.children).forEach(function(n){n.classList.add('on');});refresh();el('bReset').click();};
 el('tableToggle').onclick=function(){el('tableWrap').classList.toggle('open');};el('publishExport').onclick=publish;el('shareButton').onclick=publish;el('loadPublished').onclick=function(){loadPublic(true);};
 new ResizeObserver(function(){resize();drawChart();}).observe(el('analysis'));
}
function groupUI(){
 var base=baseRows(),groups=unique(base.map(key));if(state.group!=='*'&&!groups.includes(state.group))state.group='*';
 var all=['*'].concat(groups);el('groupList').innerHTML=all.map(function(k){var rr=k==='*'?base:base.filter(function(r){return key(r)===k;}),a=aggregate(rr),positions=new Set(a.map(function(r){return [r.sid,r.floor,r.planId||[r.seq,r.x,r.y].join(':')].join('|');})).size;
 return '<button class="group-card '+(state.group===k?'active':'')+'" data-group="'+esc(k)+'"><strong>'+esc(k==='*'?'全部测点':state.axis==='session'?(rr[0]?.site||k):k)+'</strong><small>'+positions+' 个位置 · '+rr.length+' 条读数 · '+unique(rr.map(function(r){return r.floor+'F';})).join(' / ')+'</small></button>';}).join('');
 el('groupList').querySelectorAll('button').forEach(function(b){b.onclick=function(){state.group=b.dataset.group;MEASURED.sid='*';renderMeasured();focus();document.body.classList.remove('groups-open');};});
 var fr=unique(base.map(function(r){return r.freq;})).sort(function(a,b){return Number(a)-Number(b);});selectorOptions(el('resultFrequency'),fr,MEASURED.freq);
 el('sourceStatus').textContent=state.source+' · '+base.length+' 条有效读数';
}
function focus(){
 var rows=state.rows;if(!rows.length)return;
 var floors=unique(rows.map(function(r){return r.floor;})),hasSite=rows.some(function(r){return r.coordSpace==='site';});ST.floorOn=[1,2,3,4,5,6].map(function(f){return hasSite||floors.includes(f)?1:0;});Array.from(floorsEl.querySelectorAll('.chk')).forEach(function(n,i){n.classList.toggle('on',!!ST.floorOn[i]);});
 if(ST.roof&&state.group!=='*'&&!hasSite){ST.roof.visible=false;el('bRoof').classList.remove('on');el('bRoof').textContent='屋顶：关';}refresh();
 if(state.group==='*'){cam.target.set(CAM0.tx,CAM0.ty,0);cam.phi=CAM0.phi;cam.theta=CAM0.theta;cam.dist=CAM0.dist;applyCam();return;}
 var xs=rows.map(function(r){return wx(r.px,r.py);}),zs=rows.map(function(r){return wz(r.px,r.py);});var x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2;
 var ys=rows.map(function(r){return r.kind==='outside'?r.elevation:floorY(r.floor)+ST.explode*(r.floor-1);});cam.target.set(x,(Math.min(...ys)+Math.max(...ys))/2,z);cam.phi=.4;cam.theta=-.2;cam.dist=Math.max(42,Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs),Math.max(...ys)-Math.min(...ys))*2.2+30);applyCam();
}
function lineValid(a,b){
 if(a.kind!==b.kind||a.floor!==b.floor||order(b)!==order(a)+1)return false;
 if(a.coordSpace==='site'&&b.coordSpace==='site'){
  var n=Math.ceil(Math.hypot(a.worldEast-b.worldEast,a.worldSouth-b.worldSouth)/.3);for(var j=0;j<=n;j++){var t=j/Math.max(1,n);if(LM.area(OUTLINE['2'],[O.ox+(a.worldSouth+(b.worldSouth-a.worldSouth)*t)/G.S,O.oy-(a.worldEast+(b.worldEast-a.worldEast)*t)/G.S])!=='outside')return false;}return true;
 }try{LM.route(OUTLINE[a.floor],[a.x,a.y],[b.x,b.y],2,G.S,a.kind);return true;}catch(e){return false;}
}
function clearLabels(){state.labelsDOM.forEach(function(l){l.el.remove();});state.labelsDOM=[];}
function render(rows){
 state.rows=rows;state.selected=null;state.hovered=null;state.labelUntil=0;disposeGroup(ST.resultHighlight);ST.resultHighlight=null;el('selectedReading').textContent='';groupUI();drawChart();
 var range=baseRows().filter(function(r){return r.freq===MEASURED.freq;}).map(function(r){return r.v;});el('visibleColorScale').textContent=range.length?'蓝 '+Math.min(...range).toFixed(1)+' → 红 '+Math.max(...range).toFixed(1)+' dBμV · 本频率统一范围':'尚无实测色标';
 disposeGroup(ST.resultLines);ST.resultLines=new THREE.Group();
 series(rows).forEach(function(a){for(var i=1;i<a.length;i++){if(!lineValid(a[i-1],a[i]))continue;var p=a[i-1],q=a[i],y=p.kind==='indoor'?floorY(p.floor)+.7:p.elevation+.7;var dy=p.kind==='outside'?q.elevation-p.elevation:0;var geo=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(wx(p.px,p.py),0,wz(p.px,p.py)),new THREE.Vector3(wx(q.px,q.py),dy,wz(q.px,q.py))]);var line=new THREE.Line(geo,new THREE.LineBasicMaterial({color:0x8bb8d5,transparent:true,opacity:.7}));line.userData={floor:p.floor,baseY:y,ground:p.kind==='outside'};line.position.y=y;ST.resultLines.add(line);}});
 scene.add(ST.resultLines);floorSync(ST.resultLines);clearLabels();
 if(rows.length)MEASURED.meshes.forEach(function(m){var r=m.userData.row,l=document.createElement('div');l.className='value-label';l.textContent=(r.planId||'#'+r.seq)+' · '+r.freq+' MHz · '+r.v.toFixed(1)+' dBμV';l.hidden=true;document.body.appendChild(l);state.labelsDOM.push({el:l,mesh:m});});
 el('mapCaption').textContent=rows.length?groupTitle()+' · '+MEASURED.freq+' MHz · 点选模型或折线，另一侧同步高亮':'导入测量 CSV，或打开已发布成果；粉色计划点没有实测读数';
 el('dataTable').innerHTML='<thead><tr><th>点位</th><th>测线</th><th>MHz</th><th>dBμV 均值</th><th>重复数 / 范围</th></tr></thead><tbody>'+chartRows().map(function(r,i){return '<tr><td><button data-row="'+i+'">'+esc(r.planId||'#'+r.seq)+'</button></td><td>'+esc(title(r))+'</td><td>'+esc(r.freq)+'</td><td>'+r.v.toFixed(1)+'</td><td>'+r.n+' / '+r.min.toFixed(1)+'—'+r.max.toFixed(1)+'</td></tr>';}).join('')+'</tbody>';
 el('dataTable').querySelectorAll('button').forEach(function(b){b.onclick=function(){select(chartRows()[Number(b.dataset.row)],true);};});ST.needs=true;document.dispatchEvent(new CustomEvent('lab4:results-changed',{detail:{count:baseRows().length}}));
}
function chartRows(){return aggregate(filterRows(baseRows()).filter(function(r){return (MEASURED.sid==='*'||r.sid===MEASURED.sid)&&(state.both||r.freq===MEASURED.freq);}));}
function drawChart(){
 var svg=el('trend');if(!svg)return;var rows=chartRows(),ss=series(rows),w=Math.max(280,el('chartWrap').clientWidth),h=Math.max(155,el('chartWrap').clientHeight),L=45,R=15,T=22,B=37;svg.setAttribute('viewBox','0 0 '+w+' '+h);
 el('analysisTitle').textContent=rows.length?groupTitle()+' · 接收电平趋势':'尚无实测数据';
 if(!rows.length){svg.innerHTML='<text x="20" y="65">导入后显示折线；不会生成模拟读数</text>';el('summaryStats').textContent='';el('chartLegend').textContent='';return;}
 var lo=Math.floor(Math.min(...rows.map(function(r){return r.min;}))/5)*5-2,hi=Math.ceil(Math.max(...rows.map(function(r){return r.max;}))/5)*5+2;if(hi-lo<10)hi=lo+10;
 var byDistance=rows.every(function(r){return r.coordSpace==='site'&&Number.isFinite(r.distance);});var maxX=Math.max(2,...rows.map(function(r){return byDistance?r.distance:order(r);})),minX=byDistance?0:1,X=function(r){return L+((byDistance?r.distance:order(r))-minX)/(maxX-minX)*(w-L-R);},Y=function(v){return T+(hi-v)/(hi-lo)*(h-T-B);};
 var s='';for(var i=0;i<4;i++){var v=lo+(hi-lo)*i/3,y=Y(v);s+='<path d="M'+L+' '+y+'H'+(w-R)+'" stroke="#e0e8eb"/><text x="3" y="'+(y+4)+'">'+v.toFixed(0)+'</text>';}
 s+='<text x="3" y="13">dBμV</text><text x="'+(w-180)+'" y="'+(h-3)+'">'+(byDistance?'沿线累计距离 m（估计）':'测线内点号（非距离）')+'</text>';
 for(var j=minX;j<=maxX;j+=Math.max(1,Math.ceil(maxX/12)))s+='<text x="'+(L+(j-minX)/(maxX-minX)*(w-L-R))+'" y="'+(h-12)+'">'+j+'</text>';
 var limited=ss.slice(0,8);if(state.selected){var chosen=ss.find(function(a){return a.some(function(r){return positionKey(r)===positionKey(state.selected);});});if(chosen&&!limited.includes(chosen))limited[limited.length-1]=chosen;}
 limited.forEach(function(a,i){var col=palette[i%palette.length],segments=[];a.forEach(function(r,j){segments.push((j&&order(r)===order(a[j-1])+1?'L':'M')+X(r)+' '+Y(r.v));});s+='<path d="'+segments.join(' ')+'" fill="none" stroke="'+col+'" stroke-width="2"'+(Number(a[0].freq)===514?' stroke-dasharray="5 3"':'')+'/>';
 a.forEach(function(r){var ix=rows.indexOf(r);s+='<path d="M'+X(r)+' '+Y(r.min)+'V'+Y(r.max)+'" stroke="'+col+'"/><circle tabindex="0" role="button" aria-label="'+esc((r.planId||r.seq)+' '+r.freq+' MHz '+r.v.toFixed(1)+' dBμV')+'" class="chart-dot" data-index="'+ix+'" cx="'+X(r)+'" cy="'+Y(r.v)+'" r="5" fill="'+col+'"><title>'+esc((r.planId||'#'+r.seq)+' · '+r.freq+' MHz · '+r.v.toFixed(1)+' dBμV · n='+r.n)+'</title></circle>';});});svg.innerHTML=s;
 svg.querySelectorAll('.chart-dot').forEach(function(c){var pick=function(){select(rows[Number(c.dataset.index)],true);};c.onclick=pick;c.onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();pick();}};});
 markChart(state.selected);
 el('chartLegend').innerHTML=limited.map(function(a,i){return '<span style="color:'+palette[i%palette.length]+'">● '+esc(title(a[0]))+' / '+esc(a[0].freq)+' MHz</span>';}).join('');
 el('summaryStats').textContent=rows.length+' 个位置×频率组合 · '+rows.reduce(function(n,r){return n+r.n;},0)+' 条原始读数'+(ss.length>8?' · 当前测线较多，仅绘前 8 条，请选分组或测线':'')+' · 两频绝对电平不直接代表穿透能力';
}
function markChart(r){
 var rows=chartRows();el('trend').querySelectorAll('.chart-dot').forEach(function(c){var picked=!!r&&positionKey(rows[Number(c.dataset.index)])===positionKey(r);c.classList.toggle('linked-selected',picked);c.setAttribute('r',picked?'8':'5');c.style.stroke=picked?'#ad4d19':'';c.style.strokeWidth=picked?'3':'';});
}
function select(r,fromChart){
 if(fromChart&&MEASURED.freq!==r.freq){MEASURED.freq=r.freq;renderMeasured();}
 state.selected=r;state.hovered=null;state.labelUntil=performance.now()+3000;disposeGroup(ST.resultHighlight);ST.resultHighlight=new THREE.Group();var mesh=pointMesh(r,0xf2a13a,1.05);mesh.material.wireframe=true;mesh.material.depthTest=false;ST.resultHighlight.add(mesh);scene.add(ST.resultHighlight);floorSync(ST.resultHighlight);
 if(!ST.floorOn[r.floor-1]){ST.floorOn[r.floor-1]=1;Array.from(floorsEl.querySelectorAll('.chk'))[r.floor-1].classList.add('on');refresh();}
 if(fromChart){
  if(r.kind==='indoor'&&ST.roof){ST.roof.visible=false;el('bRoof').classList.remove('on');el('bRoof').textContent='屋顶：关';}
  if(r.kind==='indoor'){ST.floorOn=ST.floorOn.map(function(on,i){return i<r.floor?on:0;});refresh();Array.from(floorsEl.querySelectorAll('.chk')).forEach(function(n,i){n.classList.toggle('on',!!ST.floorOn[i]);});}
  cam.target.set(wx(r.px,r.py),mesh.position.y,wz(r.px,r.py));cam.dist=Math.min(cam.dist,85);applyCam();
 }
 var text=(r.planId||'#'+r.seq)+' · '+title(r)+' · '+r.freq+' MHz · '+r.v.toFixed(1)+' dBμV'+(r.n?' · n='+r.n+'，范围 '+r.min.toFixed(1)+'—'+r.max.toFixed(1):'');el('selectedReading').textContent=text;el('pointDetail').textContent=text+(r.time?'\n'+r.time:'')+(r.note?'\n'+r.note:'');ST.needs=true;
 drawChart();projectLabels();
 document.dispatchEvent(new CustomEvent('lab4:point-selected',{detail:text}));
}
function projectLabels(){
 // Exactly one transient label: hover takes priority over the last clicked point.
 var active=state.hovered?state.hovered.userData.row:performance.now()<state.labelUntil?state.selected:null;
 var rect=canvas.getBoundingClientRect();state.labelsDOM.forEach(function(l){var v=l.mesh.getWorldPosition(new THREE.Vector3()).project(camera),x=rect.left+(v.x+1)*rect.width/2,y=rect.top+(1-v.y)*rect.height/2;l.el.hidden=!active||positionKey(active)!==positionKey(l.mesh.userData.row)||!l.mesh.visible||!ST.floorOn[l.mesh.userData.row.floor-1]||v.z< -1||v.z>1||x<rect.left||x>rect.right||y<rect.top||y>rect.bottom;l.el.style.left=Math.max(rect.left+110,Math.min(rect.right-110,x))+'px';l.el.style.top=Math.max(rect.top+65,y)+'px';});
}
function dismissLabel(){state.hovered=null;state.labelUntil=0;projectLabels();}
function clearSelection(){dismissLabel();state.selected=null;disposeGroup(ST.resultHighlight);ST.resultHighlight=null;markChart(null);el('selectedReading').textContent='';el('pointPagerLabel').textContent='选择模型或折线上的点，两侧同步高亮';ST.needs=true;}
function resetSelection(){state.group='*';state.selected=null;state.source='本机导入';disposeGroup(ST.resultLines);ST.resultLines=null;disposeGroup(ST.resultHighlight);ST.resultHighlight=null;clearLabels();}
function publicPayload(){
 var rows=baseRows(),head=['测段ID','地点','楼栋/路段','楼层','序号','频率MHz','电平dBμV','平面图x','平面图y','计划点ID','位置类型','参考标高m','坐标系','模型东向m','模型南向m','沿线累计距离m','环楼分段'];
 return {format:'lab4-public-results',version:1,title:'令希图书馆 · 双频实测成果',updated:new Date().toISOString(),status:'measured',description:'接收电平 dBμV；重复值按计划点在 dB 域求均值。具体测量设置请见实验报告。',csv:LM.csv([head].concat(rows.map(function(r){return [r.sid,r.site,r.building,r.floor+'F',r.seq,r.freq,r.v,r.coordSpace==='site'?r.siteX:r.x,r.coordSpace==='site'?r.siteY:r.y,r.planId,r.kind,r.elevation,r.coordSpace||'floorplan',r.worldEast,r.worldSouth,r.distance,r.sector];})))};
}
function publish(){
 if(!baseRows().length)return alert('请先导入真实测量 CSV，再导出成果。');
 var d=sheet('<h3>发布给老师看的只读成果</h3><p>将导出当前楼栋的全部有效读数，共 '+baseRows().length+' 条（不是当前筛选的子集）。保留点位、电平、频率和测线名称；不包含 GPS、测量人、照片、原始时间与自由备注。</p><p>先检查测线名称是否适合公开。导出的文件名为 <b>published.json</b>，上传到原 model 仓库的 <b>data/</b> 文件夹并覆盖同名文件。Pages 部署后，新访客打开原网址即可看。</p><p>这是一个发布后的数据快照；手机新记录不会自动同步。</p><div class="btns"><button class="btn" id="confirmPublicExport">导出待发布文件</button><button class="btn" id="cancelPublicExport">取消</button></div>');
 el('confirmPublicExport').onclick=function(){downloadText(JSON.stringify(publicPayload()),'published.json','application/json');d.remove();notice('成果文件已导出，尚未上传。先检查文件，再放入仓库 data/。');};el('cancelPublicExport').onclick=function(){d.remove();};
}
function readPublic(data){
 if(!data||data.format!=='lab4-public-results'||data.version!==1||typeof data.csv!=='string')throw Error('这不是成果 JSON。手机采集计划请在采集工具导入。');
 var report=LM.readings(data.csv,OUTLINE);if(!report.rows.length)throw Error('成果文件没有有效实测点。');return report;
}
function applyPublic(data){var report=readPublic(data),buildings=unique(report.rows.map(function(r){return r.building;}));if(buildings.length!==1||!/令希/.test(buildings[0]))throw Error('成果文件须只包含已核对的令希图书馆数据。');var previous=null;try{previous=localStorage.getItem('lab4.model.readings.v2');}catch(e){}acceptReadings(report,buildings[0]);try{if(previous===null)localStorage.removeItem('lab4.model.readings.v2');else localStorage.setItem('lab4.model.readings.v2',previous);}catch(e){}state.source='已发布成果'+(data.updated?' · '+String(data.updated).slice(0,10):'');document.body.classList.add('present');renderMeasured();focus();}
function importFile(file){var reader=new FileReader();reader.onload=function(){try{var data=JSON.parse(reader.result);readPublic(data);if(MEASURED.rows.length&&!confirm('用该成果替换当前显示？原 CSV 和手机采集记录保留。'))return;applyPublic(data);state.source='本机成果文件';renderMeasured();}catch(e){alert(e.message);}};reader.readAsText(file,'utf-8');}
async function loadPublic(manual){
 // Published results are the default on every visit, including browsers with old local data.
 // A local import or clear performed while the request is pending takes priority this visit.
 var initialRows=MEASURED.rows;
 try{var response=await fetch('data/published.json',{cache:'no-store'});if(!response.ok)throw Error('尚未读取到 data/published.json');var data=await response.json();if(!manual&&MEASURED.rows!==initialRows)return;if(data.status==='empty'){if(manual)alert('尚未发布实测数据。先导入 CSV，再导出并上传成果文件。');else el('sourceStatus').textContent=(MEASURED.rows.length?'本机记录 · '+MEASURED.rows.length+' 条读数':'暂无实测数据')+' · 网站尚未发布成果';return;}
 if(manual&&MEASURED.rows.length&&!confirm('切换为网站已发布成果？本机原始 CSV 不受影响。'))return;
 applyPublic(data);
 }catch(e){if(manual)alert('已发布成果读取失败：'+e.message+'。本地文件方式请直接导入成果 JSON。');else if(MEASURED.rows===initialRows)el('sourceStatus').textContent=(MEASURED.rows.length?'本机记录 · '+MEASURED.rows.length+' 条读数':'暂无实测数据')+' · 已发布成果暂未加载，可稍后点击“打开已发布成果”重试';}
}
window.LabResults={filterRows:filterRows,aggregate:aggregate,scaleRows:function(){return baseRows().filter(function(r){return r.freq===MEASURED.freq;});},render:render,select:select,clearSelection:clearSelection,dismissLabel:dismissLabel,resetSelection:resetSelection,refreshVisibility:projectLabels,importFile:importFile,publicPayload:publicPayload};
addUI();
var hoverRay=new THREE.Raycaster(),hoverAt=0;
canvas.addEventListener('pointermove',function(e){if(e.pointerType==='touch'||e.buttons||performance.now()-hoverAt<50)return;hoverAt=performance.now();state.labelUntil=0;var r=canvas.getBoundingClientRect();hoverRay.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),camera);state.hovered=hoverRay.intersectObjects(MEASURED.meshes.filter(m=>m.visible))[0]?.object||null;canvas.style.cursor=state.hovered?'pointer':'';if(state.hovered)markChart(state.hovered.userData.row);else markChart(state.selected);projectLabels();});
canvas.addEventListener('pointerleave',function(){dismissLabel();markChart(state.selected);canvas.style.cursor='';});
canvas.addEventListener('pointerdown',dismissLabel);
document.addEventListener('keydown',function(e){if(e.key==='Escape')clearSelection();});
function ready(){if(!ST.groups.length)return setTimeout(ready,80);if(MEASURED.rows.length)renderMeasured();else render([]);loadPublic(false);}ready();
var last=0;function tick(t){if(t-last>90){projectLabels();last=t;}requestAnimationFrame(tick);}requestAnimationFrame(tick);
})();
