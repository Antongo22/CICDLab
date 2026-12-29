"""Loopback-only UI for the local CICDLab CLI."""
import argparse
import errno
import fcntl
from progress import passed, stamp, IDS
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
import os
from pathlib import Path
import re
import secrets
import signal
import subprocess as sp
import tempfile
import threading
import time
from urllib.parse import urlsplit



TOKEN = secrets.token_urlsafe(32)
LOCK = threading.RLock()
JOB = None
STATIC = Path("web/dist")
LESSONS = {f.stem: f for f in Path("lessons").glob("[0-9][0-9].md")}
FILES = {n: sorted(str(p.relative_to(Path("starters")/n))
                   for p in (Path("starters")/n).rglob("*")
                   if p.suffix == ".yml" and p.is_file()) for n in LESSONS}
ACTIONS = {"run", "plan", "demo", "example", "check"}


class Invalid(Exception):
    pass


def require(test, message="Некорректный запрос"):
    if not test:
        raise Invalid(message)


def file_path(root, n, name):
    require(n in LESSONS and name in FILES[n])
    p = Path(root) / n / name
    require(p.resolve() == p.absolute() and p.is_file(), "Проверь путь к учебному файлу.")
    return p


def revision(files):
    return hashlib.sha256(json.dumps(files,sort_keys=True).encode()).hexdigest()


def read_files(root, n):
    return {f: file_path(root,n,f).read_text() for f in FILES[n]}


def save(n, data):
    current = read_files("work", n)
    files = data.get("files")
    require(isinstance(files,dict) and files.keys()==current.keys())
    require(all(isinstance(s,str) and len(s.encode()) <= 131072 for s in files.values()),
            "Размер каждого файла ограничен 128 КБ.")
    require(data.get("revision") == revision(current) or files==current,
            "Файл изменился в другом окне. Скопируй свои правки и обнови страницу.")
    for name, value in files.items():
        if current[name]!=value:
            path = file_path("work", n, name)
            with tempfile.NamedTemporaryFile(mode="w",dir=path.parent,delete=False) as tmp:
                tmp.write(value)
            os.replace(tmp.name,path)
    return revision(files)


def outputs(n):
    result = {}
    for kind in ("work", "demo"):
        root = Path("sandbox") / kind / n
        for path in sorted(root.glob("*/*/*/*" if n == "15" else "*/*/*")):
            if path.resolve()==path.absolute() and path.is_file() and path.stat().st_size<=32768:
                result[str(path.relative_to("sandbox"))]=path.read_text(errors="replace")
    return result


class Run:
    def __init__(self, action, n, params):
        self.id=secrets.token_hex(12)
        self.n=n
        self.action=action
        self.output=""
        self.code=None
        self.started=time.monotonic()
        args=["./lab",action,n]
        if params:
            require(action in ("run","demo","plan") and isinstance(params,dict) and len(params)<=16)
            for key, value in params.items():
                require(re.fullmatch(r"[a-zA-Z_]\w*",key) and isinstance(value,str) and len(value)<=1000)
                args.extend(["-e",f"{key}={value}"])
        self.proc=sp.Popen(args,stdin=sp.DEVNULL,stdout=sp.PIPE,stderr=sp.STDOUT,
                           env=dict(os.environ,PYTHONUNBUFFERED="1"),
                           text=True,errors="replace",start_new_session=True)
        threading.Thread(target=self.collect,daemon=True).start()

    def collect(self):
        timer=threading.Timer(180,self.stop)
        timer.daemon=True
        timer.start()
        try:
            for line in self.proc.stdout:
                self.output=(self.output+line)[-150000:]
        finally:
            self.proc.stdout.close()
            self.code=self.proc.wait()
            timer.cancel()

    def stop(self):
        if self.proc.poll() is None:
            try:
                os.killpg(self.proc.pid,signal.SIGTERM)
                self.proc.wait(timeout=3)
            except sp.TimeoutExpired:
                os.killpg(self.proc.pid,signal.SIGKILL)
            except ProcessLookupError:
                pass

    def snapshot(self):
        return dict(id=self.id,lesson=self.n,action=self.action,output=self.output,code=self.code)


def api(path, data):
    global JOB
    n=data.get("lesson")
    if path=="state":
        done=passed()
        completed=max(stamp(i).stat().st_mtime for i in done) if len(done)==len(IDS) else None
        return dict(passed=done,completed=completed,
                    running=JOB.snapshot() if JOB and JOB.code is None else None)
    if path=="job" or path=="stop":
        require(JOB and JOB.id==data.get("id"),"Этот запуск уже завершён.")
        if path=="stop":
            JOB.stop()
        return JOB.snapshot()
    if path=="guide":
        return {"text":Path("GUIDE.md").read_text()}
    require(n in LESSONS)
    has_solution=all((Path("solutions")/n/f).is_file() for f in FILES[n])
    if path=="lesson":
        files=read_files("work",n)
        return dict(text=LESSONS[n].read_text(),files=files,revision=revision(files),
                    original=read_files("starters",n),hasSolution=has_solution,
                    outputs=outputs(n))
    if path=="solution":
        require(has_solution, "В этой копии проекта нет решения для урока.")
        return read_files("solutions",n)
    if path=="outputs":
        return outputs(n)
    with LOCK:
        require(not JOB or JOB.code is not None, "Дождись завершения текущего запуска.")
        if path=="save":
            return dict(revision=save(n,data),passed=passed())
        require(path=="start" and data.get("action") in ACTIONS)
        require(data.get("revision")==revision(read_files("work",n)), "Файлы изменились на диске. Обнови страницу перед запуском.")
        if data["action"]=="demo":
            require(has_solution)
        JOB=Run(data["action"],n,data.get("params"))
        return JOB.snapshot()


class App(BaseHTTPRequestHandler):
    def allowed(self):
        return self.headers.get("Host")==self.server.local_host

    def send(self,status,body,mime="application/json; charset=utf-8"):
        if not isinstance(body,bytes):
            body=json.dumps(body,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(body)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("Content-Security-Policy","default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if not self.allowed():
            return self.send(403,{})
        path=urlsplit(self.path).path
        if path=="/":
            return self.send(200,Path("web/index.html").read_text().replace("{{TOKEN}}",TOKEN).encode(),"text/html; charset=utf-8")
        if re.fullmatch(r"/[\w.-]+\.(?:css|js|woff2|svg)",path):
            f=STATIC/path[1:]
            if f.is_file() and not f.is_symlink():
                return self.send(200,f.read_bytes(),mimetypes.guess_type(str(f))[0] or "application/octet-stream")
        self.send(404,{})

    def do_POST(self):
        if (not self.allowed() or self.headers.get("Origin")!="http://"+self.server.local_host
            or self.headers.get("X-Lab-Token")!=TOKEN or not self.path.startswith("/api/")):
            return self.send(403,{"error":"Обнови страницу для подключения к тренажёру."})
        try:
            length=int(self.headers.get("Content-Length","0"))
            require(0<length<=1048576)
            data=json.loads(self.rfile.read(length))
            require(isinstance(data,dict))
            self.send(200,api(self.path[5:],data))
        except (Invalid,TypeError,ValueError,KeyError,OSError) as exc:
            self.send(400,{"error":str(exc)})

    def log_message(self,*args):
        pass


def acquire(lock):
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        return True
    except BlockingIOError:
        return False


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", default=8766, type=int)
    parser.add_argument("--stop", action="store_true")
    args = parser.parse_args()
    port = args.port
    if not 1 <= port <= 65535:
        parser.error("Нужен порт от 1 до 65535.")
    state = Path(".state")
    state.mkdir(mode=0o700, exist_ok=True)
    stop = state / f"web-{port}.stop"
    command = "./lab stop" + (f" --port {port}" if port != 8766 else "")
    # A lock identifies a running server in this checkout, even after a crash.
    # Never signal an unknown process just because it owns the requested port.
    with (state / f"web-{port}.lock").open("a") as lock:
        idle = acquire(lock)
        if args.stop:
            if idle:
                print(f"В этой папке CICDLab на порту {port} не запущен.")
                return
            stop.touch()
            for _ in range(120):
                if acquire(lock):
                    print(f"CICDLab остановлен. Порт {port} освобождён.")
                    return
                time.sleep(.05)
            raise SystemExit("Запрос на остановку отправлен. Сервер ещё завершает работу.")
        if not idle:
            print(f"CICDLab уже запущен на http://127.0.0.1:{port}/\nДля остановки выполни {command}")
            return
        stop.unlink(missing_ok=True)
        try:
            server = ThreadingHTTPServer(("127.0.0.1", port), App)
        except OSError as exc:
            if exc.errno != errno.EADDRINUSE:
                raise
            other = 8770 if port != 8770 else 8771
            raise SystemExit(f"Порт {port} занят. Попробуй ./lab web --port {other}") from None
        with server:
            server.local_host = f"127.0.0.1:{port}"
            server.timeout = .5
            print(f"CICDLab  http://{server.local_host}/   •   Ctrl+C или {command} для остановки", flush=True)
            try:
                while not stop.exists():
                    server.handle_request()
            except KeyboardInterrupt:
                pass
            finally:
                if JOB:
                    JOB.stop()
                stop.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
