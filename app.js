const STORAGE_KEY = 'any-planner-web-faithful-v1';
const $ = (s)=>document.querySelector(s);
const state = {
  selected: todayISO(),
  monthCursor: startOfMonth(new Date()),
  editorId: null,
  settings: { wake:'07:00', sleep:'23:00' },
  tasks: []
};
function todayISO(){ const d=new Date(); return iso(d); }
function iso(d){ return new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString().slice(0,10); }
function parseISO(v){ const [y,m,d]=v.split('-').map(Number); return new Date(y,m-1,d); }
function plusDays(v,n){ const d=parseISO(v); d.setDate(d.getDate()+n); return iso(d); }
function startOfMonth(d){ return new Date(d.getFullYear(), d.getMonth(), 1); }
function uid(){ return Math.random().toString(36).slice(2)+Date.now().toString(36); }
function jpMonth(d){ return `${d.getMonth()+1}月`; }
function jpMonthYear(d){ return `${d.getFullYear()}年${d.getMonth()+1}月`; }
function shortCaption(v){ const d=parseISO(v); return `${d.getMonth()+1}月${d.getDate()}日(${['日','月','火','水','木','金','土'][d.getDay()]})`; }
function load(){ try{ const raw=JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}'); if(Array.isArray(raw.tasks)) state.tasks=raw.tasks; if(raw.settings) Object.assign(state.settings, raw.settings);}catch{} seed(); }
function save(){ localStorage.setItem(STORAGE_KEY, JSON.stringify({tasks:state.tasks,settings:state.settings})); }
function seed(){ if(state.tasks.length) return; state.tasks=[
  {id:uid(), title:'弁当', note:'次にやること', date:state.selected, time:'12:30', done:false, later:false},
  {id:uid(), title:'依頼者へメール返信', note:'15分', later:true, done:false},
  {id:uid(), title:'17日資料作成', note:'', later:true, done:false}
]; save(); }
function dayTasks(){ return state.tasks.filter(t=>!t.later && t.date===state.selected).sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99')); }
function laterTasks(){ return state.tasks.filter(t=>t.later); }
function renderHeader(){
  const d=parseISO(state.selected);
  $('#heroDay').textContent=d.getDate();
  $('#heroMonthInline').textContent=jpMonth(d);
  $('#heroYear').textContent=d.getFullYear();
  $('#heroMonthTitle').textContent=jpMonthYear(d);
  const day=dayTasks();
  $('#openCount').textContent=`未完了 ${day.filter(t=>!t.done).length}件`;
  $('#doneCount').textContent=`完了 ${day.filter(t=>t.done).length}件`;
}
function renderWeek(){
  const strip=$('#weekStrip'); strip.innerHTML='';
  const d=parseISO(state.selected); const start=new Date(d); start.setDate(d.getDate()-d.getDay());
  for(let i=0;i<7;i++){
    const x=new Date(start); x.setDate(start.getDate()+i); const xIso=iso(x);
    const el=document.createElement('button'); el.className='week-item'+(xIso===state.selected?' active':'')+(xIso===todayISO()?' today':'');
    el.innerHTML=`<div class="week-label">${['日','月','火','水','木','金','土'][x.getDay()]}</div><div class="week-bubble"><div class="week-num">${x.getDate()}</div></div>`;
    el.onclick=()=>{state.selected=xIso; render();};
    strip.appendChild(el);
  }
}
function renderRail(){
  const rail=$('#timeRail'); rail.innerHTML='';
  const times=['7:00','8:00','11:00','14:00','17:00','20:00','22:00','23:00'];
  times.forEach(t=>{
    const row=document.createElement('div'); row.className='rail-time'; row.textContent=t; row.innerHTML += '<span class="rail-dot"></span>';
    rail.appendChild(row);
  });
  const now=new Date(); $('#currentTimeBadge').textContent=`${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
}
function renderTimeline(){
  const list=$('#timelineList'); list.innerHTML='';
  dayTasks().forEach(t=>{
    const row=document.createElement('div'); row.className='task-row';
    row.innerHTML=`<div class="task-time">${t.time||'--:--'}</div><article class="task-card"><div class="task-main"><div class="task-title">${escapeHtml(t.title)}</div><div class="task-meta">${t.done?'完了':'未完了'}${t.note?` ・ ${escapeHtml(t.note)}`:''}</div><div class="task-actions"></div></div><button class="check-btn"></button></article>`;
    const act=row.querySelector('.task-actions');
    act.append(btn(t.done?'未完了':'完了',()=>{t.done=!t.done; save(); render();}));
    act.append(btn('編集',()=>openEditor(t.id)));
    act.append(btn('あとで',()=>{t.later=true; delete t.date; delete t.time; save(); render();}));
    act.append(btn('削除',()=>{state.tasks=state.tasks.filter(x=>x.id!==t.id); save(); render();}));
    list.appendChild(row);
  });
}
function renderLater(){
  const list=$('#laterList'); list.innerHTML='';
  laterTasks().forEach(t=>{
    const card=document.createElement('div'); card.className='later-card';
    card.innerHTML=`<div><div class="later-title">${escapeHtml(t.title)}</div><div class="task-meta">${t.note?escapeHtml(t.note):'時間未定'}</div></div><div class="task-actions"></div>`;
    const act=card.querySelector('.task-actions');
    act.append(btn('今日',()=>placeLater(t, state.selected, state.settings.wake)));
    act.append(btn('明日',()=>placeLater(t, plusDays(state.selected,1), state.settings.wake)));
    act.append(btn('今夜',()=>placeLater(t, state.selected, '20:00')));
    act.append(btn('編集',()=>openEditor(t.id)));
    list.appendChild(card);
  });
}
function placeLater(t,date,time){ t.later=false; t.date=date; t.time=time; save(); render(); }
function btn(label,fn){ const b=document.createElement('button'); b.className='mini-btn'; b.textContent=label; b.onclick=fn; return b; }
function openEditor(id=null){
  state.editorId=id; const t=id?state.tasks.find(x=>x.id===id):null;
  $('#taskTitle').value=t?.title||''; $('#taskNote').value=t?.note||''; $('#taskDate').value=t?.date||state.selected; $('#taskTime').value=t?.time||state.settings.wake; $('#taskLater').checked=t?.later||false;
  $('#editorState').textContent=(t?.later?'あとで':'予定'); $('#editor').classList.remove('hidden');
}
function saveTask(){
  const payload={
    id: state.editorId || uid(),
    title: $('#taskTitle').value.trim()||'無題',
    note: $('#taskNote').value.trim(),
    later: $('#taskLater').checked,
    done: false
  };
  if(!payload.later){ payload.date=$('#taskDate').value||state.selected; payload.time=$('#taskTime').value||state.settings.wake; }
  if(state.editorId){ const old=state.tasks.find(x=>x.id===state.editorId); payload.done=old?.done||false; state.tasks=state.tasks.map(x=>x.id===state.editorId?{...old,...payload}:x); }
  else state.tasks.push(payload);
  $('#editor').classList.add('hidden'); state.editorId=null; save(); render();
}
function renderCalendar(){
  const grid=$('#calendarGrid'); grid.innerHTML=''; $('#calendarTitle').textContent=jpMonthYear(state.monthCursor);
  const first=startOfMonth(state.monthCursor); const start=new Date(first); start.setDate(1-first.getDay());
  for(let i=0;i<42;i++){
    const d=new Date(start); d.setDate(start.getDate()+i); const id=iso(d); const cell=document.createElement('button'); cell.className='calendar-cell'+(id===state.selected?' active':'');
    const has=state.tasks.some(t=>!t.later && t.date===id);
    cell.innerHTML=`<div>${d.getDate()}</div>${has?'<span class="dot"></span>':''}`; cell.onclick=()=>{state.selected=id; $('#monthSheet').classList.add('hidden'); render();}; grid.appendChild(cell);
  }
}
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
function wire(){
  $('#prevDay').onclick=()=>{state.selected=plusDays(state.selected,-1); state.monthCursor=startOfMonth(parseISO(state.selected)); render();};
  $('#nextDay').onclick=()=>{state.selected=plusDays(state.selected,1); state.monthCursor=startOfMonth(parseISO(state.selected)); render();};
  $('#todayBtn').onclick=()=>{state.selected=todayISO(); state.monthCursor=startOfMonth(new Date()); render();};
  $('#todayChip').onclick=()=>{state.selected=todayISO(); state.monthCursor=startOfMonth(new Date()); render();};
  $('#openMonth').onclick=()=>{ renderCalendar(); $('#monthSheet').classList.remove('hidden'); };
  $('#openSettings').onclick=()=>$('#settingsSheet').classList.remove('hidden');
  $('#closeMonth').onclick=()=>$('#monthSheet').classList.add('hidden');
  $('#closeSettings').onclick=()=>$('#settingsSheet').classList.add('hidden');
  $('#monthPrev').onclick=()=>{ state.monthCursor=new Date(state.monthCursor.getFullYear(),state.monthCursor.getMonth()-1,1); renderCalendar(); };
  $('#monthNext').onclick=()=>{ state.monthCursor=new Date(state.monthCursor.getFullYear(),state.monthCursor.getMonth()+1,1); renderCalendar(); };
  $('#closeEditor').onclick=()=>$('#editor').classList.add('hidden');
  $('#saveTask').onclick=saveTask;
  $('#quickAdd').onclick=()=>openEditor(); $('#floatingAdd').onclick=()=>openEditor(); $('#addLater').onclick=()=>{ openEditor(); $('#taskLater').checked=true; $('#editorState').textContent='あとで'; };
  document.querySelectorAll('.soft-pill').forEach(b=>b.onclick=()=>$('#taskTime').value=b.dataset.time);
  $('#taskLater').onchange=(e)=>$('#editorState').textContent=e.target.checked?'あとで':'予定';
  $('#wakeTime').onchange=e=>{ state.settings.wake=e.target.value; save(); };
  $('#sleepTime').onchange=e=>{ state.settings.sleep=e.target.value; save(); };
}
function render(){ renderHeader(); renderWeek(); renderRail(); renderTimeline(); renderLater(); }
load(); wire(); render();
