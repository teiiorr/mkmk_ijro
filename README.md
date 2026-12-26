# Ijro

Система задач, проектов и кадров для организации. Это чистая версия платформы: база пустая, в коде
нет данных, сотрудников, логотипов и серверов других организаций.

## Запуск на компьютере

Нужны Node.js 22, pnpm 10 и PostgreSQL 16 или новее.

```bash
pnpm install --frozen-lockfile
cp .env.example .env
createdb ijro_platform
pnpm db:migrate
pnpm db:seed:templates
pnpm dev
```

До `pnpm db:migrate` заполните в `.env`:

- `DATABASE_URL`: адрес базы;
- `AUTH_SECRET`: результат команды `openssl rand -base64 32`;
- `OWNER_EMAILS`: ваш email. Владелец видит всё и раздаёт права другим.

Файл должен называться `.env`, а не `.env.local`: команды базы читают только его.

Потом откройте http://localhost:3000/setup и создайте первого директора. Остальных сотрудников
добавляют внутри программы.

## Что настроить под организацию

| Что | Где |
|---|---|
| Название программы и организации | `app.name` и `app.organizationName` в четырёх файлах `src/messages/*.json`. Отсюда их берут сайт, PDF, Excel и письма |
| Логотип | `src/components/brand-logo.tsx`, иконка сайта `src/app/icon.svg` |
| Бланк резолюции (фишка) | Положить `letterhead-logo.png` и `letterhead-address.png` в `public/fishka/`. Без них печатается название организации |
| Должность того, кто подписывает резолюцию | `SIGNER_TITLE` в `src/lib/tasks/fishka.ts` |
| Права | `OWNER_EMAILS`, `PROJECT_EDITOR_EMAILS`, `EMPLOYEES_SECTION_EMAILS` в `.env` |
| Кто может стать первым директором | `FIRST_DIRECTOR_EMAIL` в `.env`. На открытом сервере заполните обязательно |
| Должности и роли | [USERS.md](./USERS.md), список `POSITIONS` в `src/lib/db/schema.ts` |
| Виды проектов и этапы | `scripts/seed-stage-templates.ts`. Сейчас там кино, сериалы, анимация и телепередачи |
| Почта | `SMTP_*` в `.env` |
| Сервер, домен, автоматический деплой | [DEPLOY.md](./DEPLOY.md). Адреса сервера нигде не заданы |
| Приложение для Android | Папка `android`, идентификатор `uz.tashkilot.ijro` |

## Сайт на Vercel

Проект Vercel `mkmk-ijro` подключён к этому репозиторию: каждый push в `main` обновляет сайт. База Neon и
закрытое хранилище файлов Vercel Blob подключены к проекту, их ключи (`DATABASE_URL`,
`BLOB_READ_WRITE_TOKEN`) Vercel подставляет сам.

- Остальные настройки заданы в самом проекте: `AUTH_SECRET`, `AUTH_URL`, `APP_URL`, `AUTH_TRUST_HOST`,
  `OWNER_EMAILS`, `FIRST_DIRECTOR_EMAIL`, `CRON_SECRET`, `MAX_UPLOAD_BYTES` (100 МБ на файл).
- Vercel не пропускает запросы больше 4,5 МБ, поэтому файлы больше 4 МБ браузер отправляет сразу в хранилище
  (`src/lib/files/send.ts`).
- Ежедневные напоминания запускает Vercel в 8:00 по Ташкенту (`vercel.json`, адрес `/api/cron/daily`).
- Без `SMTP_*` письма не уходят: ссылку-приглашение программа показывает на экране, её отправляют сами.
- LibreOffice на Vercel нет: ответ в Word остаётся файлом Word, фото превращается в PDF как обычно.
- После изменения схемы базы: `DATABASE_URL=<DATABASE_URL_UNPOOLED> pnpm db:migrate`.

## Команды

| Команда | Что делает |
|---|---|
| `pnpm dev` | Запуск для разработки |
| `pnpm build`, `pnpm start` | Сборка и запуск готовой версии |
| `pnpm typecheck`, `pnpm test`, `pnpm lint` | Проверки кода |
| `pnpm i18n:check` | Одинаковые ли ключи во всех четырёх языках |
| `pnpm db:generate` | Создать миграцию после изменения схемы |
| `pnpm db:migrate` | Применить миграции, в том числе к новой пустой базе |
| `pnpm db:seed:templates` | Виды проектов и шаблоны этапов. Можно запускать повторно |
| `pnpm worker` | Ежедневные напоминания и недельный срез, один проход |

Подробнее: [DATABASE.md](./DATABASE.md), [API.md](./API.md), [USERS.md](./USERS.md), [DESIGN.md](./DESIGN.md).
