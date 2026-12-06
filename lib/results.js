/* Grouped results, linked chart/model, and explicit read-only publication. */
(function(){
'use strict';
var state={axis:'theme',group:'*',sessions:null,both:true,xMode:'auto',rows:[],selected:null,hovered:null,labelUntil:0,source:'本机导入',labelsDOM:[],published:null};
var palette=['#167d9b','#c47735','#7963ad','#43806c','#b45b7e','#9c8429','#3d74ac','#b85350','#67843c','#926949','#4b8c91','#965a94','#5a6c8e','#a56d28','#588868','#8d616f','#4b729a'];
function el(id){return document.getElementById(id);}function esc(s){return escapeUI(s);}
function code(r){var m=String(r.planId||'').match(/^(.*)-P\d+$/);return m?m[1]:'';}
function theme(r){var c=code(r),s=r.site||'';if(/^LOOP/.test(c)||r.coordSpace==='site'||/环楼/.test(s))return '环楼遮挡与阴影衰落';if(/^[EW]-[OI]$/.test(c)||/入口/.test(s))return '入口内外';if(/^R[35]-/.test(c)||/近窗|中间带|较深|进深/.test(s))return '阅览区进深';if(/^A[2-6]$/.test(c)||/中庭|北厅/.test(s))return '中庭跨层';if(c==='F1'||r.floor===1)return '一层封闭空间';return '其他测线';}
function key(r){return state.axis==='floor'?r.floor+'F':state.axis==='session'?r.sid:theme(r);}
function baseRows(){return MEASURED.rows.filter(function(r){return r.building===MEASURED.building&&LM.area(OUTLINE[r.floor],LM.toPage(OUTLINE[r.floor],r.x,r.y))===r.kind;});}
function filterRows(rows){return rows.filter(function(r){return state.sessions===null||state.sessions.has(r.sid);});}
function positionKey(r){return [r.sid,r.floor,r.freq,r.planId||[r.seq,r.x,r.y].join(':')].join('|');}
function aggregate(rows){
 var map=new Map();rows.forEach(function(r){var k=positionKey(r);if(!map.has(k))map.set(k,[]);map.get(k).push(r);});
 return Array.from(map.values()).map(function(a){var r=Object.assign({},a[0]);r.v=a.reduce(function(s,q){return s+q.v;},0)/a.length;r.n=a.length;r.min=Math.min.apply(null,a.map(function(q){return q.v;}));r.max=Math.max.apply(null,a.map(function(q){return q.v;}));r.raw=a;return r;});
}
function order(r){var m=String(r.planId||'').match(/-P(\d+)$/);return m?Number(m[1]):Number(r.seq)||0;}
function series(rows){var map=new Map();rows.forEach(function(r){var k=[r.sid,r.floor,r.freq].join('|');if(!map.has(k))map.set(k,[]);map.get(k).push(r);});return Array.from(map.values()).map(function(a){return a.sort(function(x,y){return order(x)-order(y);});});}
function title(r){return (r.site||code(r)||r.sid)+(r.coordSpace==='site'?' · 室外':(' · '+r.floor+'F'));}
function shortTitle(r){return code(r)||r.site||r.sid;}
function sessionRows(){var map=new Map();baseRows().forEach(function(r){if(!map.has(r.sid))map.set(r.sid,[]);map.get(r.sid).push(r);});return Array.from(map.values());}
function colorFor(r){var ids=sessionRows().map(function(a){return a[0].sid;});return palette[Math.max(0,ids.indexOf(r.sid))%palette.length];}
function groupTitle(){var rows=filterRows(baseRows()),ids=unique(rows.map(function(r){return r.sid;}));if(!ids.length)return '未选择测线';if(ids.length===1)return shortTitle(rows[0])+' · '+theme(rows[0]);var tt=unique(rows.map(theme));return tt.length===1?tt[0]+' · '+ids.length+'条测线':ids.length===sessionRows().length?'全部测线':'已选 '+ids.length+' 条测线';}
function chooseSessions(ids){state.sessions=ids===null?null:new Set(ids);state.group='*';MEASURED.sid='*';renderMeasured();focus();}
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
 el('groupAxis').onchange=function(){state.axis=this.value;state.group='*';renderMeasured();};
 el('resultFrequency').onchange=function(){MEASURED.freq=this.value;renderMeasured();};
 el('bothFrequencies').onchange=function(){state.both=this.checked;renderMeasured();};
 el('valueLabels').parentNode.replaceWith(Object.assign(document.createElement('span'),{className:'label-hint',textContent:'数值仅显示当前点，点选后 3 秒收起'}));
 var chartActions=document.createElement('div');chartActions.id='chartSelection';chartActions.innerHTML='<button class="r-btn" id="chooseChartLines">选择测线</button><label>横轴 <select id="chartXAxis"><option value="auto">自动适配</option><option value="point">测点编号</option><option value="progress">测线进度</option></select></label>';
 el('summaryStats').before(chartActions);el('chooseChartLines').onclick=openLinePicker;el('chartXAxis').onchange=function(){state.xMode=this.value;drawChart();};
 el('rotateTool').onclick=function(){window.MODEL_TOOL='rotate';this.classList.add('active');el('panTool').classList.remove('active');};el('panTool').onclick=function(){window.MODEL_TOOL='pan';this.classList.add('active');el('rotateTool').classList.remove('active');};
 el('zoomInTool').onclick=function(){cam.dist=Math.max(20,cam.dist*.8);applyCam();};el('zoomOutTool').onclick=function(){cam.dist=Math.min(1200,cam.dist/ .8);applyCam();};el('focusGroup').onclick=focus;
 el('allFloorsTool').onclick=function(){ST.floorOn=[1,1,1,1,1,1];Array.from(floorsEl.children).forEach(function(n){n.classList.add('on');});refresh();el('bReset').click();};
 el('tableToggle').onclick=function(){el('tableWrap').classList.toggle('open');};el('publishExport').onclick=publish;el('shareButton').onclick=publish;el('loadPublished').onclick=function(){loadPublic(true);};
 var chartResize=0;new ResizeObserver(function(){cancelAnimationFrame(chartResize);chartResize=requestAnimationFrame(drawChart);}).observe(el('chartWrap'));
}
function lineListHTML(){return sessionRows().map(function(a){var r=a[0],checked=state.sessions===null||state.sessions.has(r.sid),n=new Set(a.map(function(q){return q.planId||q.seq;})).size;return '<div class="line-choice"><label><input type="checkbox" data-session="'+esc(r.sid)+'" '+(checked?'checked':'')+'><span class="line-swatch" style="background:'+colorFor(r)+'"></span><span><strong>'+esc(shortTitle(r))+'</strong><small>'+esc((r.site||'').replace(/^令希\s*·\s*/,''))+' · '+n+'点 · '+unique(a.map(function(q){return q.freq;})).join(' / ')+' MHz</small></span></label><button class="line-only" data-only="'+esc(r.sid)+'" aria-label="只看 '+esc(shortTitle(r))+'">只看</button></div>';}).join('');}
function wireLineList(host){host.querySelectorAll('[data-session]').forEach(function(n){n.onchange=function(){var focused=this.dataset.session,ids=state.sessions===null?new Set(sessionRows().map(function(a){return a[0].sid;})):new Set(state.sessions);if(this.checked)ids.add(focused);else ids.delete(focused);chooseSessions(Array.from(ids));var replacement=Array.from(host.querySelectorAll('[data-session]')).find(function(q){return q.dataset.session===focused;});replacement?.focus({preventScroll:true});};});host.querySelectorAll('[data-only]').forEach(function(n){n.onclick=function(){chooseSessions([this.dataset.only]);};});host.querySelectorAll('[data-lines]').forEach(function(n){n.onclick=function(){chooseSessions(this.dataset.lines==='all'?null:[]);};});}
function pickerContent(){return '<div class="line-list-actions"><button class="r-btn" data-lines="all">全选</button><button class="r-btn" data-lines="none">清空选择</button></div><div class="line-list">'+lineListHTML()+'</div>';}
function refreshLinePicker(){var host=el('linePickerBody');if(host){var scroll=host.scrollTop;host.innerHTML=pickerContent();host.scrollTop=scroll;wireLineList(host);}if(el('linePickerCount'))el('linePickerCount').textContent='已选 '+unique(filterRows(baseRows()).map(function(r){return r.sid;})).length+' / '+sessionRows().length+' 条测线';}
function openLinePicker(){var d=sheet('<div class="line-picker-head"><h3 id="linePickerTitle">选择展示的测线</h3><button class="r-btn" id="closeLinePicker">完成</button></div><p id="linePickerCount" aria-live="polite"></p><p>勾选可叠加比较，点“只看”可单独展示。模型与折线同步筛选。</p><div id="linePickerBody"></div>');d.classList.add('line-picker');d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-labelledby','linePickerTitle');refreshLinePicker();el('closeLinePicker').onclick=function(){d.remove();el('chooseChartLines').focus();};el('closeLinePicker').focus();d.addEventListener('keydown',function(e){if(e.key==='Tab'){var nodes=Array.from(d.querySelectorAll('button,input')).filter(function(n){return !n.disabled&&n.getClientRects().length;}),first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});}
function groupUI(){
 var wasOpen=el('sessionChecklist')?.open,scroll=el('resultsRail').scrollTop;
 var base=baseRows(),groups=unique(base.map(key));var all=['*'].concat(groups),picked=unique(filterRows(base).map(function(r){return r.sid;}));
 el('groupList').innerHTML=all.map(function(k){var rr=k==='*'?base:base.filter(function(r){return key(r)===k;}),ids=unique(rr.map(function(r){return r.sid;})),active=ids.length===picked.length&&ids.every(function(id){return picked.includes(id);});return '<button class="group-card '+(active?'active':'')+'" aria-pressed="'+active+'" data-group="'+esc(k)+'"><strong>'+esc(k==='*'?'全部测线':state.axis==='session'?(shortTitle(rr[0])+' · '+(rr[0].site||'').replace(/^令希\s*·\s*/,'')):k)+'</strong><small>'+ids.length+' 条测线 · '+new Set(rr.map(function(r){return r.sid+'|'+(r.planId||r.seq);})).size+' 个位置</small></button>';}).join('')+'<details id="sessionChecklist"><summary>逐条勾选测线（可多选）</summary>'+pickerContent()+'</details>';
 el('sessionChecklist').open=!!wasOpen;el('resultsRail').scrollTop=scroll;
 el('groupList').querySelectorAll('[data-group]').forEach(function(b){b.onclick=function(){var k=this.dataset.group;chooseSessions(k==='*'?null:unique(base.filter(function(r){return key(r)===k;}).map(function(r){return r.sid;})));document.body.classList.remove('groups-open');};});wireLineList(el('groupList'));refreshLinePicker();
 var fr=unique(base.map(function(r){return r.freq;})).sort(function(a,b){return Number(a)-Number(b);});selectorOptions(el('resultFrequency'),fr,MEASURED.freq);
 el('sourceStatus').textContent=state.source+' · '+base.length+' 条有效读数';
}
function focus(){
 var rows=state.rows;if(!rows.length)return;
 var floors=unique(rows.map(function(r){return r.floor;})),hasSite=rows.some(function(r){return r.coordSpace==='site';});ST.floorOn=[1,2,3,4,5,6].map(function(f){return hasSite||floors.includes(f)?1:0;});Array.from(floorsEl.querySelectorAll('.chk')).forEach(function(n,i){n.classList.toggle('on',!!ST.floorOn[i]);});
 if(ST.roof&&state.sessions!==null&&!hasSite){ST.roof.visible=false;el('bRoof').classList.remove('on');el('bRoof').textContent='屋顶：关';}refresh();
 if(state.sessions===null){cam.target.set(CAM0.tx,CAM0.ty,0);cam.phi=CAM0.phi;cam.theta=CAM0.theta;cam.dist=CAM0.dist;applyCam();return;}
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
 state.rows=rows;state.selected=null;state.hovered=null;state.labelUntil=0;disposeGroup(ST.resultHighlight);ST.resultHighlight=null;el('selectedReading').textContent='';if(el('pointPagerLabel'))el('pointPagerLabel').textContent='选择模型或折线上的点，两侧同步高亮';groupUI();drawChart();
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
function axisStep(span,target){var raw=span/target,p=Math.pow(10,Math.floor(Math.log10(raw||1))),n=raw/p;return (n<=1?1:n<=2?2:n<=2.5?2.5:n<=5?5:10)*p;}
function drawChart(){
 var svg=el('trend');if(!svg)return;var rows=chartRows(),ss=series(rows),w=Math.max(240,el('chartWrap').clientWidth),h=Math.max(150,el('chartWrap').clientHeight),L=44,R=18,T=24,B=46;svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.setAttribute('preserveAspectRatio','none');
 el('analysisTitle').textContent=rows.length?groupTitle()+' · 接收电平趋势':MEASURED.rows.length?groupTitle()+' · 当前选择无读数':'尚无实测数据';
 var chosen=unique(filterRows(baseRows()).map(function(r){return r.sid;})).length;el('chooseChartLines').textContent='选择测线（'+chosen+' / '+sessionRows().length+'）';
 if(!rows.length){svg.innerHTML='<text x="'+w/2+'" y="'+h/2+'" text-anchor="middle">请选择测线或切换频率</text>';el('summaryStats').textContent=MEASURED.rows.length?'当前选择没有读数':'尚未载入实测数据';el('chartLegend').textContent='';return;}
 var low=Math.min(...rows.map(function(r){return r.min;})),high=Math.max(...rows.map(function(r){return r.max;})),pad=Math.max(.8,(high-low)*.12),step=axisStep(high-low+2*pad,Math.max(3,Math.floor((h-T-B)/55))),lo=Math.floor((low-pad)/step)*step,hi=Math.ceil((high+pad)/step)*step;
 var lengths=ss.map(function(a){return order(a[a.length-1])-order(a[0]);}),progress=state.xMode==='progress'||state.xMode==='auto'&&ss.length>1&&Math.max(...lengths)>Math.max(1,Math.min(...lengths))*3;
 var byDistance=false,limits=new Map();ss.forEach(function(a){limits.set(a[0].sid+'|'+a[0].freq,[order(a[0]),order(a[a.length-1])]);});
 function xv(r){if(progress){var v=limits.get(r.sid+'|'+r.freq);return v[0]===v[1]?50:(order(r)-v[0])/(v[1]-v[0])*100;}return byDistance?r.distance:order(r);}
 var minX=progress?0:Math.min(...rows.map(xv)),maxX=progress?100:Math.max(...rows.map(xv));if(minX===maxX){minX-=.5;maxX+=.5;}
 var X=function(r){return L+(xv(r)-minX)/(maxX-minX)*(w-L-R);},Y=function(v){return T+(hi-v)/(hi-lo)*(h-T-B);};
 svg.dataset.xMin=minX;svg.dataset.xMax=maxX;svg.dataset.axisMode=progress?'progress':byDistance?'distance':'point';
 var s='';for(var v=lo;v<=hi+step*.001;v+=step){var y=Y(v);s+='<path d="M'+L+' '+y+'H'+(w-R)+'" stroke="#e0e8eb"/><text x="'+(L-9)+'" y="'+(y+4)+'" text-anchor="end">'+Number(v.toFixed(2))+'</text>';}
 s+='<text x="3" y="14">dBμV</text><text x="'+(L+(w-L-R)/2)+'" y="'+(h-4)+'" text-anchor="middle">'+(progress?'各测线进度 %（非距离）':byDistance?'沿线累计距离 m（估计）':'测线内点号（非距离）')+'</text>';
 var count=Math.max(2,Math.floor((w-L-R)/65)),ticks=[minX],xs=progress?25:Math.max(1,Math.ceil(axisStep(maxX-minX,count)));for(var j=Math.ceil(minX/xs)*xs;j<maxX;j+=xs)if(j>minX)ticks.push(j);if(maxX-ticks[ticks.length-1]<xs*.4&&ticks.length>1)ticks.pop();ticks.push(maxX);
 ticks.forEach(function(j){s+='<text x="'+(L+(j-minX)/(maxX-minX)*(w-L-R))+'" y="'+(h-27)+'" text-anchor="middle">'+Number(j.toFixed(1))+'</text>';});
 ss.forEach(function(a){var col=colorFor(a[0]),segments=[];a.forEach(function(r,j){segments.push((j&&order(r)===order(a[j-1])+1?'L':'M')+X(r)+' '+Y(r.v));});s+='<path class="chart-series" d="'+segments.join(' ')+'" fill="none" stroke="'+col+'" stroke-width="2"'+(Number(a[0].freq)===514?' stroke-dasharray="5 3"':'')+'/>';
 a.forEach(function(r){var ix=rows.indexOf(r),floor=r.v===20&&/显示下限/.test(r.note||'');s+='<path d="M'+X(r)+' '+Y(r.min)+'V'+Y(r.max)+'" stroke="'+col+'"/><circle tabindex="0" role="button" aria-label="'+esc((r.planId||r.seq)+' '+r.freq+' MHz '+(floor?'≤':'')+r.v.toFixed(1)+' dBμV')+'" class="chart-dot" data-index="'+ix+'" cx="'+X(r)+'" cy="'+Y(r.v)+'" r="'+(ss.length>12?3.5:5)+'" fill="'+col+'"><title>'+esc((r.planId||'#'+r.seq)+' · '+r.freq+' MHz · '+(floor?'≤':'')+r.v.toFixed(1)+' dBμV')+'</title></circle>';});});svg.innerHTML=s;
 svg.querySelectorAll('.chart-dot').forEach(function(c){var pick=function(){select(rows[Number(c.dataset.index)],true);};c.onclick=pick;c.onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();pick();}};});
 markChart(state.selected);
 el('chartLegend').innerHTML=ss.map(function(a){return '<span title="'+esc(title(a[0]))+'" style="color:'+colorFor(a[0])+'"><i style="border-top:2px '+(Number(a[0].freq)===514?'dashed':'solid')+' currentColor"></i>'+esc(shortTitle(a[0]))+' · '+esc(a[0].freq)+'</span>';}).join('');
 var positions=new Set(rows.map(function(r){return r.sid+'|'+(r.planId||r.seq);})).size;el('summaryStats').textContent=unique(rows.map(function(r){return r.sid;})).length+' 条测线 · '+positions+' 个位置 · '+rows.length+' 条读数'+(progress?' · 长短测线按进度对齐':'');
}
function markChart(r){
 var rows=chartRows(),radius=series(rows).length>12?'3.5':'5';el('trend').querySelectorAll('.chart-dot').forEach(function(c){var picked=!!r&&positionKey(rows[Number(c.dataset.index)])===positionKey(r);c.classList.toggle('linked-selected',picked);c.setAttribute('r',picked?'8':radius);c.style.stroke=picked?'#ad4d19':'';c.style.strokeWidth=picked?'3':'';});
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
 var text=(r.planId||'#'+r.seq)+' · '+r.freq+' MHz · '+(r.v===20&&/显示下限/.test(r.note||'')?'≤':'')+r.v.toFixed(1)+' dBμV · '+(r.coordSpace==='site'?'室外':r.floor+'F')+(r.n>1?' · '+r.n+'次，范围 '+r.min.toFixed(1)+'—'+r.max.toFixed(1):'');el('selectedReading').textContent=text;el('pointDetail').textContent=title(r)+'\n'+text+(r.time?'\n'+r.time:'')+(r.note?'\n'+r.note:'');ST.needs=true;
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
function resetSelection(){state.group='*';state.sessions=null;state.selected=null;state.source='本机导入';disposeGroup(ST.resultLines);ST.resultLines=null;disposeGroup(ST.resultHighlight);ST.resultHighlight=null;clearLabels();}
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
