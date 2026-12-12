"""Validate the Academy curriculum against its research pin and render Markdown views."""
import argparse
import json
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CURRICULUM = ROOT / "curriculum"
LEVELS = ("Foundation", "Practitioner", "Advanced Practitioner", "Expert")
FORMATS = ("Trailer", "Explainer", "Tutorial", "Case Study")
READINESS = ("Live-ready", "Fixture-required", "Integration-required")
STATUS = {
    "core": "Обязательная программа", "advanced": "Продвинутая программа",
    "case": "Инженерный кейс", "concept": "Концептуальное объяснение",
    "defer": "Отложено до проверки", "exclude": "Исключено",
}
DEMO = {
    "readiness": "Готовность пути", "record": "Что можно записать", "start": "Исходное состояние",
    "existing": "Уже есть", "prepare": "Подготовить", "acp": "Проверка с тестовым ACP",
    "real_model": "Когда нужна реальная модель", "integrations": "Внешние интеграции",
    "animation": "Что объясняет анимация", "limit": "Предел доказательства",
}
PRODUCTION = {
    "complexity": "Сложность", "aging": "Риск устаревания", "reuse": "Повторное использование",
    "study": "Дополнительное исследование", "importance": "Значение для понимания платформы",
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def distinct_keys(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, f"Повторный ключ JSON: {key}")
        result[key] = value
    return result


def load(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"), object_pairs_hook=distinct_keys)


def indexed(records, where):
    result = {}
    for row in records:
        key = row["id"]
        require(key not in result, f"{where}: повторный ID {key}")
        result[key] = row
    return result


def field_text(value, where):
    require(isinstance(value, str) and value.strip(), f"{where}: нужен непустой текст")


def texts(values, where, *, optional=False, allowed=None):
    require(isinstance(values, list) and (values or optional), f"{where}: нужен список")
    for value in values:
        field_text(value, where)
        require(allowed is None or value in allowed, f"{where}: неизвестное значение {value}")
    require(len(values) == len(set(values)), f"{where}: повторяющееся значение")


def research(pin):
    manifest = load("knowledge/research/research-manifest.json")
    require(pin == manifest["platform_commit"] == load("knowledge/research/platform-lock.json")["commit"],
            "platform_commit каталога должен совпадать с манифестом и platform-lock исследования")
    files = manifest["index_files"]
    indexes = {}
    for name, path in files.items():
        if path.endswith(".json"):
            index = indexes[name] = load(path)
            require(index.get("platform_commit", pin) == pin, f"{path}: другой SHA исследования")
    claims = {}
    for path in manifest["claim_registers"]:
        for row in load(path)["claims"]:
            key = row["id"]
            require(key not in claims, f"Повторный Claim ID {key}")
            require(row.get("platform_commit", pin) == pin, f"{key}: другой SHA карточки")
            require(all(item.get("platform_commit", pin) == pin for item in row["evidence"]),
                    f"{key}: другой SHA свидетельства")
            claims[key] = "../" + path
    narrative_text = (ROOT / files["narrative"]).read_text(encoding="utf-8")
    narratives = {key: title for key, title in re.findall(
        r"^## (N-[A-Z0-9-]+) · (.+)$", narrative_text, re.M)}
    arc_text = (ROOT / ".agents/skills/vox-director/references/beat-layer.md").read_text(encoding="utf-8")
    arcs = set(re.findall(r"^\| `([a-z_]+)` \|", arc_text.split("## 2.")[0], re.M))
    return {
        "features": indexed(indexes["feature"]["features"], files["feature"]),
        "journeys": indexed(indexes["journey"]["journeys"], files["journey"]),
        "opportunities": indexed(indexes["learning"]["opportunities"], files["learning"]),
        "claims": claims, "narrative": narratives, "arcs": arcs,
    }


def learning_order(episodes, goals):
    """Expand only mandatory prerequisites. A return to a node on this path is a cycle."""
    order = []
    done = set()
    visiting = []

    def visit(key):
        if key in done:
            return
        if key in visiting:
            raise ValueError("Цикл prerequisites: " + " → ".join(visiting + [key]))
        visiting.append(key)
        for previous in episodes[key]["requires"]:
            visit(previous)
        visiting.pop()
        order.append(key)
        done.add(key)

    for goal in goals:
        visit(goal)
    return order


def validate(data, kb):
    require(type(data["schema_version"]) is int and data["schema_version"] == 1, "Неизвестный schema_version")
    require(re.fullmatch(r"[a-f0-9]{40}", data["platform_commit"]), "Нужен полный SHA исследованной версии")
    profiles, tracks = data["profiles"], data["tracks"]
    for names, prefix in [(profiles, "P"), (tracks, "T")]:
        require(isinstance(names, dict) and names, f"Нужен реестр {prefix}")
        for key, name in names.items():
            require(re.fullmatch(prefix + r"[1-9][0-9]*", key), f"Некорректный ID {key}")
            field_text(name, key)
    episodes = indexed(data["episodes"], "episodes")
    require(bool(episodes), "Каталог пуст")
    for key, row in episodes.items():
        require(re.fullmatch(r"E[0-9]{2,}", key), f"Некорректный ID эпизода {key}")
        for field in ("title", "format_reason", "problem", "promise", "objective", "result", "check",
                      "prior", "scope", "idea", "visual"):
            field_text(row[field], f"{key}.{field}")
        for field, options in [("level", LEVELS), ("format", FORMATS), ("track", tracks),
                               ("arc", kb["arcs"]), ("priority", ("P0", "P1", "P2", "P3"))]:
            require(row[field] in options, f"{key}.{field}: неизвестное значение {row[field]}")
        require(type(row["wave"]) is int and 0 <= row["wave"] <= 4, f"{key}.wave: ожидается 0–4")
        for field, options in [("audience", profiles), ("requires", episodes), ("next", episodes),
                               ("questions", None), ("sequence", None)]:
            texts(row[field], f"{key}.{field}", optional=field in ("requires", "next"), allowed=options)
        require(key not in row["next"], f"{key}.next: переход к самому себе")
        for field in ("features", "journeys", "opportunities", "claims", "narrative"):
            texts(row[field], f"{key}.{field}", allowed=kb[field])
        for group, fields in [("demo", DEMO), ("production", PRODUCTION)]:
            for field in fields:
                field_text(row[group][field], f"{key}.{group}.{field}")
        readiness = max((kb["journeys"][j]["readiness"] for j in row["journeys"]), key=READINESS.index)
        require(row["demo"]["readiness"] == readiness,
                f"{key}.demo.readiness: по связанным Journey требуется {readiness}")
        minutes = row["minutes"]
        require(isinstance(minutes, list) and len(minutes) == 2 and
                all(type(n) in (float, int) and math.isfinite(n) for n in minutes) and 0 < minutes[0] <= minutes[1],
                f"{key}.minutes: нужен диапазон положительной длительности")
    titles = {r["title"].strip().casefold() for r in episodes.values()}
    require(len(titles) == len(episodes), "Рабочие названия эпизодов повторяются")
    for field, options in [("track", tracks), ("level", LEVELS), ("format", FORMATS)]:
        require({r[field] for r in episodes.values()} == set(options), f"Каталог охватывает не все {field}")
    learning_order(episodes, episodes)
    production = data["production_order"]
    texts(production, "production_order", allowed=episodes)
    require(set(production) == set(episodes), "production_order должен включать каждый эпизод")
    mva = data["mva"]
    texts(mva, "mva", allowed=episodes)
    require(set(learning_order(episodes, mva)) == set(mva), "В MVA пропущена обязательная предпосылка")
    require(set(data["profile_goals"]) == set(profiles), "profile_goals: проверьте список профилей")
    for key, goals in data["profile_goals"].items():
        texts(goals, f"profile_goals.{key}", allowed=episodes)
    for key, options in data.get("profile_options", {}).items():
        require(key in profiles and isinstance(options, dict) and options, f"Некорректная развилка {key}")
        for label, goals in options.items():
            field_text(label, key)
            texts(goals, f"profile_options.{key}.{label}", allowed=episodes)
    coverage = data["coverage"]
    require(set(coverage) == set(kb["features"]), "coverage: список возможностей отличается от реестра Feature")
    for key, entry in coverage.items():
        require(entry["status"] in STATUS, f"{key}: неизвестный статус покрытия")
        field_text(entry["focus"], f"{key}.focus")
        episode = entry["episode"]
        if episode is None:
            require(entry["status"] in ("defer", "exclude"), f"{key}: не указан основной эпизод")
        else:
            require(episode in episodes and key in episodes[episode]["features"],
                    f"{key}: основной эпизод {episode} должен ссылаться на эту функцию")
            require(entry["status"] != "core" or episode in mva, f"{key}: основной урок отсутствует в MVA")
    taught = {goal for row in episodes.values() for goal in row["opportunities"]}
    require(taught == set(kb["opportunities"]), "В каталоге представлены не все Learning Opportunity")
    assessments = data["opportunity_assessments"]
    require(set(assessments) == taught, "Для каждой Learning Opportunity нужна итоговая проверка")
    for goal, keys in assessments.items():
        texts(keys, goal, allowed=episodes)
        require(all(goal in episodes[k]["opportunities"] for k in keys), f"{goal}: проверьте связи итоговых уроков")
    return episodes


def ep_links(keys, *, local=False, empty="—"):
    prefix = "" if local else "episode-catalog.md"
    return ", ".join(f"[{key}]({prefix}#{key})" for key in keys) or empty


def header(title):
    return [f"# {title}", "", "Источник — [episodes.json](episodes.json). "
            "Для обновления представлений выполните `python3 tools/curriculum/catalog.py --write`.", ""]


def table(lines, headings, rows):
    def line(cells):
        return "| " + " | ".join(str(cell).replace("|", "\\|").replace("\n", " ") for cell in cells) + " |"
    lines.extend([line(headings), line(["---"] * len(headings))])
    lines.extend(line(row) for row in rows)
    lines.append("")


def knowledge_links(row, kb):
    features = [f"[{k}](../knowledge/features/{kb['features'][k]['card']})" for k in row["features"]]
    journeys = [f"[{k}](../knowledge/user-journeys/{kb['journeys'][k]['card']})" for k in row["journeys"]]
    opportunities = [f"[{k}](../knowledge/learning/learning-opportunities.md)" for k in row["opportunities"]]
    claims = [f"[{k}]({kb['claims'][k]})" for k in row["claims"]]
    narrative = [f"[{k}](../knowledge/storytelling/narrative-opportunities.md)" for k in row["narrative"]]
    return [("Feature · Journey", ", ".join(features) + " · " + ", ".join(journeys)),
            ("Learning Opportunity · Claim", ", ".join(opportunities) + " · " + ", ".join(claims)),
            ("Narrative Opportunity", ", ".join(narrative))]


def catalog(data, episodes, kb):
    lines = header("Каталог эпизодов")
    lines.extend(["Каждая карточка содержит учебную задачу, способ проверки и условия съёмки. "
                  "Длительность указана в минутах. Идентификаторы ведут к карточкам и источникам.", ""])
    table(lines, ("Эпизод", "Задача", "Трек", "Формат", "Минуты"), (
        (ep_links([k], local=True), r["title"], data["tracks"][r["track"]], r["format"],
         "–".join(map(str, r["minutes"]))) for k, r in episodes.items()))
    for key, row in episodes.items():
        profiles = ", ".join(f"{p} · {data['profiles'][p]}" for p in row["audience"])
        lines.extend([f'<a id="{key}"></a>', "", f"## {key} · {row['title']}", "",
                      f"{data['tracks'][row['track']]} · {row['level']} · {row['format']} · "
                      f"{'–'.join(map(str, row['minutes']))} мин · приоритет {row['priority']} · волна {row['wave']}", "",
                      f"**Для кого.** {profiles}", ""])
        table(lines, ("Учебная задача", "Содержание"), [
            ("Проблема зрителя", row["problem"]), ("Обещание", row["promise"]), ("Цель", row["objective"]),
            ("Наблюдаемый результат", row["result"]), ("Проверка", row["check"]),
            ("Что знать до просмотра", row["prior"]), ("Обязательные уроки", ep_links(row["requires"], local=True)),
            ("Границы темы", row["scope"])])
        table(lines, ("Повествование", "Решение"), [
            ("Главный вопрос", row["questions"][0]), ("Другие вопросы", " ".join(row["questions"][1:]) or "—"),
            ("Центральная мысль", row["idea"]), ("Почему этот формат", row["format_reason"]),
            ("Арка и последовательность", f"`{row['arc']}` · " + " → ".join(row["sequence"])),
            ("Визуальная опора", row["visual"]), ("Возможное продолжение", ep_links(row["next"], local=True))])
        table(lines, ("Демонстрация", "Условия и границы"), ((title, row["demo"][f]) for f, title in DEMO.items()))
        table(lines, ("Производство", "Оценка"), ((title, row["production"][f]) for f, title in PRODUCTION.items()))
        table(lines, ("Исследование", "Связанные карточки"), knowledge_links(row, kb))
    return lines


def prerequisites(data, episodes):
    lines = header("Предварительные знания и граф навыков")
    lines.extend(["Входные знания указаны словами даже там, где их можно принести из другого курса. "
                  "Для каждого профиля маршрут включает все обязательные уроки для его целевых результатов.", ""])
    routes = []
    order = learning_order(episodes, episodes)
    for p, common in data["profile_goals"].items():
        for label, extra in data.get("profile_options", {}).get(p, {"": []}).items():
            goals = common + extra
            name = f"{p} · {data['profiles'][p]}" + (f" · {label}" if label else "")
            needed = set(learning_order(episodes, goals))
            routes.append((name, ep_links(goals), ep_links([k for k in order if k in needed])))
    table(lines, ("Профиль или специализация", "Целевые эпизоды", "Маршрут с предпосылками"), routes)
    lines.extend(["## Граф обязательных уроков", "",
                  "В каждой строке предыдущие эпизоды дают необходимые понятия или действия. "
                  "Рекомендуемые продолжения перечислены отдельно в каталоге.", ""])
    rows = []
    for key in order:
        row = episodes[key]
        rows.append((f"{ep_links([key])} · {row['title']}", ep_links(row["requires"]), row["prior"], row["result"]))
    table(lines, ("Эпизод", "Обязательные предшественники", "Что уже знает зритель", "Новый результат"), rows)
    return lines


def coverage_matrix(data, episodes, kb):
    lines = header("Покрытие образовательной программой")
    lines.extend(["## Возможность → эпизод → аудитория → учебная цель", "",
                  "Основной эпизод отвечает за приведённую цель. В последнем столбце перечислены "
                  "другие эпизоды, которые используют ту же возможность. Названия профилей раскрыты в "
                  "[карточках аудитории](audience-profiles.md).", ""])
    rows = []
    for key, feature in kb["features"].items():
        entry = data["coverage"][key]
        main = entry["episode"]
        others = [k for k, r in episodes.items() if k != main and key in r["features"]]
        audience = ", ".join(episodes[main]["audience"]) if main else "—"
        rows.append((f"[{key}](../knowledge/features/{feature['card']}) · {feature['title']}",
                     STATUS[entry["status"]], ep_links([main]) if main else "—", audience,
                     entry["focus"], ep_links(others)))
    table(lines, ("Feature", "Статус", "Основной эпизод", "Профили", "Учебная цель или причина", "Также в"),
          rows)
    lines.extend(["## Learning Opportunity → эпизод → наблюдаемый результат", ""])
    for key, opportunity in kb["opportunities"].items():
        lines.extend([f"### {key} · {opportunity['title']}", ""])
        table(lines, ("Эпизод", "Роль в освоении цели", "Наблюдаемый результат", "Как проверить"), (
            (f"{ep_links([k])} · {r['title']}",
             "Проверка цели" if k in data["opportunity_assessments"][key] else "Подготовка или применение",
             r["result"], r["check"])
            for k, r in episodes.items() if key in r["opportunities"]))
    return lines


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="обновить производные Markdown")
    args = parser.parse_args()
    data = load(CURRICULUM / "episodes.json")
    kb = research(data["platform_commit"])
    episodes = validate(data, kb)
    views = {"episode-catalog.md": catalog(data, episodes, kb), "prerequisites.md": prerequisites(data, episodes),
             "coverage-matrix.md": coverage_matrix(data, episodes, kb)}
    stale = []
    for file, lines in views.items():
        path = CURRICULUM / file
        content = "\n".join(lines).rstrip() + "\n"
        if args.write:
            path.write_text(content, encoding="utf-8")
        elif not path.exists() or path.read_text(encoding="utf-8") != content:
            stale.append(file)
    require(not stale, "Обновите представления через --write: " + ", ".join(stale))
    print(f"Проверено эпизодов: {len(episodes)}, возможностей: {len(kb['features'])}, "
          f"учебных возможностей: {len(kb['opportunities'])}, представлений: {len(views)}.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, KeyError, TypeError, OSError) as exc:
        sys.exit(f"Ошибка каталога: {exc}")
