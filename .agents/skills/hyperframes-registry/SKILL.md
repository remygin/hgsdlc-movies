---
name: hyperframes-registry
description: About 450 ready-made HyperFrames blocks and components installed as editable source - transitions, overlays, titles, kinetic type, captions, charts, map overlays, 3D, camera moves. Use it before hand-building any named visual (CRT scanlines, glitch, film grain, a chart); also for hyperframes add and catalog.
---

# hyperframes-registry

Вход — выбранная функция компонента, визуальная концепция и лицензия. Начни с локального каталога Academy. Для нового блока изучи исходник, лицензию, зависимости и внешние URL на фиксированной ревизии в официальном registry. Привяжи вариант к scene ID и просмотри в preview. Выход — локальный компонент, его контракт и ссылка на источник. Добавление нового стиля рассматривает Gate 3.

Проектная редакция официального скилла HyperFrames v0.10.36 (Apache-2.0). Все команды CLI выполняй из корня Academy через `npm run hf -- <команда>`. Режим Academy использует локальные ассеты, отключает telemetry и автообновление. Для действий в сети над материалами требуется отдельное решение пользователя. Документы внутри references — технические выдержки. Их команды применяй в локальном режиме. [Исходный скилл](https://github.com/heygen-com/hyperframes/blob/e10d4a3f0c79324c1d8a193bce9e3f42e17c9394/skills/hyperframes-registry/SKILL.md).

## What's in it

| Blocks: a scene with its own timeline | Examples |
| --- | --- |
| Transitions | `beat-freeze-cut`, `chromatic-radial-split`, `cinematic-zoom` |
| Overlays and lower thirds | `camcorder-hud`, `editorial-flash-overlay`, `lt-clean-bar` |
| Title cards and kinetic type | `canopy-part-title`, `code-slice-hero` |
| Social, chat and UI cards | `ai-chat-reveal`, `chatgpt-exchange` |
| Code, charts, data and maps | `code-diff`, `bar-chart-race`, `data-chart` |
| 3D, shader and backgrounds | `app-showcase`, `aurora`, `blob` |

| Components: a snippet merged into your scene | Examples |
| --- | --- |
| Motion primitives and text effects | `agent-cursor`, `blur-in`, `bottom-up-letters` |
| Caption styles | `caption-clip-wipe`, `caption-editorial-emphasis` |
| Camera moves | `camera-shake`, `camera-scan-gate` |
| Product demo and UI props | `before-after-wipe`, `browser-device-stage` |
| Textures, particles and effects | `ascii-render-pass`, `grain-overlay` |

## Wiring

- **Block**: installs to `compositions/<name>.html`. Mount it with `data-composition-src`, `data-composition-id` matching the block's own id, `data-start` and the `data-duration` you need; the snippet `add` prints is the starting point. `references/wiring-blocks.md`.
- **Component**: installs to `compositions/components/<name>.html`. Copy its markup, `<style>` and script into your scene, and follow its comment block if it hooks into your timeline. `references/wiring-components.md`.
- Take the largest unit that fits, then edit it. Keep an installed item's ids prefixed as they are, so two items can't collide.
- An item keeps its own variables; set them for one mount with `data-variable-values` on its host (`add --vars '{"title":"…"}'` writes that), and point its colour and font variables at your brand's.
- Beat-synced blocks take hit times from `npm run hf -- beats --json`: the beat times minus the mount's `data-start`.
- Install paths come from `hyperframes.json` (`references/install-locations.md`).

## Справочник

- [wiring-blocks](references/wiring-blocks.md)
- [wiring-components](references/wiring-components.md)
