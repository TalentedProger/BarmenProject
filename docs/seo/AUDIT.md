# Аудит исходного проекта — 2026-11-30

## Репозиторий

- Клиент: React 18, Vite 5, TypeScript, Wouter, Zustand, TanStack Query, Tailwind/Radix. Текущий рендеринг — CSR; серверный HTML страниц не формируется. Маршруты заданы в `client/src/App.tsx`.
- Сервер: Express 4 и TypeScript, Vercel serverless entry в `api/index.js` и `server/vercel-entry.ts`; PostgreSQL/Neon через Drizzle при `DATABASE_URL=postgresql...`, иначе `MemoryStorage`. Схема — `shared/schema.ts`.
- Пакетный менеджер: npm (`package-lock.json`). Сборка: `npm run vercel-build`, обычная `npm run build`, проверка типов: `npm run check`. В `package.json` нет lint и test scripts. CI-файлов в `.github` не обнаружено.
- UI: существующие шапка/подвал, тёмные цвета `--night-blue`, `--graphite`, `--neon-turquoise`, `--neon-purple` в `client/src/index.css`. Страницы lazy-loaded, кроме landing. Изображения в `attached_assets` и `client/public`.
- Маршруты: `/`, `/auth`, `/home`, `/constructor`, `/generator`, `/catalog`, `/profile`, `/favorites`, `/recipe/:id` (12 статических рецептов), `/user-recipe/:id` (API), `/admin`, `/courses`, `/course/mixology-basics`, `/course/mixology-basics/module/:moduleId`. Для модулей реализован только №1. Журнала, статей, публичного справочника и коллекций нет.
- Статический каталог — `client/src/data/cocktails.ts`; полные карточки — `cocktails-full.ts`. Пользовательские рецепты и ингредиенты — API и `server/storage.ts`. В production GET `/api/ingredients` вернул 898 элементов на момент проверки; это не число опубликованных рецептов.
- Генератор `server/cocktail-generator-enhanced.ts` алгоритмический: режимы, фильтры, ID ингредиентов, профиль вкуса. Конструктор хранит текущий рецепт в Zustand. URL-preset ни один из инструментов сейчас не читает. Для статического рецепта нет структурированного ID ингредиентов, только строки состава.
- Авторизация: локальная и опциональная Google OAuth; сессии. Админка присутствует, но поле `role` отсутствует в `shared/schema.ts`, а часть нужных методов PostgresStorage не реализована. Её нельзя считать готовой CMS.

## SEO и аналитика в коде

- `client/index.html`: общий title/description/canonical на главную, Open Graph, JSON-LD WebSite, Яндекс Метрика ID `106880970`. HTML до JavaScript содержит лишь `noscript` и загрузчик, а не содержимое страниц.
- `client/src/components/RecipeMeta.tsx` и `RecipeStructuredData.tsx` меняют head после запуска JS. В RecipeStructuredData заданы `datePublished` как текущая дата и время приготовления по умолчанию; эти значения нельзя переносить в новые страницы как проверенные факты.
- `client/public/robots.txt` и `sitemap.xml` существуют. Sitemap перечисляет модули курса 2–12, хотя реализован только первый; генератор sitemap подставляет текущую дату как `lastmod` для статических страниц. Индексацию этих URL нужно пересмотреть без потери существующих адресов.
- `vercel.json` содержит редиректы алиасов, `X-Robots-Tag` для www/vercel.app, SPA rewrite и CSP. Есть документ `КРИТИЧЕСКИЙ_ОТКАТ_SEO.md` с историей отката конфликтующих SEO-изменений.
- Доступ к кабинетам Google Search Console, Яндекс Вебмастер и Метрики не подтверждён. Базовые показы, клики, CTR, позиции, органические визиты и Core Web Vitals: **нет доступа/не измерено**.

## Наблюдение публичного домена

Проверено read-only запросами `curl.exe` 2026-11-30; состояние deployment может отличаться от текущего checkout.

| URL | Ответ | Наблюдение |
|---|---:|---|
| `https://cocktailomaker.ru/` | 200 | HTML 24002 байт |
| `https://cocktailomaker.ru/catalog` | 200 | Та же длина SPA-оболочки |
| `https://cocktailomaker.ru/recipe/1` | 200 | Та же длина SPA-оболочки |
| `https://cocktailomaker.ru/nonexistent-seo-audit-12345` | 200 | Неизвестный URL не отдаёт HTTP 404 |
| `https://cocktailomaker.ru/robots.txt` | 404 | P0: файл из репозитория недоступен на публичном домене |
| `https://cocktailomaker.ru/sitemap.xml` | 200 | XML доступен, корректность URL требует проверки |
| `https://www.cocktailomaker.ru/` | 200 | Ответ содержит `X-Robots-Tag: noindex, nofollow`; серверный редирект не наблюдался |

Отрендеренный DOM в браузере, мобильные метрики Lighthouse/CrUX, Google Rich Results Test и поведение авторизованных сценариев в production пока **не проверены**. HTTP 200 для главной и read-only API не доказывает исправность интерактивных сценариев.

## Приоритеты и архитектурное решение

- **P0:** отсутствие полноценного HTML на публичных маршрутах; 200 для неизвестного URL; production `robots.txt` 404; потенциально незащищённые PUT/DELETE рецептов и POST ингредиентов/типов бокалов в `server/routes.ts`. Последнее является существующей проблемой и требует отдельного исправления до расширения публичного UGC.
- **P1:** неверные/неподтверждённые поля JSON-LD, статические canonical на SPA-маршрутах, sitemap с нереализованными модулями и неверным `lastmod`, отсутствие URL-preset и сквозной атрибуции.
- **P2:** неполная админка, несвязанные избранное статических и пользовательских рецептов, устаревшие SEO-отчёты, потенциально битые ссылки подвала.
- Новые информационные страницы целесообразно предварительно генерировать в статические HTML при сборке Vite. Это сохраняет React-приложение и существующие URL без миграции на другой фреймворк. В рабочей ветке изменён `vercel.json`, чтобы убрать общий SPA rewrite; это изменение исходного кода требует staging-проверки до production-релиза.

## Планируемые области изменений

`scripts/seo/`, контентный каталог `content/seo/`, `client/public/` (стили/robots/sitemap), ссылки в существующих компонентах, URL-preset в `client/src/pages/generator.tsx` и `constructor.tsx`, аналитический helper, пакетные команды, документация `docs/seo/`. Существующие данные пользователей и БД не менять без миграционного плана.
