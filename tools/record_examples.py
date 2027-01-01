"""Record only the public teaching examples, never work/, solutions or saved runs."""
from pathlib import Path
import json
import re
import subprocess
import sys
import tempfile

from pipeline import Event, Pipeline


def normalize(text):
    return re.sub(r'(Ran \d+ tests? in )[\d.]+s', r'\1<t>s', text)


def capture(n, target):
    code = Path(f"examples/mini/{n:02}.yml").read_bytes()
    print(f"Пример · examples/mini/{n:02}.yml · папка с исходным ci.py", flush=True)
    event = Event("manual" if n == 7 else "push", "release", approve=True)
    Pipeline(code, n <= 7).execute(event, target)


def record(n):
    with tempfile.TemporaryDirectory() as folder:
        result = subprocess.run([sys.executable, __file__, str(n), folder],
                                stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                check=True, text=True, timeout=30)
        files = {f.relative_to(folder).as_posix(): f.read_text()
                 for f in sorted(Path(folder).rglob("*")) if f.is_file()}
    return dict(yaml=Path(f"examples/mini/{n:02}.yml").read_text(),
                log=normalize(result.stdout), files=files)


if __name__ == "__main__":
    if len(sys.argv) == 3:
        capture(int(sys.argv[1]), Path(sys.argv[2]))
    else:
        samples = dict(program=Path("examples/intro/ci.py").read_text(),
                       lessons=[record(n) for n in range(1, 16)])
        path = Path("web/src/samples.json")
        if "--check" in sys.argv:
            if json.loads(path.read_text()) != samples:
                raise SystemExit("Обнови записи через .venv/bin/python tools/record_examples.py")
        else:
            path.write_text(json.dumps(samples, indent=2, ensure_ascii=False) + "\n")
