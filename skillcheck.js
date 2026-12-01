/* Unofficial practice simulation; parameters from DBD Wiki Skill Checks. */
(function(){
 'use strict';
 const modes={
  repair:{duration:1100,great:3,good:13,min:120,label:'Генератор',detail:'Обычная проверка ремонта: 3% отличная зона и 13% обычная.'},
  hard:{duration:1000,great:5,good:0,min:120,label:'Перезарядка III',detail:'Сложная проверка навыка убийцы Overcharge III: одна узкая зона успеха.'},
  ds:{duration:1100,great:7,good:0,min:240,label:'Осколок · Решающий удар',detail:'Decisive Strike: одна зона успеха, начиная не раньше отметки 8 часов.'}
 };
 const sounds={warn:'./assets/skillcheck/advertise2.mp3',good:'./assets/skillcheck/good.mp3',great:'./assets/skillcheck/great.mp3',fail:'./assets/skillcheck/failed.ogg'};
 let mode='repair',running=false,phase='idle',timer=0,frame=0,startTime=0,zone=0,lastZone=-1,score=0,good=0,great=0,miss=0,sound=true;
 const $=s=>document.querySelector(s);
 const randomStart=(config,random=Math.random)=>{
  const max=Math.min(330,356-(config.great+config.good)*3.6);
  let candidate=config.min+Math.max(0,Math.min(0.999999,random()))*(max-config.min);
  if(Math.abs(candidate-lastZone)<5&&max-config.min>10)candidate=config.min+((candidate-config.min+37)%(max-config.min));
  lastZone=candidate;return candidate;
 };
 function judge(angle,start,config){
  if(!Number.isFinite(angle)||angle<start||angle>=start+(config.great+config.good)*3.6)return 'miss';
  return angle<start+config.great*3.6?'great':'good';
 }
 const points=result=>result==='great'?3:result==='good'?1:0;
 function play(kind){if(!sound)return;try{const a=new Audio(sounds[kind]);a.volume=0.8;const result=a.play();if(result?.catch)result.catch(()=>{});}catch{}}
 function cancel(){clearTimeout(timer);cancelAnimationFrame(frame);timer=0;frame=0;}
 function stats(){const el=$('#skill-stats');if(el)el.textContent=`Очки: ${score} · Отлично: ${great} · Хорошо: ${good} · Промахи: ${miss}`}
 function status(text){const el=$('#skill-result');if(el)el.textContent=text}
 function stop(){running=false;phase='idle';cancel();const needle=$('#skill-needle');if(needle)needle.style.transform='rotate(0deg)';const start=$('[data-skill-start]');if(start)start.textContent='Начать тренировку';const hit=$('[data-skill-hit]');if(hit)hit.disabled=true;status('Тренировка остановлена.');}
 function arc(id,start,percent){const el=$(id);if(!el)return;const circumference=2*Math.PI*115;el.setAttribute('stroke-dasharray',`${circumference*percent/100} ${circumference}`);el.setAttribute('transform',`rotate(${start-90} 150 150)`)}
 function next(){
  if(!running||window.__dbdCurrentTab!=='skillcheck')return stop();
  phase='warning';zone=randomStart(modes[mode]);arc('#skill-great',zone,modes[mode].great);arc('#skill-good',zone+modes[mode].great*3.6,modes[mode].good);
  $('#skill-dial')?.classList.remove('visible');status('Слушай сигнал…');play('warn');
  // Wiki does not specify exact warning lead. 500 ms is an approximation.
  timer=setTimeout(()=>{if(!running)return;phase='active';startTime=performance.now();$('#skill-dial')?.classList.add('visible');status('Нажми пробел или кнопку, когда стрелка в зоне.');frame=requestAnimationFrame(tick)},500);
 }
 function tick(now){
  if(!running||phase!=='active')return;
  const angle=(now-startTime)/modes[mode].duration*360;
  if(angle>=zone+(modes[mode].great+modes[mode].good)*3.6){finish('miss');return}
  const needle=$('#skill-needle');if(needle)needle.style.transform=`rotate(${Math.max(0,angle)}deg)`;
  frame=requestAnimationFrame(tick);
 }
 function finish(result){
  if(!running||phase!=='active')return;phase='result';cancelAnimationFrame(frame);
  if(result==='great'){score+=points(result);great++;status('Отлично! +3 очка');play('great')}
  else if(result==='good'){score+=points(result);good++;status('Хорошо! +1 очко');play('good')}
  else{miss++;status('Промах · 0 очков');play('fail')}
  stats();timer=setTimeout(next,900);
 }
 function hit(){if(!running||phase!=='active')return;finish(judge((performance.now()-startTime)/modes[mode].duration*360,zone,modes[mode]))}
 function start(){cancel();score=good=great=miss=0;stats();running=true;$('[data-skill-start]').textContent='Остановить';$('[data-skill-hit]').disabled=false;next()}
 function render(){
  if(window.__dbdCurrentTab!=='skillcheck')return;
  cancel();running=false;phase='idle';
  $('#sectionTitle').textContent='Проверка реакции';$('#sectionLabel').textContent='SKILL CHECK TRAINER';
  $('#filters').innerHTML=Object.entries(modes).map(([id,x],i)=>`<button type="button" data-skill-mode="${id}" class="${mode===id?'active':''}" aria-pressed="${mode===id}">${i+1}. ${x.label}</button>`).join('');
  $('#notice').textContent=modes[mode].detail+' Белая зона — отлично (+3); обычная — хорошо (+1); промах — 0. Очки только учебные.';
  setGridLayout('skill-layout');
  $('#grid').innerHTML=`<section class="skill-panel"><div id="skill-stats" class="skill-stats" aria-live="polite"></div><div class="skill-arena"><svg id="skill-dial" viewBox="0 0 300 300" role="img" aria-label="Круг проверки реакции"><circle cx="150" cy="150" r="115" class="skill-ring"/><circle id="skill-good" cx="150" cy="150" r="115" class="skill-good"/><circle id="skill-great" cx="150" cy="150" r="115" class="skill-great"/><g id="skill-needle"><path d="M150 26 L143 62 L157 62 Z"/><path d="M150 62 L150 105" class="skill-needle-line"/></g><rect x="116" y="128" width="68" height="44" rx="4" class="skill-key-bg"/><text x="150" y="157" text-anchor="middle" class="skill-key">SPACE</text></svg></div><div id="skill-result" class="skill-result" role="status">Нажми «Начать тренировку».</div><div class="skill-controls"><button type="button" data-skill-start>Начать тренировку</button><button type="button" data-skill-hit disabled>НАЖАТЬ · ПРОБЕЛ</button><button type="button" data-skill-sound aria-pressed="${sound}">Звук: ${sound?'включён':'выключен'}</button></div><p class="skill-note">Зоны и скорость основаны на DBD Wiki; задержка сигнала и поведение браузера приблизительные. В специальных проверках обычной зоны нет: попадание приносит 3 очка. Это неофициальный тренажёр, не копия игрового движка.</p></section>`;
  stats();
 }
 document.addEventListener('click',e=>{
  if(window.__dbdCurrentTab!=='skillcheck')return;
  const m=e.target.closest('[data-skill-mode]');if(m){stop();mode=m.dataset.skillMode;score=good=great=miss=0;render();return}
  if(e.target.closest('[data-skill-start]')){if(running)stop();else start();return}
  if(e.target.closest('[data-skill-hit]')){hit();return}
  const toggle=e.target.closest('[data-skill-sound]');if(toggle){sound=!sound;toggle.textContent='Звук: '+(sound?'включён':'выключен');toggle.setAttribute('aria-pressed',String(sound))}
 });
 document.addEventListener('keydown',e=>{if(window.__dbdCurrentTab==='skillcheck'&&e.code==='Space'&&!e.repeat&&running){e.preventDefault();hit()}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&running)stop()});
 window.renderSkillcheck=render;window.stopSkillcheck=stop;
 window.DBD_SKILLCHECK={modes,judge,points};
 if(window.__dbdCurrentTab==='skillcheck')render();
})();
