# AI-видео таймлапс 4 сезонов для Версии 2 (`V2 · Кино`)

Версия 2 (`LivingVideoScrub.tsx`) уже работает из коробки с **Demon_DN Scroll-Scrubbing** по 4 `.webp` кадрам и автоматически переключится на **настоящее AI-видео**, как только в `public/seasons/` появятся файлы:

- `public/seasons/timelapse.mp4` *(H.264 all-keyframe, для Safari / iOS / Chrome)*
- `public/seasons/timelapse.webm` *(VP9 all-keyframe, компактный для Chrome / Firefox — опционально)*

---

## 1. Как сгенерировать бесшовный таймлапс в Gemini (Veo) по твоим 4 фото

В Veo / Kling / Runway используй режим **First Frame → Last Frame (Начальный кадр → Конечный кадр)** на твоих готовых исходниках `public/seasons/{spring,summer,autumn,winter}.jpg` — достаточно **3 коротких клипа** по 4–5 секунд:

### Клип 1 — `clip1_spring_summer.mp4`
- **Start Frame:** `spring.jpg`
- **End Frame:** `summer.jpg`
- **Промпт:**
```text
Seamless macro nature time-lapse photography, locked tripod camera, zero camera shake.
From the exact starting frame to the exact ending frame: delicate white-pink apple blossoms gently shed their petals on a soft breeze while lush green leaves expand and small natural green apples gradually swell and ripen beneath the exact same dark bark branch.
Keep the left 45% pure deep obsidian black studio backdrop (#090B0A) completely untouched. Warm golden upper-right rim lighting, natural depth-of-field bokeh, smooth continuous biological growth, 24fps cinema film.
```

### Клип 2 — `clip2_summer_autumn.mp4`
- **Start Frame:** `summer.jpg`
- **End Frame:** `autumn.jpg`
- **Промпт:**
```text
Seamless macro nature time-lapse photography, locked tripod camera, zero camera shake.
From the exact starting frame to the exact ending frame: rich green summer leaves smoothly transform into glowing golden-amber and copper autumn foliage, while every hanging green apple swells slightly and blushes into deeply glossy, dew-covered ruby-crimson ripeness in its exact same position.
Keep the left 45% pure deep obsidian black studio backdrop (#090B0A) untouched. Warm amber cinema rim light from upper-right, subtle floating golden dust motes.
```

### Клип 3 — `clip3_autumn_winter.mp4`
- **Start Frame:** `autumn.jpg`
- **End Frame:** `winter.jpg`
- **Промпт:**
```text
Seamless macro nature time-lapse photography, locked tripod camera, zero camera shake.
From the exact starting frame to the exact ending frame: vibrant golden-red autumn leaves and ripe crimson apples gently detach and drift off into the dark breeze until the exact same sculpted dark wooden twigs are completely bare; the warm amber backlight cools smoothly into serene moonlit silver-blue as soft snowflakes fall and realistic crystalline white snow caps gradually accumulate along the upper edges of the bare branches.
Keep the left 45% pure deep obsidian black studio backdrop (#090B0A) untouched.
```

---

## 2. Склейка и кодирование под Demon_DN Scroll-Scrubbing (ключевой кадр на каждый фрейм!)

Обычный `.mp4` при обратном скролле дёргается, потому что ключевой кадр стоит раз в 5 секунд. Скрипт `scripts/encode-timelapse.sh` склеивает 3 клипа (или кодирует 1 готовый файл) с параметром `-g 1` (**all-intra keyframe** — мгновенный плавный скролл вперёд и назад на 60 FPS):

```bash
# На сервере (или любой машине с ffmpeg):
# 1) Если сгенерировал 3 клипа:
bash scripts/encode-timelapse.sh clip1_spring_summer.mp4 clip2_summer_autumn.mp4 clip3_autumn_winter.mp4

# 2) Или если у тебя 1 готовый ролик:
bash scripts/encode-timelapse.sh my_seasons.mp4
```

Скрипт сам сохранит готовые файлы в:
- `public/seasons/timelapse.mp4`
- `public/seasons/timelapse.webm`

После этого просто пересобери контейнер (`docker compose up -d --build`) — `timelapse.ts` автоматически обнаружит видеофайлы, и движок начнёт скраббить настоящее AI-видео!
