# Развивайка · карта проекта

Начни с Git root, origin, ветки и статуса. Открывай файлы по задаче.
Историю ищи через `rg -n "тема" MEMORY.md`, затем читай нужный диапазон.
README.md и design/ открывай по теме. Полный журнал для старта не нужен.

## Каталог и учебные игры
- `webapp/frontend/index.html` — оболочка Mini App и подключение ресурсов.
- `webapp/frontend/js/hub.js`, `webapp/frontend/js/games.js` — хаб, состояние и каталог кампаний.
- `webapp/frontend/js/puzzles.js` — учебные головоломки и задания.
- `webapp/backend/puzzles_server.py` — серверная проверка головоломок.
- Проверки — `node tests/puzzles.cjs`, `node tests/catalog-lazy-ui.mjs`
  (вторая требует QA-сервер и Playwright, см. начало файла).

## Шахматы и карты
- `webapp/frontend/js/chess-mode.js` — ход, выбор соперника и сохранение.
  Шахматная библиотека и Stockfish лежат в `webapp/frontend/vendor/`.
- `webapp/frontend/js/card-games.js`, `webapp/frontend/js/card-room.js` — карточные экраны.
  Правила находятся в `webapp/frontend/js/cards/`, покер — в `webapp/frontend/js/poker-mode.js`
  и `webapp/backend/poker.py`.
- Проверки — `node tests/durak-engine.mjs`, `node tests/blackjack-engine.mjs`.
  Для загрузки шахмат — браузерный `tests/catalog-lazy-ui.mjs`.

## Люмен и аркады
- `webapp/frontend/js/lumen-mode.js` — вход в Люмен.
  `webapp/frontend/js/lumen/menu-entry.mjs` и `webapp/frontend/js/lumen/menu.mjs` — меню.
- `webapp/frontend/js/lumen/game.mjs` — запуск и продолжение экспедиции.
  `webapp/frontend/js/lumen/engine.mjs` — симуляция, сериализация и восстановление.
- Проверки — `node tests/lumen-engine.mjs`, `node tests/lumen-castle-run.mjs`.
  UI-сценарии лежат в `tests/lumen-*-ui.js` и `tests/browser-lumen-*.mjs`.
- `webapp/frontend/js/neon-frontier-mode.mjs` и `webapp/frontend/js/neon-frontier/` — аркада.
  `webapp/frontend/js/pixel-hop-mode.js` — Pixel Hop. `webapp/frontend/js/specimen-mode.js` и `webapp/frontend/js/specimen/` —
  «Нулевой образец».
- Проверки — `node tests/neon-frontier.mjs`, `node tests/specimen-engine.mjs`.

## Питон-станция и backend
- `webapp/frontend/js/python-station-mode.mjs`, `webapp/frontend/js/python-course-mode.mjs` —
  экраны станции и курса. `webapp/frontend/js/python-station/course-catalog.mjs` — каталог курса,
  `webapp/frontend/js/python-station/course-worker.mjs` — запуск в worker.
- Проверки — `node tests/python-station.mjs`, `node tests/python-course.mjs`.
- `webapp/backend/main.py` — вход FastAPI, `webapp/backend/platform.py` — платформа,
  `webapp/backend/database.py` — хранение, `webapp/backend/realtime.py` — соединения, `webapp/backend/social.py` — общение.
- Проверки — `python -m unittest discover -s tests -p test_platform.py -v`,
  `python -m unittest discover -s tests -p test_progress.py -v`.

## Навигационный пилот
- Graphify 0.9.61, локальный AST, 263 файла. Для хода шахмат граф связал
  `computerMove` с `persist` и `finishIfNeeded`, но ошибочно связал
  `move` с `restore` из-за совпадения имени метода.
- Для продолжения Люмена граф нашёл `resume → launchRun → restore`.
  Вызовы и строки сверены с `webapp/frontend/js/lumen/game.mjs`.
- Запрос «convoy test» дал посторонние тесты. `rg -n -i 'convoy|конвой' tests webapp`
  не нашёл теста, только реплики сюжета. Для этих задач достаточно `rg`.
- У CLI 0.9.61 запрос не принимает глубину, `--depth 1` игнорируется.
  Проверка глубины 1 выполнена через локальный API. Экономия лимита не измерялась.
