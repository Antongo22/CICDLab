"""Lesson contracts. Compare schedules and operations, independent of YAML formatting."""
from pathlib import Path
import re

from pipeline import Event, Pipeline, commands, expect, versions, rule, triggered


def platform_label(github):
    return "GitHub Actions" if github else "GitLab CI/CD"


def run_example(n, target=None):
    example = Path(f"examples/mini/{n:02}.yml")
    github = n <= 7
    print(f"Пример · {platform_label(github)} · {example} · папка с исходным ci.py", flush=True)
    event = Event("manual" if n == 7 else "push", "release", approve=True)
    Pipeline(example.read_bytes(), github).execute(event, target)


def sample(n, path):
    return Pipeline(Path("solutions", n, path).read_bytes(), path == "site.yml")


def operations(job, github):
    result = []
    for step in commands(job, github):
        if isinstance(step, tuple) and step[0] == "python" and isinstance(step[1], str):
            if re.fullmatch(r"\$\{\{\s*matrix\.py\s*\}\}", step[1]):
                step = ("python", "matrix:py")
            else:
                step = ("python", "literal:" + step[1])
        result.append(step)
    return result


def describe(schedule):
    if not schedule:
        return "нет запуска"
    return ", ".join(name + {"run": "", "manual": " (ждёт кнопки)",
                             "optional": " (необязательно)"}[mode]
                     for name, mode in sorted(schedule.items()))


def compare(actual, target):
    gh = actual.gh
    expect(actual.jobs.keys() == target.jobs.keys(), "Нужны jobs с именами " + ", ".join(target.jobs))
    expect(actual.room == target.room, f"Нужен номер серверной {target.room}. Проверь раздел {'env' if gh else 'variables'}.")
    if gh and isinstance(target.doc["on"], dict):
        events = actual.doc["on"]
        expect(isinstance(events, dict) and events.get("push") == {"branches": ["main"]},
               "Отфильтруй push по единственной ветке main в разделе on.")
        expect(not events.get("pull_request"), "Оставь pull_request без фильтра целевой ветки.")
    if not gh and "workflow" in target.doc:
        expect("workflow" in actual.doc, "Опиши отбор всего запуска в workflow.")
    for event in [Event(), Event("push", "feature"), Event("request"), Event("request", "develop"),
                  Event("manual"), Event("manual", "feature"), Event(approve=True)]:
        expected = target.schedule(event)
        got = actual.schedule(event)
        label = f"event={event.kind}, branch={event.branch}"
        if not gh and "deploy" in target.jobs:
            label += f", approve={int(event.approve)}"
        expect(triggered(actual.doc, event, gh) == triggered(target.doc, event, gh),
               f"{label} · " + ("нужен запуск." if expected else "не должно быть запуска."))
        expect(got == expected,
               f"{label} · ожидается {describe(expected)}, получено {describe(got)}. "
               "Сверь события, ветки и условия запуска.")
    for name, wanted in target.jobs.items():
        job = actual.jobs[name]
        if not gh and "needs" not in wanted:
            expect("needs" not in job, f"{name} · используй общий порядок стадий без явных зависимостей.")
        expect(set(actual.deps[name]) == set(target.deps[name]),
               f"{name} · проверь зависимости. Требуются {', '.join(target.deps[name]) or 'независимый старт'}.")
        expect(sorted(versions(job, gh)) == sorted(versions(wanted, gh)),
               f"{name} · матрица должна охватить Python 3.13 и 3.14.")
        expect(job.get("environment") == wanted.get("environment"), f"{name} · проверь environment.")
        if not gh:
            expect(job.get("image") == wanted.get("image"), f"{name} · подставь PY в имя образа.")
            expect(job.get("stage") == wanted.get("stage"), f"{name} · проверь stage.")
            if "artifacts" in wanted:
                expect(job.get("artifacts", {}).get("expire_in") == "1 day", "Сохрани dist/ на один день.")
            if "needs" in wanted:
                expect(any(d["job"] == "build" and d.get("artifacts", True) for d in job.get("needs", [])),
                       "Запроси артефакты build через needs.")
            if name == "deploy":
                selected = rule(job["rules"], Event())
                expect(selected.get("allow_failure") is False, "Задай allow_failure: false в ручном правиле.")
        steps, correct = operations(job, gh), operations(wanted, gh)
        for i, step in enumerate(correct):
            if i >= len(steps) or step != steps[i]:
                detail = {"python": "подставь версию из матрицы в setup-python",
                          "upload": "загрузи dist/ как site", "download": "скачай site в dist/"}
                modes = {"test": "запусти тесты поведения", "lint": "проверь оформление кода",
                         "build": "собери файлы страницы", "verify": "проверь сумму и страницу",
                         "release": "установи страницу и проверь HTTP-ответ",
                         "checkout": "получи исходники"}
                hint = detail[step[0]] if isinstance(step, tuple) else modes[step.split()[-1]]
                raise ValueError(f"{name} · шаг {i+1}. Проверь действие «{hint}».")
        expect(len(steps) == len(correct), f"{name} · убери лишние шаги.")
    if not gh:
        expect(actual.doc.get("stages") == target.doc.get("stages"), "Проверь порядок stages.")
    else:
        expect(("strategy" in actual.jobs.get("test", {})) == ("strategy" in target.jobs.get("test", {})),
               "Проверь наличие strategy в test.")
    print("✓ События, зависимости и шаги совпадают с заданием")


def default_event(n, gh):
    if n in ("07", "14", "15"):
        return Event("manual") if gh else Event(approve=True)
    return Event()
