import argparse
from pathlib import Path
import shutil
import subprocess
import sys

from checks import compare, sample, default_event, run_example
from pipeline import Event, Pipeline, expect
from progress import IDS, passed, snapshot, record


def scenario(n, params):
    defaults = default_event(n)
    for key in params:
        expect(key in ("event", "branch", "fault"), f"Неизвестный параметр {key}.")
    kind = params.get("event", defaults.kind)
    expect(kind in ("push", "request", "manual"), "event принимает push, request или manual.")
    expect(params.get("fault", "0") in ("0", "1"), "fault принимает 0 или 1.")
    return Event(kind, params.get("branch", defaults.branch), params.get("fault") == "1")


def main():
    parser = argparse.ArgumentParser(description="CICDLab · ./lab web для запуска в браузере")
    parser.add_argument("action", nargs="?", choices=["learn", "hint", "example", "demo", "run", "plan", "check", "doctor"])
    parser.add_argument("lesson", nargs="?", type=int, choices=range(1, 16))
    parser.add_argument("-e", action="append", default=[], metavar="имя=значение")
    args = parser.parse_args()
    if not args.action:
        done = passed()
        for n in IDS:
            title = Path(f"lessons/{n}.md").read_text().splitlines()[0][2:]
            print("✓" if n in done else "·", title, "· GitHub Actions")
        print(f"{len(done)}/15 · ./lab web")
        return
    if args.action == "doctor":
        import yaml
        print("Python", sys.version.split()[0], "· PyYAML", yaml.__version__)
        expect(Path("web/dist/app.js").exists(), "Нет сборки интерфейса.")
        return
    if not args.lesson:
        parser.error("Укажи номер урока.")
    n = f"{args.lesson:02}"
    if args.action in ("learn", "hint"):
        print(Path(f"lessons/{n}.md").read_text().split("## Решение с объяснением")[0].split("## Подсказка")[int(args.action == "hint")])
        return
    expect(not args.e or args.action in ("plan", "run", "demo"), "У проверки свои параметры.")
    expect(all("=" in item for item in args.e), "После -e укажи имя=значение без пробелов.")
    params = dict(item.split("=", 1) for item in args.e)
    expect(len(params) == len(args.e), "Укажи каждый параметр только один раз.")
    if args.action == "example":
        run_example(args.lesson)
        return
    files = snapshot(n)
    demo = args.action == "demo"
    check = args.action == "check"
    output = Path("sandbox") / ("demo" if demo else "work") / n
    if not check and args.action != "plan" and output.exists():
        expect(output.resolve() == output.absolute(), "Проверь каталог sandbox.")
        shutil.rmtree(output)
    print("Локальная модель CI · команды проекта выполняет Python", sys.version.split()[0])
    print("\nGitHub Actions\nФайл · site.yml", flush=True)
    pipe = sample(n) if demo else Pipeline(files[f"work/{n}/site.yml"])
    if check:
        compare(pipe, sample(n))
    pipe.execute(scenario(n, params), None if check else output, args.action == "plan")
    if check:
        expect(files == snapshot(n), "Код изменился во время проверки.")
        record(n, files)
        print(f"✓ Урок {n} зачтён", flush=True)


if __name__ == "__main__":
    try:
        main()
    except KeyError as exc:
        sys.exit(f"✗ Проверь наличие и отступ поля {exc}.")
    except (TypeError, AttributeError, IndexError, RecursionError):
        sys.exit("✗ Проверь структуру YAML. Сверь типы значений и вложенность списков с примером.")
    except (OSError, ValueError, subprocess.TimeoutExpired) as exc:
        sys.exit(f"✗ {exc}")
