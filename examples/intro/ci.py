"""Small, self-contained release pipeline for the equipment directory."""
import argparse
import functools
import hashlib
from http.client import HTTPConnection
from http.server import SimpleHTTPRequestHandler, HTTPServer
import os
from pathlib import Path
import re
import threading
import unittest


def page(room):
    if not re.fullmatch(r"[1-9][0-9]{2}", room):
        raise ValueError("Нужен трёхзначный номер серверной")
    return f'<!doctype html><meta charset="utf-8"><h1>Оборудование · серверная {room}</h1>\n'


class Equipment(unittest.TestCase):
    def test_change(self):
        for room in ("204", "305"):
            self.assertIn(f"серверная {room}</h1>", page(room))

    def test_invalid(self):
        for value in ("", "000", "301a", "<b>"):
            with self.assertRaises(ValueError):
                page(value)


def test():
    tests = unittest.defaultTestLoader.loadTestsFromTestCase(Equipment)
    if not unittest.TextTestRunner(verbosity=2).run(tests).wasSuccessful():
        raise SystemExit(1)


def lint():
    source = Path(__file__).read_text()
    compile(source, "ci.py", "exec")
    if any(line.rstrip() != line for line in source.splitlines()):
        raise SystemExit("Лишние пробелы в конце строки")
    print("lint OK")


def build():
    room = os.getenv("ROOM", "204")
    data = page(room).encode()
    target = Path("dist")
    target.mkdir(exist_ok=True)
    (target / "index.html").write_bytes(data)
    (target / "sha256.txt").write_text(hashlib.sha256(data).hexdigest() + "\n")
    print(f"dist/index.html · серверная {room}")


def verify():
    data = Path("dist/index.html").read_bytes()
    if hashlib.sha256(data).hexdigest() != Path("dist/sha256.txt").read_text().strip():
        raise SystemExit("SHA-256 не совпадает. Сборка повреждена.")
    if data != page(os.getenv("ROOM", "204")).encode():
        raise SystemExit("В файле другая серверная. Проверь ROOM у обеих jobs.")
    print("SHA-256 OK")
    return data


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def smoke(root, expected, label):
    handler = functools.partial(Quiet, directory=root)
    with HTTPServer(("127.0.0.1", 0), handler) as server:
        thread = threading.Thread(target=server.serve_forever, args=(.02,), daemon=True)
        thread.start()
        conn = HTTPConnection(*server.server_address, timeout=3)
        try:
            conn.request("GET", "/")
            response = conn.getresponse()
            if response.status != 200 or response.read() != expected:
                raise RuntimeError("HTTP-проверка не прошла")
            print(f"{label} · HTTP 200 · содержимое верно")
        finally:
            conn.close()
            server.shutdown()
            thread.join()


def release():
    data = verify()
    site = Path("staging")
    site.mkdir(exist_ok=True)
    current = site / "index.html"
    previous = current.read_bytes() if current.exists() else page("101").encode()
    current.write_bytes(data)
    try:
        if os.getenv("FAULT") == "1":
            current.write_bytes(b"maintenance")
        smoke(site, data, "Новая версия")
    except Exception as exc:
        print("Новая версия не прошла проверку. Возвращаем прежнюю страницу.")
        current.write_bytes(previous)
        smoke(site, previous, "Восстановленная версия")
        raise SystemExit(f"{exc}. Откат выполнен.") from exc
    print("staging OK")


COMMANDS = {fn.__name__: fn for fn in (lint, test, build, verify, release)}
if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=COMMANDS)
    COMMANDS[parser.parse_args().command]()
