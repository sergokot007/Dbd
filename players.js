/* Public examples. Perks are limited to those explicitly identified by the cited video description. */
(function(){
 let side='killers';
 const entries=[
  {side:'killers',player:'Shwet Rag',title:'The Hag — пять матчей',perks:['Corrupt Intervention','Scourge Hook: Pain Resonance','Turn Back the Clock','Sloppy Butcher'],url:'https://www.youtube.com/watch?v=tuJbl7c2bgk',date:'2026-07-21',note:'Пять матчей; состав указан автором в описании. Турнирный статус не подтверждён.'},
  {side:'survivors',player:'Grasshopper',title:'Погоня против The Nemesis',perks:['Resilience','Dead Hard','Iron Will','Windows of Opportunity'],url:'https://www.youtube.com/watch?v=76Nvwe73w4w',date:'2026-04-06',note:'Матчи и состав указаны автором видео. Турнирный статус не подтверждён.'}
 ];
 // Calendar-year window in UTC; exclude future-dated and undated examples.
 function isRecent(date,now=new Date()){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return false;
  const d=new Date(date+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==date)return false;
  const today=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));
  const cutoff=new Date(today);cutoff.setUTCFullYear(cutoff.getUTCFullYear()-1);
  return d>=cutoff&&d<=today;
 }
 window.dbdPlayerVideoIsRecent=isRecent;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function render(){
  document.querySelector('#sectionTitle').textContent='Киберспортсмены и топ-игроки';document.querySelector('#sectionLabel').textContent='PLAYERS & BUILDS';
  document.querySelector('#filters').innerHTML=['killers','survivors'].map(s=>'<button type="button" data-player-side="'+s+'" class="'+(side===s?'active':'')+'" aria-pressed="'+(side===s)+'">'+(s==='killers'?'Убийцы':'Выжившие')+'</button>').join('');
  document.querySelector('#notice').textContent='Видео опубликованы за последний год. Это подборка игроков и авторов, не официальный рейтинг; игровой баланс мог измениться.';
  const q=document.querySelector('#search').value.toLowerCase().trim(),items=entries.filter(e=>isRecent(e.date)&&e.side===side&&[e.player,e.title,...e.perks].join(' ').toLowerCase().includes(q));
  const grid=document.querySelector('#grid');grid.className='grid player-grid';grid.innerHTML=items.map(e=>'<article class="player-card"><div class="eyebrow">ИГРОК / АВТОР</div><h3>'+esc(e.player)+'</h3><h4>'+esc(e.title)+'</h4><p>Видео: '+esc(e.date)+' · '+esc(e.note)+'</p><div class="player-perks">'+e.perks.map(p=>'<button type="button" class="build-perk-link" data-loadout-type="perk" data-loadout-name="'+esc(p)+'">'+esc(p)+'</button>').join('')+'</div><p class="player-missing">'+(e.perks.length<4?'Подтверждено '+e.perks.length+' из 4 навыков — остальное не указано.':'Все 4 навыка указаны в описании видео.')+'</p><a href="'+esc(e.url)+'" target="_blank" rel="noopener noreferrer">Смотреть видео ↗</a>'+(e.source?' · <a href="'+esc(e.source)+'" target="_blank" rel="noopener noreferrer">Источник навыков ↗</a>':'')+'</article>').join('')||'<div class="empty">За последний год подходящих проверенных видео не найдено.</div>';
 }
 document.addEventListener('click',e=>{const b=e.target.closest('[data-player-side]');if(b&&window.__dbdCurrentTab==='players'){side=b.dataset.playerSide;render()}});
 window.renderPlayers=render;
})();
