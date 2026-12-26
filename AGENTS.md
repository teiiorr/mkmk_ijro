<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Проект

Чистая версия платформы «Ijro» для новой организации. Название, логотип, домен и сервер ещё не заданы:
список того, что настроить, в `README.md`.

- Тексты интерфейса на четырёх языках: новый ключ добавляй во все файлы `src/messages/*.json`.
- Схема базы: правь `src/lib/db/schema.ts`, затем `pnpm db:generate` и `pnpm db:migrate`. Начальная миграция одна, `drizzle/migrations/0000_init.sql`.
- Права по конкретным людям задаются в `.env`, не в коде.
- Правила интерфейса: `DESIGN.md`.
- Перед коммитом: `pnpm typecheck`, `pnpm test`, `pnpm i18n:check`, `pnpm build`.
