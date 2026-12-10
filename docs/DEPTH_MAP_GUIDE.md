# Карта глубины (`depth.webp`) для движка `V3 · 2.5D Depth-3D` / Depth Map Guide (EN + RU)

> **Demon_DN Spatial Depth-3D** превращает статичные фото-сезоны в объёмную 2.5D-сцену: камера мягко смещается в пространстве при движении курсора без «эффекта линзы», а частицы ветра (лепестки, боке, листья, снег) проходят **перед и за** ветками.

---

## RU — Как создать карту глубины за 30 секунд

### Требования к файлу
- **Имя и путь:** `public/seasons/depth.webp` (опционально можно положить сезонные карты `depth-spring.webp`, `depth-summer.webp`, `depth-autumn.webp`, `depth-winter.webp` — если их нет, движок автоматически использует единую `depth.webp`).
- **Разрешение:** строго 1-в-1 с исходными фото (например, `1920×1080`), попиксельное совпадение.
- **Кодировка яркости (Grayscale):**
  - **Белый (`#FFFFFF` / `1.0`)** — ближайший передний план (цветки, плоды, кончики веток).
  - **Серый (`#666666`–`#B8B8B8` / `0.4–0.7`)** — основная ветка и листва.
  - **Чёрный (`#000000` / `0.0`)** — глубокий фон (должен быть ровным чёрным без серой дымки).
- **Сглаживание краёв:** лёгкое размытие по Гауссу **`1.5–2.0 px`** — убирает «лесенки» и ореолы на резких границах при стерео-параллаксе.
- **Размер:** WebP `quality 85–88`, обычно `30–180 КБ`.

---

### Способ 1 — Бесплатно в браузере через Depth Anything V2 (30 секунд, рекомендуется)

1. Откройте [Depth Anything V2 на Hugging Face Spaces](https://huggingface.co/spaces/depth-anything/Depth-Anything-V2).
2. Загрузите ваше ключевое фото (например, `spring.webp` или `autumn.webp`) в поле **Input Image** и нажмите **Compute Depth**.
3. Скачайте файл из поля **Grayscale depth map** (НЕ цветную теплокарту, а именно чёрно-белую!).
4. *(Рекомендуется)* В любом редакторе (Photoshop / Photopea / GIMP / Squoosh):
   - Подтяните **Уровни (Levels)** так, чтобы тёмный фон стал чистым `#000000`, а ближайшие элементы — `#FFFFFF`.
   - Примените **Gaussian Blur 1.5–2 px**.
   - Экспортируйте как `depth.webp` (1920×1080, WebP quality ~86).
5. Положите файл в `public/seasons/depth.webp` (или перетащите в слот `depth.webp` в `studio.html` на вкладке `V3 · 2.5D`).

---

### Способ 2 — Локальный Python-скрипт (пакетная генерация + авто-сглаживание)

Подходит для точного локального расчёта на CPU/GPU без браузера (и для создания сразу 4 сезонных карт):

```bash
pip install torch transformers pillow numpy
```

```python
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from transformers import pipeline

depth_pipe = pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Large-hf")

def build_depth(src_path: str, out_path: str, blur_px: float = 1.8) -> None:
    src = Image.open(src_path).convert("RGB")
    raw = np.array(depth_pipe(src)["depth"].resize(src.size, Image.Resampling.BILINEAR), dtype=np.float32)

    # Прижимаем фон к чистому 0.0 и растягиваем передний план к 1.0
    lo, hi = np.percentile(raw, 10), np.percentile(raw, 99.8)
    norm = np.clip((raw - lo) / max(hi - lo, 1.0), 0.0, 1.0)

    depth_img = Image.fromarray(np.round(norm * 255).astype(np.uint8), mode="L")
    depth_img = depth_img.filter(ImageFilter.GaussianBlur(radius=blur_px))
    depth_img.save(out_path, format="WEBP", quality=86, method=6)
    print(f"Saved {out_path} ({Path(out_path).stat().st_size} bytes)")

build_depth("public/seasons/autumn.webp", "public/seasons/depth.webp")
```

---

### Способ 3 — Adobe Photoshop (Neural Filters → Depth Blur)

1. Откройте исходное фото в Photoshop (`1920×1080`).
2. Меню **Filter → Neural Filters → Depth Blur**.
3. Поставьте галочку **Output depth map only** (Вывести только карту глубины) → **OK**.
4. Убедитесь, что передний план **белый**, а фон **чёрный** (если наоборот — нажмите `Ctrl+I` / `Cmd+I` для инверсии).
5. Примените **Filter → Blur → Gaussian Blur** радиусом `1.5–2 px` и сохраните в WebP как `depth.webp`.

---

## EN — How to Create a Depth Map (`depth.webp`) in 30 Seconds

### File Requirements
- **Filename & path:** `public/seasons/depth.webp` (optional per-season maps `depth-spring.webp`, `depth-summer.webp`, `depth-autumn.webp`, `depth-winter.webp` are supported with automatic fallback to `depth.webp`).
- **Resolution:** exact pixel-aligned match to your stage photos (e.g. `1920×1080`).
- **Grayscale convention:**
  - **White (`#FFFFFF` / `1.0`)** — nearest foreground (blossoms, apples, front twigs).
  - **Mid-gray (`0.4–0.7`)** — main branch & mid foliage.
  - **Black (`#000000` / `0.0`)** — deep backdrop (clamped cleanly to pure black).
- **Edge smoothing:** `1.5–2.0 px` Gaussian blur prevents relief-parallax halo tearing on high-contrast silhouettes.
- **Target size:** WebP `quality 85–88` (`~30–180 KB`).

---

### Method 1 — Free Online via Depth Anything V2 (30 sec, Recommended)

1. Open [Depth Anything V2 on Hugging Face Spaces](https://huggingface.co/spaces/depth-anything/Depth-Anything-V2).
2. Upload your main stage photo (e.g. `spring.webp` or `autumn.webp`) and click **Compute Depth**.
3. Download the **Grayscale depth map** file (not the colorized heatmap).
4. *(Recommended)* In Photopea / Photoshop / GIMP:
   - Adjust **Levels** so deep background is pure `#000000` and closest foreground highlights reach `#FFFFFF`.
   - Apply **Gaussian Blur (1.5–2 px)**.
   - Export as `depth.webp` (`1920×1080`, WebP quality ~86).
5. Save to `public/seasons/depth.webp` or drop it into the `V3 · 2.5D` slot in `studio.html`.

---

### Method 2 — Local Python Script (`transformers` + Pillow)

Run the Python snippet in the RU section above (`depth-anything/Depth-Anything-V2-Large-hf`). It automatically normalizes the black background floor, applies `1.8 px` Gaussian smoothing, and exports a compact `depth.webp`.

---

### Method 3 — Adobe Photoshop (`Depth Blur`)

1. Open your photo in Photoshop (`1920×1080`).
2. Go to **Filter → Neural Filters → Depth Blur** and enable **Output depth map only**.
3. Verify white = near and black = far (invert with `Ctrl+I` / `Cmd+I` if reversed).
4. Apply **Gaussian Blur (1.5–2 px)** and export as `depth.webp`.

---

*Demon_DN Spatial Depth-3D · created by ©demondn.ru 2026*
