// 所有判题和记录均使用原始选项下标，显示顺序仅用于映射按键。
export const ABC = 'ABCD';
export function readLibrary(encoded) {
  const decoder = new TextDecoder('utf-8');
  return encoded.map((content, i) => {
    const raw = JSON.parse(decoder.decode(Uint8Array.from(atob(content), c => c.charCodeAt(0))));
    return { id:String(i+1), name:'Unit '+(i+1), problems:raw.problems.map((p, n) => ({...p,id:String(n+1)})) };
  });
}
export function indexBooks(books) {
  const index = new Map();
  for (const b of books) b.problems.forEach((p,i) => {
    index.set(b.id+'.'+p.id, {...p,unit:b.name,num:i+1});
  });
  return index;
}
export function shuffled(list) {
  const res = list.slice();
  for (let i=res.length-1;i>0;i--) {
    const j = Math.floor(Math.random()*(i+1));
    [res[i],res[j]]=[res[j],res[i]];
  }
  return res;
}
export function makeSession(title, pool, config={}) {
  const {type='unit',random=false,repeat=false,shuffle=false,count=pool.length,units=[]} = config;
  if (!pool.length || !Number.isInteger(count) || count < 1 || count > 570 || (!repeat && count>pool.length)) throw Error('请检查抽题数量');
  const ids = repeat ? Array.from({length:count},()=>pool[Math.floor(Math.random()*pool.length)]) : (random ? shuffled(pool) : pool).slice(0,count);
  return {title,type,units,random:random||repeat,repeat,shuffle,ids, i:0, seconds:0, started:Date.now(),
    picks:ids.map(()=>-1), marks:ids.map(()=>false), order:ids.map(()=>shuffle?shuffled([0,1,2,3]):[0,1,2,3])};
}
export function initialState(books) {
  const first=books[0];
  return {version:2, prefs:{theme:'system',auto:true,advance:false,collect:true,enlarge:false,shuffle:false},
    live:[makeSession(first.name,first.problems.map(p=>first.id+'.'+p.id),{units:[first.id]})],
    history:[], star:[], wrong:[], custom:[], retired:{}};
}
export function right(s,i,db) {
  return s.picks[i]===ABC.indexOf(db.get(s.ids[i]).answer);
}
export function metric(s,db) {
  let correct=0,wrong=0,pending=0;
  s.ids.forEach((id,i)=>{
    if(s.marks[i]) right(s,i,db) ? correct++ : wrong++;
    else if(s.picks[i]>=0) pending++;
  });
  const done=correct+wrong;
  return {correct,wrong,pending,done,empty:s.ids.length-done-pending,rate:done?Math.round(correct*100/done):0};
}
export function judge(state,s,i,db) {
  if(s.marks[i] || s.picks[i]<0) return false;
  s.marks[i]=true;
  const id=s.ids[i], ok=right(s,i,db);
  if(!ok && state.prefs.collect){
    state.wrong=[id,...state.wrong.filter(k=>k!==id)];
  } else if(ok && s.type==='wrong') state.wrong=state.wrong.filter(k=>k!==id);
  return true;
}
export function judgeAll(state,s,db) {
  let count=0;
  s.ids.forEach((id,i)=>{ if (judge(state,s,i,db)) count++; });
  return count;
}
export function finishSession(state,db) {
  const s=state.live[0];
  if(!s) return;
  judgeAll(state,s,db);
  state.live.shift();
  s.ended=Date.now();
  state.history.unshift(s);
  return s;
}
export function validProblem(p) {
  const text = (v,max)=>typeof v==='string' && v.trim().length>0 && v.length<=max;
  return p && /^q[a-z0-9]+$/i.test(p.id) && text(p.problem,5000) && Array.isArray(p.choices) &&
    p.choices.length===4 && p.choices.every(o=>text(o,1000)) && typeof p.answer==='string' && /^[ABCD]$/.test(p.answer);
}
export function validBooks(list) {
  return Array.isArray(list) && new Set(list.map(b=>b?.id)).size===list.length &&
    list.every(b=>b&&typeof b.id==='string' && /^c[a-z0-9]+$/i.test(b.id) && typeof b.name==='string' && b.name.trim() && b.name.length<=36 &&
      Array.isArray(b.problems) && b.problems.length>=1 && b.problems.length<=570 && new Set(b.problems.map(p=>p?.id)).size===b.problems.length && b.problems.every(validProblem));
}
// 导入前完整检查引用、选项映射和判题状态，避免损坏当前存档。
export function validateState(st,books) {
  if(st?.version!==2 || !validBooks(st.custom) || !st.prefs || !['system','dark','light'].includes(st.prefs.theme)) return false;
  if(!['auto','advance','collect','enlarge','shuffle'].every(k=>typeof st.prefs[k]==='boolean')) return false;
  const db=indexBooks([...books,...st.custom]);
  if(!st.retired || typeof st.retired!=='object'||Array.isArray(st.retired))return false;
  for(const [k,p] of Object.entries(st.retired)) {
    if(!/^c[a-z0-9]+\.q[a-z0-9]+$/i.test(k)||db.has(k)||!validProblem(p)||typeof p.unit!=='string'||!Number.isInteger(p.num))return false;
    db.set(k,p);
  }
  const idsOK=ids=>Array.isArray(ids)&&ids.every(id=>db.has(id));
  if(!idsOK(st.wrong)||!idsOK(st.star)||!Array.isArray(st.history)||!Array.isArray(st.live)) return false;
  const isSession=s=>{
    if(!s || !idsOK(s.ids) || !s.ids.length || s.ids.length>570 || !Number.isInteger(s.i) || s.i<0 || s.i>=s.ids.length ||
        typeof s.title!=='string' || !['unit','mix','wrong','star','retry'].includes(s.type) || !Array.isArray(s.units) ||
        !s.units.every(u=>typeof u==='string' && /^(10|[1-9]|c[a-z0-9]+)$/i.test(u)) ||
        !['random','repeat','shuffle'].every(k=>typeof s[k]==='boolean') || !Number.isFinite(s.seconds) || s.seconds<0 ||
        !Number.isFinite(s.started) || ![s.picks,s.marks,s.order].every(a=>Array.isArray(a)&&a.length===s.ids.length))return false;
    return s.ids.every((v,i)=>[-1,0,1,2,3].includes(s.picks[i]) && typeof s.marks[i]==='boolean' && (!s.marks[i]||s.picks[i]!==-1) &&
      Array.isArray(s.order[i]) && s.order[i].length===4 && [0,1,2,3].every(n=>s.order[i].includes(n)));
  };
  return st.live.every(isSession)&&st.history.every(s=>isSession(s)&&Number.isFinite(s.ended));
}
