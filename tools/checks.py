"""Lesson contracts. Compare schedules and operations, independent of YAML formatting."""
from pathlib import Path
import re

from pipeline import Event, Pipeline, commands, expect, versions, triggered, strings


def run_example(n, target=None):
    example = Path(f"examples/mini/{n:02}.yml")
    print(f"Пример · GitHub Actions · {example} · папка с исходным ci.py", flush=True)
    event = Event("manual" if n in (7, 13, 14) else "request" if n == 8 else "push",
                  "demo/v1" if n == 9 else "release")
    Pipeline(example.read_bytes()).execute(event, target)


def sample(n):
    return Pipeline(Path("solutions", n, "site.yml").read_bytes())


def operations(job):
    result = []
    for step in commands(job):
        if isinstance(step, tuple) and step[0] == "python" and isinstance(step[1], str):
            if re.fullmatch(r"\$\{\{\s*matrix\.py\s*\}\}", step[1]):
                step = ("python", "matrix:py")
            else:
                step = ("python", "literal:" + step[1])
        result.append(step)
    return result


def describe(schedule):
    return ", ".join(sorted(schedule)) or "нет запуска"


def triggers(doc):
    events = doc["on"]
    if not isinstance(events, dict):
        events = dict.fromkeys(strings(events))
    return {key: sorted(strings(config["branches"])) if config and "branches" in config else []
            for key, config in events.items()}


def compare(actual, target):
    expect(actual.jobs.keys() == target.jobs.keys(), "Нужны jobs с именами " + ", ".join(target.jobs))
    expect(actual.room == target.room, f"Нужен номер серверной {target.room}. Проверь раздел env.")
    for event in [Event(), Event("push", "feature"), Event("request"), Event("request", "develop"),
                  Event("manual"), Event("manual", "feature"), Event("push", "release/v1"),
                  Event("push", "release/a/b")]:
        expected = target.schedule(event)
        got = actual.schedule(event)
        label = f"event={event.kind}, branch={event.branch}"
        expect(triggered(actual.doc, event) == triggered(target.doc, event),
               f"{label} · " + ("нужен запуск." if expected else "не должно быть запуска."))
        expect(got == expected,
               f"{label} · ожидается {describe(expected)}, получено {describe(got)}. "
               "Сверь события, ветки и условия запуска.")
    expect(triggers(actual.doc) == triggers(target.doc), "Проверь события и точный список веток в on.")
    for name, wanted in target.jobs.items():
        job = actual.jobs[name]
        expect(set(actual.deps[name]) == set(target.deps[name]),
               f"{name} · проверь зависимости. Требуются {', '.join(target.deps[name]) or 'независимый старт'}.")
        expect(sorted(versions(job)) == sorted(versions(wanted)),
               f"{name} · матрица должна охватить Python 3.13 и 3.14.")
        expect(job.get("environment") == wanted.get("environment"), f"{name} · проверь environment.")
        expect(job.get("strategy", {}).get("max-parallel") == wanted.get("strategy", {}).get("max-parallel"),
               f"{name} · проверь ограничение max-parallel внутри strategy.")
        for raw, ref in zip(job["steps"], wanted["steps"]):
            if ref.get("uses") == raw.get("uses") == "actions/upload-artifact@v7":
                expect(raw.get("with", {}).get("retention-days") == ref["with"].get("retention-days"),
                       f"{name} · проверь срок хранения в with → retention-days.")
        steps, correct = operations(job), operations(wanted)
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
    print("✓ События, зависимости и шаги совпадают с заданием")


def default_event(n):
    if n in ("07", "13", "14", "15"):
        return Event("manual")
    if n == "08":
        return Event("request")
    return Event()
