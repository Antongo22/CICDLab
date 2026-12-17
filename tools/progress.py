"""Only count lessons whose current files match their last successful check."""
from hashlib import sha256
from pathlib import Path
import json

from pipeline import expect

IDS = tuple(f"{i:02}" for i in range(1, 16))
LIMIT = 131072


def paths(n):
    base = Path("starters") / n
    names = [str(Path("work") / n / p.relative_to(base)) for p in sorted(base.rglob("*"))
             if p.suffix == ".yml" and p.is_file()]
    expect(names, f"Нет заготовки для урока {n}")
    return names


def snapshot(n):
    result = {}
    for name in paths(n):
        p = Path(name)
        expect(p.resolve() == p.absolute() and p.is_file(), f"Проверь файл {name}")
        expect(p.stat().st_size <= LIMIT, f"{name} больше 128 КБ")
        result[name] = p.read_bytes()
    return result


def hashes(files):
    return {name: sha256(value).hexdigest() for name, value in files.items()}


def stamp(n):
    return Path(".state/checks") / (n + ".json")


def record(n, files):
    path = stamp(n)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(hashes(files), sort_keys=True))


def passed():
    result = []
    for n in IDS:
        try:
            if stamp(n).is_file() and json.loads(stamp(n).read_text()) == hashes(snapshot(n)):
                result.append(n)
        except (OSError, ValueError):
            continue
    return result
