# Living Seasons Studio & Cinema Landing Template

> **Live Landing Demo:** https://demon-dn.github.io/living-seasons-studio/  
> **Live Visual Constructor (Studio):** https://demon-dn.github.io/living-seasons-studio/studio/  
> **Languages:** [English](#english) · [Русский](#русский)

A dark editorial Next.js 15 landing page template with **4-season Demon_DN Scroll-Scrubbing (V2)** and **Demon_DN Spatial Depth-3D (V3 · 2.5D)** backdrops, depth-occluded directional cursor-wind WebGL2 particles, bottom liquid-glass navigation dock, hardened BFF lead-intake SMTP API, and a **zero-dependency offline visual constructor (`studio.html`)** supporting **V1 (Photo), V2 (Cinema), V3 (2.5D Depth-3D), and 3D (`.glb` + HDRI + optional BYO Image-to-3D API)**.

---

## English

### Key Features

- **Demon_DN Scroll-Scrubbing Engine (V2 — Production Default):**
  - Automatically scrubs an all-keyframe (`-g 1`) AI timelapse video (`public/seasons/timelapse.mp4` / `.webm`) via damped scroll `video.currentTime`.
  - Ships with a built-in **Demon_DN Cinema Dolly Scrubber** over 4 photorealistic 1920×1080 WebP plates (`spring → summer → autumn → winter`) until you drop in your own video.
  - Transparent WebGL2 overlay renders 170 seasonal particles (petals, golden bokeh, autumn leaves, snowflakes) reacting physically to cursor wind velocity.
- **Demon_DN Spatial Depth-3D Engine (V3 · 2.5D — Parallel Preview via `V2 | V3` / `?v=3`):**
  - Uses a pixel-aligned grayscale depth map (`public/seasons/depth.webp` plus optional per-season `depth-{spring,summer,autumn,winter}.webp`) in a single WebGL2 context (2 draw calls).
  - 3-step stereo relief parallax (`<= 0.016`, zero watery lens distortion) paired with 170 wind particles that weave **behind and in front of** branches, blossoms, and fruit.
  - Built-in FPS watchdog and seamless auto-fallback to V2 on software GPUs or `prefers-reduced-motion`. See [docs/DEPTH_MAP_GUIDE.md](docs/DEPTH_MAP_GUIDE.md) to generate `depth.webp` in 30 seconds.
- **Offline Visual Constructor ([archive/v1-photo-engine/studio.html](archive/v1-photo-engine/studio.html)):**
  - Opens directly in Chrome/Edge by double-click — **V1, V2, and V3 (2.5D) work 100% offline with zero external requests**.
  - Supports **all 4 engines side-by-side**: **V1 (4-Photo WebGL2 FBM morph + Onion-Skin/Diff aligner)**, **V2 (MP4/WebM Demon_DN Scroll-Scrub + `ffmpeg -g 1`)**, **V3 (2.5D Depth-3D + `depth.webp` slot & bilingual guide)**, and **3D (`.glb` + Draco + HDRI + 4 scroll camera keyframes + optional RAM-only BYO Image-to-3D API for Tripo3D / Meshy / Local GPU)**.
  - Live **Content Editor** with Hero preview right over your canvas/video/3D stage + 1-click export of `agency.ts`, `scene.json` (v3), and standalone `backdrop-embed.html`.
  - **SMTP Lead-Intake Builder** (presets for Yandex, Mail.ru, Gmail, Custom SMTP) with validation and `.env` generator (passwords and BYO API keys are never saved to browser storage or project drafts).
  - The entire `archive/` directory is excluded from `tsconfig.json`, `eslint.config.mjs`, Next.js build, and `.dockerignore` — **only the lightweight production landing ships in Docker**.
- **Hardened Lead Intake API (`POST /api/lead`, `GET /api/health`):**
  - Strict `Origin`/`Host` allowlist, sliding-window IP rate limiter, 16 KB body cap, Zod validation, honeypot field, SMTP header-injection sanitization, `text/plain` Nodemailer delivery, strict CSP headers.
- **Tech Stack:** Next.js 15 (`output: "standalone"`), React 19, TypeScript (strict), Tailwind CSS v4, Three.js / WebGL2, Lenis, Zod, Nodemailer, Docker.

---

### Quick Start (Local Development)

Requires Node.js 22+.

```bash
npm install
npm run dev         # http://127.0.0.1:3010
```

Quality & build checks:

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # ESLint
npm test            # BFF API unit tests (node --test tests/api.test.mjs)
npm run build       # Production standalone build
```

---

### How to Customize via Studio & Re-Deploy to Production

The studio runs **locally on your computer** — it never ships to your production server.

1. **Open the constructor:** double-click `archive/v1-photo-engine/studio.html` in Chrome or Edge.
   - To resume a previous draft, open **Export → Open JSON** (`landing-studio-project.json`).
2. **Edit and export only what you changed:**
   - **Copy, brand, contacts & services:** open **Content** (live Hero preview over your background) → **Export → Download `agency.ts`** → replace `src/content/agency.ts`.
   - **4 seasonal photo plates:** open **Scene → V1 (4 Photos)** → drop 4 images → align them in **Alignment** (Onion-Skin / Difference + mouse drag) → **Export → 4× WebP (1920p)** → rename and replace `public/seasons/{spring,summer,autumn,winter}.webp`.
   - **AI timelapse video (V2):** generate 3 seamless transition clips (see [docs/VIDEO_TIMELAPSE.md](docs/VIDEO_TIMELAPSE.md)), preview your MP4/WebM inside **Scene → V2 (Cinema)**, encode as all-keyframe (`-g 1`) via `scripts/encode-timelapse.sh` or the copied `ffmpeg` command, and place `timelapse.mp4` (and/or `timelapse.webm`) into `public/seasons/`.
   - **Lead intake email (`.env`):** open **Mail**, pick an SMTP provider, enter `LEAD_TO_EMAIL` + SMTP app password, and click **Download `.env`**. **Never commit `.env` to Git.**
3. **Deploy to production (Docker):**
   - After updating `src/content/agency.ts` or `public/seasons/*`:
     ```bash
     git add .
     git commit -m "chore: update landing content and media"
     git push
     ```
     On your server:
     ```bash
     git pull --ff-only
     docker compose up -d --build
     ```
   - After updating **only `.env` (SMTP)** directly on your server (e.g. via `scp` or `nano`):
     ```bash
     docker compose up -d --force-recreate
     curl -sS http://127.0.0.1:3010/api/health
     ```
     Verify `"smtpConfigured": true` in the health JSON.

### Reusable Drop-In Components (`archive/v1-photo-engine/`)

- **V1 4-Photo Engine (zero-dependency):** copy `archive/v1-photo-engine/FourStageBackdrop.tsx`, `scene.json`, and 4 WebP plates — see [archive/v1-photo-engine/README.md](archive/v1-photo-engine/README.md).
- **3D `.glb` Stage (Variant 3B):** copy `archive/v1-photo-engine/GlbStageBackdrop.tsx`, your `.glb` model, and `scene.json` (v3) for Draco + HDRI + 4 scroll camera keyframes with poster fallback.

### Attribution & License

Released under the [LICENSE](LICENSE) (MIT with Mandatory Visible Attribution). **Keeping the footer attribution `created by ©demondn.ru 2026` is required** when deploying or redistributing this template.

---

## Русский

### Что внутри

- **Движок Demon_DN Scroll-Scrubbing (V2 — основной в продакшене):**
  - Плавно скраббит AI-таймлапс `public/seasons/timelapse.mp4` / `.webm` (all-keyframe `-g 1`) напрямую от скролла страницы.
  - Пока видео не добавлено, автоматически работает встроенный **Demon_DN Cinema Dolly Scrubber** по 4 фотореалистичным кадрам 1920×1080 (`Весна → Лето → Осень → Зима`).
  - Прозрачный WebGL2-слой рендерит 170 сезонных частиц (лепестки, золотое боке, осенние листья, снег), которые улетают строго по вектору движения курсора.
- **Движок Demon_DN Spatial Depth-3D (V3 · 2.5D — параллельное сравнение `V2 | V3` / `?v=3`):**
  - Использует ч/б карту глубины (`public/seasons/depth.webp` + опциональные сезонные `depth-{spring,summer,autumn,winter}.webp`) в одном WebGL2-контексте (2 draw-call'а).
  - 3-шаговый стерео relief-параллакс (`<= 0.016`, ноль «эффекта линзы») и 170 частиц ветра с честной 3D-окклюзией (пролетают **перед и за** ветками, цветами и плодами).
  - Встроенный FPS-watchdog и плавный откат на V2 на слабых GPU или при `prefers-reduced-motion`. Гайд создания `depth.webp` за 30 сек — [docs/DEPTH_MAP_GUIDE.md](docs/DEPTH_MAP_GUIDE.md).
- **Офлайн-конструктор ([archive/v1-photo-engine/studio.html](archive/v1-photo-engine/studio.html)):**
  - Открывается **двойным кликом в Chrome/Edge** — режимы **V1, V2 и V3 (2.5D) работают 100% офлайн без внешних запросов**.
  - Все **4 движка рядом**: **V1 (4 фото WebGL2 + выравнивание)**, **V2 (MP4/WebM Demon_DN Scroll-Scrub + `ffmpeg -g 1`)**, **V3 (2.5D Depth-3D + слот `depth.webp` и шпаргалка в «Гайде»)** и **3D (`.glb` + Draco + HDRI + 4 позы камеры на скролл + опциональный BYO Image-to-3D API Tripo3D / Meshy / Local GPU с ключом только в RAM)**.
  - Встроенный **редактор текстов** с живым превью Hero поверх фона и выгрузкой готового `agency.ts`, `scene.json` (v3) и автономного `backdrop-embed.html`.
  - **Настройка почты заявок (`.env`)** с пресетами Яндекс / Mail.ru / Gmail / Свой SMTP и валидацией (пароль SMTP и API-ключи никогда не сохраняются в браузере и черновиках).
  - Вся папка `archive/` исключена из `tsconfig.json`, `eslint.config.mjs`, сборки Next.js и `.dockerignore` — **в продакшн-контейнер Docker попадает только готовый лендинг**.
- **Безопасный BFF для заявок (`POST /api/lead`, `GET /api/health`):**
  - Проверка `Origin`/`Host`, IP rate-limit, лимит тела 16 КБ, Zod-валидация, honeypot, защита от SMTP header injection, отправка `text/plain` через Nodemailer, строгий CSP.

---

### Локальный запуск и проверка

Требуется Node.js 22+.

```bash
npm install
npm run dev         # http://127.0.0.1:3010
```

Проверка качества и сборка:

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # ESLint
npm test            # Тесты API (node --test tests/api.test.mjs)
npm run build       # Production standalone-сборка Next.js
```

---

### Как открыть конструктор, поправить сайт и снова задеплоить

Конструктор работает **локально на вашем ПК** — на боевой сервер он не деплоится.

1. **Откройте конструктор:** двойным кликом откройте `archive/v1-photo-engine/studio.html` в Chrome или Edge (внутри студии также есть встроенная вкладка **«Гайд»** на русском и английском).
   - Если ранее сохраняли черновик — нажмите `Экспорт → Открыть JSON`.
2. **Внесите правки и скачайте нужные файлы:**
   - **Тексты, бренд, контакты, услуги:** вкладка `Тексты` → `Экспорт → Скачать agency.ts` → замените `src/content/agency.ts`.
   - **Новые 4 фото-пластины:** вкладка `Фон → V1 · 4 фото` → загрузите и совместите слои в режиме `Выравнивание` → `Экспорт → 4× WebP (1920p)` → переименуйте и замените `public/seasons/{spring,summer,autumn,winter}.webp`.
   - **Своё AI-видео для V2:** сгенерируйте переходы по промптам из [docs/VIDEO_TIMELAPSE.md](docs/VIDEO_TIMELAPSE.md), проверьте скраббинг в `Фон → V2 · Кино`, перекодируйте с флагом `-g 1` через `scripts/encode-timelapse.sh` (или команду из студии) и положите `timelapse.mp4` / `.webm` в `public/seasons/`.
   - **Почта для заявок (`.env`):** вкладка `Почта` → выберите провайдера, укажите `LEAD_TO_EMAIL` и **пароль приложения** → **«Скачать .env»**. **Никогда не коммитьте `.env` в Git.**
3. **Выкатите обновление на сервер:**
   - **Если меняли `agency.ts` или файлы в `public/seasons/`:**
     На ПК:
     ```bash
     git add .
     git commit -m "chore: update landing content and media"
     git push
     ```
     На сервере (Docker):
     ```bash
     git pull --ff-only
     docker compose up -d --build
     ```
     *(На сервере с установленным CLI `pr` достаточно выполнить `pr update`.)*
   - **Если меняли только `.env` (почту):**
     Загрузите `.env` напрямую в корень проекта на сервере (`scp` или `nano`) и перезапустите контейнер:
     ```bash
     docker compose up -d --force-recreate
     curl -sS http://127.0.0.1:3010/api/health
     ```
     Убедитесь, что в ответе `"smtpConfigured": true`.

### Лицензия и подпись автора

Проект распространяется по лицензии [LICENSE](LICENSE) (MIT с обязательным сохранением подписи автора). При размещении шаблона на продакшене сохраняйте подпись футера `created by ©demondn.ru 2026`.
