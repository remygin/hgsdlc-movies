---
name: hyperframes
description: Read first to make, edit, animate or render any video with HyperFrames (HTML rendered to video), including launch films, explainers, music videos, charts, maps, vertical clips, title cards, captions and overlays. Holds the render contract, the work loop and what each kind of video needs.
---

# hyperframes

Для [чернового аниматика](../../../docs/production-workflow.md#черновой-аниматик) до Gate 2 используйте предварительный план всех сцен и тайминг локальной записи. Для пробы к Gate 3 берите характерную сцену принятого фильма. Для чистового монтажа нужны одобренные раскадровка и направление, план монтажа и локальные ассеты по [процессу Academy](../../../docs/production-workflow.md). Выход — index.html, вложенные сцены, шрифты и медиа, которые собираются воспроизводимо. Зарегистрируй timeline после построения и проверь seek на нескольких отметках. Готовность подтверждают локальный check, кадры и видимый результат на временной шкале.

Проектная редакция HyperFrames v0.10.36 (Apache-2.0). Соблюдайте [общие правила локального запуска](../../../docs/hyperframes.md#зафиксированное-окружение). [Исходный скилл](https://github.com/heygen-com/hyperframes/blob/e10d4a3f0c79324c1d8a193bce9e3f42e17c9394/skills/hyperframes/SKILL.md).

## Contract

`npm run hf -- check --json` reports most violations with a `Fix:` line.

1. Every timed element has `class="clip"`, `data-start` and `data-duration` in seconds, and shows over `[start, start + duration)`: land an end state just before its end. `data-track-index` is only a Studio lane (clips that never overlap share one: `references/format.md`); paint order is `z-index`.
2. The video's length is the root's `data-duration`: overrun is cut, an early end holds the last frame.
3. Each composition builds one paused timeline and registers it after its tweens: `window.__timelines["<data-composition-id>"] = tl`.
4. No `Date.now()`, unseeded `Math.random()`, network fetches, timers or `repeat: -1`. Everything visible is a function of timeline time.
5. Never tween `display`, `visibility` or `autoAlpha` on a `.clip`; animate a child. Nested layers hide by `autoAlpha`, not `visibility`.
6. No CSS `transform` on an element GSAP transforms; animate transforms, not `left`/`top`/`width`/`height`.
7. Never `play()`, `pause()` or seek media. A `<video>` keeps its sound with `data-has-audio="true"`, else it is `muted`; music, voice, replacement sound and J/L cuts are a separate `<audio>`.
8. Every `<audio>` has an `id` or it is left out of the mix. No `crossorigin` on media. Time the `<video>`, never its wrapper.
9. Only the bundled fonts ([format](references/format.md)) resolve by name; any other family needs `@font-face` to a file in `assets/fonts/`.
10. Asset paths: `assets/...` (no leading `/`), in sub-compositions too.
11. Grades, grain, blur and vignettes on footage go through `npm run hf -- media-treatment`, never CSS filters.
12. A scene file puts its styles, markup and scripts inside `<template>` and styles its root as `#root`. Intended overflow or overlap: `data-layout-allow-overflow`, `data-layout-allow-overlap`.

## Keep it editable

Studio edits the tags you write.

- One scene per sub-composition, short readable ids; the root holds only scene hosts, media and audio.
- Timed elements are written in the HTML, not made by script, each with a stable `id`.
- Copy, brand colours and swappable media are variables (`data-var-text`, `data-var-src`, `var(--id)`).
- One kind per track: `data-track-kind="graphics"` on scene and overlay hosts, `captions` on the one host that holds every caption group.
- Content stays inside the 90% action-safe box, captions and key text inside 80% title-safe; Studio draws the guides, never add them.

## Справочник

- [format](references/format.md)
- [runtimes](references/runtimes.md)
- [motion](references/motion.md)
- [captions](references/captions.md)
