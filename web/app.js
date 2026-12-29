const $ = q => document.querySelector(q);
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy = x => JSON.parse(JSON.stringify(x));
const storeKey = 'scut.awl.v2';
const books = readLibrary(JSON.parse($('#question-bank').textContent));
const page=$('#page'), modal=$('#modal'), media=matchMedia('(prefers-color-scheme: dark)');
let storageError='', storageLocked=false, state=restore(), db, view='practice', focus=false, toastTimer, autoTimer;
const scroller=()=>matchMedia('(max-width:680px)').matches?$('#viewport'):window;
let popup='', draft=null, filter='', limit=40, pendingRestore=null, review=null, reviewMode='all';
const active=()=>state.live[0];
function restore() {
  let raw;
  try {
    raw=localStorage.getItem(storeKey);
    if(raw){
      const data=JSON.parse(raw);
      if(!validateState(data,books))throw Error();
      return data;
    }
  } catch {
    storageLocked=true;
    storageError=raw?'旧记录读取失败，已保留原存档。可从设置导入备份。':'当前无法保存进度，请在退出前导出备份。';
  }
  return initialState(books);
}
function refreshIndex() {
  db=indexBooks([...books,...state.custom]);
  for(const [id,p] of Object.entries(state.retired))db.set(id,p);
}
refreshIndex();
function save() {
  if(storageLocked)return;
  try {
    localStorage.setItem(storeKey,JSON.stringify(state));
    if(storageError){storageError='';page.querySelector('.warning')?.remove();}
  }
  catch {
    const msg='保存空间不足，当前进度未写入。请导出备份或删除部分自建题单。';
    if(storageError!==msg){storageError=msg;toast(msg);}
  }
}
function download(filename,text) {
  if(window.NativeBridge?.saveJSON)return window.NativeBridge.saveJSON(filename,text);
  if(window.webkit?.messageHandlers?.saveJSON)return window.webkit.messageHandlers.saveJSON.postMessage({filename,text});
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
  a.href=url; a.download=filename;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),20000);
}
window.customAPI={
  read:()=>copy(state.custom),download,
  save(list){
    if(!validBooks(list))return false;
    const fresh=indexBooks(list),used=new Set([...state.wrong,...state.star,...state.live.flatMap(s=>s.ids),...state.history.flatMap(s=>s.ids)]);
    const retired={};
    for(const [id,p] of db) if(id.startsWith('c')&&!fresh.has(id)&&used.has(id))retired[id]=p;
    const next={...state,retired,custom:copy(list)};
    try{if(storageLocked)return false;localStorage.setItem(storeKey,JSON.stringify(next));}
    catch {toast('保存空间不足，请先导出备份或删除部分自建题单。');return false;}
    state=next;storageError='';refreshIndex();render();return true;
  }
};
function toast(msg) {
  const t=$('#toast');clearTimeout(toastTimer);
  t.textContent=msg;t.classList.add('show');
  toastTimer=setTimeout(()=>t.classList.remove('show'),2600);
}
function fmt(n) {
  n=Math.floor(n);
  const pad=x=>String(x).padStart(2,'0');
  return (n>=3600?pad(Math.floor(n/3600))+':':'')+pad(Math.floor(n/60)%60)+':'+pad(n%60);
}
function date(ts) {
  const d=new Date(ts), p=x=>String(x).padStart(2,'0');
  return `${d.getFullYear()}.${p(d.getMonth()+1)}.${p(d.getDate())}  ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function switchUI(k,v,label) {
  return `<button type="button" class="switch${v?' on':''}" data-act="toggle" data-value="${k}" role="switch" aria-label="${label}" aria-checked="${v}"><i></i></button>`;
}
function iconBtn(act,ico,title,add='',size=21) {
  return `<button class="icon-btn ${add}" data-act="${act}" title="${title}" aria-label="${title}">${icon(ico,size)}</button>`;
}
function isDark(){return state.prefs.theme==='dark'||(state.prefs.theme==='system'&&media.matches);}
function applyTheme() {
  const dark=isDark();
  document.documentElement.dataset.theme=dark?'dark':'light';
  document.body.classList.toggle('large',state.prefs.enlarge);
  document.querySelector('meta[name=theme-color]').content=dark?'#101e53':'#aadaff';
  window.NativeBridge?.setDarkTheme?.(dark);
}
function header(){
  applyTheme();
  const nav=$('#nav');
  if(!nav.children.length){
    nav.innerHTML='<i class="lens" aria-hidden="true"></i>'+[['practice','词汇练习'],['wrong','错题本'],['star','收藏夹'],['history','练习记录']].map(([id,name])=>
      `<button data-act="nav" data-value="${id}">${icon(id,18)}<span>${name}</span></button>`).join('');
  }
  nav.querySelectorAll('button').forEach((b,i)=>{
    if(b.dataset.value===view){
      b.setAttribute('aria-current','page');
      if(nav.style.getPropertyValue('--tab')!==String(i))nav.style.setProperty('--tab',i);
    }else b.removeAttribute('aria-current');
  });
  const tools=$('#tools'), dark=String(isDark());
  if(tools.dataset.dark!==dark){
    tools.dataset.dark=dark;
    tools.innerHTML=iconBtn('theme',isDark()?'sun':'moon',isDark()?'切换到浅色':'切换到深色')+iconBtn('settings','settings','设置','',22);
  }
  window.layoutGlass?.();
}
// 兼容尚未支持原生对话框的旧版系统 WebKit。
if(!modal.showModal){
  modal.showModal=()=>{modal.setAttribute('open','');modal.open=true;};
  modal.close=()=>{modal.removeAttribute('open');modal.open=false;};
  modal.classList.add('fallback');
  document.body.dataset.legacy='true';
}
function show(kind,title,body,footer='',extra='') {
  popup=kind;clearTimeout(autoTimer);
  modal.className='sheet '+extra;
  modal.innerHTML=`<div class="sheet-head"><h2 id="modal-title">${title}</h2>${iconBtn('close','x','关闭','soft',18)}</div><div class="sheet-body">${body}</div>${footer?' <div class="sheet-foot">'+footer+'</div>':''}`;
  if(!modal.open)modal.showModal();
  modal.querySelector('.sheet-body').scrollTop=0;
  document.documentElement.classList.add('locked');
  window.layoutGlass?.();
}
function hide(){
  modal.close();popup='';pendingRestore=null;document.documentElement.classList.remove('locked');window.layoutGlass?.();
}
function closeSheet(){
  if(popup==='restore'){pendingRestore=null;settings();return;}
  if(popup==='detail'&&review){showReview(review,reviewMode);return;}
  if(popup==='finish'&&view==='practice'&&!active()){navigate('history');return;}
  hide();
}
function navigate(dest){
  hide();focus=false;view=dest;filter='';limit=40;render();scroller().scrollTo(0,0);
}
function render(){
  clearTimeout(autoTimer);header();
  document.body.classList.toggle('focused',focus);
  if(view==='practice') practice();
  else if(view==='history')historyPage();
  else libraryPage();
  if(storageError)page.insertAdjacentHTML('afterbegin',`<div class="warning">${storageError}</div>`);
}
function mode(s){return s.random?'随机练习':'顺序练习';}
function hero(s){
  return `<section class="hero">
  <div class="hero-copy">
    <div class="hero-heading"><h1>${esc(s.title)}</h1><button class="change glass" data-act="choose">${icon('swap',16)}切换练习</button></div>
    <div class="meta"><span>${icon(s.random?'shuffle':'list',17)}${mode(s)}</span><i></i><span>${icon('stack',17)}共 ${s.ids.length} 题</span><i></i>
    <button data-act="pause" aria-label="暂停练习" title="暂停练习">${icon('clock',17)}<time>${fmt(s.seconds)}</time>${icon('pause',13)}</button></div>
  </div></section>`;
}
function stem(text) {return esc(text).replace(/_{2,}/g,m=>`<span class="blank">${m}</span>`);}
function answers(s,i,locked=false) {
  const q=db.get(s.ids[i]), graded=locked||s.marks[i], picked=s.picks[i];
  return s.order[i].map((idx,n)=>{
    const ok=ABC[idx]===q.answer, selected=idx===picked;
    const cls=graded?(ok?'correct':selected?'incorrect':''):(selected?'chosen':'');
    const label=graded?(ok?'正确答案':selected?'回答错误':''):(selected?'已选择':'');
    return `<button data-act="pick" data-value="${n}" class="choice ${cls}" aria-pressed="${selected}" ${graded?'disabled':''}>
      <span class="letter">${ABC[n]}</span><span class="word" lang="en">${esc(q.choices[idx])}</span>
      ${cls?'<span class="choice-state" aria-label="'+label+'">'+icon(cls==='incorrect'?'x':'check',17)+'</span>':''}</button>`;
  }).join('');
}
function answerGrid(s,compact=false) {
  const m=metric(s,db),total=s.ids.length, picked=total-m.empty;
  return `<div class="gridhead"><h2>答题卡</h2><span>已答 <b>${picked}</b> / ${total}</span></div>
  <div class="track"><div style="width:${100*picked/total}%"></div></div>
  <div class="legend"><span><i></i>正确 ${m.correct}</span><span><i></i>错误 ${m.wrong}</span>${m.pending?'<span class="pending"><i></i>待判 '+m.pending+'</span>':''}<span class="last"><i></i>未答 ${m.empty}</span></div>
  <div class="numbers">${s.ids.map((id,i)=>{
    const cls=s.marks[i]?(right(s,i,db)?'yes':'no'):(s.picks[i]>=0?'waiting':'');
    return `<button data-act="jump" data-value="${i}" ${i===s.i?'aria-current="step"':''} aria-label="第 ${i+1} 题，${({yes:'正确',no:'错误',waiting:'待判','':'未答'})[cls]}" class="${cls}">${i+1}</button>`;
  }).join('')}</div>
  ${compact?'':finishButton()}`;
}
function finishButton(){
  return '<button data-act="finish" class="btn full tint end">'+icon('flag',17)+'结束练习</button>';
}
function scrollGrid(root) {
  const grid=root.querySelector('.numbers'), current=grid?.querySelector('[aria-current]');
  if(!current)return;
  if(root===modal){
    const body=root.querySelector('.sheet-body');
    const y=current.getBoundingClientRect().top-body.getBoundingClientRect().top;
    if(y<0||y+current.offsetHeight>body.clientHeight)body.scrollTop+=y-body.clientHeight/2+current.offsetHeight/2;
    return;
  }
  if(grid.scrollHeight<=grid.clientHeight)return;
  const top=current.getBoundingClientRect().top-grid.getBoundingClientRect().top;
  if(top<0||top+current.offsetHeight>grid.clientHeight)grid.scrollTop+=top-grid.clientHeight/2+current.offsetHeight/2;
}
function practice(){
  const s=active();
  if(!s) {
    page.innerHTML=`<section class="panel empty">${icon('practice',44)}<h1>开始新练习</h1><p>10 个单元，共 570 道学术英语词汇题</p><button data-act="choose" class="btn primary">选择单元</button></section>`;return;
  }
  const i=s.i, id=s.ids[i],q=db.get(id),star=state.star.includes(id),m=metric(s,db);
  const last=i===s.ids.length-1, pending=!state.prefs.auto&&m.pending>0;
  const message=s.marks[i]?(right(s,i,db)?'回答正确':'回答错误，正确答案是 '+ABC[s.order[i].indexOf(ABC.indexOf(q.answer))]):'';
  const from=s.units.length!==1||s.type!=='unit';
  page.innerHTML=hero(s)+`<div class="practice-grid"><section class="panel question">
    <div class="qhead">
      <div class="qcount"><span>第 ${i+1} 题</span><span class="tag">单选题</span>${from?'<small>'+esc(q.unit)+'</small>':''}</div>
      <div class="qtools"><button class="save-star ${star?'saved':''}" data-act="star" aria-pressed="${star}" aria-label="${star?'取消收藏':'收藏本题'}" title="收藏本题 (S)">${icon('star',20,star)}<span>${star?'已收藏':'收藏'}</span></button>
      <i></i>${iconBtn('focus',focus?'exit':'focus',focus?'退出专注':'专注模式','',19)}</div>
    </div>
    <div class="prompt" lang="en">${stem(q.problem)}</div>
    <div class="choices">${answers(s,i)}</div><span class="sr" aria-live="polite">${message}</span>
    <div class="qfoot">
      <button class="btn secondary prev" data-act="prev" ${!i?'disabled':''}>${icon('left',17)}上一题</button>
      <div class="auto"><span>自动判题</span>${switchUI('auto',state.prefs.auto,'自动判题')}</div>
      <div class="next-group">${pending?'<button class="btn tint" data-act="judge">判题 ('+m.pending+')</button>':''}
      <button class="btn primary" data-act="next">${last?'结算':'下一题'}${icon(last?'flag':'right',17)}</button></div>
    </div>
  </section><aside class="panel answer-card">${answerGrid(s)}</aside></div>
  <button class="mobile-grid panel" data-act="grid"><span>${icon('tiles',18)}答题卡</span><span class="tinytrack track"><div style="width:${100*(s.ids.length-m.empty)/s.ids.length}%"></div></span><span>${s.ids.length-m.empty} / ${s.ids.length} ${icon('right',15)}</span></button>
  <div class="hints">${icon('keyboard',19)}<span><kbd>A</kbd>–<kbd>D</kbd> 选择答案</span><span><kbd>←</kbd> <kbd>→</kbd> 切换题目</span><span><kbd>Enter</kbd> 判题或下一题</span><span><kbd>S</kbd> 收藏</span></div>`;
  scrollGrid(page);
}
function pick(n) {
  const s=active(),i=s.i;if(s.marks[i])return;
  s.picks[i]=s.order[i][n];
  if(state.prefs.auto)judge(state,s,i,db);
  save();render();
  if(state.prefs.auto&&state.prefs.advance&&right(s,i,db)&&i+1<s.ids.length){
    autoTimer=setTimeout(()=>{if(view==='practice'&&!popup&&active()===s&&s.i===i&&!document.hidden)move(i+1);},650);
  }
}
function move(i) {
  const s=active();if(i<0)return;
  if(i>=s.ids.length){askFinish();return;}
  s.i=i;hide();save();render();
  const q=$('.question');
  const top=!focus&&innerWidth>680?$('.bar').getBoundingClientRect().bottom:0;
  if(q.getBoundingClientRect().top<top)scroller().scrollBy(0,q.getBoundingClientRect().top-top-12);
}
function toggleStar(id){
  state.star=state.star.includes(id)?state.star.filter(k=>k!==id):[id,...state.star];
  save();render();
}
function resume(index){
  const s=state.live.splice(index,1)[0];state.live.unshift(s);save();navigate('practice');
}
function begin(s) {
  const prev=active();
  if(prev&&!prev.picks.some(p=>p>=0)&&prev.i===0)state.live.shift();
  state.live.unshift(s);save();navigate('practice');
}
function practiceList(name,list,type) {
  if(!list.length)return;
  begin(makeSession(name,list,{type,shuffle:state.prefs.shuffle,count:Math.min(570,list.length)}));
}
function askFinish(){
  const s=active(),m=metric(s,db);
  const info=`本轮共 ${s.ids.length} 题，已答 ${s.ids.length-m.empty} 题。${m.pending?'结束时会判定已选的答案。':''}${m.empty?'未答题不计入正确率。':''}`;
  show('confirm','结束本轮练习？',`<p class="note">${info}</p>`,`<button data-act="close" class="btn secondary">继续练习</button><button data-act="submit" class="btn primary">确认结束</button>`,'small');
}
function summary(s) {
  const m=metric(s,db);
  return `<div class="result"><div class="score" style="--pc:${m.rate}%"><b>${m.done?m.rate+'%':'—'}</b>正确率</div>
  <div class="statlines"><strong>${esc(s.title)}</strong><p>${m.correct} 题正确 · ${m.wrong} 题错误 · ${m.empty} 题未答</p><span>${icon('clock',16)}${fmt(s.seconds)}</span></div></div>`;
}
function showReview(s,which='all'){
  review=s;reviewMode=which;
  const m=metric(s,db);
  const items=s.ids.map((id,i)=>{
    const q=db.get(id),ok=right(s,i,db),skip=s.picks[i]===-1;
    if(which==='wrong'&&(ok||skip))return '';
    const ans=q.choices[ABC.indexOf(q.answer)];
    return `<button class="review-row" data-act="detail" data-value="${i}"><b class="status ${skip?'':ok?'yes':'no'}">${i+1}</b><span>${esc(q.problem)}<small>${skip?'未作答':ok?'回答正确':'你的答案 '+esc(q.choices[s.picks[i]])} · 正确答案 ${esc(ans)}</small></span>${icon('right',15)}</button>`;
  }).join('');
  show('finish','练习结果',summary(s)+`<div class="row-label"><strong>答题回顾</strong>${m.wrong?'<button data-act="review-filter" class="link">'+(which==='all'?'只看错题':'查看全部')+'</button>':''}</div>${items}`,`<button class="btn secondary" data-act="choose">选择练习</button>${m.wrong?'<button class="btn tint" data-act="missed">重练错题</button>':''}<button class="btn primary" data-act="again">再练一遍</button>`,'wide');
}
function detail(s,i,fromReview){
  const q=db.get(s.ids[i]);
  show(fromReview?'detail':'peek',esc(q.unit)+' · 第 '+q.num+' 题',`<div class="prompt">${stem(q.problem)}</div><div class="choices">${answers(s,i,true)}</div>`,`<button data-act="close" class="btn primary">${fromReview?'返回回顾':'完成'}</button>`,'wide');
}

function allBooks(){return [...books,...state.custom];}
function selectedBooks(){return allBooks().filter(b=>draft.units.includes(b.id));}
function poolIds(){return selectedBooks().flatMap(b=>b.problems.map(p=>b.id+'.'+p.id));}
function choose(reset=true){
  if(reset) {
    const s=active(), known=allBooks().map(b=>b.id);
    const units=(s?.units||[]).filter(id=>known.includes(id));
    draft={units:units.length?units:['1'],random:!!s?.random,repeat:!!s?.repeat,shuffle:state.prefs.shuffle,count:null};
  }
  const chips=allBooks().map(b=>`<button class="unit-chip" data-act="unit" data-value="${b.id}" aria-pressed="${draft.units.includes(b.id)}"><span>${esc(b.name)}</span><small>${b.problems.length} 题</small></button>`).join('');
  const max=draft.repeat?570:Math.min(570,poolIds().length);
  const fallback=Math.min(poolIds().length,570);
  const count=max<1?0:Number.isInteger(draft.count)&&draft.count>=1?Math.min(draft.count,max):fallback;
  if(max>=1&&draft.count!==null)draft.count=count;
  const selected=draft.units.length;
  const line=(key,label)=>`<div class="set-row">${label}${switchUI(key,draft[key],label)}</div>`;
  const body=`<div class="row-label"><strong>选择单元 <small>可多选</small></strong><button class="link" data-act="all">${selected===allBooks().length?'取消全选':'全选'}</button></div>
    <div class="units">${chips}</div>
    <div class="set-group">
    <div class="set-row">出题顺序<div class="seg"><button data-act="mode" data-value="seq" aria-pressed="${!draft.random}">顺序</button><button data-act="mode" data-value="random" aria-pressed="${draft.random}">随机</button></div></div>
    <label class="set-row" for="quantity">练习题数<small>最多 ${max} 题</small><input id="quantity" type="number" inputmode="numeric" min="1" max="${max}" value="${count}" ${!selected?'disabled':''}></label>
    ${line('shuffle','打乱选项')}${draft.random?line('repeat','允许重复抽题'):''}
    </div>
    <button class="link custom-link" data-act="custom">${icon('edit',17)}管理自建题单</button>
    <p class="muted">切换后，可以在「练习记录」继续未完成的练习。</p><p id="quantity-note" role="alert"></p>`;
  show('choose','切换练习',body,`<button class="btn primary full" data-act="start" ${!selected?'disabled':''}>开始练习${selected?' · '+count+' 题':''}</button>`);
}
function startDraft() {
  const pool=poolIds(),count=Number($('#quantity').value),max=Number($('#quantity').max);
  if(!Number.isInteger(count)||count<1||count>max){$('#quantity-note').textContent='请输入 1 到 '+max+' 之间的整数';$('#quantity').focus();return;}
  const unit=selectedBooks().length===1;
  const name=unit?selectedBooks()[0].name:'组合练习';
  state.prefs.shuffle=draft.shuffle;
  begin(makeSession(name,pool,{...draft,type:unit?'unit':'mix',count}));
}
function settings(){
  const pref=state.prefs;
  const line=(key,label,desc='')=>`<div class="set-row"><span>${label}${desc?'<small>'+desc+'</small>':''}</span>${switchUI(key,pref[key],label)}</div>`;
  const action=(key,ic,label)=>`<button class="set-row" data-act="${key}">${icon(ic,18)}${label}${icon('right',15)}</button>`;
  show('settings','设置',`<div class="set-group">
    <div class="set-row">外观<div class="seg">${[['system','跟随系统'],['light','浅色'],['dark','深色']].map(([k,v])=>`<button data-act="appearance" data-value="${k}" aria-pressed="${pref.theme===k}">${v}</button>`).join('')}</div></div>
    ${line('enlarge','放大题目文字')}
    </div>
    <div class="set-group">${line('auto','自动判题','关闭后可先选答案，再批量判题')}
    ${line('advance','答对后自动下一题','开启后同时启用自动判题')}
    ${line('collect','答错时加入错题本','在错题练习中答对后自动移出')}</div>
    <div class="set-group">${action('custom','edit','管理自建题单')}${action('export','export','导出学习备份')}${action('import','import','导入学习备份')}</div>
    <p class="muted">进度、错题、收藏和自建题单仅保存在本机。更换设备前请先导出备份。</p>
    <p class="caption">题库来自 SCUT 学术英语词汇题练习 v1.0.2 · 共 570 题</p>`);
}
function toggle(key){
  if(popup==='choose'){
    draft[key]=!draft[key];choose(false);return;
  }
  const p=state.prefs;p[key]=!p[key];
  if(key==='advance'&&p.advance)p.auto=true;
  if(key==='auto'&&!p.auto)p.advance=false;
  if(p.auto&&active()&&(key==='auto'||key==='advance'))judgeAll(state,active(),db);
  save();render();if(popup==='settings')settings();
}
function libraryTitle(){return view==='wrong'?'错题本':'收藏夹';}
function libraryList(){
  const list=state[view], term=filter.toLowerCase().trim();
  return term?list.filter(id=>{
    const q=db.get(id);
    return [q.unit,q.problem,...q.choices].join(' ').toLowerCase().includes(term);
  }):list;
}
function showItems(){
  const ids=libraryList();
  const btn=$('[data-act="practice-list"]');
  btn.disabled=!ids.length;
  btn.textContent=(view==='wrong'?'重练错题':'练习收藏')+(ids.length?' · '+Math.min(570,ids.length)+' 题':'');
  $('#items').innerHTML=ids.slice(0,limit).map(id=>{
    const q=db.get(id);
    return `<div class="item">
    <button class="item-main" data-act="peek" data-value="${id}"><span class="item-tag">${esc(q.unit)} · 第 ${q.num} 题</span><span class="excerpt">${esc(q.problem)}</span></button>
    <button class="icon-btn ${view==='star'?'saved':''}" data-act="remove" data-value="${id}" title="移出${libraryTitle()}" aria-label="移出${libraryTitle()}">${view==='star'?icon('star',21,true):icon('trash',19)}</button></div>`;
  }).join('')+(ids.length>limit?'<button class="link show-more" data-act="more">显示更多</button>':'')+(!ids.length?'<p class="empty-search">没有匹配的题目</p>':'');
}
function libraryPage(){
  const list=state[view],name=libraryTitle(),wrong=view==='wrong';
  page.innerHTML=`<div class="lib-head"><div><h1>${name}</h1><p>共 ${list.length} 题</p></div>${list.length?'<button class="btn primary" data-act="practice-list"></button>':''}</div>`;
  if(!list.length){
    page.innerHTML+=`<div class="panel empty">${icon(view,46)}<h2>${wrong?'还没有错题':'还没有收藏'}</h2>
    <p>${wrong?(state.prefs.collect?'答错的题目会自动收录到这里。':'自动收录已关闭，可在设置中开启。'):'点击题目右上角的星标，留到这里复习。'}</p><button class="btn primary" data-act="home">去练习</button></div>`;return;
  }
  page.innerHTML+=`<div class="panel library"><label class="search">${icon('search',19)}<input id="search" type="search" aria-label="搜索题目" placeholder="搜索单元、题干或单词" value="${esc(filter)}"></label><div id="items"></div></div>`;
  showItems();
}
function historyPage(){
  const rows=(sessions,live)=>sessions.map((s,i)=>{
    const m=metric(s,db),answered=s.ids.length-m.empty;
    return `<button class="history-row" data-act="${live?'resume':'review'}" data-value="${i}">
      <span class="badge-icon">${icon(live?'practice':'history',21)}</span><span class="hist-info"><b>${esc(s.title)}</b><small>${date(live?s.started:s.ended)} · ${mode(s)} · ${fmt(s.seconds)}</small></span>
      <span class="hist-meta"><b>${live?'继续练习':m.done?m.rate+'%':'未作答'}</b><small>${live?'已答 '+answered+' / '+s.ids.length:'答对 '+m.correct+' / '+m.done}</small></span>${icon('right',16)}</button>`;
  }).join('');
  page.innerHTML=`<div class="lib-head"><div><h1>练习记录</h1><p>已完成 ${state.history.length} 轮练习</p></div><button data-act="choose" class="btn primary">新练习</button></div>
    ${state.live.length?'<h3>进行中</h3><div class="panel history">'+rows(state.live,true)+'</div>':''}
    <h3>已结束</h3><div class="panel history">${rows(state.history,false)||'<p class="empty-search">结束练习后，可以在这里查看结果和每一题的答案。</p>'}</div>`;
}
function changePage(action,value) {
  const s=active(),n=Number(value);
  switch(action){
    case 'home':navigate('practice');break;
    case 'nav':navigate(value);break;
    case 'theme':state.prefs.theme=isDark()?'light':'dark';save();header();break;
    case 'settings':settings();break;
    case 'appearance':state.prefs.theme=value;save();header();settings();break;
    case 'toggle':toggle(value);break;
    case 'close':closeSheet();break;
    case 'focus':focus=!focus;render();scroller().scrollTo(0,0);break;
    case 'star':toggleStar(s.ids[s.i]);break;
    case 'pick':pick(n);break;
    case 'prev':move(s.i-1);break;
    case 'next':move(s.i+1);break;
    case 'jump':move(n);break;
    case 'judge':judgeAll(state,s,db);save();render();break;
    case 'grid':show('grid','答题卡',answerGrid(s,true),finishButton(),'mobile-sheet');scrollGrid(modal);break;
    case 'pause':show('pause','练习已暂停',`<p class="pause-clock">${fmt(s.seconds)}</p>`,'<button data-act="close" class="btn primary full">继续练习</button>','small');break;
    case 'finish':askFinish();break;
    case 'submit':{
      const done=finishSession(state,db);save();navigate('history');showReview(done);break;
    }
    case 'resume':resume(n);break;
    case 'review':showReview(state.history[n]);break;
    case 'review-filter':showReview(review,reviewMode==='all'?'wrong':'all');break;
    case 'again':begin(makeSession(review.title,review.ids,{type:review.type,units:review.units,random:review.random,shuffle:review.shuffle}));break;
    case 'missed':practiceList('错题重练',review.ids.filter((id,i)=>review.marks[i]&&!right(review,i,db)),'wrong');break;
    case 'detail':detail(review,n,true);break;
    case 'peek':detail(makeSession('回顾',[value]),0,false);break;
    case 'remove':{
      if(view==='star'){toggleStar(value);break;}
      show('remove','移出错题本？','<p class="note">这道题的练习记录仍会保留。</p>',`<button data-act="close" class="btn secondary">取消</button><button class="btn destructive" data-act="confirm-remove" data-value="${value}">移出</button>`,'small');break;
    }
    case 'confirm-remove':state.wrong=state.wrong.filter(k=>k!==value);save();hide();render();break;
    case 'more':limit+=40;showItems();break;
    case 'practice-list':practiceList(view==='wrong'?'错题练习':'收藏练习',libraryList(),view);break;
    case 'choose':choose();break;
    case 'start':startDraft();break;
    case 'unit':draft.units=draft.units.includes(value)?draft.units.filter(id=>id!==value):[...draft.units,value];draft.count=null;choose(false);break;
    case 'all':draft.units=draft.units.length===allBooks().length?[]:allBooks().map(b=>b.id);draft.count=null;choose(false);break;
    case 'mode':draft.random=value==='random';if(!draft.random)draft.repeat=false;choose(false);break;
    case 'custom':hide();window.openCustom();break;
    case 'export':download('SCUT-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(state));break;
    case 'import':$('#backup').click();break;
    case 'restore':{
      if(!pendingRestore)return;
      try{localStorage.setItem(storeKey,JSON.stringify(pendingRestore));}
      catch{show('error','导入失败','<p>本机可用空间不足，现有记录未改动。</p>');return;}
      state=pendingRestore;storageError='';storageLocked=false;refreshIndex();navigate('practice');toast('已恢复学习备份');break;
    }
  }
}
document.addEventListener('click',event=>{
  const b=event.target.closest('button[data-act]');
  if(b&&!b.disabled)changePage(b.dataset.act,b.dataset.value);
});
document.addEventListener('input',e=>{
  if(e.target.id==='search'){filter=e.target.value;limit=40;showItems();}
  if(e.target.id==='quantity'){
    const raw=e.target.value;
    draft.count=raw===''?null:Number(raw);
    const ok=raw!==''&&e.target.validity.valid&&Number.isInteger(draft.count)&&draft.count>=1;
    $('#quantity-note').textContent='';
    $('[data-act="start"]').textContent='开始练习'+(ok?' · '+draft.count+' 题':'');
  }
});
$('#backup').addEventListener('change',async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';
  try {
    if(file.size>12*1024*1024)throw Error();
    const data=JSON.parse(await file.text());
    if(!validateState(data,books))throw Error();
    pendingRestore=data;
    show('restore','恢复学习备份？',`<p class="note">备份内有 ${data.history.length} 条练习记录、${data.wrong.length} 道错题、${data.star.length} 道收藏和 ${data.custom.length} 个自建题单。恢复会替换本机的学习数据和设置，内置题库保持不变。</p>`,
    '<button data-act="close" class="btn secondary">取消</button><button class="btn primary" data-act="restore">确认恢复</button>','small');
  }catch{show('error','无法导入','<p class="note">请选择本应用导出的完整学习备份。现有数据未改动。</p>','','small');}
});
modal.addEventListener('cancel',e=>{e.preventDefault();closeSheet();});
modal.addEventListener('click',e=>{
  if(e.target!==modal)return;
  const b=modal.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeSheet();
});
window.handleBack=()=>{
  if(window.customBack?.())return true;
  if(modal.open){closeSheet();return true;}
  if(focus){changePage('focus');return true;}
  if(view!=='practice'){navigate('practice');return true;}
  save();return false;
};
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.repeat||$('dialog.scm[open]'))return;
  if(modal.open){if(e.key==='Enter'&&e.target.id==='quantity')startDraft();else if(e.key==='Escape'&&document.body.dataset.legacy){e.preventDefault();closeSheet();}return;}
  if(e.key==='Escape'){window.handleBack();return;}
  if(view!=='practice'||!active()||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  const key=e.key.toLowerCase();
  if(key==='enter'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
  if(/^[a-d1-4]$/.test(key))pick(/[1-4]/.test(key)?Number(key)-1:ABC.indexOf(key.toUpperCase()));
  else if(key==='arrowleft')changePage('prev');
  else if(key==='arrowright')changePage('next');
  else if(key==='s')changePage('star');
  else if(key==='enter')changePage(metric(active(),db).pending?'judge':'next');
  else return;
  e.preventDefault();
});
media.addEventListener('change',header);
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(autoTimer);save();}});
window.addEventListener('pagehide',save);
setInterval(()=>{
  const s=active();
  if(!s||document.hidden||view!=='practice'||$('dialog[open]'))return;
  s.seconds++;
  const t=$('time');if(t)t.textContent=fmt(s.seconds);
  if(s.seconds%10===0)save();
},1000);
render();
