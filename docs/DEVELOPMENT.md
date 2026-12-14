# Разработка StitchVue

Команды и структура репозитория. Навигация: [`INDEX.md`](INDEX.md). Архитектура: [`ARCHITECTURE.md`](ARCHITECTURE.md). Краткий engineering overview (EN): [`ENGINEERING.md`](ENGINEERING.md). Безопасный рефакторинг: [`refactoring/TASK_HANDOFF.md`](refactoring/TASK_HANDOFF.md), шаблон [`refactoring/TASK_TEMPLATE.md`](refactoring/TASK_TEMPLATE.md).

## Git: один checkout, много веток

Рабочий процесс — один клон репозитория и обычные ветки (`feat/*`, `fix/*`, `refactor/*`, `chore/*`, `docs/*`), без дополнительных worktree/клонов «для изоляции». Перед сменой ветки — чистый `git status` или явное согласование незакоммиченных изменений. Внутренние правила для AI-агентов (если используете Cursor): [`.cursor/rules/`](../.cursor/rules/).

## Требования для разработки на Windows

- **Node.js 22** и npm: эта версия закреплена в [CI](../.github/workflows/ci.yml). Проверьте `node --version` и `npm --version`.
- **Rust stable** и MSVC target `x86_64-pc-windows-msvc`: проверьте `rustc --version` и `rustup target list --installed`.
- **Microsoft C++ Build Tools** с компонентом **Desktop development with C++** и **Microsoft Edge WebView2 Runtime**. Это [требования Tauri для Windows](https://v2.tauri.app/start/prerequisites/#windows).

## Запуск

```text
npm ci
npm run tauri dev
```

`npm ci` устанавливает версии из `package-lock.json`. Первая сборка Rust может занять несколько минут. Только Vite (без Tauri): `npm run dev`; в этом режиме нативные команды Tauri недоступны, поэтому он не заменяет проверку desktop-приложения.

## Проверки

| Команда | Назначение |
|---------|------------|
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` / `npm run test:full` | Все `src/**/*.test.ts` через `scripts/run-frontend-tests.mjs` |
| `npm run test:critical` | Инварианты I1–I8 (список в скрипте) |
| `npm run i18n-check` | Согласованность локалей |
| `npm run task-check -- <path/to/TASK.md>` | Lint / гейты задачи рефакторинга |
| `npm run task-check-test` | Тесты скрипта `refactor-task-check` |
| `npm run build` | `tsc` + Vite production build |
| `npm run tauri build` | Production-сборка NSIS установщика для Windows x64 (конфигурация `src-tauri/tauri.conf.json`) |

Полный Rust gate, используемый CI: `cargo test --manifest-path src-tauri/Cargo.toml --locked`. Для адресной разработки можно запускать `cargo check` или выбранный тест из `src-tauri/`. Публичные подписанные сборки создаёт [release workflow](../.github/workflows/release.yml); локальная сборка требует настроенного ключа подписи updater, если включено создание подписанных артефактов.

## Адресные тесты

Полный `npm test` обнаруживает все `*.test.ts` под `src/`. Для одного файла:

```text
node --experimental-strip-types --test path/to/file.test.ts
```

```text
node --experimental-strip-types --test src/features/gallery/lib/directory/directorySession.test.ts
```

Примеры критичных тестов: `directorySession.test.ts`, `galleryOrder.test.ts`, `folderOrder.test.ts`, `favoriteOptimistic*.test.ts`, `removeFavoritesBatch.test.ts`.

Гейты задачи: `node scripts/refactor-task-check.mjs docs/refactoring/tasks/TASK-….md --preflight` / `--auth` / `--strict` / `--seal` — см. HANDOFF.

## Структура каталогов

```text
src/                 React (app, pages, widgets, features, entities, shared)
src-tauri/src/       Rust (lib, commands, pipeline, thumbnail, cache, scanner, file_ops, …)
docs/                Техническая документация (этот каталог)
docs/refactoring/    Процесс безопасного рефакторинга
docs/stabilization/  Журнал багов и smoke-заметки
.cursor/             Опционально: правила/skills для AI-ассистентов в Cursor
scripts/             node-утилиты (task-check, i18n-check)
```

## Документация

| Файл | Содержание |
|------|------------|
| [`ENGINEERING.md`](ENGINEERING.md) | Краткий case study (EN) |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Модули и потоки |
| [`INVARIANTS.md`](INVARIANTS.md) | Бизнес-инварианты |
| [`IPC.md`](IPC.md) | Команды и события |
| [`DEVELOPMENT.md`](DEVELOPMENT.md) | Этот файл |
| [`INDEX.md`](INDEX.md) | Навигация по актуальным руководствам и историческим материалам |
| [`USER_GUIDE.md`](USER_GUIDE.md) | Использование приложения (EN) |
| [`stabilization/BUGS.md`](stabilization/BUGS.md) | Maintainer bug journal |
| [`refactoring/TASK_HANDOFF.md`](refactoring/TASK_HANDOFF.md) | Гейты рефакторинга |

После архитектурных изменений обновлять docs через skill `docs-sync` (пути в `.cursor/skills/docs-sync/SKILL.md`).
