/* View controls and accessible panels; measurement and publication stay in their own modules. */
(function(){
'use strict';
var $=function(id){return document.getElementById(id);},mobile=matchMedia('(max-width:760px)'),currentPanel='groups',lastFocus=null;
document.body.classList.add('studio-ui');
function button(id,text){return '<button class="r-btn" id="'+id+'">'+text+'</button>';}
function resizeView(){requestAnimationFrame(function(){resize();ST.needs=true;});}
var actions=$('appActions');actions.innerHTML=button('helpUI','操作说明')+button('cleanUI','隐藏面板')+button('fullUI','全屏展示');
var tabs=document.createElement('nav');tabs.id='panelTabs';tabs.setAttribute('aria-label','侧栏内容');tabs.innerHTML='<button data-panel="groups">测量分组</button><button data-panel="display">显示设置</button><button data-panel="data">数据管理</button>';document.body.appendChild(tabs);
var rail=$('resultsRail');var heading=document.createElement('div');heading.className='panel-heading';heading.innerHTML='<div><span class="section-kicker">MEASUREMENT / 01</span><h2>选择测量分组</h2></div><button class="panel-close" aria-label="关闭测量分组">×</button>';rail.prepend(heading);rail.querySelector(':scope > h2')?.remove();
var settings=$('panel');settings.prepend(Object.assign(document.createElement('div'),{className:'panel-heading',innerHTML:'<div><span class="section-kicker">BUILDING / 02</span><h2>显示与观察</h2></div><button class="panel-close" aria-label="关闭显示设置">×</button>'}));
var data=document.createElement('aside');data.id='dataPanel';data.className='card';data.setAttribute('aria-label','数据管理');data.innerHTML='<div class="panel-heading"><div><span class="section-kicker">DATA / 03</span><h2>数据管理</h2></div><button class="panel-close" aria-label="关闭数据管理">×</button></div><div class="data-count"><strong id="importCount">0</strong><span>条已载入读数</span></div><p class="panel-copy">导入手机测量文件，或查看已发布成果。</p><div id="dataActions"></div><hr><h3>清理测试数据</h3><p class="panel-copy">清除本机导入记录和彩色测点，预选方案与原文件保留。</p><button id="clearImported" class="r-btn danger">清除已导入数据</button><p class="panel-copy">如果测试点已发布到网站，还需替换仓库中的成果文件，才能让其他访客也不再看到。</p><p id="dataStatus" role="status" class="panel-copy"></p>';document.body.appendChild(data);
['resultImport','loadPublished','publishExport'].forEach(function(id){$('dataActions').appendChild($(id));});
var source=$('sourceStatus');source.classList.add('source-chip');
var shortHelp=rail.querySelector('.r-note');shortHelp.textContent='按主题快速选择，或展开清单勾选多条测线。图表中的“选择测线”也能随时调整，模型同步筛选。';
rail.querySelectorAll(':scope > p.r-muted').forEach(function(p){p.remove();});
var toData=document.createElement('button');toData.className='r-btn';toData.textContent='导入与清除数据';toData.onclick=function(){openPanel('data',true);};source.after(toData);
var publish=settings.querySelector('#workflowStatus');if(publish){data.appendChild(publish);}
var edit=document.createElement('details');edit.className='advanced-tools';edit.innerHTML='<summary>测量准备与标定</summary><div class="advanced-body"></div>';settings.appendChild(edit);
['bPlan','bCal','bLoopPlan','bPts'].forEach(function(id){var n=$(id);if(n)edit.querySelector('div').appendChild(n);});
settings.insertBefore($('bLoopPlan'),edit);
var views=document.createElement('nav');views.id='viewModes';views.setAttribute('aria-label','观察方式');views.innerHTML='<button data-view="oblique" aria-pressed="true">立体观察</button><button data-view="top" aria-pressed="false">俯视平面</button><button data-view="east" aria-pressed="false">东侧立面</button>';document.body.appendChild(views);
var controls=document.createElement('div');controls.id='sceneControls';controls.setAttribute('aria-label','三维观察按钮');controls.innerHTML=button('restoreScene','恢复视角')+'<div class="zoom-pair">'+button('largeScene','＋ 放大')+button('smallScene','− 缩小')+'</div><div class="turn-pair">'+button('leftScene','↶ 左转')+button('rightScene','右转 ↷')+'</div>';document.body.appendChild(controls);
var modes=$('quickTools');modes.innerHTML='<span>拖动方式</span>'+button('rotateTool','旋转')+button('panTool','平移');
function dragMode(mode){window.MODEL_TOOL=mode;['rotate','pan'].forEach(function(m){var n=$(m+'Tool');n.classList.toggle('active',m===mode);n.setAttribute('aria-pressed',String(m===mode));});}
$('rotateTool').onclick=function(){dragMode('rotate');};$('panTool').onclick=function(){dragMode('pan');};dragMode('rotate');
$('restoreScene').onclick=function(){if(ST.explode){ST.explode=0;$('explode').value=0;$('exV').textContent='0';}ST.floorOn=[1,1,1,1,1,1];Array.from(floorsEl.querySelectorAll('.chk')).forEach(function(n){n.classList.add('on');});if(ST.roof){ST.roof.visible=true;$('bRoof').classList.add('on');$('bRoof').textContent='屋顶：开';}refresh();$('bReset').click();setViewMark('oblique');};
$('largeScene').onclick=function(){cam.dist=Math.max(20,cam.dist*.8);applyCam();};$('smallScene').onclick=function(){cam.dist=Math.min(1200,cam.dist/ .8);applyCam();};
$('leftScene').onclick=function(){cam.theta-=Math.PI/9;applyCam();};$('rightScene').onclick=function(){cam.theta+=Math.PI/9;applyCam();};
function setViewMark(v){views.querySelectorAll('button').forEach(function(n){n.setAttribute('aria-pressed',String(n.dataset.view===v));});}
views.querySelectorAll('button').forEach(function(n){n.onclick=function(){if(n.dataset.view==='top')$('bTop').click();else if(n.dataset.view==='east')$('bSide').click();else $('bReset').click();setViewMark(n.dataset.view);};});
var toolsHeading=document.createElement('div');toolsHeading.className='section-label';toolsHeading.textContent='楼层、结构与标注';settings.insertBefore(toolsHeading,$('floors').previousElementSibling);
var analysis=$('analysis'),analysisHead=analysis.querySelector('.analysis-head'),chartButton=document.createElement('button');chartButton.id='chartCollapse';chartButton.className='r-btn';chartButton.textContent='收起图表 ×';analysisHead.appendChild(chartButton);analysis.setAttribute('role','region');analysis.setAttribute('aria-label','与三维模型联动的测量结果');
var chartShade=document.createElement('button');chartShade.id='chartShade';chartShade.setAttribute('aria-label','关闭结果图表');document.body.appendChild(chartShade);
var chartOpen=document.createElement('button');chartOpen.id='chartOpen';chartOpen.className='r-btn';chartOpen.textContent='模型 / 折线联动';document.body.appendChild(chartOpen);
var splitter=document.createElement('div');splitter.id='chartSplitter';splitter.tabIndex=0;splitter.setAttribute('role','separator');splitter.setAttribute('aria-label','调整模型与图表宽度');splitter.setAttribute('aria-orientation','vertical');splitter.setAttribute('aria-valuemin','32');splitter.setAttribute('aria-valuemax','60');splitter.setAttribute('aria-valuenow','42');document.body.appendChild(splitter);
var chartPercent=42;
function setSplit(value){chartPercent=Math.max(32,Math.min(60,value));document.body.style.setProperty('--result-width',chartPercent+'vw');splitter.setAttribute('aria-valuenow',String(Math.round(chartPercent)));resizeView();}
splitter.onpointerdown=function(e){splitter.setPointerCapture(e.pointerId);};splitter.onpointermove=function(e){if(splitter.hasPointerCapture(e.pointerId))setSplit((innerWidth-e.clientX)/innerWidth*100);};splitter.onkeydown=function(e){if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setSplit(chartPercent+(e.key==='ArrowLeft'?2:-2));}};
new ResizeObserver(function(){resizeView();}).observe(canvas);
var picker=document.createElement('div');picker.id='pointPager';picker.innerHTML='<button class="r-btn" id="previousReading" aria-label="上一测点">上一点</button><span id="pointPagerLabel">选择图上测点，或逐点查看</span><button class="r-btn" id="nextReading" aria-label="下一测点">下一点</button>';analysis.insertBefore(picker,$('selectedReading'));
function stepPoint(delta){var dots=Array.from($('trend').querySelectorAll('.chart-dot'));if(!dots.length)return;var current=dots.findIndex(function(n){return n.classList.contains('linked-selected');}),next=current<0?(delta>0?0:dots.length-1):(current+delta+dots.length)%dots.length;dots[next].dispatchEvent(new MouseEvent('click',{bubbles:true}));$('pointPagerLabel').textContent=(mobile.matches?'':'第 '+(next+1)+' / '+dots.length+' 项 · ')+$('selectedReading').textContent;}
$('previousReading').onclick=function(){stepPoint(-1);};$('nextReading').onclick=function(){stepPoint(1);};
var footer=document.createElement('nav');footer.id='mobileNav';footer.setAttribute('aria-label','主要功能');footer.innerHTML='<button data-page="model">三维模型</button><button data-page="chart">结果图表</button><button data-page="groups">选择测组</button><button data-page="display">显示设置</button>';document.body.appendChild(footer);
var backdrop=document.createElement('button');backdrop.id='panelBackdrop';backdrop.setAttribute('aria-label','关闭侧栏');document.body.appendChild(backdrop);
var restore=document.createElement('button');restore.id='restoreInterface';restore.className='r-btn';restore.textContent='显示操作面板';document.body.appendChild(restore);
function markMobile(page){footer.querySelectorAll('button').forEach(function(n){n.setAttribute('aria-current',n.dataset.page===page?'page':'false');});}
function openPanel(which,force){
 currentPanel=which;document.body.classList.remove('tools-open','groups-open');document.body.dataset.panel=which;
 if(mobile.matches){document.body.classList.add('mobile-panel-open');lastFocus=document.activeElement;markMobile(which);setTimeout(function(){(which==='groups'?rail:which==='display'?settings:data).querySelector('.panel-close').focus();},0);}
 else {if(force)document.body.classList.remove('side-collapsed');tabs.querySelectorAll('button').forEach(function(n){n.setAttribute('aria-selected',String(n.dataset.panel===which));});}
 resizeView();
}
function closePanel(){document.body.classList.remove('mobile-panel-open');if(!mobile.matches)document.body.classList.add('side-collapsed');else markMobile(document.body.classList.contains('phone-chart')?'chart':'model');if(lastFocus?.isConnected)lastFocus.focus();resizeView();}
tabs.querySelectorAll('button').forEach(function(n){n.onclick=function(){if(currentPanel===n.dataset.panel&&!document.body.classList.contains('side-collapsed'))closePanel();else openPanel(n.dataset.panel,true);};});
document.querySelectorAll('.panel-close').forEach(function(n){n.onclick=closePanel;});backdrop.onclick=closePanel;
document.querySelectorAll('#floors .chk').forEach(function(n){n.setAttribute('role','button');n.tabIndex=0;n.setAttribute('aria-label','切换 '+n.textContent+' 楼层');n.onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();n.click();}};});
var panelBeforeChart=false;
function showChart(on){
 var wasOpen=document.body.classList.contains('chart-window-open');
 if(on&&!wasOpen){panelBeforeChart=document.body.classList.contains('side-collapsed');document.body.classList.add('side-collapsed');}
 if(!on&&wasOpen&&!panelBeforeChart)document.body.classList.remove('side-collapsed');
 document.body.classList.toggle('chart-collapsed',!on);document.body.classList.toggle('chart-window-open',on);document.body.classList.toggle('phone-chart',on&&mobile.matches);
 document.body.classList.remove('mobile-panel-open');if(mobile.matches)markMobile(on?'chart':'model');
 if(window.LabResults)LabResults.dismissLabel();if(on)setTimeout(function(){chartButton.focus({preventScroll:true});},0);resizeView();
}
chartShade.onclick=function(){showChart(false);};
$('chartOpen').onclick=function(){showChart(true);};chartButton.onclick=function(){showChart(false);};
footer.querySelectorAll('button').forEach(function(n){n.onclick=function(){if(n.dataset.page==='model'){document.body.classList.remove('mobile-panel-open');showChart(false);}else if(n.dataset.page==='chart')showChart(true);else openPanel(n.dataset.page,true);};});
rail.addEventListener('click',function(e){if(e.target.closest('[data-group]')){document.body.classList.remove('mobile-panel-open');if(document.body.classList.contains('chart-window-open'))document.body.classList.add('side-collapsed');}});
function clean(on){document.body.classList.toggle('clean-interface',on);resizeView();}
$('cleanUI').onclick=function(){clean(true);};restore.onclick=function(){clean(false);};
$('fullUI').onclick=function(){if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(function(){toast('当前浏览器不支持全屏，可用浏览器菜单放大查看。');});};
document.addEventListener('fullscreenchange',function(){$('fullUI').textContent=document.fullscreenElement?'退出全屏':'全屏展示';});
function help(){var d=sheet('<h3>怎样查看测量成果</h3><ol><li>在“测量分组 / 选择测组”中选择研究主题或测线。</li><li>选择频率，观察彩色测点。点测点、折线或“上一 / 下一测点”可看读数。</li><li>想看建筑：选“立体观察、俯视平面、东侧立面”。用“放大、缩小、左转、右转”调整，不必记手势。</li><li>看迷路了，点“恢复视角”。楼层、墙体及编号在“显示设置”里。</li></ol><p>电脑：左键按所选模式拖动，滚轮缩放，右键平移。手机：单指按所选模式拖动，双指缩放；也可直接用文字按钮。</p><p>“数据管理”可导入、发布或清除本机数据。没有实测时只展示建筑与候选位置。</p><button class="r-btn" id="closeHelpUI">知道了，开始查看</button>');$('closeHelpUI').onclick=function(){d.remove();};}
$('helpUI').onclick=help;
var toastEl=document.createElement('div');toastEl.id='uiToast';toastEl.setAttribute('role','status');document.body.appendChild(toastEl);var timer;function toast(t){toastEl.textContent=t;toastEl.classList.add('visible');clearTimeout(timer);timer=setTimeout(function(){toastEl.classList.remove('visible');},5500);}
document.addEventListener('lab4:notice',function(e){$('dataStatus').textContent=e.detail;toast(e.detail);});
document.addEventListener('lab4:point-selected',function(e){$('pointPagerLabel').textContent=e.detail;});
function syncData(){var count=MEASURED.rows.length;$('importCount').textContent=count;$('clearImported').disabled=!count;document.body.classList.toggle('has-readings',count>0);if(!count)showChart(false);resizeView();}
document.addEventListener('lab4:results-changed',syncData);
$('clearImported').onclick=function(){var count=MEASURED.rows.length;if(!count)return;var d=sheet('<h3>清除本机已导入数据？</h3><p>将清除当前载入的 <b>'+count+' 条读数</b>、彩色测点、折线和本机保存的导入记录。刷新后会自动显示网站已发布成果。</p><p>原 CSV、手机采集记录和预选测点计划保留。已经上传的网站成果文件不在此处删除；清除仅影响当前显示和本机记录；下次打开自动显示已发布成果，也可立即点“打开已发布成果”恢复。</p><div class="btns"><button class="r-btn" id="cancelClearImported">取消，保留数据</button><button class="r-btn danger" id="confirmClearImported">确认清除</button></div>');$('cancelClearImported').onclick=function(){d.remove();};$('confirmClearImported').onclick=function(){window.clearImportedMeasurements();d.remove();syncData();toast('已清除本机导入数据。预选方案和原文件保留。');};};
document.addEventListener('keydown',function(e){
 if(e.key==='Escape'){var top=document.querySelector('.sheet:last-of-type');if(top){top.remove();return;}if(document.body.classList.contains('chart-window-open')){showChart(false);return;}clean(false);closePanel();}
 if(e.key==='F8'){e.preventDefault();clean(!document.body.classList.contains('clean-interface'));}
 if(e.key==='Tab'&&mobile.matches&&document.body.classList.contains('mobile-panel-open')&&!document.querySelector('.sheet')){var panel=currentPanel==='groups'?rail:currentPanel==='display'?settings:data,focusable=Array.from(panel.querySelectorAll('button,select,input,summary,[tabindex="0"]')).filter(function(n){return !n.disabled&&n.getClientRects().length;}),first=focusable[0],last=focusable[focusable.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
});
mobile.addEventListener('change',function(){var chartOn=document.body.classList.contains('chart-window-open');document.body.classList.remove('mobile-panel-open');document.body.classList.toggle('phone-chart',chartOn&&mobile.matches);if(mobile.matches)markMobile(chartOn?'chart':'model');resizeView();});
openPanel('groups',true);showChart(false);if(mobile.matches)closePanel();syncData();
})();
