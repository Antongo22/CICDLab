# Показ на паре

Сайт колледжа состоит из одной страницы. [ci.py](ci.py) собирает её, проверяет содержимое, выпускает в локальную папку и при сбое восстанавливает прошлую страницу. Внешнего сервера и ключей доступа к нему нет. Запускай команды из чистого каталога примера. Программа перезаписывает файлы в dist и staging.

## 1. Воспроизвести шаги вручную

Открой второй терминал в корне CICDLab и оставь тренажёр запущенным в первом.

```bash
cd examples/intro
python3 ci.py lint
python3 ci.py test
ROOM=204 python3 ci.py build
python3 ci.py release
cat staging/index.html
```

Два теста проверяют замену кабинета и обработку неправильных номеров. В конце виден кабинет 204. Теперь выпусти кандидата с управляемой ошибкой.

```bash
ROOM=305 python3 ci.py build
ROOM=305 python3 ci.py verify
ROOM=305 FAULT=1 python3 ci.py release
echo $?
cat staging/index.html
```

Проверка хеша прошла, но HTTP вернул страницу технических работ. После восстановления видны код выхода 1 и прежний кабинет 204. Повтори без сбоя с тем же артефактом.

```bash
ROOM=305 python3 ci.py release
cat staging/index.html
cd ../..
```

Теперь в staging кабинет 305. Каждый release поднимает временный HTTP-сервер только на время проверки. Чтобы рассмотреть последнюю страницу в браузере, выполни в корне проекта следующую команду и открой [локальную страницу](http://127.0.0.1:8081/). Для остановки нажми Ctrl+C.

```bash
python3 -m http.server 8081 --bind 127.0.0.1 --directory examples/intro/staging
```

## 2. Сравнить решения без аккаунта

```bash
./lab demo 2 -e branch=feature
./lab demo 2 -e event=request
./lab demo 7 -e event=push
./lab demo 7 -e event=manual
./lab demo 14 -e approve=0
./lab demo 14 -e approve=1
./lab demo 15
```

Задай группе три вопроса. Почему первая команда не запускает тест? В какой момент появляется артефакт? В каком из двух вариантов человек подтверждает работу с уже собранным архивом?

## 3. Настоящие платформы

Для показа без своего проекта открой [Actions курса](https://github.com/Antongo22/CICDLab/actions/workflows/site.yml). В [рабочем сценарии](../../.github/workflows/site.yml) путь к программе включает examples/intro, версии actions закреплены полными SHA и есть дополнительная job lab для проверки тренажёра.

Для собственной практики создай пустой учебный проект с основной веткой main на выбранной платформе. Сначала подготовь **отдельную** папку. Ниже пример с эталонами. Для проверки своей работы замени solutions на work. GitHub читает только файл в .github/workflows, GitLab по умолчанию использует .gitlab-ci.yml.

```bash
project=$(mktemp -d)
mkdir -p "$project/.github/workflows"
cp examples/intro/ci.py "$project/"
cp solutions/15/site.yml "$project/.github/workflows/"
cp solutions/15/.gitlab-ci.yml "$project/"
cd "$project"
git init -b main
git add ci.py .github/workflows/site.yml .gitlab-ci.yml
git commit -m "Check and package the campus timetable"
```

Выполни команды ниже, подставив URL своего пустого проекта. Используй собственный доступ Git, не вставляй токены в файлы. Убедись, что на площадке включены задания и доступны минуты исполнителей.

```bash
git remote add origin URL_ПРОЕКТА
git push -u origin main
```

### GitHub Actions

1. Открой **Actions → Campus**. После push найди lint, две версии test, build и пропущенный deploy. В блоке Artifacts скачай site. В архиве должны быть index.html и sha256.txt.
2. Выбери **Run workflow** для main. В новом запуске дождись deploy. Проверь в журнале имя скачанного артефакта, SHA-256, HTTP и staging OK.
3. Для опыта создай ветку от main, измени ROOM в site.yml и открой PR. Убедись, что сборка прошла, а выпуск пропущен.

### GitLab CI/CD

1. Используй GitLab Runner с поддержкой контейнерных образов. Проверь файл в **Build → Pipeline editor**. Открой **Build → Pipelines** и выбери запуск main.
2. Проверь стадию check с тремя jobs, затем package. Скачай архив build. Pipeline ждёт ручной deploy. Запусти его кнопкой рядом с job. Найди в логе staging OK.
3. Измени ROOM в новой ветке и открой MR. В этом pipeline должны быть проверки и сборка без deploy. Если job в Pending, проверь доступность runner, теги и ограничения проекта.

Обе платформы выполняют временный выпуск на машине исполнителя. После завершения job сайт не остаётся доступным в интернете. Ни в одном упражнении не нужны секреты реального сервера.

[Справочник по синтаксису и ссылки на документацию](../../GUIDE.md) · [К курсу](../../README.md)
