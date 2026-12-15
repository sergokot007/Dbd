// Headless smoke test for every tab, modal and navigation path.
// Requires a dev-only dependency: npm install --no-save --no-package-lock jsdom
// Start a static server first: python3 -m http.server 8080 --bind 0.0.0.0
import assert from 'node:assert/strict';
import jsdom from 'jsdom';
import fs from 'node:fs';
import vm from 'node:vm';
const { JSDOM, VirtualConsole, requestInterceptor } = jsdom;

const BASE = process.env.DBD_TEST_URL || 'http://localhost:8080/';
const errors = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', error => {
  const message = error?.message || String(error);
  if (/Could not load img|Not implemented: window\.scrollTo|Not implemented: navigation|Could not parse CSS/i.test(message)) return;
  errors.push(message);
});
virtualConsole.on('error', (...args) => errors.push(args.map(String).join(' ')));

const resources = {
  interceptors: [
    requestInterceptor(request => {
      if (!String(request.url).startsWith(BASE)) {
        return new Response('', { headers: { 'Content-Type': 'text/plain' } });
      }
      return undefined;
    })
  ]
};

// Reproduce the published-catalog + bundled-roster duplication with full
// English names, short owner aliases and duplicate published records.
const publishedAliases = {
 'Aurora':'Aurora Stardotter','Shane':'Shane Wiigwaas','Kwon':'Kwon Tae-young',
 'Dustin':'Dustin Henderson','Vee':'Vee Boonyasak','Michonne':'Michonne Grimes',
 'Rick':'Rick Grimes','Orela':'Orela Rose','Taurie':'Taurie Cain','Trevor':'Trevor Belmont',
 'Aestri':'Aestri Yazar','Sable':'Sable Ward','Alan':'Alan Wake','Ellen':'Ellen Ripley',
 'Thalita':'Thalita Lyra','Vittorio':'Vittorio Toscano','Ada':'Ada Wong','Haddie':'Haddie Kaur',
 'Yoichi':'Yoichi Asakawa','Jonah':'Jonah Vasquez','Yun-Jin':'Lee Yun-jin',
 'Élodie':'Élodie Rakoto','Cheryl':'Cheryl Mason','Leon Scott Kennedy':'Leon S. Kennedy'
};
const fixtureContext={window:{}};
vm.runInNewContext(fs.readFileSync('roster-data.js','utf8'), fixtureContext);
const sourceRoster=fixtureContext.window.DBD_ROSTER_DATA.characters;
const fixtureCharacters=sourceRoster.map(c=>({id:(publishedAliases[c.nameEn]||c.nameEn).toLowerCase().replace(/[^a-z0-9]+/g,'-'),name:publishedAliases[c.nameEn]||c.nameEn,category:c.role==='killer'?'killers':'survivors',description:'Published biography',source:'https://dbd.source.gs/'+(c.role==='killer'?'killers/':'survivors/')}));
fixtureCharacters.push({...fixtureCharacters.find(x=>x.name==='Aurora Stardotter')});
const dom = await JSDOM.fromURL(BASE, {
  runScripts: 'dangerously',
  resources,
  pretendToBeVisual: true,
  virtualConsole,
  beforeParse(window) {
    window.localStorage.setItem('dbd-owned-characters-v1',JSON.stringify({survivors:[],killers:[]}));
    // Keep the test offline and deterministic: no published full catalog, no live API.
    window.fetch = async url => process.env.DBD_TEST_FULL && String(url).includes('catalog-data.json') ? ({ok:true,json:async()=>({characters:fixtureCharacters})}) : ({ ok: false, status: 404, json: async () => ({}) });
    window.scrollTo = () => {};
    window.history.back = () => {};
    window.addEventListener('error', event => errors.push('window error: ' + (event.message || event.error?.message || 'unknown')));
    window.addEventListener('unhandledrejection', event => errors.push('unhandled rejection: ' + (event.reason?.message || event.reason)));
  }
});
const { window } = dom;
const { document } = window;
const tick = (ms = 80) => new Promise(resolve => setTimeout(resolve, ms));
async function waitFor(fn, label, timeout = 6000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (fn()) return;
    await tick(25);
  }
  throw new Error('Timed out waiting for ' + label);
}
function el(selector, root = document) {
  const node = root.querySelector(selector);
  assert.ok(node, `Missing ${selector}`);
  return node;
}
function assertRuEn(text, label) {
  const parts = window.dbdSplitDisplayName(String(text ?? ''));
  assert.ok(parts && /[А-Яа-яЁё]/.test(parts.ru) && /[A-Za-z]/.test(parts.en), `${label} uses RU (EN)`);
}
function click(node, label) {
  assert.ok(node, `Missing clickable element: ${label || 'element'}`);
  node.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
}
function key(name) {
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
}
function input(selector, value) {
  const node = el(selector);
  node.value = value;
  node.dispatchEvent(new window.Event('input', { bubbles: true }));
}
function popstate(state, fallbackState) {
  let event;
  if (typeof window.PopStateEvent === 'function') event = new window.PopStateEvent('popstate', { state });
  else {
    event = new window.Event('popstate');
    Object.defineProperty(event, 'state', { value: state });
  }
  window.dispatchEvent(event);
  if (fallbackState) return;
}
async function openTab(tab) {
  const button = el(`[data-tab="${tab}"]`);
  click(button, `tab ${tab}`);
  await waitFor(() => window.__dbdCurrentTab === tab, `tab ${tab}`);
  await tick(140);
  assert.equal(window.__dbdCurrentTab, tab, `current tab is ${tab}`);
  assert.ok(el('#sectionTitle').textContent.trim(), `section title for ${tab}`);
}

await waitFor(() => typeof window.switchTab === 'function' && typeof window.openCharacterByOwner === 'function' && document.querySelectorAll('#grid .item').length > 0, 'initial catalog');
assert.equal(window.__dbdCurrentTab, 'characters');
assert.equal(window.dbdDisplayName('David Tapp', 'character'), 'Детектив Тэпп (Detective Tapp)', 'short owner alias resolves to canonical RU/EN character');
assert.equal(window.dbdDisplayName('Stake Out', 'perk'), 'Наблюдение (Stake Out)', 'curated perk translation is catalog-wide');
assertRuEn(window.dbdCharacterRecord('David Tapp')?.displayName, 'synthetic owner dossier');

// Every primary tab renders and owns the correct grid layout.
const layouts = {
  characters: '', perks: '', items: '', addons: '', offerings: '',
  maps: 'map-grid', builds: 'build-grid', mybuilds: 'mybuild-layout', skillcheck: 'skill-layout', tiers: 'tier-grid', favorites: ''
};
for (const tab of Object.keys(layouts)) {
  await openTab(tab);
  assert.ok(document.querySelectorAll('#grid > *').length > 0 || tab === 'favorites', `${tab} has content`);
  if (['characters', 'perks', 'items', 'addons', 'offerings'].includes(tab)) assertRuEn(el('#grid .item h3').textContent, `${tab} card name`);
  if (tab === 'builds') assertRuEn(el('.build-perk-link').textContent, 'build perk name');
  if (tab === 'tiers') {
    assertRuEn(el('.tier-character-link').textContent, 'tier character name');
    const tierPerk = document.querySelector('.tier-perk');
    if (tierPerk) assertRuEn(tierPerk.textContent, 'tier perk name');
  }
  if (tab === 'mybuilds') assertRuEn(el('.mybuild-character-name').textContent, 'my-builds character name');
  if (layouts[tab]) assert.ok(el('#grid').classList.contains(layouts[tab]), `${tab} grid class`);
  else assert.ok(!/map-grid|build-grid|tier-grid|mybuild-layout/.test(el('#grid').className), `${tab} grid is clean`);
}

// The same deduplicated roster feeds the main menu, tiers and personal builds.
const completeRoster = await window.eval('localCatalog()');
assert.equal(completeRoster.characters.length, sourceRoster.length, 'no duplicates when full and bundled catalogs overlap');
const characterKeys = completeRoster.characters.map(c=>window.dbdCharacterKey(c));
assert.equal(new Set(characterKeys).size, characterKeys.length, 'all canonical characters appear once');
for (const [short, full] of Object.entries(publishedAliases)) assert.equal(window.dbdCharacterKey(short),window.dbdCharacterKey(full), `${full} resolves to ${short}`);
const unknowns = window.eval(`mergeCharacterCatalog([{name:'Alex Alpha',role:'survivor'},{name:'Alex Beta',role:'survivor'}],[])`);
assert.equal(unknowns.length,2,'unrelated unknown characters with the same first name stay separate');
assert.equal(window.dbdCharacterKey('The Unknown') === window.dbdCharacterKey('The Terrifier'), false, 'distinct killers stay separate');
window.eval(`favorites=[{key:'characters:aurora-stardotter',sourceTab:'characters',data:{id:'aurora-stardotter',nameEn:'Aurora Stardotter'}},{key:'characters:aurora',sourceTab:'characters',data:{id:'aurora',nameEn:'Aurora'}},{key:'items:flashlight',sourceTab:'items',data:{id:'flashlight'}}];normalizeFavoriteCharacters(${JSON.stringify(completeRoster.characters)})`);
assert.equal(window.eval('favorites.length'),2,'old duplicate character favorites are consolidated');
assert.equal(window.eval("favorites.find(f=>f.sourceTab==='characters').key"), 'characters:aurora', 'favorite points to canonical catalog card');
assert.equal(window.eval("favorites.find(f=>f.sourceTab==='items').key"), 'items:flashlight', 'other favorites preserved');
window.eval('favorites=[];updateFav()');
await openTab('characters');
assert.equal(document.querySelectorAll('[data-character-side]').length,2,'only two character filters');
for (const side of ['survivor','killer']) {
  click(el(`[data-character-side="${side}"]`),side);
  const cards=[...document.querySelectorAll('#grid .character-card')];
  assert.equal(cards.length,completeRoster.characters.filter(c=>window.eval(`characterRole(${JSON.stringify(c)})`)===side).length, `${side} roster count`);
  assert.ok(cards.every(c=>c.dataset.characterRole===side),`${side} excludes other role`);
  assert.equal(new Set(cards.map(c=>c.querySelector('h3').textContent)).size,cards.length,`${side} visible names are unique`);
}
click(el('[data-character-side="survivor"]'),'return to survivors');

assert.ok(window.DBD_ROSTER_DATA.perks.every(p=>p.image&&p.description),'community perk descriptions and images populated');
assert.ok(window.DBD_ROSTER_DATA.addons.every(p=>p.image),'community addon images populated');
const mergeProbe=window.eval(`supplementLoadout([{id:'4-coil-spring-kit',nameEn:'4-Coil Spring Kit',description:''},{id:'unknown-unmatched',nameEn:'Unknown Unmatched'}],window.DBD_ROSTER_DATA.addons)`);
assert.ok(mergeProbe[0].image.includes('4-coil-spring-kit.webp'),'exact addon match gains its own image');
assert.equal(mergeProbe[1].image,undefined,'unknown addon does not receive a different image');

const aliasProbe=window.eval(`mergeCharacterCatalog([{name:'The Onryō Sadako Rising',role:'killer'},{name:'Élodie Rakoto A Binding of Kin',role:'survivor'}],window.DBD_ROSTER_DATA.characters)`);
assert.equal(aliasProbe.length,window.DBD_ROSTER_DATA.characters.length,'scraped character and chapter labels merge with canonical identities');

// Favorites preserve their source section and can be opened from another tab.
await openTab('characters');
const firstFav = el('#grid .fav');
click(firstFav, 'favorite button');
await tick(80);
assert.equal(el('#favCount').textContent.trim(), '1');
await openTab('favorites');
assert.ok(document.querySelectorAll('#grid .item').length > 0, 'favorite card exists');
assertRuEn(el('#grid .item h3').textContent, 'favorite card name');
click(el('#grid .item[data-item-detail]'), 'favorite detail');
await waitFor(() => document.querySelector('.detail-overlay.open'), 'favorite detail modal');
assert.equal(window.__dbdModalStack().length, 1);
click(el('.detail-overlay.open .detail-close'), 'favorite close');
await tick(40);
assert.equal(window.__dbdModalStack().length, 0);

// Role separation includes general perks without owners, and does not mix sides.
await openTab('perks');
click(el('[data-perk-side="survivor"]'), 'survivor perks');
assert.ok(document.querySelectorAll('#grid .item').length > 0, 'survivor perks exist');
assert.equal(document.querySelectorAll('#grid .item:not([data-perk-role="survivor"])').length, 0, 'survivor filter excludes other sides');
input('#search', 'Déjà Vu');
assert.ok(document.querySelector('#grid .item[data-perk-role="survivor"]'), 'general survivor perk is classified');
input('#search', '');
click(el('[data-perk-side="killer"]'), 'killer perks');
assert.ok(document.querySelectorAll('#grid .item').length > 0, 'killer perks exist');
assert.equal(document.querySelectorAll('#grid .item:not([data-perk-role="killer"])').length, 0, 'killer filter excludes other sides');
input('#search', 'Hex: No One Escapes Death');
assert.ok(document.querySelector('#grid .item[data-perk-role="killer"]'), 'general killer perk is classified');
input('#search', '');
click(el('[data-perk-side="all"]'), 'all perks');

// Perk cards expose a real owner portrait that opens the character dossier.

await waitFor(() => document.querySelector('#grid .perk-owner-mini'), 'perk card owner chip');
const perkOwnerMini = el('#grid .perk-owner-mini');
assertRuEn(perkOwnerMini.textContent, 'perk card owner chip');
assert.match(perkOwnerMini.querySelector('img')?.getAttribute('src') || '', /^\.\/assets\/characters\//, 'bundled perk-card owner portrait');
click(perkOwnerMini, 'perk card owner chip');
await waitFor(() => document.querySelector('#characterModal.open'), 'perk card owner dossier');
assertRuEn(el('#characterModal h2').textContent, 'perk card owner dossier title');
window.closeAllModals();
await tick(40);
perkOwnerMini.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
await waitFor(() => document.querySelector('#characterModal.open'), 'keyboard owner dossier');
window.closeAllModals();
await tick(40);

// Search and catalog filters.
input('#search', 'дежавю');
await tick(60);
assert.match(el('#notice').textContent, /Найдено/, 'perk search notice');
input('#search', '');
await tick(40);
const perkFilters = document.querySelectorAll('[data-filter]');
if (perkFilters.length > 1) {
  click(perkFilters[1], 'perk filter');
  await tick(50);
  assert.ok(perkFilters[1].classList.contains('active') || el('[data-filter].active'), 'perk filter active');
}

// Realm atlas: filters, card lookup, views, zoom/pan, related map, close paths.
await openTab('maps');
assert.ok(document.querySelectorAll('.map-card').length >= 45, 'at least 45 map cards');
assert.ok(document.querySelectorAll('[data-map-realm]').length > 4, 'realm filters');
const mapRealmButtons = document.querySelectorAll('[data-map-realm]');
click(mapRealmButtons[1], 'realm filter');
await tick(50);
assert.ok(document.querySelectorAll('.map-card').length > 0, 'filtered realm has maps');
input('#search', 'Ормонд');
await tick(50);
assert.ok(document.querySelectorAll('.map-card').length > 0, 'map search has results');
input('#search', '');
await tick(50);
click(el('.map-card [data-map-open]'), 'map card');
await waitFor(() => document.querySelector('#mapDetailModal.open'), 'map detail');
assert.ok(document.querySelectorAll('#mapDetailModal [data-map-view]').length >= 2, 'map view tabs');
click(document.querySelectorAll('#mapDetailModal [data-map-view]')[1], '3D view');
await tick(40);
assert.match(el('#mapDetailModal .map-viewer-stage').innerHTML, /assets\/maps/, 'local map asset');
click(el('#mapDetailModal [data-map-zoom-in]'), 'zoom in');
await tick(30);
assert.notEqual(el('#mapDetailModal [data-map-zoom-value]').textContent.trim(), '100%');
click(el('#mapDetailModal [data-map-zoom-reset]'), 'zoom reset');
await tick(30);
assert.equal(el('#mapDetailModal [data-map-zoom-value]').textContent.trim(), '100%');
const related = document.querySelector('#mapDetailModal [data-map-related]');
if (related) {
  const before = el('#mapDetailModal h2').textContent;
  click(related, 'related map');
  await tick(50);
  assert.notEqual(el('#mapDetailModal h2').textContent, before, 'related map changed the dialog');
}
key('Escape');
await tick(50);
assert.equal(window.__dbdModalStack().length, 0, 'Escape closed map viewer');
click(el('.map-card [data-map-open]'), 'map backdrop test');
await waitFor(() => document.querySelector('#mapDetailModal.open'), 'backdrop test modal');
click(el('#mapDetailModal'), 'map backdrop');
await tick(50);
assert.equal(window.__dbdModalStack().length, 0, 'backdrop closed map viewer');

// Character dossier -> nested perk detail -> browser Back closes one layer at a time.
await openTab('characters');
click(el('#grid .item[data-item-detail]'), 'character card');
await waitFor(() => document.querySelector('#characterModal.open'), 'character dossier');
assertRuEn(el('#characterModal h2').textContent, 'character dossier title');
assert.ok(document.querySelector('#characterModal .build-card .build-rating'), 'character recommended build has a rating');
assertRuEn(el('#characterModal .build-perk-name').textContent, 'character dossier perk chip');
const perkChip = document.querySelector('#characterModal [data-loadout-type="perk"]');
click(perkChip, 'character perk');
await waitFor(() => document.querySelector('#perkDetailModal.open'), 'nested perk detail');
assert.equal(window.__dbdModalStack().length, 2, 'two modal layers');
popstate({ tab: 'characters', modalDepth: 1 });
await tick(50);
assert.equal(window.__dbdModalStack().length, 1, 'browser Back closed the top modal');
assert.ok(document.querySelector('#characterModal.open'), 'character dossier remains open');
popstate({ tab: 'characters', modalDepth: 0 });
await tick(50);
assert.equal(window.__dbdModalStack().length, 0, 'browser Back closed the dossier');

// Perk cards use the unified detail modal.
await openTab('perks');
click(el('#grid .item[data-item-detail]'), 'perk card');
await waitFor(() => document.querySelector('#perkDetailModal.open'), 'unified perk detail');
assertRuEn(el('#perkDetailModal h2').textContent, 'perk detail title');
click(el('#perkDetailModal .detail-close'), 'perk close');
await tick(40);
assert.equal(window.__dbdModalStack().length, 0);

// A perk with a short owner alias opens the canonical character's dossier.
await openTab('perks');
await window.__dbdOpenPerkDetail('Stake Out');
await waitFor(() => document.querySelector('#perkDetailModal.open'), 'Stake Out perk detail');
assertRuEn(el('#perkDetailModal h2').textContent, 'Stake Out detail title');
const ownerCard = el('#perkDetailModal [data-perk-owner-open]');
assert.match(ownerCard.textContent, /Детектив Тэпп \(Detective Tapp\)/, 'owner card shows canonical RU/EN name');
assertRuEn(ownerCard.querySelector('button')?.textContent, 'perk owner card');
assert.match(ownerCard.querySelector('img')?.getAttribute('src') || '', /^\.\/assets\/characters\//, 'bundled perk-detail owner portrait');
click(ownerCard, 'perk owner card');
await waitFor(() => document.querySelector('#characterModal.open'), 'owner character dossier');
assert.equal(window.__dbdModalStack().length, 2, 'owner dossier stacks over perk detail');
assert.match(el('#characterModal h2').textContent, /Детектив Тэпп \(Detective Tapp\)/, 'owner dossier canonical title');
window.closeAllModals();
await tick(50);
assert.equal(window.__dbdModalStack().length, 0, 'owner navigation can be closed');

// Every bundled item has its corresponding local artwork and RU/EN names.
await openTab('items');
const itemRows = window.DBD_FALLBACK_CATALOG.items;
assert.ok(itemRows.length >= 20, 'specific item catalog');
function selectItemFilter(which, value) {
  const select = el(`[data-item-filter="${which}"]`);
  select.value = value;
  select.dispatchEvent(new window.Event('change', { bubbles: true }));
}
assert.ok(el('[data-item-filter="type"]') && el('[data-item-filter="rarity"]') && el('[data-item-filter="event"]'), 'item filter controls');
selectItemFilter('type', 'medkit');
assert.ok(document.querySelector('#grid .item'), 'medkit filter has results');
assert.ok([...document.querySelectorAll('#grid .kind')].every(x => x.textContent === 'Аптечки'), 'medkit type filter');
selectItemFilter('rarity', 'uncommon');
assert.ok(document.querySelector('[data-item-detail="items:first-aid-kit"]'), 'type and rarity filters combine');
assert.equal(document.querySelector('[data-item-detail="items:flashlight"]'), null, 'type filter excludes flashlight');
input('#search', 'First Aid');
assert.equal(document.querySelectorAll('#grid .item').length, 1, 'search combines with filters');
input('#search', '');
selectItemFilter('type', 'all');
selectItemFilter('rarity', 'all');
selectItemFilter('event', 'event');
assert.ok(document.querySelector('[data-item-detail="items:festive-toolbox"] .item-event'), 'event item is marked');
assert.match(el('[data-item-detail="items:festive-toolbox"] .item-availability').textContent, /не подтверждена/, 'current event availability is not fabricated');
assert.equal(document.querySelector('[data-item-detail="items:first-aid-kit"]'), null, 'event filter excludes regular item');
selectItemFilter('event', 'unknown');
assert.equal(document.querySelector('[data-item-detail="items:festive-toolbox"]'), null, 'no-event-label filter excludes event items');
selectItemFilter('event', 'all');
assert.match(el('[data-item-detail="items:first-aid-kit"] .item-rarity').textContent, /Необычный/, 'known rarity shown');
assert.match(el('[data-item-detail="items:annotated-map"] .item-rarity').textContent, /Неизвестна/, 'unknown rarity stays unknown');
assert.equal(window.eval(`itemEventOf({name:'Маскарадный фонарик'})`), 'event', 'full catalog event alias');
assert.equal(window.eval(`itemTypeOf({category:'Хлопушки'})`), 'firecracker', 'full catalog firecracker type');
for (const item of itemRows) {
  assert.match(item.image, /^(?:\.\/assets\/items\/.+\.(?:webp|png)|https:\/\/deadbydaylight\.wiki\.gg\/images\/.+\.png\?[^ ]+)$/, `verified image for ${item.nameEn}`);
  assertRuEn(item.displayName, `item ${item.nameEn}`);
  const card = document.querySelector(`[data-item-detail="items:${item.id}"]`);
  assert.ok(card, `card for ${item.nameEn}`);
  assert.equal(card.querySelector('img')?.getAttribute('src'), item.image, `matching artwork for ${item.nameEn}`);
}
for (const [slug, english] of [['anniversary-flashlight','Anniversary Flashlight'],['masquerade-med-kit','Masquerade Med-Kit'],['third-year-party-starter','Third Year Party Starter'],['banquet-toolbox','Banquet Toolbox']]) {
  const item = itemRows.find(x => x.id === slug);
  assert.equal(item?.nameEn, english, `${slug} has the correct wiki name`);
  assert.ok(item?.wikiImage?.startsWith('https://deadbydaylight.wiki.gg/images/'), `${slug} records wiki artwork`);
  const mergedMatch = window.eval(`mergeItemCatalog([{name:${JSON.stringify(item.name)}, image:''}], window.DBD_FALLBACK_CATALOG.items)`);
  assert.equal(mergedMatch.filter(x => x.nameEn === english).length, 1, `${english} merges by Russian name`);
}
for (const item of itemRows.filter(x => x.wikiImage)) {
  for (const alias of [item.name, item.nameEn]) {
    const matches = window.eval(`mergeItemCatalog([{id:'external',name:${JSON.stringify(alias)},image:''}], window.DBD_FALLBACK_CATALOG.items)`);
    assert.equal(matches.filter(x => x.nameEn === item.nameEn).length, 1, `${item.nameEn} matches ${alias}`);
    assert.equal(matches.find(x => x.nameEn === item.nameEn).image, item.image, `${item.nameEn} retains its artwork`);
  }
}
selectItemFilter('type', 'firecracker');
assert.equal(document.querySelectorAll('#grid .item').length, 3, 'firecracker filter includes all three event items');
selectItemFilter('type', 'all');
const merged = window.eval(`mergeItemCatalog([{id:'старое',name:'Аптечка',image:'',description:'Описание'}, {id:'unmatched',name:'Другое',image:''}], window.DBD_FALLBACK_CATALOG.items)`);
assert.equal(merged.find(x => x.nameEn === 'First Aid Kit')?.image, './assets/items/first-aid-kit.webp', 'merge matches Russian name to correct item icon');
assert.equal(merged.find(x => x.nameEn === 'First Aid Kit')?.description, 'Описание', 'merge retains published description');
assert.ok(merged.some(x => x.id === 'unmatched'), 'merge preserves unknown published items');
click(el('#grid .item[data-item-detail]'), 'item card');
await waitFor(() => document.querySelector('#itemDetailModal.open'), 'item detail');
assertRuEn(el('#itemDetailModal h2').textContent, 'item detail title');
assert.match(el('#itemDetailModal').textContent, /Редкость/, 'item detail rarity');
assert.match(el('#itemDetailModal').textContent, /Текущая доступность не подтверждена/, 'item detail availability');
click(el('#itemDetailModal .detail-close'), 'item close');
await tick(40);
assert.equal(window.__dbdModalStack().length, 0);

// Builds, tier list and personal builder controls.
await openTab('builds');
assert.ok(document.querySelectorAll('#grid .build-card').length >= 5, 'build cards');
assert.ok(document.querySelectorAll('#grid .build-card[data-build-role="survivor"]').length > 0, 'survivor builds');
assert.ok(document.querySelectorAll('#grid .build-card[data-build-role="killer"]').length >= 4, 'killer builds');
assert.equal(document.querySelectorAll('#grid .build-card:not(:has(.build-rating))').length, 0, 'every ready build has a rating');
for (const rating of document.querySelectorAll('#grid .build-card .build-rating')) assert.match(rating.getAttribute('aria-label'), /[1-5] из 5/, 'accessible star rating');
const builds = window.DBD_BUILDS;
assert.equal(builds.length, 60, 'sixty curated builds');
assert.equal(new Set(builds.map(b => b.id)).size, builds.length, 'unique build IDs');
for (const b of builds) {
  assert.ok(b.rating >= 2 && b.rating <= 5, `${b.id} has useful rating`);
  assert.equal(new Set(b.perks).size, 4, `${b.id} has four distinct perks`);
  for (const perk of b.perks) {
    const result = window.eval(`buildPerk(${JSON.stringify(perk)})`);
    assert.ok(result, `${b.id}: ${perk} exists in catalog`);
    assert.equal(window.eval(`perkRole(buildPerk(${JSON.stringify(perk)}))`), b.side, `${b.id}: ${perk} matches role`);
  }
}
for (const side of ['survivor','killer']) {
  click(el(`[data-build-side="${side}"]`), `${side} objectives`);
  const goals = [...document.querySelectorAll('[data-build-goal]')].filter(x => x.dataset.buildGoal !== 'all').map(x => x.dataset.buildGoal);
  assert.equal(goals.length, 6, `${side} has six objectives`);
  assert.ok(goals.includes(`${side}:universal`), `${side} has universal builds`);
  for (const goal of goals) {
    click(el(`[data-build-goal="${goal}"]`), goal);
    assert.equal(document.querySelectorAll('#grid .build-card').length, 5, `${goal} has five builds`);
    assert.equal(document.querySelectorAll(`#grid .build-card[data-build-goal-card="${goal}"]`).length, 5, `${goal} excludes other objectives`);
  }
}
click(el('[data-build-side="killer"]'), 'killer build filter');
assert.ok(document.querySelectorAll('#grid .build-card').length >= 4, 'killer build filter shows builds');
assert.equal(document.querySelectorAll('#grid .build-card:not([data-build-role="killer"])').length, 0, 'killer filter excludes survivor builds');
assert.equal(document.querySelectorAll('#grid .build-card .build-perks').length, document.querySelectorAll('#grid .build-card').length, 'killer builds contain perk sections');
for (const card of document.querySelectorAll('#grid .build-card')) assert.equal(card.querySelectorAll('.build-perk-link').length, 4, 'killer build has four clickable perks');
click(el('[data-build-side="survivor"]'), 'survivor build filter');
assert.equal(document.querySelectorAll('#grid .build-card:not([data-build-role="survivor"])').length, 0, 'survivor build filter excludes killers');
click(el('[data-build-side="all"]'), 'all builds');
assertRuEn(el('.build-perk-link').textContent, 'build perk name');
await waitFor(() => document.querySelector('#grid .perk-owner-mini'), 'build owner mini');
const ownerMini = el('#grid .perk-owner-mini');
assert.equal(ownerMini.textContent.trim(), '', 'build owner portrait has no visible character name');
assert.ok(ownerMini.getAttribute('aria-label').startsWith('Открыть досье:'),'portrait remains accessible');
assert.equal(document.querySelector('#grid .build-perk-info small'),null,'ready builds do not show owner name beneath perks');
assert.match(ownerMini.querySelector('img')?.getAttribute('src') || '', /^\.\/assets\/characters\//, 'bundled build owner portrait');
click(ownerMini, 'build owner mini chip');
await waitFor(() => document.querySelector('#characterModal.open'), 'owner mini character dossier');
assertRuEn(el('#characterModal h2').textContent, 'owner mini dossier title');
window.closeAllModals();
await tick(50);
click(el('[data-copy-build]'), 'copy build');
await tick(30);
const roster = await window.eval('localCatalog()');
for (const [owner, names] of [['Sienna Shaw', ['Best Gift Ever','Shared Trauma',"Valkyrie's Rage"]], ['The Terrifier',['Funny Business','Kill Spree','Laughingstock']]]) {
  assert.ok(roster.characters.some(c => c.nameEn === owner), `${owner} in offline roster`);
  for (const name of names) {
    const perk = roster.perks.find(p => p.nameEn === name);
    assert.equal(perk?.owner, owner, `${name} owner`);
    assert.match(perk?.image || '', /^\.\/assets\/chapter-terrifier\//, `${name} local icon`);
    assert.ok(perk.description, `${name} description`);
  }
}
const mergedRoster = window.eval(`mergeRosterCatalog([{id:'sienna',nameEn:'Sienna',description:'existing'}, {id:'extra',nameEn:'Extra Character'}], window.DBD_ROSTER_DATA.characters, 'character')`);
assert.equal(mergedRoster.filter(c => c.nameEn === 'Sienna Shaw').length, 1, 'short owner alias merged');
assert.ok(mergedRoster.some(c => c.id === 'extra'), 'unmatched full catalog retained');
await openTab('tiers');
await waitFor(() => document.querySelector('[data-tier-character="Sienna Shaw"]'), 'new survivor tier');
assert.match(el('[data-tier-character="Sienna Shaw"]').textContent, /Не оценён/, 'new survivor is not given a fabricated grade');
assert.ok(document.querySelectorAll('.tier-card').length > 10, 'tier cards');
assert.equal(new Set([...document.querySelectorAll('.tier-card')].map(c=>window.dbdCharacterKey(c.dataset.tierCharacter))).size,document.querySelectorAll('.tier-card').length,'survivor tier identities unique');
assertRuEn(el('.tier-character-link').textContent, 'tier character name');
assert.ok([...document.querySelectorAll('.tier-card')].every(c=>c.querySelectorAll('.tier-title small').length===0),'tier title does not repeat English name');
const tierPerkName = document.querySelector('.tier-perk');
if (tierPerkName) assertRuEn(tierPerkName.textContent, 'tier perk name');
const rank = el('[data-tier-rank="A"]');
click(rank, 'tier rank A');
await tick(40);
assert.ok(document.querySelector('[data-tier-rank].active'), 'tier rank active');
click(el('[data-tier-side="killers"]'), 'killer tier side');
await tick(40);
assert.ok(document.querySelector('[data-tier-side="killers"].active'), 'killer tier active');
assert.equal(new Set([...document.querySelectorAll('.tier-card')].map(c=>window.dbdCharacterKey(c.dataset.tierCharacter))).size,document.querySelectorAll('.tier-card').length,'killer tier identities unique');
await openTab('mybuilds');
assert.ok(el('.mybuild-main'), 'personal builder');
assert.equal(el('.mybuild-main').children.length,2,'roster and builder are sibling sections');
assert.ok(el('.mybuild-rating-note').textContent.includes('совпадение'), 'rating limitation explained');
assertRuEn(el('.mybuild-character-name').textContent, 'my-builds roster name');
// With no selected characters, common repair perks still yield an honest partial build.
click(el('[data-my-task="gens"]'),'repair task with empty roster');
assert.ok([...document.querySelectorAll('[data-my-result] [data-loadout-name]')].some(x=>window.dbdNormalizeName(x.dataset.loadoutName)===window.dbdNormalizeName('Déjà Vu')),'common Déjà Vu always available for repair');
assert.ok(document.querySelector('[data-my-result] [data-loadout-name="Resilience"]'),'common Resilience available for repair');
assert.match(el('[data-my-result]').textContent,/Неполная подборка/,'base-only repair suggestion is labelled incomplete');
const listBefore=el('.mybuild-character-list');listBefore.scrollTop=380;
const selection=el('[data-owned-character="Meg Thomas"]');selection.focus();selection.checked=true;selection.dispatchEvent(new window.Event('change',{bubbles:true}));
assert.equal(el('.mybuild-character-list').scrollTop,380,'selection preserves roster scroll');
assert.equal(document.activeElement.dataset.ownedCharacter,'Meg Thomas','selection preserves keyboard focus');
const unselect=el('[data-owned-character="Meg Thomas"]');unselect.checked=false;unselect.dispatchEvent(new window.Event('change',{bubbles:true}));
click(el('[data-my-side="killers"]'), 'mybuild killers');
await tick(40);
assert.ok(document.querySelector('[data-my-side="killers"].active'), 'mybuild side active');
assert.equal(new Set([...document.querySelectorAll('[data-owned-character]')].map(c=>window.dbdCharacterKey(c.dataset.ownedCharacter))).size,document.querySelectorAll('[data-owned-character]').length,'my-build roster identities unique');
assert.ok(el('[data-killer-target]'),'killer target selector visible');
const checkbox = el('[data-owned-character]');
checkbox.checked = true;
checkbox.dispatchEvent(new window.Event('change', { bubbles: true }));
await tick(50);
assert.match(el('#notice').textContent, /Отмечено персонажей: 1/, 'owned character saved');
const myPerkName = document.querySelector('.mybuild-perk b');
if (myPerkName) assertRuEn(myPerkName.textContent, 'my-builds generated perk name');

// Manual builds use only selected characters and correctly separate sides.
click(el('[data-my-mode="manual"]'), 'manual build mode');
let choices=[...document.querySelectorAll('[data-my-perk]')];
assert.ok(choices.length>=4,'killer manual perk pool');
assert.ok(!choices.some(c=>c.dataset.myPerk==='Sprint Burst'),'survivor perks excluded from killer builder');
for(let i=0;i<4;i++)click([...document.querySelectorAll('[data-my-perk]:not(:disabled):not(.active)')][0], 'select killer perk');
assert.equal(document.querySelectorAll('.mybuild-result .mybuild-perk').length,4,'four manual perks selected');
assert.equal(document.querySelectorAll('.mybuild-perk small, .mybuild-pool-perk small').length,0,'personal build and perk picker omit character names');
assert.match(el('.mybuild-rating').textContent,/Оценка: [1-5]\/5/,'manual rating is between one and five');
assert.ok([...document.querySelectorAll('[data-my-perk]:not(.active)')].every(c=>c.disabled),'fifth perk blocked');
click(el('[data-my-side="survivors"]'),'manual survivor side');
assert.equal(document.querySelectorAll('.mybuild-result .mybuild-perk').length,0,'manual selections are independent by side');
let meg=el('[data-owned-character="Meg Thomas"]');meg.checked=true;meg.dispatchEvent(new window.Event('change',{bubbles:true}));
assert.ok(document.querySelector('[data-my-perk="Sprint Burst"]'),'selected survivor unlocks her perks');
assert.equal(document.querySelector('[data-my-perk="Bamboozle"]'),null,'killer perks excluded from survivor builder');
click(el('[data-my-perk="Sprint Burst"]'),'select Meg perk');
assert.equal(document.querySelectorAll('.mybuild-result .mybuild-perk').length,1);
await openTab('builds');await openTab('mybuilds');
assert.ok(document.querySelector('[data-my-perk="Sprint Burst"].active'),'manual choice persists after leaving');
meg=el('[data-owned-character="Meg Thomas"]');meg.checked=false;meg.dispatchEvent(new window.Event('change',{bubbles:true}));
assert.equal(document.querySelector('[data-my-perk="Sprint Burst"]'),null,'unselected character perk removed from pool');
assert.equal(document.querySelectorAll('.mybuild-result .mybuild-perk').length,0,'unavailable perk removed from build');
click(el('[data-my-side="killers"]'),'restore killer side');
assert.equal(document.querySelectorAll('.mybuild-result .mybuild-perk').length,4,'killer manual build persisted');

// Automatic goal-based recommendations for both sides and a universal goal.
click(el('[data-my-mode="auto"]'),'automatic recommendations');
for (const side of ['survivors','killers']) {
  click(el(`[data-my-side="${side}"]`),`auto ${side}`);
  const owner=side==='survivors'?'Meg Thomas':'The Clown';
  const check=el(`[data-owned-character="${owner}"]`);
  if(!check.checked){check.checked=true;check.dispatchEvent(new window.Event('change',{bubbles:true}))}
  if(side==='killers'){const target=el('[data-killer-target]');target.value='The Trapper';target.dispatchEvent(new window.Event('change',{bubbles:true}))}
  const goals=side==='survivors'?['universal','gens','chase','heal','stealth','rescue']:[];
  for(const goal of goals){
    click(el(`[data-my-task="${goal}"]`),`${side} ${goal} goal`);
    assert.equal(el('[data-my-mode="auto"]').getAttribute('aria-pressed'),'true','goal opens automatic mode');
    const resultCards=[...document.querySelectorAll('[data-my-result]')];
    for(const card of resultCards) assert.match(el('.mybuild-rating',card).textContent,/Оценка: [1-5]\/5/,'recommendations have ratings');
    assert.ok(resultCards.length<=5,'at most five recommendations');
    for(const card of resultCards){
      const perks=[...card.querySelectorAll('[data-loadout-name]')].map(x=>x.dataset.loadoutName);
      assert.ok(perks.length>=1&&perks.length<=4,'one to four available perks');
      assert.equal(new Set(perks.map(window.dbdNormalizeName)).size,perks.length,'no duplicate perks');
      if(perks.length<4)assert.match(card.textContent,/Неполная подборка/,'partial builds are identified');
      for(const n of perks){
        const p=completeRoster.perks.find(x=>window.dbdNormalizeName(x.nameEn||x.name)===window.dbdNormalizeName(n));
        assert.ok(p, `${n} exists`);
        assert.equal(window.eval(`perkRole(${JSON.stringify(p)})`),side==='survivors'?'survivor':'killer',`${n} has correct side`);
        const owned=p.characterName||p.owner;
        const selected=[...document.querySelectorAll('[data-owned-character]:checked')].map(x=>window.dbdCharacterKey(x.dataset.ownedCharacter));
        assert.ok(!owned||window.dbdIsGeneralOwner(owned)||selected.includes(window.dbdCharacterKey(owned)),`${n} belongs to selected character or is general`);
      }
    }
  }
  if(side==='survivors')assert.ok(document.querySelector('[data-my-task="universal"]'),'universal goal exists for survivor');
  for(const other of (side==='survivors'?['Dwight Fairfield','Kate Denson','Mikaela Reid']:['The Trapper','The Artist','The Nemesis'])){
    const input=el(`[data-owned-character="${other}"]`);if(!input.checked){input.checked=true;input.dispatchEvent(new window.Event('change',{bubbles:true}))}
  }
  if(side==='survivors')click(el('[data-my-task="universal"]'),'universal recommendations');
  const results=[...document.querySelectorAll('[data-my-result]')];
  if(side==='survivors')assert.ok(results.length>1,`${side} gets multiple universal options`);
  if(side==='survivors')assert.ok(results.some(c=>c.querySelectorAll('[data-loadout-name]').length===4),`${side} has complete options`);
  const signatures=results.map(c=>[...c.querySelectorAll('[data-loadout-name]')].map(x=>window.dbdNormalizeName(x.dataset.loadoutName)).sort().join('|'));
  assert.equal(new Set(signatures).size,signatures.length,'recommendations are distinct');
  const exhaustion=new Set(['Sprint Burst','Lithe','Balanced Landing','Dead Hard','Overcome','Smash Hit','Head On','Dramaturgy','Background Player'].map(window.dbdNormalizeName));
  for(const c of results)assert.ok([...c.querySelectorAll('[data-loadout-name]')].filter(x=>exhaustion.has(window.dbdNormalizeName(x.dataset.loadoutName))).length<=1,'avoid competing exhaustion perks');

}
// Killer target and owned-perk roster are separate; power-specific lists differ.
for(const input of [...document.querySelectorAll('[data-owned-character]')]){if(!input.checked){input.checked=true;input.dispatchEvent(new window.Event('change',{bubbles:true}))}}
function chooseKiller(name){const select=el('[data-killer-target]');select.value=name;select.dispatchEvent(new window.Event('change',{bubbles:true}));return [...document.querySelectorAll('[data-my-result] [data-loadout-name]')].map(x=>x.dataset.loadoutName)}
const trapperPerks=chooseKiller('The Trapper'),nursePerks=chooseKiller('The Nurse');
assert.ok(trapperPerks.includes('Agitation'),'Trapper recommendation accounts for his power');
assert.ok(nursePerks.includes('Lethal Pursuer'),'Nurse recommendation uses aura information');
assert.ok(!nursePerks.includes('Agitation'),'different killers get different builds');
assert.equal(window.localStorage.getItem('dbd-killer-target'),'The Nurse','killer target persists');
await openTab('players');assert.ok(document.querySelector('[data-player-side="killers"].active'),'players killer tab');
assert.ok(el('.player-card').textContent.includes('Shwet Rag'),'recent killer player and build visible');
assert.ok(!document.querySelector('#grid').textContent.includes('Stumpy'),'old videos excluded');
assert.ok(window.dbdPlayerVideoIsRecent('2025-11-26',new Date('2026-11-26T12:00:00Z')),'one-year boundary included');
assert.ok(!window.dbdPlayerVideoIsRecent('2025-11-25',new Date('2026-11-26T12:00:00Z')),'older than one calendar year excluded');
assert.ok(!window.dbdPlayerVideoIsRecent('2026-11-27',new Date('2026-11-26T12:00:00Z')),'future video excluded');
assert.ok(!window.dbdPlayerVideoIsRecent('',new Date('2026-11-26T12:00:00Z')),'undated video excluded');
click(el('[data-player-side="survivors"]'),'players survivor side');assert.ok(el('.player-card').textContent.includes('Grasshopper'),'recent survivor player visible');
assert.match(el('.player-card').textContent,/Все 4 навыка/,'only verified video perks shown');
assert.ok(el('.player-card a').href.startsWith('https://www.youtube.com/watch?v='),'video linked');
await openTab('mybuilds');click(el('[data-my-side="survivors"]'),'grouped survivor recommendations');
// One button generates grouped recommendations for every objective and keeps copy targets distinct.
click(el('[data-my-generate]'),'generate builds for all goals');
assert.ok(document.querySelectorAll('[data-my-goal-group]').length>=6,'all survivor tasks shown');
assert.ok(document.querySelectorAll('[data-my-goal-group] [data-my-result]').length>1,'multiple builds shown');
for(const group of document.querySelectorAll('[data-my-goal-group]')) for(const copy of group.querySelectorAll('[data-my-copy]')) assert.equal(copy.dataset.myCopyGoal,group.dataset.myGoalGroup,'copy references the correct goal');
const groupCopy=el('[data-my-goal-group="chase"] [data-my-copy]');
const expectedCopy=[...groupCopy.closest('[data-my-result]').querySelectorAll('[data-loadout-name]')].map(x=>x.textContent);
let copied='';Object.defineProperty(window.navigator,'clipboard',{configurable:true,value:{writeText:async value=>{copied=value}}});
click(groupCopy,'copy grouped build');await tick();
assert.ok(expectedCopy.every(n=>copied.includes(n)),'copied build matches the selected grouped card');
for(const perk of document.querySelectorAll('[data-my-goal-group] [data-loadout-name]')){
 const p=completeRoster.perks.find(x=>window.dbdNormalizeName(x.nameEn||x.name)===window.dbdNormalizeName(perk.dataset.loadoutName));
 const selected=[...document.querySelectorAll('[data-owned-character]:checked')].map(x=>window.dbdCharacterKey(x.dataset.ownedCharacter));
 assert.ok(p && (!p.characterName||window.dbdIsGeneralOwner(p.characterName)||selected.includes(window.dbdCharacterKey(p.characterName))),'grouped build uses selected or general perks');
}
click(el('[data-my-side="survivors"]'),'survivor recommendations');
assert.ok(document.querySelectorAll('[data-my-goal-group]').length>=6,'all survivor tasks shown after side switch');

click(el('[data-my-task="chase"]'),'survivor chase');
assert.ok([...document.querySelectorAll('[data-my-result] [data-loadout-name]')].some(x=>x.dataset.loadoutName==='Sprint Burst'),'selected Meg contributes to auto builds');
const checkedMeg=el('[data-owned-character="Meg Thomas"]');checkedMeg.checked=false;checkedMeg.dispatchEvent(new window.Event('change',{bubbles:true}));
assert.ok(![...document.querySelectorAll('[data-my-result] [data-loadout-name]')].some(x=>x.dataset.loadoutName==='Sprint Burst'),'unselected Meg excluded immediately');
click(el('[data-my-mode="manual"]'),'manual mode still works');
click(el('[data-my-task="universal"]'),'universal goal from manual mode');
assert.equal(el('[data-my-mode="auto"]').getAttribute('aria-pressed'),'true','goal selection returns to automatic recommendations');

// Reaction checks: official zone percentages, deterministic boundaries and UI lifecycle.
await openTab('skillcheck');
assert.equal(document.querySelectorAll('[data-skill-mode]').length,3,'three skill-check modes');
const {modes,judge,points}=window.DBD_SKILLCHECK;
assert.equal(modes.repair.duration,1100);assert.equal(modes.repair.great,3);assert.equal(modes.repair.good,13);
assert.equal(modes.hard.duration,1000);assert.equal(modes.hard.great,5);assert.equal(modes.hard.good,0);
assert.equal(modes.ds.duration,1100);assert.equal(modes.ds.great,7);assert.equal(modes.ds.min,240);
assert.equal(judge(119.9,120,modes.repair),'miss');assert.equal(judge(120,120,modes.repair),'great');
assert.equal(judge(131,120,modes.repair),'good');assert.equal(judge(180,120,modes.repair),'miss');
assert.equal(judge(139,120,modes.hard),'miss');assert.equal(points('good'),1);assert.equal(points('great'),3);assert.equal(points('miss'),0);
click(el('[data-skill-sound]'),'mute trainer');
click(el('[data-skill-start]'),'start trainer');
assert.equal(el('[data-skill-start]').textContent,'Остановить');
click(el('[data-skill-hit]'),'early hit ignored');
assert.match(el('#skill-stats').textContent,/Очки: 0/);
await tick(550);
assert.ok(el('#skill-dial').classList.contains('visible'),'warning followed by animated dial');
// Drive the actual scoring handler with a deterministic browser clock.
click(el('[data-skill-start]'),'stop before clock test');
const realNow=window.performance.now.bind(window.performance), realRaf=window.requestAnimationFrame, realCancel=window.cancelAnimationFrame;
let fakeNow=10000;
Object.defineProperty(window.performance,'now',{configurable:true,value:()=>fakeNow});
window.requestAnimationFrame=()=>1;window.cancelAnimationFrame=()=>{};
async function hitAtOffset(offset){
 click(el('[data-skill-start]'),'start scored round');await tick(530);
 const rotation=el('#skill-great').getAttribute('transform');
 const start=Number(rotation.match(/rotate\(([-.0-9]+)/)[1])+90;
 fakeNow+=1100*(start+offset)/360;
 click(el('[data-skill-hit]'),'score skill check');
}
await hitAtOffset(5);assert.match(el('#skill-stats').textContent,/Очки: 3/,'great awards three points');
click(el('[data-skill-start]'),'stop after great');
await hitAtOffset(15);assert.match(el('#skill-stats').textContent,/Очки: 1/,'good awards one point');
click(el('[data-skill-start]'),'stop after good');
await hitAtOffset(-2);assert.match(el('#skill-stats').textContent,/Очки: 0.*Промахи: 1/,'miss awards zero points');
click(el('[data-skill-start]'),'stop after miss');
Object.defineProperty(window.performance,'now',{configurable:true,value:realNow});window.requestAnimationFrame=realRaf;window.cancelAnimationFrame=realCancel;
click(el('[data-skill-mode="ds"]'),'select decisive strike');
assert.ok(el('[data-skill-mode="ds"]').classList.contains('active'));assert.match(el('#notice').textContent,/Decisive Strike/);
click(el('[data-skill-start]'),'start DS');await openTab('characters');
await tick(550);
assert.equal(window.__dbdCurrentTab,'characters','leaving trainer stops timers');

// Hero route link and browser Back between tabs.
await openTab('characters');
click(el('[data-route="maps"]'), 'hero map route');
await waitFor(() => window.__dbdCurrentTab === 'maps', 'hero route to maps');
popstate({ tab: 'perks', modalDepth: 0 });
await waitFor(() => window.__dbdCurrentTab === 'perks', 'browser Back to perks');

// Refresh is safe in every section (it used to call load() with an undefined TYPES entry).
window.localStorage.removeItem('dbd-owned-characters-v1');
await openTab('characters');await openTab('mybuilds');
click(el('[data-my-side="survivors"]'),'check default survivor roster');
assert.ok(el('[data-owned-character="Dwight Fairfield"]').checked && el('[data-owned-character="Meg Thomas"]').checked,'base survivors selected on first use');
click(el('[data-my-side="killers"]'),'check default killer roster');
assert.ok(el('[data-owned-character="The Trapper"]').checked && el('[data-owned-character="The Wraith"]').checked,'base killers selected on first use');

// Favorites span catalog types, ready builds and personal snapshots, and remain local.
window.eval('favorites=[];updateFav()');
for(const section of ['characters','perks','items','addons','offerings','maps']){
 await openTab(section);const button=el('#grid .fav');click(button,`favorite ${section}`);
 assert.ok(JSON.parse(window.localStorage.getItem('dbd-favorites')).some(x=>x.sourceTab===section),`${section} saved locally`);
}
await openTab('characters');click(el('[data-character-side="killer"]'),'favorite killer side');click(el('#grid .fav'),'favorite killer');
await openTab('builds');click(el('[data-favorite-build]'),'favorite curated build');
assert.ok(JSON.parse(window.localStorage.getItem('dbd-favorites')).some(x=>x.sourceTab==='builds'),'curated build saved');
await openTab('mybuilds');click(el('[data-my-side="survivors"]'),'personal survivor');
click(el('[data-my-mode="manual"]'),'personal build manual');
let active=[...document.querySelectorAll('[data-my-perk].active')];
if(!active.length)click(el('[data-my-perk]:not(:disabled)'),'add perk to personal build');
click(el('[data-my-favorite]'),'favorite personal build');
const savedBuilds=JSON.parse(window.localStorage.getItem('dbd-favorites')).filter(x=>x.sourceTab==='builds');
assert.equal(savedBuilds.length,2,'ready and personal builds saved separately');
assert.ok(savedBuilds.some(x=>x.key.startsWith('builds:personal:')),'personal snapshot has stable key');
await openTab('favorites');
for(const category of ['survivors','killers','perks','items','addons','offerings','maps','builds']){
 click(el(`[data-favorite-category="${category}"]`),`favorites ${category}`);
 assert.ok(document.querySelector('#grid .item, #grid .favorite-build-card'),`${category} filter shows matching entries`);
 if(category!=='builds')assert.ok([...document.querySelectorAll('#grid .item')].every(x=>x.dataset.sourceTab===(['survivors','killers'].includes(category)?'characters':category)),`${category} excludes other types`);
 if(category==='maps'){click(el('#grid .item'),'open saved map');await waitFor(()=>document.querySelector('#mapDetailModal.open'),'favorite map detail');click(el('#mapDetailModal.open .detail-close'),'close saved map');}
 if(category==='survivors'||category==='killers')assert.ok([...document.querySelectorAll('#grid .item')].every(x=>x.dataset.characterRole===(category==='survivors'?'survivor':'killer')),'favorite character side filtered');
}
assert.equal(document.querySelectorAll('.favorite-build-card').length,2,'both builds shown');
assert.ok(document.querySelector('.favorite-build-card [data-loadout-name]'),'saved build perks remain navigable');
click(el('.favorite-build-card .fav'),'remove saved build');
assert.equal(document.querySelectorAll('.favorite-build-card').length,1,'build removed from favorites');
click(el('[data-favorite-category="other"]'),'empty category');
assert.ok(document.querySelector('#grid .empty'),'empty category displayed');
click(el('[data-favorite-category="all"]'),'restore all favorites');

for (const tab of ['characters', 'perks', 'items', 'addons', 'offerings', 'maps', 'builds', 'mybuilds', 'players', 'skillcheck', 'tiers', 'favorites']) {
  await openTab(tab);
  click(el('#refresh'), `refresh ${tab}`);
  await tick(110);
  assert.ok(el('#sectionTitle').textContent.trim(), `refresh kept ${tab} alive`);
}

assert.deepEqual(errors, [], 'no runtime errors');
console.log('✓ Runtime smoke test passed: 11 tabs, RU (EN) names, local owner portraits, perk-to-character navigation, favorites, modal stack, map viewer, hero route, browser Back and refresh.');
await dom.window.close();
