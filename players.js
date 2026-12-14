/* Public examples. Perks are limited to those explicitly identified by the cited video description. */
(function(){
 let side='killers';
 const entries=[
  {side:'killers',player:'StumpyDBD',title:'The Trapper — сильная сборка',perks:['Corrupt Intervention','Save the Best for Last','Deadlock','No Way Out'],url:'https://www.youtube.com/watch?v=1WnAHnUHjR0',note:'2025 · две сборки и матчи; первая начинается в 0:24. Названия приведены по описанию автора.'},
  {side:'killers',player:'Field Agent Reaper',title:'The Cenobite — контроль шкатулки',perks:['Barbecue & Chilli','Sloppy Butcher',"Dead Man’s Switch"],url:'https://www.youtube.com/watch?v=HRj1EiAwytU',note:'2023 · в описании подтверждены три навыка; четвёртый не указан. Механики могли измениться.'},
  {side:'survivors',player:'Hens',title:'Dead Hard и Balanced Landing',perks:['Dead Hard','Balanced Landing'],url:'https://www.youtube.com/watch?v=1NIVA90QCRs',note:'2023 · два навыка подтверждены обсуждением видео; остальные не подтверждены. Эффекты могли измениться.',source:'https://forums.bhvr.com/dead-by-daylight/discussion/379514/made-for-this-just-proves-survivors-cant-have-good-perk/p3'}
 ];
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function render(){
  document.querySelector('#sectionTitle').textContent='Киберспортсмены и топ-игроки';document.querySelector('#sectionLabel').textContent='PLAYERS & BUILDS';
  document.querySelector('#filters').innerHTML=['killers','survivors'].map(s=>'<button type="button" data-player-side="'+s+'" class="'+(side===s?'active':'')+'" aria-pressed="'+(side===s)+'">'+(s==='killers'?'Убийцы':'Выжившие')+'</button>').join('');
  document.querySelector('#notice').textContent='Подборка авторов и игроков, не официальный рейтинг. Видео относятся к разным версиям игры; турнирный статус каждого автора не подтверждён.';
  const q=document.querySelector('#search').value.toLowerCase().trim(),items=entries.filter(e=>e.side===side&&[e.player,e.title,...e.perks].join(' ').toLowerCase().includes(q));
  const grid=document.querySelector('#grid');grid.className='grid player-grid';grid.innerHTML=items.map(e=>'<article class="player-card"><div class="eyebrow">ИГРОК / АВТОР</div><h3>'+esc(e.player)+'</h3><h4>'+esc(e.title)+'</h4><p>'+esc(e.note)+'</p><div class="player-perks">'+e.perks.map(p=>'<button type="button" class="build-perk-link" data-loadout-type="perk" data-loadout-name="'+esc(p)+'">'+esc(p)+'</button>').join('')+'</div><p class="player-missing">'+(e.perks.length<4?'Подтверждено '+e.perks.length+' из 4 навыков — остальное не указано.':'Все 4 навыка указаны в описании видео.')+'</p><a href="'+esc(e.url)+'" target="_blank" rel="noopener noreferrer">Смотреть видео ↗</a>'+(e.source?' · <a href="'+esc(e.source)+'" target="_blank" rel="noopener noreferrer">Источник навыков ↗</a>':'')+'</article>').join('')||'<div class="empty">Игроки не найдены.</div>';
 }
 document.addEventListener('click',e=>{const b=e.target.closest('[data-player-side]');if(b&&window.__dbdCurrentTab==='players'){side=b.dataset.playerSide;render()}});
 window.renderPlayers=render;
})();
