# Локализация названий

Русские названия персонажей, перков, предметов, аддонов и подношений, а также
часть игровых описаний взяты из сообщества-поддерживаемого набора данных
[`flexeykinDev/dbd-perk-randomizer`](https://github.com/flexeykinDev/dbd-perk-randomizer).

- Лицензия: **MIT**. Полный текст — [`LICENSE-MIT.txt`](./LICENSE-MIT.txt).
- Copyright (c) 2026 flexeykinDev.
- Файлы в этой папке (`character-translations.ru.json`, `translations.ru.json`,
  `loadout-translations.ru.json`, `characters.json`, `perks.json`, `items.json`,
  `addons.json`, `offerings.json`, `description-ru-raw.json`,
  `loadout-description-ru-raw.json`) сохранены из `data/` upstream-репозитория.
- WebP-портреты из `public/characters/` того же репозитория сохранены в
  `assets/characters/`; отдельная атрибуция — `assets/characters/CREDITS.md`.
  Их локальные пути включены в `names-data.js` и кэш Service Worker.
- `scripts/build_name_data.mjs` превращает их в компактный `names-data.js`;
  runtime не обращается к GitHub. Кураторские названия из интерфейса имеют
  приоритет, чтобы один и тот же английский термин не менял перевод между
  карточками, досье, билдами и тир-листом.
- Переводы сообщества могут отличаться от официального русского клиента; это
  справочник, а не внутриигровой текст.

Исходные игровые данные и изображения также упомянуты в основном `README.md`.

Краткие описания отсутствовавших перков составлены по [DBD Wiki](https://deadbydaylight.wiki.gg/wiki/Perks), включая страницы Will to Live, Hex: Blood Favour, No Holds Barred, Hex: Fortune’s Fool, Scourge Hook: Weeping Wounds, Keep Them Waiting, See How They Run, Cull the Weak, Invocation: Weaving Spiders, Left Behind, Made for This, Troubleshooter, Bamboozle, Monitor & Abuse и Stridor. Перевод и сокращение — справочные, игровые патчи могут менять эффекты. Лицензионные иконки из `DanteASC4/dbd-assets` revision `b4364f68b27ba9eca92d065fa1fa2c310d72fe41`; права на игровые изображения принадлежат правообладателям.
