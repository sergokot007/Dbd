// Audit the same merged catalog used by the app. Run with the local static server active.
import fs from 'node:fs';
import path from 'node:path';
import {JSDOM, VirtualConsole} from 'jsdom';
const base=process.env.DBD_TEST_URL||'http://localhost:8080/';
const root=process.cwd();
const vc=new VirtualConsole();
const dom=await JSDOM.fromURL(base,{runScripts:'dangerously',resources:'usable',virtualConsole:vc,beforeParse(window){
 window.scrollTo=()=>{};
 window.fetch=async url=>{
  const file=String(url).replace(/^\.\//,'');
  if(!['catalog-data.json','catalog-fallback.json'].includes(file)||!fs.existsSync(path.join(root,file)))return {ok:false,status:404};
  return {ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'))};
 };
}});
await new Promise(resolve=>dom.window.addEventListener('load',resolve,{once:true}));
const catalog=await dom.window.eval('localCatalog()');
const tags=[['characters','Персонажи'],['perks','Перки'],['items','Предметы'],['addons','Аддоны'],['offerings','Подношения'],['maps','Карты']];
const lines=['# Отчёт о неполных данных каталога','','Срез объединённого каталога приложения при сборке. Это автоматическая проверка наличия полей и локальных файлов, а не проверка фактической точности описаний, доступности внешних ссылок или соответствия текущей версии игры.',`Каталог: ${fs.existsSync(path.join(root,'catalog-data.json'))?'собранный полный каталог и локальные дополнения':'локальный резервный (полный каталог не был доступен при проверке)'}.`,'','Русские тексты и часть изображений получены из базы сообщества; они могут быть устаревшими. Проверяются только поля записей каталога: досье персонажей и метаданные карты могут содержать дополнительные тексты и изображения, не учтённые в этих цифрах.',''];
const label=x=>String(x.displayName||x.nameEn||x.name||x.title||x.id||'без названия').replace(/\s+/g,' ').replace(/[\r\n]/g,' ');
const image=x=>x.image||x.imageUrl||x.icon||x.portrait||x.sourceImage||'';
const description=x=>String(x.descriptionRu||x.description_ru||x.description||x.desc||x.effect||x.chapterSummary||'').trim();
for(const [key,title] of tags){
 const entries=Array.isArray(catalog[key])?catalog[key]:[];
 const noDescription=entries.filter(x=>{const d=description(x);return !d||/подробное игровое описание появится|описание отсутствует|пока отсутствует/i.test(d)});
 const noImage=entries.filter(x=>{const v=image(x);if(typeof v!=='string'||!v||/\/img\/?$/.test(v))return true;if(!v.startsWith('./'))return false;return !fs.existsSync(path.join(root,v.slice(2)))});
 const remote=entries.filter(x=>/^https?:/i.test(String(image(x)))&&!/\/img\/?$/.test(String(image(x))));
 lines.push(`## ${title}: ${entries.length}`,'',`- Нет описания: ${noDescription.length}.`,`- Нет изображения или локальный файл отсутствует: ${noImage.length}.`,`- Изображение только по внешней ссылке (доступность не проверена): ${remote.length}.`,'');
 for(const [heading,list] of [['Нет описания',noDescription],['Нет изображения',noImage],['Изображение на внешнем сервере',remote]])if(list.length){lines.push(`### ${heading}`,'',...list.map(x=>'- '+label(x)),'')}
}
const meta=Object.values(dom.window.DBD_MAP_META||{});const missingPlans=meta.filter(x=>!(x.tacticals?.length||x.plans?.length));
const sourceAddons=dom.window.DBD_ROSTER_DATA?.addons||[],missingSource=sourceAddons.filter(x=>!description(x));
lines.push('## Дополнения из источника сообщества без описаний','',`В проверенном дополнительном наборе: ${missingSource.length} из ${sourceAddons.length}. Эти записи не обязательно представлены в текущем каталоге.`,'',...missingSource.map(x=>'- '+label(x)),'');
lines.push('## Дополнительные ограничения','',`- Карты без подтверждённой локальной схемы или плана: ${missingPlans.map(x=>x.en).join(', ')||'нет'}.`,'- Справочные тексты и исторические версии могут отличаться от игры; актуальность каждого эффекта не проверялась.','- Каталог может содержать записи, отсутствующие в источнике сообщества. Уникальные совпадения применяются по идентификатору или английскому имени; неоднозначным записям чужие изображения не подставляются.','- Встроенные иконки перков, аддонов и подношений взяты из flexeykinDev/dbd-perk-randomizer (MIT; см. data/CREDITS.md). Права на игровые изображения принадлежат правообладателям игры.','');
fs.writeFileSync('REPORT_MISSING.md',lines.join('\n'));
console.log('Wrote REPORT_MISSING.md');dom.window.close();
