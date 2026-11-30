# QA SEO-ветки — 2026-11-30

## Локальные проверки

| Проверка | Результат |
|---|---|
| `npm run build` | Успешно: Vite, Express, копирование ресурсов, 25 HTML-файлов, sitemap на 28 URL |
| `npm run vercel-build` | Успешно: Vite, Vercel API bundle, копирование ресурсов, SSG; это сборка конфигурации, не staging-деплой |
| `npm run seo:check` | Успешно: метаданные, один H1, canonical, внутренние ссылки, JSON-LD-синтаксис, robots/sitemap, исключение черновиков |
| `node scripts/seo/visual-check.mjs` | Успешно после исправления H1 старых страниц и `noindex` fallback: 8 маршрутов × 4 ширины (360, 390, 768, 1280), без горизонтальной прокрутки; локальные вызовы `article_view`, `article_cta_click`, сохранение атрибуции и `generator_open` с ID статьи; 404 для неизвестного URL, 200 для robots/sitemap, `noindex` на 6 служебных путях; без авторизации защищённые API возвращают 401; безалкогольная генерация возвращает состав с 0 ABV в локальном MemoryStorage |
| `git diff --check` | Успешно; только предупреждения Git о переводе LF в CRLF |
| `npm run check` | Не проходит: 2221 TypeScript-ошибка по всему проекту; до изменений было 2226. Нельзя объявлять typecheck успешным. В затронутых существующих файлах также есть старые ошибки типов; новые SEO helper-файлы в показанной выборке ошибок отсутствуют. |

Использовался локальный production Express с `DATABASE_URL=''`, отдельным тестовым `SESSION_SECRET` и Puppeteer. Это не проверка production-БД и не staging Vercel. Снимки с ширины 390 находятся в `client/dist/seo-qa/` и не входят в репозиторий.

## Известные ограничения релиза

- Новый код `vercel.json` не проверен на staging. Там нужно подтвердить отдачу статических HTML, отсутствие общего SPA fallback, корректность API и нужных старых маршрутов.
- Публичный `https://cocktailomaker.ru/robots.txt` на повторной проверке 2026-11-30 возвращает 404; публичный sitemap — 200, неизвестный URL — 200 с SPA. Локальные исправления ещё не развёрнуты.
- Нет доступа к Google Search Console, Яндекс Вебмастеру, отладчику целей Метрики и production-деплою. Отправку событий, индексацию и реальные KPI не считать подтверждёнными.
- Не измерены Lighthouse/Core Web Vitals, Rich Results Test и регрессии авторизованных сценариев с реальной БД.
- Админка PostgreSQL содержит ранее обнаруженные проблемы с ролями и методами; контентный конвейер не зависит от неё.
- Дополнительные сезонные страницы и пилоты 20 кластеров требуют семантической, фактологической, редакционной и в ряде тем юридической проверки. Непроверенные факты не публиковались.

## Публикуемые сборкой адреса

`/`, `/catalog`, `/generator`, `/constructor`, `/recipe/1`…`/recipe/12`, `/articles/`, `/articles/category/create-your-own/`, `/articles/kak-podobrat-kokteyl-po-ingredientam/`, `/articles/kak-nastroit-proporcii-kokteylya/`, `/articles/kak-sostavit-novogodnyuyu-kartu-napitkov/`, `/collections/`, `/collections/new-year/`, `/about/`, `/editorial-policy/`. Существующие `/courses`, `/course/mixology-basics`, `/course/mixology-basics/module/1` включены в sitemap, но остаются React-страницами. Это список **локальной сборки**, не утверждение о наличии новых адресов на публичном домене.

## Порядок выпуска и отката

Сначала staging и список из `OWNER_ACTIONS.md`, затем согласованный production-деплой. После деплоя перепроверить HTTP-ответы, исходный HTML, ссылки, API и цели. При регрессии откатить deployment Vercel на предыдущую рабочую версию и зафиксировать причину в `IMPLEMENTATION_STATUS.md`; исторические инструкции `КРИТИЧЕСКИЙ_ОТКАТ_SEO.md` не изменялись.

## Повторная проверка после ошибки Vercel

Лог commit `2e99230` показал исключение обязательного `scripts/seo/build.mjs` правилом `.vercelignore`. Также правило `*.txt` исключало `robots.txt`. После правки `.vercelignore` локальная команда `npm run vercel-build` завершилась успешно: Vite, Vercel API bundle, копирование ресурсов и генерация 25 HTML-страниц/28 URL. `npm run seo:check` прошёл. Фактический повторный билд в облаке ещё не подтверждён.
