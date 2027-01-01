"""Integration checks work entirely in a fresh course copy."""
from contextlib import chdir
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

from checks import compare, sample
from pipeline import Event, Pipeline
from progress import IDS
from webapp import outputs


class TestCourse(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        cls.root = Path(tmp.name)
        for directory in ("tools", "examples", "starters", "solutions", "lessons"):
            shutil.copytree(directory, cls.root / directory, ignore=shutil.ignore_patterns("__pycache__", "staging", "dist"))
        shutil.copytree("starters", cls.root/"work")
        shutil.copy("lab", cls.root/"lab")
        (cls.root/".venv").symlink_to(Path(".venv").resolve(), target_is_directory=True)

    def cli(self, *args, fail=False):
        result = subprocess.run(["./lab", *args], cwd=self.root, stdout=subprocess.PIPE,
                                text=True, timeout=30, stderr=subprocess.STDOUT)
        self.assertNotIn("Traceback", result.stdout)
        self.assertEqual(result.returncode, int(fail), result.stdout)
        return result.stdout

    def test_all(self):
        for n in IDS:
            with self.subTest(n=n):
                failed = self.cli("check", n, fail=True)
                self.assertIn("✗", failed)
                plan = self.cli("plan", n)
                self.assertIn("GitHub Actions\nФайл · site.yml", plan)
                self.assertEqual(list((self.root/"starters"/n).iterdir()), [self.root/"starters"/n/"site.yml"])
                body = self.cli("learn", n)
                first_run = body.split("### Первый запуск заготовки")[1].split("### Где править")[0]
                marker = first_run.split("В журнале найди `")[1].split("`")[0]
                self.assertIn(marker, self.cli("run", n, fail=n in ("06", "12", "15")))
                self.cli("demo", n)
                self.assertFalse((self.root/f".state/checks/{n}.json").exists())
                shutil.copytree(self.root/"solutions"/n, self.root/"work"/n, dirs_exist_ok=True)
                output = self.cli("check", n)
                self.assertIn("зачтён", output)
                self.assertEqual(output.count("▶ GitHub Actions"), 1)
                self.assertIn(" ← ", output)
        self.assertIn("15/15", self.cli())
        with (self.root/"work/15/site.yml").open("a") as f:
            f.write("# changed\n")
        self.assertIn("14/15", self.cli())

    def test_lesson_boundaries(self):
        for n in IDS:
            with self.subTest(n=n):
                body = self.cli("learn", n)
                hint = self.cli("hint", n)
                self.assertIn("## Перед практикой", body)
                self.assertIn("## Задание", body)
                self.assertNotIn("## Задание", hint)
                self.assertNotIn("../solutions/", body + hint)
                self.assertGreater(len(hint.strip()), 60)

    def test_teaching_examples(self):
        for n in IDS:
            with self.subTest(n=n):
                output = self.cli("example", n)
                platform = "GitHub Actions"
                self.assertTrue(output.startswith(f"Пример · {platform} · examples/mini/{n}.yml"))
                lesson = (self.root / "lessons" / f"{n}.md").read_text()
                excerpt = lesson.split("**Строки журнала**\n\n```text\n")[1].split("\n```")[0]
                log = iter(line.strip() for line in output.splitlines())
                for expected in excerpt.splitlines():
                    self.assertIn(expected, log, f"Урок {n}, строка {expected!r} отсутствует или нарушен порядок")
                self.assertIn("✓", output)
                self.assertNotIn("зачтён", output)
                self.assertNotIn("нет запуска", output.lower())
        for version in ("3.13", "3.14"):
            self.assertIn(f"python · {version}", self.cli("example", "04"))
            self.assertIn(f"python · {version}", self.cli("example", "11"))

    def test_contracts(self):
        cases = [
            ("01", "ci.py test", "ci.py lint"),
            ("02", "branches: [main]", "branches: [main, dev]"),
            ("03", "[lint, test]", "[lint]"),
            ("04", "$"+"{{ matrix.py }}", '"3.13"'),
            ("05", "305", "306"),
            ("06", "name: site", "name: draft"),
            ("07", "refs/heads/main", "refs/heads/release"),
            ("08", "branches: [main]", "branches: [develop]"),
            ("09", "release/*", "release/v1"),
            ("10", "== 'push'", "== 'pull_request'"),
            ("11", "max-parallel: 1", "max-parallel: 2"),
            ("12", "retention-days: 3", "retention-days: 1"),
            ("13", "on: workflow_dispatch", "on: push"),
            ("14", "[build, preview]", "build"),
            ("15", "ci.py release", "ci.py verify"),
        ]
        for n, old, new in cases:
            for path in (self.root/"solutions"/n).glob("*.yml"):
                with self.subTest(file=path):
                    text = path.read_text()
                    self.assertIn(old, text)
                    with self.assertRaises(ValueError):
                        compare(Pipeline(text.replace(old, new, 1)),
                                sample(n))

    def test_scenarios(self):
        self.assertIn("Нет запуска", self.cli("demo", "02", "-e", "branch=feature"))
        self.assertIn("Ran 2 tests", self.cli("demo", "02", "-e", "event=request"))
        self.assertIn("Нет запуска", self.cli("demo", "08", "-e", "branch=develop"))
        self.assertIn("Ran 2 tests", self.cli("demo", "09", "-e", "branch=release/v2"))
        self.assertIn("Нет запуска", self.cli("demo", "09", "-e", "branch=release/a/b"))
        self.assertIn("build · пропущен", self.cli("demo", "10", "-e", "event=request"))
        self.assertIn("max-parallel · 1", self.cli("plan", "11"))
        self.assertIn("retention-days · 3", self.cli("demo", "12"))
        self.assertIn("Нет запуска", self.cli("demo", "13", "-e", "event=push"))
        self.assertIn("пропущен", self.cli("demo", "14", "-e", "branch=feature"))
        self.assertIn("старт", self.cli("demo", "03"))
        self.cli("demo", "15")
        path = self.root / "sandbox/demo/15"
        data = (path/"deploy/staging/index.html").read_bytes()
        self.assertEqual(data, (path/"build/dist/index.html").read_bytes())
        self.assertIn("серверная 305", data.decode())
        with chdir(self.root):
            files = outputs("15")
        self.assertEqual(files["demo/15/deploy/staging/index.html"], data.decode())
        self.assertEqual(files["demo/15/build/dist/index.html"], data.decode())
        self.assertIn("Откат выполнен", self.cli("demo", "15", "-e", "fault=1", fail=True))
        with chdir(self.root):
            files = outputs("15")
        self.assertIn("серверная 101", files["demo/15/deploy/staging/index.html"])
        self.assertIn("серверная 305", files["demo/15/build/dist/index.html"])

    def test_bad_yaml_and_commands(self):
        for content in ("jobs: {}\njobs: {}", "on: [", "jobs: &a [*a]"):
            with self.assertRaises(ValueError):
                Pipeline(content)
        source = Path("solutions/01/site.yml").read_text()
        with self.assertRaisesRegex(ValueError, "вне учебного набора"):
            Pipeline(source.replace("ci.py test", "ci.py test && echo hello")).execute(Event())

    def test_web(self):
        script = """
import sys
sys.path.insert(0,"tools")
import webapp as w
for n in w.IDS:
    lesson = w.api("lesson",dict(lesson=n))
    assert "answer" not in lesson and lesson["hasSolution"]
    assert w.api("solution",dict(lesson=n)) == w.read_files("solutions",n)
first=w.api("lesson",dict(lesson="01"))
first["files"]["site.yml"] += "# edit\\n"
w.api("save",dict(lesson="01",**first))
try:
    w.api("save",dict(lesson="01",files=first["original"],revision="stale"))
except w.Invalid:
    pass
else:
    raise AssertionError("Lost update")
"""
        subprocess.run([".venv/bin/python", "-c", script], cwd=self.root, check=True)

    def test_release(self):
        for n in ("07", "14"):
            self.assertIn("Откат выполнен", self.cli("demo", n, "-e", "fault=1", fail=True))
            restored = self.root/"sandbox/demo"/n/"deploy/staging/index.html"
            self.assertIn("серверная 101", restored.read_text())
            self.assertIn("пропущен", self.cli("demo", n, "-e", "event=request"))
        self.assertEqual(self.cli("demo", "15").count("staging OK"), 1)

    def test_corruption(self):
        with tempfile.TemporaryDirectory() as tmp:
            script = str(Path("examples/intro/ci.py").resolve())
            subprocess.run([str(Path(".venv/bin/python").absolute()),
                            script, "build"], cwd=tmp, check=True)
            Path(tmp, "dist/index.html").write_text("wrong")
            result = subprocess.run([str(Path(".venv/bin/python").absolute()), script, "release"],
                                    cwd=tmp, text=True, capture_output=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("SHA-256", result.stderr)
            self.assertFalse(Path(tmp, "staging").exists())


if __name__ == "__main__":
    unittest.main()
