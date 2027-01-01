import {syntax} from './syntax.js'

const lookup=new Map()
for(const group of syntax.flat()){
 for(const [record,definition] of group.rows){
  const key=record.replace(/^- /,'').split(/[: ]/)[0]
  if(!lookup.has(key)&&key.length>1)lookup.set(key,{title:key,definition,example:group.code,explanation:group.out,kind:group.tab})
 }
}
function add(keys,definition,example,explanation,kind='CI/CD'){
 for(const title of keys.split(' '))lookup.set(title,{title,definition,example,explanation,kind})
}
add('on','Какие события создают запуск GitHub.','on: push','Сценарий запускается при отправке кода.')
add('jobs','Группа заданий сценария GitHub. Каждое получает свою рабочую папку.','jobs:\n  lint:\n    runs-on: ubuntu-latest','Под jobs идут имена заданий, ниже — их настройки и шаги.')
add('runs-on ubuntu-latest','Выбор машины для задания GitHub.','runs-on: ubuntu-latest','Исполнитель использует стандартный образ Ubuntu.')
add('steps','Список шагов одного задания.','steps:\n  - uses: actions/checkout@v7\n  - run: python ci.py lint','Шаги идут по очереди и видят одни и те же файлы.')
add('actions uses checkout actions/checkout@v7','uses вызывает готовое действие. checkout получает файлы проекта.','- uses: actions/checkout@v7','Владелец actions, действие checkout, версия v7. В папке появится ci.py.')
add('run python ci.py','Команда исполнителя. Пробелы отделяют программу, файл и аргумент.','- run: python ci.py lint','Python откроет ci.py и передаст программе режим lint.')
add('test lint','Имя задания не выбирает вид проверки. За него отвечает аргумент программы.','python ci.py test','test запускает тесты поведения, lint проверяет оформление кода.')
add('permissions contents read','Права временного ключа GitHub для работы с проектом.','permissions:\n  contents: read','У исполнителя есть право читать файлы репозитория.')
add('name','Подпись сценария в корне или имя архива внутри with.','with:\n  name: report','При передаче архива имена у отправителя и получателя должны совпасть.')
add('needs','От каких заданий зависит текущая работа.','needs: [style, unit]','В обычном случае нужны два успеха. В GitHub файлы отдельно передаёт действие загрузки.')
add('matrix.py py ${{matrix.py}}','Выражение GitHub. Точка выбирает поле текущей копии.','python-version: ${{ matrix.py }}','Если py равно 3.14, действие настройки получит строку 3.14.')
add('PY ${PY}','Переменная матрицы GitLab. В каждой копии своё значение.','image: python:${PY}-slim','При PY равном 3.13 исполнитель выберет python:3.13-slim.')
add('$ ${{ {{ }} { }','Границы подстановки зависят от платформы.','${{ matrix.py }}\n${PY}','Первая запись читает поле матрицы GitHub. Вторая вставляет переменную GitLab в имя образа.')
add('if == && >-','Условие проверяют до запуска. == сравнивает значения, && требует выполнения обоих условий.',"if: >-\n  github.event_name == 'push' &&\n  github.ref == 'refs/heads/release'",'Знак > объединяет строки пробелом, минус убирает последний перенос. Подходит отправка в release.')
add('artifacts','Архив результатов GitLab. Внутри needs одноимённый ключ разрешает или запрещает получение.','artifacts:\n  paths: [dist/]','После успешной сборки файлы dist сохраняются для следующих заданий.')
add('true false','Логические значения «да» и «нет».','allow_failure: false','Здесь отказ задания делает весь запуск неуспешным.')
add('when manual on_success','Момент запуска задания GitLab.','when: manual','manual требует подтверждения, on_success запускает работу автоматически после успеха.')
add('environment staging deploy','Среда, в которую устанавливают проверенную версию.','environment: staging','staging — учебная среда. Само имя ничего не устанавливает, для этого нужна команда release.')
add('branch push pull_request branches','Событие и фильтр веток GitHub.','on:\n  push:\n    branches: [demo]','В push проверяют обновляемую ветку, в pull_request — цель запроса.')
add('CI_PIPELINE_SOURCE $CI_PIPELINE_SOURCE merge_request_event','Переменная GitLab с причиной запуска.','if: \'$CI_PIPELINE_SOURCE == "push"\'','Совпадёт при отправке. Для запроса значение merge_request_event, для запуска из интерфейса — web.')
add('CI_COMMIT_BRANCH $CI_COMMIT_BRANCH','Имя ветки GitLab в процессе для ветки.','if: \'$CI_COMMIT_BRANCH == "demo"\'','При запросе на слияние переменной ветки нет.')
add('github.ref github.event_name','Поля контекста GitHub. Точка выбирает одно поле.','github.ref == \'refs/heads/demo\'','ref содержит полную ссылку, event_name — имя события запуска.')
add('ROOM','Номер серверной, который получит программа.','ROOM: "412"','Если переменная отсутствует, ci.py берёт 204. Пустая строка приведёт к ошибке.')
add('image slim','Образ контейнера для выполнения задания GitLab.','image: python:3.13-slim','Первое двоеточие отделяет ключ, второе отделяет тег от имени образа.')
add('build verify release','Три режима программы ci.py для работы со страницей.','python ci.py build','build создаёт страницу, verify проверяет сборку, release устанавливает её и сверяет ответ сайта.')
add('path dist','Папка для файлов сборки.','path: dist/','Действие отправки читает каталог, действие получения распаковывает в него архив.')
add('upload-artifact download-artifact','Действия GitHub для передачи сборки.','- uses: actions/upload-artifact@v7\n  with:\n    name: report\n    path: dist/','Другая job получает архив report через download-artifact.')
add('script','Команды задания GitLab в порядке выполнения.','script:\n  - python ci.py lint','Дефис начинает элемент списка. Режим lint проверяет текст программы.')
add('workflow_dispatch','Событие ручного запуска GitHub.','on: workflow_dispatch','Оператор выбирает ветку. Условия заданий проверяются отдельно.')
add('[ ] ,','Знаки короткой записи списка YAML.','branches: [demo, release]','Скобки ограничивают список. Запятая разделяет два имени.','YAML')
add(': - #','Служебные знаки разметки YAML.','steps:\n  - run: python ci.py lint  # проверка','Двоеточие отделяет ключ. Дефис с пробелом начинает элемент списка. Решётка начинает комментарий.','YAML')
add('@ v7 v8','Знак @ отделяет версию действия от его имени.','actions/checkout@v7','Версия действия и версия Python независимы.')
export function explainSelection(file,line,from,to){
 const word=line.slice(from,to).trim()
 if(!word)return
 const full=Array.from(line.matchAll(/[\w.-]+/g)).find(m=>m.index<=from&&to<=m.index+m[0].length)?.[0]
 if(file.endsWith('.py')&&!['ROOM','build','verify','release','lint','test'].includes(word))return
 return lookup.get(full)||lookup.get(word.replaceAll(' ','').replace(/:$/,''))||lookup.get(word)
}
