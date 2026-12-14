/* Builds restricted to perks the player has unlocked. */
(function(){
 const STORE='dbd-owned-characters-v1', BUILD_STORE='dbd-manual-builds-v1';
 // Common base roster; players can uncheck characters on platforms with a different roster.
 const DEFAULT_OWNED={survivors:['Dwight Fairfield','Meg Thomas','Claudette Morel','Jake Park'],killers:['The Trapper','The Wraith','The Hillbilly']};
 const GENERAL={survivors:['Déjà Vu','Kindred','Lightweight','No One Left Behind','Resilience','Slippery Meat','Spine Chill','This Is Not Happening',"We'll Make It"],killers:['Bitter Murmur','Deerstalker','Hex: No One Escapes Death','Insidious','Iron Grasp','Monstrous Shrine','Sloppy Butcher','Spies from the Shadows','Unrelenting','Whispers']};
 const TASKS={
  survivors:[
   {id:'universal',title:'Универсальный',desc:'Сочетает ремонт, погоню, информацию и поддержку вместо одной специализации.',known:[],terms:[]},
   {id:'chase',title:'Долгая погоня',desc:'Преимущества для окон, паллет и продления преследования.',terms:['chase','loop','pallet','vault','window','exhaustion','speed','ускор','погон','окн','паллет','прыж'],known:['Windows of Opportunity','Lithe','Sprint Burst','Balanced Landing','Dead Hard','Finesse','Resilience','Made for This','Adrenaline','Quick & Quiet','Dance With Me','Overcome']},
   {id:'gens',title:'Быстрый ремонт',desc:'Скорость ремонта, совместная починка и контроль проверок реакции.',terms:['generator','repair','gen','skill check','toolbox','генератор','ремонт','провер'],known:['Déjà Vu','Prove Thyself','Hyperfocus','Stake Out','Fast Track','Built to Last','Potential Energy','Friendly Competition','Technician','Resilience']},
   {id:'heal',title:'Лечение команды',desc:'Лечение союзников, самовосстановление и поддержка раненых.',terms:['heal','healing','injured','health','леч','ранен','здоров','аптеч'],known:['Botany Knowledge',"We'll Make It",'Empathy','Self-Care',"We'll Make It",'Bite the Bullet','Desperate Measures','Resurgence','Autodidact','Aftercare','Weaving Spiders']},
   {id:'stealth',title:'Скрытность',desc:'Меньше шума и следов, скрытие аур и безопасный отход.',terms:['scratch','aura','quiet','silent','hide','footstep','след','шум','аур','скрыт'],known:['Distortion','Lightweight','Calm Spirit','Urban Evasion','Iron Will','Lucky Break','Quick & Quiet','Dance With Me','Off the Record','Low Profile','Poised']},
   {id:'solo',title:'Одиночная игра',desc:'Информация о союзниках и убийце, ремонт и личное выживание.',terms:['aura','information','generator','chase','обнаруж','информац','генератор','погон'],known:['Windows of Opportunity','Déjà Vu','Bond','Lithe','Kindred','Alert','Fogwise','Object of Obsession','Detective\'s Hunch','Inner Focus']},
   {id:'rescue',title:'Спасение и поддержка',desc:'Безопасные снятия с крюка и помощь команде.',terms:['hook','unhook','protection','heal','крюк','сняти','защит','леч'],known:['Kindred','We\'ll Make It','Borrowed Time','We\'re Gonna Live Forever','Deliverance','Reassurance','Off the Record','Background Player','Guardian','Breakout']}
  ],
  killers:[
   {id:'universal',title:'Универсальный',desc:'Сочетает поиск, погоню и контроль генераторов.',known:[],terms:[]},
   {id:'slow',title:'Замедление генераторов',desc:'Регресс генераторов, блокировки и давление на ремонт.',terms:['generator','regression','repair','blocked','regress','генератор','регресс','ремонт','блок'],known:['Pop Goes the Weasel','Scourge Hook: Pain Resonance','Deadlock','Corrupt Intervention','Grim Embrace','Eruption','Overcharge','Nowhere to Hide','Call of Brine','Surge','Jolt','Pain Resonance','Hex: Ruin','Thrilling Tremors','Dead Man\'s Switch','No Way Out']},
   {id:'info',title:'Поиск выживших',desc:'Ауры, уведомления и обнаружение следующей цели.',terms:['aura','reveal','notify','loud noise','information','аур','обнаруж','уведом','информац'],known:['Lethal Pursuer','Barbecue & Chilli','Nowhere to Hide','I\'m All Ears','Discordance','A Nurse\'s Calling','Whispers','Bitter Murmur','Surveillance','Thrilling Tremors','Tinkerer','Gearhead','Ultimate Weapon']},
   {id:'chase',title:'Сильная погоня',desc:'Преимущества для преследования и обхода паллет и окон.',terms:['chase','pallet','vault','bloodlust','hit','погон','паллет','окн','удар'],known:['Bamboozle','Spirit Fury','Enduring','Brutal Strength','Hubris','Superior Anatomy','Save the Best for Last','Play with Your Food','I\'m All Ears','Coup de Grâce','Fire Up','Unbound']},
   {id:'pressure',title:'Постоянное давление',desc:'Наказание за лечение, группировку и ошибки команды.',terms:['injured','heal','exposed','down','slug','ранен','леч','уязвим','повален'],known:['Sloppy Butcher','Thanatophobia','Infectious Fright','Starstruck','Coulrophobia','A Nurse\'s Calling','Forced Penance','Deathbound','Gift of Pain','Leverage','Dying Light','Blood Echo']},
   {id:'endgame',title:'Контроль эндгейма',desc:'Задержка ворот и усиление в конце матча.',terms:['exit gate','endgame','gate','hook','ворот','конец матча','крюк'],known:['No Way Out','Blood Warden','Remember Me','Hex: No One Escapes Death','Terminus','Fire Up','Bitter Murmur','Rancor']}
  ]
 };
 let killerTarget='',catalog=null,side='survivors',task='chase',owned={survivors:[],killers:[]},manual={survivors:[],killers:[]},buildMode='auto',allGoals=false,search='';
 const $=s=>document.querySelector(s);
 const key=v=>String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9а-яё]/gi,'');
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const records=d=>Array.isArray(d)?d:(d&&Object.values(d).find(Array.isArray))||[];
 const charName=c=>String((typeof window.dbdRecordEnglish==='function'?window.dbdRecordEnglish(c,'character'):'')||c.nameEn||c.englishName||c.name_en||c.english_name||c.name||c.displayName||c.display_name||c.title||'');
 const formattedName=(value,kind)=>typeof window.dbdDisplayName==='function'?window.dbdDisplayName(value,kind):String((value&&typeof value==='object')?(value.displayName||value.name||charName(value)):value||'');
 const canonicalKey=value=>typeof window.dbdCharacterKey==='function'?window.dbdCharacterKey(value):key(value);
 const isKiller=c=>{const h=[c.role,c.type,c.category,c.faction,c.side,c.characterType,c.character_type,c.group].filter(Boolean).join(' ').toLowerCase();return c.isKiller===true||c.is_killer===true||/killer|убийц/.test(h)||!!(c.power||c.ability||c.killerPower)};
 const imageOf=x=>{const v=x.image||x.imageUrl||x.image_url||x.icon||x.iconUrl||x.icon_url||x.portrait||x.portraitURL||x.perkIcon||x.perk_icon;return typeof v==='string'?v:(v?.url||v?.src||'')};
 const ownerMap=()=>catalog?.translations?.perkOwners||{};
 function perkOwner(p){
  const direct=p.characterName||p.character_name||p.character||p.owner||p.survivor||p.killer||p.ownerName||p.owner_name;
  if(direct)return String(direct);
  const map=ownerMap(),ids=[p.id,p.slug,p.nameEn,p.englishName,p.name_en,p.english_name,p.name,p.displayName].filter(Boolean).map(String);
  for(const id of ids){if(map[id])return String(map[id]);const hit=Object.entries(map).find(([k])=>key(k)===key(id));if(hit)return String(hit[1])}
  return '';
 }
 function isGeneral(p){const o=perkOwner(p),names=[p.nameEn,p.englishName,p.name_en,p.english_name,p.slug,p.id,p.name,p.displayName].filter(Boolean).map(key);return p.isGeneral===true||p.is_general===true||p.general===true||/^(general|общие перки|общий перк|all characters)$/i.test(o)||GENERAL[side].some(n=>names.includes(key(n)))||/general|общ(ий|ая|ие)|без владельца/i.test(String(p.sourceType||p.source_type||p.unlockType||p.unlock_type||''))}
 function perkName(p){return formattedName(p,'perk')||String(p.nameEn||p.id||'Перк')}
 function ownerDisplay(o){return o&&!(typeof window.dbdIsGeneralOwner==='function'&&window.dbdIsGeneralOwner(o))?(formattedName(o,'character')||String(o)):'Общий перк'}
 function perkDescription(p){return String(p.descriptionRu||p.description_ru||p.description||p.desc||p.effect||'')}
 function availablePerks(){
  const chars=catalog.characters.filter(c=>isKiller(c)===(side==='killers'));
  const chosen=new Set(chars.filter(c=>owned[side].some(n=>canonicalKey(n)===canonicalKey(charName(c)))).map(c=>canonicalKey(charName(c))));
  const unique=new Set(),role=side==='killers'?'killer':'survivor';
  return catalog.perks.filter(p=>{
   const actual=typeof perkRole==='function'?perkRole(p):'unknown';
   if(actual!==role && !(actual==='unknown' && GENERAL[side].some(n=>key(p.nameEn||p.name||p.id)===key(n))))return false;
   const o=perkOwner(p),knownGeneral=GENERAL[side].some(n=>key(n)===key((typeof window.dbdRecordEnglish==='function'?window.dbdRecordEnglish(p,'perk'):'')||p.nameEn||p.name||p.id));
   const allowed=knownGeneral||(o?(/^(general|общие перки|общий перк|all|all characters)$/i.test(o)||chosen.has(canonicalKey(o))):isGeneral(p));
   const id=key(p.nameEn||p.name||p.id);if(!allowed||!id||unique.has(id))return false;unique.add(id);return true;
  });
 }
 const goalMap={survivors:{gens:'gen',chase:'chase',heal:'heal',stealth:'stealth',solo:'universal',rescue:'support',universal:'universal'},killers:{slow:'gen',info:'info',chase:'chase',pressure:'pressure',endgame:'endgame',universal:'universal'}};
 // Multiple exhaustion perks compete for the same cooldown, so never combine them.
 const exhaustion=new Set(['Sprint Burst','Lithe','Balanced Landing','Dead Hard','Overcome','Smash Hit','Head On','Dramaturgy','Background Player'].map(key));
 function perkKey(p){return key((typeof window.dbdRecordEnglish==='function'?window.dbdRecordEnglish(p,'perk'):'')||p.nameEn||p.name||p.id)}
 function makeBuilds(goalId=task){
  const taskData=TASKS[side].find(x=>x.id===goalId)||TASKS[side][0],available=availablePerks();
  const index=new Map(available.map(p=>[perkKey(p),p]));
  const role=side==='survivors'?'survivor':'killer',goal=goalMap[side][taskData.id];
  let templates=(window.DBD_BUILDS||[]).filter(b=>b.side===role&&b.goal===goal);
  if(side==='killers'){
   const entry=Object.entries(window.DBD_KILLER_PROFILES||{}).find(([n])=>canonicalKey(n)===canonicalKey(killerTarget));
   if(!entry)return {taskData,availableCount:available.length,builds:[]};
   // The character-specific core is deliberately not padded with generic perks:
   // power-specific interactions need review, especially for special attacks.
   const core=entry[1];
   templates=[{id:'killer-profile',title:'Под выбранного убийцу',perks:core}];
  }
  const candidates=[],seen=new Set();
  for(const template of templates){
   const picked=[],missing=[];
   const add=p=>{if(!p)return false;const id=perkKey(p);
    if(picked.some(x=>perkKey(x)===id))return false;
    if(exhaustion.has(id)&&picked.some(x=>exhaustion.has(perkKey(x))))return false;
    picked.push(p);return true;
   };
   template.perks.forEach((name,slot)=>{if(!add(index.get(key(name))))missing.push(slot)});
   const directCount=picked.length;
   // Replace missing slots only with another curated template for this same
   // role and goal. Universals use the corresponding slot to retain variety.
   for(const slot of missing){
    const alternatives=templates.flatMap(other=>goal==='universal'?[other.perks[slot]]:[other.perks[slot],...other.perks]).filter(Boolean);
    for(const name of alternatives)if(add(index.get(key(name))))break;
   }
   if(!picked.length)continue;
   const signature=picked.map(perkKey).sort().join('|');if(seen.has(signature))continue;seen.add(signature);
   candidates.push({taskData,picked,title:template.title,templateId:template.id,adapted:picked.length>directCount,directCount,availableCount:available.length});
  }
  // Complete templates first, then the best-supported partial suggestions.
  candidates.sort((a,b)=>b.picked.length-a.picked.length||b.directCount-a.directCount);
  return {taskData,availableCount:available.length,builds:candidates};
 }
 function buildRating(picked){
  if(!picked.length)return null;
  const role=side==='survivors'?'survivor':'killer',ids=new Set(picked.map(perkKey));
  const matches=(window.DBD_BUILDS||[]).filter(b=>b.side===role).map(b=>b.perks.filter(n=>ids.has(key(n))).length);
  return Math.max(1,Math.min(5,1+Math.max(0,...matches)));
 }
 function save(){try{localStorage.setItem(STORE,JSON.stringify(owned));localStorage.setItem(BUILD_STORE,JSON.stringify(manual))}catch(e){}}
 function loadSaved(){try{const raw=localStorage.getItem(STORE),x=raw?JSON.parse(raw):{survivors:[...DEFAULT_OWNED.survivors],killers:[...DEFAULT_OWNED.killers]};owned={survivors:Array.isArray(x.survivors)?x.survivors:[],killers:Array.isArray(x.killers)?x.killers:[]}}catch(e){} try{const x=JSON.parse(localStorage.getItem(BUILD_STORE)||'{}');manual={survivors:Array.isArray(x.survivors)?x.survivors:[],killers:Array.isArray(x.killers)?x.killers:[]}}catch(e){}}
 function render(){
  const grid=$('#grid');if(!grid||!catalog)return;
  search=$('#search')?.value||'';
  const chars=catalog.characters.filter(c=>isKiller(c)===(side==='killers'));
  const chosen=new Set(owned[side].map(canonicalKey)),query=key(search),auto=makeBuilds(),available=availablePerks();
  const availableKeys=new Set(available.map(p=>key(p.nameEn||p.name||p.id)));
  const retained=manual[side].filter(n=>availableKeys.has(key(n))).slice(0,4);
  if(retained.length!==manual[side].length){manual[side]=retained;save()}
  const selected=manual[side].map(n=>available.find(p=>key(p.nameEn||p.name||p.id)===key(n))).filter(Boolean);
  const build={taskData:auto.taskData,availableCount:auto.availableCount,picked:selected};
  $('#sectionTitle').textContent='Мои персонажи';$('#sectionLabel').textContent='MY UNLOCKED ROSTER';
  $('#filters').innerHTML='<div class="mybuild-side"><button data-my-side="survivors" class="'+(side==='survivors'?'active':'')+'">Выжившие</button><button data-my-side="killers" class="'+(side==='killers'?'active':'')+'">Убийцы</button></div>'+(side==='survivors'?'<div class="mybuild-task-label">Задача для билда</div><div class="mybuild-tasks">'+TASKS[side].map(t=>'<button data-my-task="'+t.id+'" class="'+(!allGoals&&task===t.id?'active':'')+'">'+esc(t.title)+'</button>').join('')+'</div>':'');
  $('#notice').textContent='Отмечено персонажей: '+owned[side].length+' • доступно перков: '+build.availableCount;
  if(typeof setGridLayout==='function')setGridLayout('mybuild-layout');else grid.className='grid mybuild-layout';
  const killerSelect=side==='killers'?'<label class="killer-target"><span>Убийца, за которого играешь</span><select data-killer-target><option value="">Выбери убийцу</option>'+chars.map(c=>'<option value="'+esc(charName(c))+'" '+(canonicalKey(killerTarget)===canonicalKey(charName(c))?'selected':'')+'>'+esc(formattedName(c,'character'))+'</option>').join('')+'</select><small>Выбор убийцы отдельно от списка открытых перков. Профили предварительные и могут устареть после обновлений.</small></label>':'';
  const roster='<section class="mybuild-roster"><div class="mybuild-roster-head"><h3>Твои '+(side==='killers'?'убийцы':'выжившие')+'</h3><span>'+owned[side].length+' выбрано</span></div><p>Отметь персонажей, чьи уникальные перки открыты на аккаунте. Стандартные персонажи отмечены при первом запуске; список можно изменить. Выбор сохранится на этом устройстве.</p><button type="button" class="mybuild-generate" data-my-generate>Собрать билд</button><p class="mybuild-generate-hint">Покажет доступные сборки из отмеченных персонажей и общих навыков. Для убийцы сначала выбери, за кого играешь.</p><div class="mybuild-character-list">'+(chars.filter(c=>!query||key(charName(c)+' '+formattedName(c,'character')).includes(query)).map(c=>{const n=charName(c),on=chosen.has(canonicalKey(n)),img=imageOf(c);return '<label class="mybuild-character '+(on?'selected':'')+'"><input type="checkbox" data-owned-character="'+esc(n)+'" '+(on?'checked':'')+'><span class="mybuild-check">'+(on?'✓':'')+'</span>'+picture(img,{className:'mybuild-character-art',alt:'',fallback:'./assets/ui/asset-fallback.webp',label:'✣'})+'<span class="mybuild-character-name">'+esc(formattedName(c,'character'))+'</span></label>'}).join('')||'<div class="empty">Персонажи не найдены.</div>')+'</div></section>';
  const perkCards=picked=>picked.map(p=>{const img=imageOf(p);return '<article class="mybuild-perk"><div class="mybuild-perk-image">'+picture(img,{className:'mybuild-perk-art',alt:'',fallback:'./assets/ui/asset-fallback.webp',label:'✣'})+'</div><div><b><button type="button" class="build-perk-link" data-loadout-type="perk" data-loadout-name="'+esc(p.nameEn||p.name||p.id)+'">'+esc(perkName(p))+'</button></b><small>'+esc(ownerDisplay(perkOwner(p)))+'</small><p>'+esc(perkDescription(p)||'Описание отсутствует в каталоге.')+'</p></div></article>'}).join('');
  function buildCard(b,index,goalId=task){
   const manualMode=buildMode==='manual',partial=b.picked.length<4;
   const title=manualMode?'Свой билд':(b.adapted?'Адаптация: ':'')+b.title;
   const description=manualMode?'Выбирай до четырёх доступных навыков.':(partial?'Неполная подборка: найдено только '+b.picked.length+' подходящих навыков. Отметь больше персонажей.':(b.adapted?'Недоступные навыки заменены другими из подборок для этой цели. Сочетание предварительное.':'Все четыре навыка доступны из выбранных персонажей или общих навыков.'));
   const rating=buildRating(b.picked);
   const favKey='builds:personal:'+side+':'+(side==='killers'?canonicalKey(killerTarget)+':':'')+b.picked.map(perkKey).sort().join('-');
   const saved=window.isFavoriteKey?.(favKey)||false;
   const empty=manualMode?'Выбери до четырёх доступных перков ниже.':'Для этой задачи пока нет подходящих открытых навыков.';
   return '<section class="mybuild-result" data-my-result="'+index+'"><div class="mybuild-result-top"><div><span class="eyebrow">'+(manualMode?'PERSONAL LOADOUT':'ПОДБОР ПО ЗАДАЧЕ')+'</span><h3>'+esc(title)+'</h3><p>'+esc(description)+'</p></div><button type="button" data-my-copy="'+index+'" data-my-copy-goal="'+esc(goalId)+'" '+(!b.picked.length?'disabled':'')+'>Копировать</button><button type="button" class="fav '+(saved?'saved':'')+'" data-my-favorite="'+index+'" data-my-favorite-goal="'+esc(goalId)+'" aria-pressed="'+saved+'" aria-label="'+(saved?'Убрать из избранного':'Добавить в избранное')+'" '+(!b.picked.length?'disabled':'')+'>'+(saved?'♥':'♡')+'</button></div><div class="mybuild-perks">'+(perkCards(b.picked)||'<p class="mybuild-empty">'+esc(empty)+'</p>')+'</div><div class="mybuild-foot">'+b.picked.length+' из 4 навыков · '+b.availableCount+' доступно'+(rating?' · <span class="mybuild-rating" aria-label="Соответствие готовым сборкам: '+rating+' из 5">Оценка: '+rating+'/5</span>':'')+'</div></section>';
  }
  const buildHtml=buildMode==='manual'?buildCard(build,0):'<div class="mybuild-auto-summary"><h3>'+esc(side==='killers'?'Сборка под убийцу':auto.taskData.title)+'</h3><p>'+esc(side==='killers'?'Показана основная сборка выбранного убийцы; тематические варианты для него пока не проверены.':auto.taskData.desc)+'</p><small>Для выживших недостающие навыки могут заменяться другими под ту же цель; у убийц показываются только навыки выбранного профиля. Учитываются только общие навыки и навыки отмеченных персонажей. Частичные варианты не готовы к использованию; сила и синергия зависят от матча.</small></div>'+(auto.builds.length?auto.builds.map(buildCard).join(''):'<div class="mybuild-result"><p class="mybuild-empty">'+(side==='killers'?'Выбери убийцу выше. Если профиль ещё не проверен или его перки недоступны, подходящей сборки пока нет.':'Для этой задачи нет подходящих доступных навыков. Отметь больше персонажей или выбери другую задачу.')+'</p></div>');
  const allBuildHtml=buildMode==='auto'&&allGoals&&side!=='killers'?TASKS[side].map(t=>{const group=makeBuilds(t.id);return '<section class="mybuild-goal-group" data-my-goal-group="'+esc(t.id)+'"><div class="mybuild-auto-summary"><h3>'+esc(t.title)+'</h3><p>'+esc(t.desc)+'</p></div>'+(group.builds.length?group.builds.map((b,i)=>buildCard(b,i,t.id)).join(''):'<p class="mybuild-empty">Нет подходящих доступных навыков для этой задачи.</p>')+'</section>'}).join(''):'';
  const modeControls='<p class="mybuild-rating-note">Оценка 1–5 показывает совпадение с готовыми тематическими сборками, а не гарантированную силу или синергию.</p><div class="mybuild-mode"><button type="button" data-my-mode="auto" class="'+(buildMode==='auto'?'active':'')+'" aria-pressed="'+(buildMode==='auto')+'">Автоподбор</button><button type="button" data-my-mode="manual" class="'+(buildMode==='manual'?'active':'')+'" aria-pressed="'+(buildMode==='manual')+'">Собрать вручную</button></div>';
  const options=buildMode==='manual'?'<section class="mybuild-pool"><h3>Доступные перки</h3><p>Общие перки и перки отмеченных персонажей. Неоткрытые перки не показываются.</p><div class="mybuild-pool-grid">'+available.map(p=>{const en=p.nameEn||p.name||p.id,selected=manual[side].some(n=>key(n)===key(en));return '<button type="button" class="mybuild-pool-perk '+(selected?'active':'')+'" data-my-perk="'+esc(en)+'" aria-pressed="'+selected+'" '+(!selected&&manual[side].length>=4?'disabled':'')+'>'+picture(imageOf(p),{className:'build-perk-icon',alt:'',fallback:'./assets/ui/asset-fallback.webp',label:'✣'})+'<span>'+esc(perkName(p))+'<small>'+esc(ownerDisplay(perkOwner(p)))+'</small></span></button>'}).join('')+'</div></section>':'';
  grid.innerHTML='<div class="mybuild-main">'+roster+'<div>'+killerSelect+modeControls+(buildMode==='auto'&&allGoals&&side!=='killers'?allBuildHtml:buildHtml)+options+'</div></div>';
 }
 async function init(){loadSaved();try{killerTarget=localStorage.getItem('dbd-killer-target')||''}catch{}try{catalog=await localCatalog();catalog={...catalog,characters:records(catalog.characters),perks:records(catalog.perks),translations:catalog.translations||{}};render()}catch(e){$('#notice').textContent='Не удалось загрузить каталог персонажей и перков. Попробуй обновить данные позже.';$('#grid').innerHTML='<div class="empty">Каталог недоступен.</div>'}}
 document.addEventListener('change',e=>{const target=e.target.closest('[data-killer-target]');if(target&&tab==='mybuilds'){killerTarget=target.value;try{localStorage.setItem('dbd-killer-target',killerTarget)}catch{} render();return}const input=e.target.closest('[data-owned-character]');if(input&&tab==='mybuilds'){const n=input.dataset.ownedCharacter,listTop=$('.mybuild-character-list')?.scrollTop||0,scrollX=window.scrollX,scrollY=window.scrollY,hadFocus=document.activeElement===input;owned[side]=input.checked?[...owned[side].filter(x=>canonicalKey(x)!==canonicalKey(n)),n]:owned[side].filter(x=>canonicalKey(x)!==canonicalKey(n));save();render();const list=$('.mybuild-character-list');if(list)list.scrollTop=listTop;if(hadFocus){const next=[...document.querySelectorAll('[data-owned-character]')].find(x=>x.dataset.ownedCharacter===n);next?.focus({preventScroll:true})}if(window.scrollX!==scrollX||window.scrollY!==scrollY)window.scrollTo(scrollX,scrollY)}});
 document.addEventListener('click',e=>{
  const s=e.target.closest('[data-my-side]');if(s&&tab==='mybuilds'){side=s.dataset.mySide;task=TASKS[side][0].id;render();return}
  const generate=e.target.closest('[data-my-generate]');if(generate&&tab==='mybuilds'){buildMode='auto';allGoals=side!=='killers';render();document.querySelector(side==='killers'?'.killer-target':'.mybuild-goal-group')?.scrollIntoView?.({behavior:'smooth',block:'start'});return}
  const t=e.target.closest('[data-my-task]');if(t&&tab==='mybuilds'){task=t.dataset.myTask;allGoals=false;buildMode='auto';render();return}
  const mode=e.target.closest('[data-my-mode]');if(mode&&tab==='mybuilds'){buildMode=mode.dataset.myMode;render();return}
  const item=e.target.closest('[data-my-perk]');if(item&&tab==='mybuilds'){const en=item.dataset.myPerk,k=key(en),exists=manual[side].some(n=>key(n)===k);if(exists)manual[side]=manual[side].filter(n=>key(n)!==k);else if(manual[side].length<4)manual[side].push(en);save();render();return}
  const fav=e.target.closest('[data-my-favorite]');if(fav&&tab==='mybuilds'){
   const auto=makeBuilds(fav.dataset.myFavoriteGoal||task),index=Number(fav.dataset.myFavorite),picked=buildMode==='manual'?manual[side].map(n=>availablePerks().find(p=>key(p.nameEn||p.name||p.id)===key(n))).filter(Boolean):(auto.builds[index]?.picked||[]);
   if(picked.length&&window.toggleFavoriteBuild){const favoriteKey='builds:personal:'+side+':'+(side==='killers'?canonicalKey(killerTarget)+':':'')+picked.map(perkKey).sort().join('-');window.toggleFavoriteBuild({favoriteKey,title:(side==='killers'&&killerTarget?formattedName(killerTarget,'character')+' — ':'')+(buildMode==='manual'?'Свой билд':auto.taskData.title+' — '+auto.builds[index].title),side:side==='killers'?'killer':'survivor',perks:picked.map(p=>(typeof window.dbdRecordEnglish==='function'?window.dbdRecordEnglish(p,'perk'):'')||p.nameEn||p.name||p.id),rating:buildRating(picked)});render()}return
  }
  const copy=e.target.closest('[data-my-copy]');if(copy&&tab==='mybuilds'){
   const auto=makeBuilds(copy.dataset.myCopyGoal||task),index=Number(copy.dataset.myCopy),picked=buildMode==='manual'?manual[side].map(n=>availablePerks().find(p=>key(p.nameEn||p.name||p.id)===key(n))).filter(Boolean):(auto.builds[index]?.picked||[]);
   const value=(side==='killers'&&killerTarget?formattedName(killerTarget,'character')+'\n':'')+(buildMode==='manual'?'Свой билд':auto.taskData.title)+'\n'+picked.map(perkName).join('\n');
   if(navigator.clipboard?.writeText)navigator.clipboard.writeText(value).then(()=>{copy.textContent='Скопировано ✓'}).catch(()=>{copy.textContent='Не удалось скопировать'});return
  }
 });
 window.renderMyBuilds=render;window.loadMyBuilds=init;
})();
