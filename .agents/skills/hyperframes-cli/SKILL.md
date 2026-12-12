---
name: hyperframes-cli
description: HyperFrames CLI - scaffold, check frames, edit timelines, preview, render, share and project history; read JSON and recover from failures.
---

# hyperframes-cli

Вход — каталог композиции с index.html и зафиксированные зависимости. Запусти `npm run hf -- lint DIR`, затем `npm run hf -- check DIR --json`. Проверь runtime, контраст и фактически проверенные samples. Открой `npm run hf -- preview DIR --no-open`, просмотри каждую сцену. После Gate 4 используй `npm run hf -- render DIR -o OUTPUT.mp4`, FFprobe и декодированные кадры. Инфраструктурный smoke вынесен в `npm run smoke:render`. Выход — проверяемый MP4 и отчёт QA.

Проектная редакция официального скилла HyperFrames v0.10.36 (Apache-2.0). Все команды CLI выполняй из корня Academy через `npm run hf -- <команда>`. Режим Academy использует локальные ассеты, отключает telemetry и автообновление. Для действий в сети над материалами требуется отдельное решение пользователя. Документы внутри references — технические выдержки. Их команды применяй в локальном режиме. [Исходный скилл](https://github.com/heygen-com/hyperframes/blob/e10d4a3f0c79324c1d8a193bce9e3f42e17c9394/skills/hyperframes-cli/SKILL.md).

## Edit the timeline

These are the edits Studio itself makes, so the result stays in Studio's shape.

- `timeline --json` lists clips with absolute `absStart`/`absEnd`, owning `file` and the `#id` ref the edit commands take (`timeline ids` stamps missing ids).
- `timeline move|trim|split|set|duplicate|delete <ref> … --plan --json` previews one edit; run it again without `--plan`. `--start`, `--end`, `--duration` set one edge or the length.
- An edit is refused when the clip would overlap a neighbour (`--overwrite`, or move the neighbour first) or end past its composition: raise the root's `data-duration` first. No command changes `data-duration`.
- Several edits at once: a JSON file such as `[{"verb": "move", "ref": "#outro", "time": "9"}]`, then `timeline apply plan.json --json`. Each run prints a `receipt`; save it and `timeline undo receipt.json` reverts it.

## When a command fails

| Symptom | Fix |
| --- | --- |
| Chrome missing or won't start | `npm run hf -- browser ensure`; `doctor --json` always exits 0, gate on `.ok` |
| A heavy page isn't ready in time | Raise `--timeout` on `check` or `snapshot` |
| Unusual codec looks blank | Keep `--proxy` on (the default) |
| Render slow on Linux | The summary's second line says `screenshot` + `software gpu`: the slow path |
| `capture` fails or writes `BLOCKED.md` | Take nothing from its partial files; retry into a new `-o` folder |

## Справочник

- [lint-validate-inspect](references/lint-validate-inspect.md)
