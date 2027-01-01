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
    fault: bool = False


def match(expr, event):
    env = {"github.event_name": {"request": "pull_request", "manual": "workflow_dispatch"}.get(event.kind, "push"),
           "github.ref": "refs/heads/" + event.branch if event.kind != "request" else "refs/pull/1/merge"}
    expect(isinstance(expr, str), "После if запиши сравнение.")
    expr = expr.strip()
    if expr.startswith("$"+"{{") and expr.endswith("}}"):
        expr = expr[3:-2].strip()
    ok = True
    for term in expr.split("&&"):
        part = re.fullmatch(r"""([\w.$]+)\s*==\s*(['"])([\w./-]+)\2""", term.strip())
        expect(part and part[1] in env and (part[2] == "'"),
               f"Не удалось разобрать условие «{term}». Сверь синтаксис со справочником.")
        ok &= env[part[1]] == part[3]
    return ok


def branch_matches(pattern, branch):
    # The course models exact names and a single final segment wildcard.
    if pattern.endswith("/*"):
        prefix = pattern[:-1]
        return branch.startswith(prefix) and "/" not in branch[len(prefix):]
    return branch == pattern


def triggered(doc, event):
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
    return name in events and ("branches" not in config or any(
        branch_matches(pattern, event.branch) for pattern in strings(config["branches"])))


def commands(job):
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
            upload = "upload-" in action
            fields(options, "name path retention-days" if upload else "name path")
            if "retention-days" in options:
                days = options["retention-days"]
                expect(type(days) is int and 1 <= days <= 90, "Для retention-days в курсе укажи целое число от 1 до 90.")
            expect(options["path"] in ("dist", "dist/") and isinstance(options["name"], str),
                   "Для артефакта укажи имя и путь dist/.")
            result.append(("upload" if "upload-" in action else "download", options["name"]))
    return result


def versions(job):
    if "strategy" in job:
        fields(job["strategy"], "matrix max-parallel")
        limit = job["strategy"].get("max-parallel", 1)
        expect(type(limit) is int and limit > 0, "max-parallel должен быть положительным целым числом.")
        matrix = job["strategy"]["matrix"]
        fields(matrix, "py")
        return strings(array(matrix["py"]))
    return [""]


def graph(doc):
    fields(doc, "name on jobs permissions env")
    expect(doc.get("permissions") == {"contents": "read"}, "Оставь минимальные права contents: read.")
    jobs = doc["jobs"]
    fields(jobs, "test lint build preview deploy")
    expect(jobs, "Нет заданий для запуска.")
    deps = {}
    for name, job in jobs.items():
        fields(job, "runs-on needs steps if strategy environment name")
        expect(job["runs-on"] == "ubuntu-latest", f"{name} · выбери ubuntu-latest.")
        deps[name] = strings(job["needs"]) if "needs" in job else []
    for name, previous in deps.items():
        expect(len(previous) == len(set(previous)), f"{name} · в списке зависимостей есть повтор.")
    order = []
    while len(order) < len(jobs):
        ready = [key for key in jobs if key not in order and set(deps[key]) <= set(order)]
        expect(ready, "Цикл или неизвестная job в needs. Проверь имена и порядок зависимостей.")
        order.extend(ready)
    return jobs, deps, order


class Pipeline:
    def __init__(self, content):
        try:
            self.doc = yaml.load(content, Loader=Loader)
        except yaml.YAMLError as exc:
            mark = getattr(exc, "problem_mark", None)
            location = f"строка {mark.line+1}, столбец {mark.column+1}" if mark else ""
            raise ValueError(f"Ошибка YAML {location}. Проверь отступы и кавычки.\n{exc}") from exc
        expect(isinstance(self.doc, dict), "Начни с ключей верхнего уровня.")
        self.jobs, self.deps, self.order = graph(self.doc)
        variables = self.doc.get("env", {})
        fields(variables, "ROOM")
        self.room = variables.get("ROOM", "204")
        expect(isinstance(self.room, str) and re.fullmatch("[1-9][0-9]{2}", self.room),
               'ROOM — трёхзначная строка в кавычках, например "204".')

    def schedule(self, event):
        if not triggered(self.doc, event):
            return {}
        result = {}
        for name in self.order:
            job = self.jobs[name]
            if "if" in job and not match(job["if"], event):
                continue
            expect(all(result.get(prev) == "run" for prev in self.deps[name]),
                   f"{name} ждёт пропущенную job. Сверь правила и needs.")
            result[name] = "run"
        return result

    def execute(self, event, output=None, plan=False):
        schedule = self.schedule(event)
        print(f"▶ GitHub Actions · {event.kind} · {event.branch}")
        if not schedule:
            print("Нет запуска для этого события.")
            return
        with tempfile.TemporaryDirectory() as tmp:
            store = {}
            for name, mode in schedule.items():
                job = self.jobs[name]
                if "max-parallel" in job.get("strategy", {}):
                    print(f"    max-parallel · {job['strategy']['max-parallel']}")
                for version in versions(job):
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
            for name in self.order:
                if name not in schedule:
                    print(f"  {name} · пропущен по условию")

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
        for raw, step in zip(job["steps"], commands(job)):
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
                    if "retention-days" in raw["with"]:
                        print(f"    retention-days · {raw['with']['retention-days']}")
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
        print(f"✓ {name} OK", flush=True)
