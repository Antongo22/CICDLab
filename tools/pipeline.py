"""Interpreter for the documented teaching subset. Never evaluate shell or CI expressions."""
from dataclasses import dataclass
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

import yaml


def expect(condition, message):
    if not condition:
        raise ValueError(message)


class Loader(yaml.SafeLoader):
    # YAML 1.1 would turn the GitHub key "on" into True.
    yaml_implicit_resolvers = {
        key: [entry for entry in values if not entry[0].endswith((":bool", ":timestamp"))]
        for key, values in yaml.SafeLoader.yaml_implicit_resolvers.items()
    }

    def compose_node(self, parent, index):
        expect(not self.check_event(yaml.AliasEvent), "В упражнениях не используются ссылки YAML.")
        return super().compose_node(parent, index)

    def construct_mapping(self, node, deep=False):
        result = super().construct_mapping(node, deep)
        expect(len(result) == len(node.value), "Повтор ключа YAML. Объедини значения под одним ключом.")
        return result


Loader.add_implicit_resolver("tag:yaml.org,2002:bool", re.compile("^(true|false)$"), list("tf"))


def fields(obj, allowed):
    expect(isinstance(obj, dict), f"Ожидается словарь YAML с полями {allowed}. Проверь отступы.")
    for key in obj:
        expect(key in allowed.split(), f"Поле «{key}» здесь не поддерживается. Доступны {allowed}.")


def array(items):
    expect(isinstance(items, list) and items, "Ожидается непустой список YAML.")
    return items


def strings(value):
    items = [value] if isinstance(value, str) else array(value)
    expect(all(isinstance(x, str) for x in items), "Заключи текстовые значения и версии в кавычки.")
    return items


@dataclass(frozen=True)
class Event:
    kind: str = "push"
    branch: str = "main"
    approve: bool = False
    fault: bool = False


def match(expr, event, github):
    """Equality and conjunction only, with platform-specific predefined variables."""
    env = ({"github.event_name": {"request": "pull_request", "manual": "workflow_dispatch"}.get(event.kind, "push"),
            "github.ref": "refs/heads/" + event.branch if event.kind != "request" else "refs/pull/1/merge"}
           if github else {"$CI_PIPELINE_SOURCE": {"request": "merge_request_event", "manual": "web"}.get(event.kind, "push"),
                           "$CI_COMMIT_BRANCH": "" if event.kind == "request" else event.branch})
    expect(isinstance(expr, str), "После if запиши сравнение.")
    expr = expr.strip()
    if github and expr.startswith("$"+"{{") and expr.endswith("}}"):
        expr = expr[3:-2].strip()
    ok = True
    for term in expr.split("&&"):
        part = re.fullmatch(r"""([\w.$]+)\s*==\s*(['"])([\w./-]+)\2""", term.strip())
        expect(part and part[1] in env and (not github or part[2] == "'"),
               f"Не удалось разобрать условие «{term}». Сверь синтаксис со справочником.")
        ok &= env[part[1]] == part[3]
    return ok


def rule(rules, event):
    for item in array(rules):
        fields(item, "if when allow_failure")
        if "if" not in item or match(item["if"], event, False):
            return item
    return {"when": "never"}


def triggered(doc, event, gh):
    if not gh:
        if "workflow" not in doc:
            return event.kind != "request"
        fields(doc["workflow"], "rules")
        selected = rule(doc["workflow"]["rules"], event)
        fields(selected, "if when")
        expect(selected.get("when", "always") in ("always", "never"), "У workflow допустимы always и never.")
        return selected.get("when") != "never"
    events = doc["on"]
    if not isinstance(events, dict):
        events = dict.fromkeys(strings(events))
    fields(events, "push pull_request workflow_dispatch")
    name = {"push": "push", "request": "pull_request", "manual": "workflow_dispatch"}[event.kind]
    for key, config in events.items():
        if config is not None:
            fields(config, "branches" if key != "workflow_dispatch" else "")
            if "branches" in config:
                expect(isinstance(config["branches"], list), "branches — список веток.")
    config = events.get(name) or {}
    return name in events and ("branches" not in config or event.branch in strings(config["branches"]))


def commands(job, gh):
    if not gh:
        return strings(job["script"])
    result = []
    for step in array(job["steps"]):
        fields(step, "name uses with run")
        if "run" in step:
            fields(step, "name run")
            result.append(step["run"])
            continue
        action = step["uses"]
        options = step.get("with", {})
        if action == "actions/checkout@v7":
            fields(options, "")
            result.append("checkout")
        elif action == "actions/setup-python@v7":
            fields(options, "python-version")
            result.append(("python", options["python-version"]))
        else:
            expect(action in ("actions/upload-artifact@v7", "actions/download-artifact@v8"),
                   f"Неизвестный action «{action}». Проверь имя и версию.")
            fields(options, "name path")
            expect(options["path"] in ("dist", "dist/") and isinstance(options["name"], str),
                   "Для артефакта укажи имя и путь dist/.")
            result.append(("upload" if "upload-" in action else "download", options["name"]))
    return result


def versions(job, gh):
    if gh and "strategy" in job:
        fields(job["strategy"], "matrix")
        matrix = job["strategy"]["matrix"]
        fields(matrix, "py")
        return strings(array(matrix["py"]))
    if not gh and "parallel" in job:
        fields(job["parallel"], "matrix")
        rows = array(job["parallel"]["matrix"])
        for row in rows:
            fields(row, "PY")
        return [v for row in rows for v in strings(array(row["PY"]))]
    return [""]


def graph(doc, gh):
    if gh:
        fields(doc, "name on jobs permissions env")
        expect(doc.get("permissions") == {"contents": "read"}, "Оставь минимальные права contents: read.")
        jobs = doc["jobs"]
        stages = []
    else:
        expect(doc.get("default") == {"image": "python:3.13-slim"}, "Сохрани default с образом python:3.13-slim.")
        stages = strings(array(doc.get("stages", ["build", "test", "deploy"])))
        expect(len(set(stages)) == len(stages), "Имена стадий должны быть уникальными.")
        jobs = {k: v for k, v in doc.items() if k not in ("default", "variables", "stages", "workflow")}
    fields(jobs, "test lint build preview deploy")
    expect(jobs, "Нет заданий для запуска.")
    deps = {}
    for name, job in jobs.items():
        if gh:
            fields(job, "runs-on needs steps if strategy environment name")
            expect(job["runs-on"] == "ubuntu-latest", f"{name} · выбери ubuntu-latest.")
            deps[name] = strings(job["needs"]) if "needs" in job else []
        else:
            fields(job, "stage script image parallel artifacts needs rules environment")
            stage = job.get("stage", "test")
            expect(stage in stages, f"Стадии {stage} нет в stages.")
            if "needs" in job:
                deps[name] = []
                for dep in array(job["needs"]):
                    fields(dep, "job artifacts")
                    expect(type(dep.get("artifacts", True)) is bool, "Укажи artifacts: true или false без кавычек.")
                    deps[name].append(dep["job"])
            else:
                deps[name] = [key for key, value in jobs.items()
                              if value.get("stage", "test") in stages[:stages.index(stage)]]
    for name, previous in deps.items():
        expect(len(previous) == len(set(previous)), f"{name} · в списке зависимостей есть повтор.")
        if not gh:
            for dep in previous:
                expect(dep in jobs and stages.index(jobs[dep].get("stage", "test")) <=
                       stages.index(jobs[name].get("stage", "test")),
                       f"{name} · нельзя зависеть от отсутствующей job или более поздней стадии.")
    order = []
    while len(order) < len(jobs):
        ready = [key for key in jobs if key not in order and set(deps[key]) <= set(order)]
        expect(ready, "Цикл или неизвестная job в needs. Проверь имена и порядок зависимостей.")
        order.extend(ready)
    return jobs, deps, order


class Pipeline:
    def __init__(self, content, gh):
        self.gh = gh
        try:
            self.doc = yaml.load(content, Loader=Loader)
        except yaml.YAMLError as exc:
            mark = getattr(exc, "problem_mark", None)
            location = f"строка {mark.line+1}, столбец {mark.column+1}" if mark else ""
            raise ValueError(f"Ошибка YAML {location}. Проверь отступы и кавычки.\n{exc}") from exc
        expect(isinstance(self.doc, dict), "Начни с ключей верхнего уровня.")
        self.jobs, self.deps, self.order = graph(self.doc, gh)
        variables = self.doc.get("env" if gh else "variables", {})
        fields(variables, "ROOM")
        self.room = variables.get("ROOM", "204")
        expect(isinstance(self.room, str) and re.fullmatch("[1-9][0-9]{2}", self.room),
               'ROOM — трёхзначная строка в кавычках, например "204".')

    def schedule(self, event):
        if not triggered(self.doc, event, self.gh):
            return {}
        result = {}
        for name in self.order:
            job = self.jobs[name]
            if self.gh:
                if "if" in job and not match(job["if"], event, True):
                    continue
            elif "rules" in job:
                selected = rule(job["rules"], event)
                when = selected.get("when", "on_success")
                expect(when in ("manual", "on_success", "never"), "Проверь when в rules.")
                if when == "never":
                    continue
                if when == "manual" and not event.approve:
                    result[name] = "optional" if selected.get("allow_failure", False) else "manual"
                    continue
            expect(all(result.get(prev) == "run" for prev in self.deps[name]),
                   f"{name} ждёт пропущенную job. Сверь правила и needs.")
            result[name] = "run"
        return result

    def execute(self, event, output=None, plan=False):
        schedule = self.schedule(event)
        print(f"▶ {'GitHub' if self.gh else 'GitLab'} · {event.kind} · {event.branch}")
        if not schedule:
            print("Нет запуска для этого события.")
            return
        with tempfile.TemporaryDirectory() as tmp:
            store = {}
            for name, mode in schedule.items():
                job = self.jobs[name]
                for version in versions(job, self.gh):
                    label = f"{name} [{version}]" if version else name
                    needs = ", ".join(self.deps[name]) or "старт"
                    print(f"  {label} ← {needs} · {mode}")
                    if mode == "run" and not plan:
                        folder = Path(tempfile.mkdtemp(dir=tmp))
                        try:
                            self.run_job(name, job, folder, store, event, version)
                        finally:
                            if output:
                                self.collect(folder, output / name)
            if not plan and "manual" in schedule.values():
                print("Ожидание кнопки. Для подтверждения задай approve=1 и повтори запуск.")
            if "deploy" in self.jobs and "deploy" not in schedule:
                print("  deploy · пропущен по условию")

    @staticmethod
    def collect(folder, output):
        for file in ("dist/index.html", "dist/sha256.txt", "staging/index.html"):
            if (folder/file).is_file():
                target = output / file
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(folder/file, target)

    def run_job(self, name, job, folder, store, event, version):
        script = folder / "ci.py"
        source = Path("examples/intro/ci.py")
        if not self.gh:
            image = job.get("image", self.doc["default"]["image"])
            expect(isinstance(image, str), "Имя образа должно быть строкой.")
            print("    Образ в модели · " + image.replace("${PY}", version))
            shutil.copyfile(source, script)
            for dep in job.get("needs", []):
                if dep.get("artifacts", True) and dep["job"] in store:
                    shutil.copytree(store[dep["job"]], folder/"dist")
        for step in commands(job, self.gh):
            if step == "checkout":
                shutil.copyfile(source, script)
            elif isinstance(step, tuple):
                kind, key = step
                if kind == "python":
                    expect(isinstance(key, str), "Укажи версию Python строкой.")
                    if re.fullmatch(r"\$\{\{\s*matrix\.py\s*\}\}", key):
                        expect(version, "Для matrix.py объяви список версий py.")
                        key = version
                if kind == "upload":
                    expect((folder/"dist").is_dir(), "Сначала создай dist/ в этой job.")
                    store[key] = shutil.copytree(folder/"dist", folder/"uploaded")
                if kind == "download":
                    expect(key in store, f"Артефакт «{key}» не найден. Сверь name, needs и порядок шагов.")
                    shutil.copytree(store[key], folder/"dist")
                print(f"    {kind} · {key}")
            else:
                expect(script.exists(), "Нет ci.py. Сначала добавь actions/checkout@v7.")
                expect(isinstance(step, str) and re.fullmatch(r"python ci\.py (test|lint|build|verify|release)", step),
                       f"Команда «{step}» вне учебного набора. Открой справочник.")
                if step.endswith(("verify", "release")):
                    expect((folder/"dist/index.html").exists(), "Нет dist/index.html. Проверь передачу артефакта.")
                print(f"    $ {step}", flush=True)
                result = subprocess.run([sys.executable, "-I", "ci.py", step.split()[-1]], cwd=folder,
                                        env={"ROOM": self.room, "FAULT": str(int(event.fault)),
                                             "PATH": os.defpath}, timeout=15)
                expect(result.returncode == 0, f"{name} · код выхода {result.returncode}. Выполнение остановлено.")
        if not self.gh and "artifacts" in job:
            artifact = job["artifacts"]
            fields(artifact, "paths expire_in")
            expect(artifact["paths"] in (["dist/"], ["dist"]) and (folder/"dist").is_dir(),
                   "Для artifacts.paths укажи каталог dist/ после сборки.")
            store[name] = folder/"dist"
        print(f"✓ {name} OK", flush=True)
