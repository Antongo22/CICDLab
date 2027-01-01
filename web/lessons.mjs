import {practiceMap,pointLabel,locatePoint} from './src/practice-map.js'
import {advanced} from './src/advanced.js'
import {filePlatform,examplePlatform} from './src/platform.js'
// Regenerate the standalone lessons from the same material used by the slides.
// Reads only public templates. Never consult work/ or saved progress.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {preparation,excerpts,scenarioKeys} from './src/preparation.js'
import {explanation} from './src/explanation.js'
import {practice} from './src/course.js'
import {syntax} from './src/syntax.js'
import {topics} from './src/topics.js'

function publish(path,content){
 if(!process.argv.includes('--check'))return writeFileSync(path,content)
 if(readFileSync(path,'utf8')!==content)throw Error(path+' устарел. Выполни npm run lessons.')
}
const tick=String.fromCharCode(96)
const fmt=value=>tick+value+tick
const block=(type,text)=>tick.repeat(3)+type+'\n'+text+'\n'+tick.repeat(3)
const read=path=>readFileSync(path,'utf8').trimEnd()
const lines=(...rows)=>rows.filter(Boolean).join('\n\n')
const indent=(text,n)=>text.split('\n').map(l=>' '.repeat(n)+l).join('\n')
const gh='name: Status\non: push\npermissions:\n  contents: read\njobs:\n'
const checkout='    - uses: actions/checkout@v7\n'
const job=(name,action=name)=>`${name}:\n  runs-on: ubuntu-latest\n  steps:\n${checkout}    - run: python ci.py ${action}`
const build=job('build')
function example(n,t){
 switch(n){
  case 1:return t.code
  case 2:return gh.replace('on: push',t.code)+indent(job('lint'),2)
  case 3:return gh+indent([job('test'),job('lint'),t.code].join('\n'),2)
  case 4:return gh+'  lint:\n    runs-on: ubuntu-latest\n'+indent(t.code,4)
  case 5:return gh.replace('jobs:',t.mini+'\njobs:')+'  build:\n    runs-on: ubuntu-latest\n'+indent(t.code,4)
  case 6:return gh+indent(build+'\n'+indent(t.mini,4)+'\n'+t.code,2)
  case 7:return gh.replace('on: push',t.mini)+indent(build+'\n'+indent(topics[5].mini,4)+'\n'+t.code+
   '\n  runs-on: ubuntu-latest\n  steps:\n'+checkout+'    - uses: actions/download-artifact@v8\n      with:\n        name: report\n        path: dist/\n    - run: python ci.py release',2)
 }
}
const basics=lines(
 'Проект — папка с программой и настройками. Программа ci.py делает страницу для учёта оборудования. HTML — текст, который браузер показывает как страницу. Номер серверной должен состоять из трёх цифр, от 100 до 999.',
 'Git хранит историю проекта. Папка с этой историей называется репозиторием. Коммит — сохранённая версия, ветка — имя линии изменений. Основная ветка примера называется main, рабочая — feature. Push означает отправку изменений с компьютера на сервер. На GitHub команда хранит проект и запускает проверки через GitHub Actions.',
 'CI, непрерывная интеграция, помогает часто объединять изменения и автоматически проверять их. Сборка создаёт готовые файлы. Выпуск устанавливает выбранную версию. Если проверенная версия готова к выпуску по решению человека, это непрерывная поставка. Если система выпускает сама, это непрерывное развёртывание. Оба варианта сокращают до CD.',
 '### Где программа, а где инструкция',
 'Путь — адрес файла. Косая черта отделяет папки. В учебном проекте GitHub файл site.yml лежит в папке workflows внутри .github. Точка в начале входит в имя. Корень — верхняя папка проекта. При запуске программа ci.py будет в корне. В самом курсе исходник хранится в examples/intro/ci.py. Его копирует тренажёр.',
 'GitHub Actions — система запуска проверок. Workflow — описание процесса, событие определяет повод для запуска. Job — отдельное задание в нём. Runner — исполнитель, который получает задание и выполняет шаги. Рабочая папка общая для шагов одной job. Журнал — текстовая запись происходящего.',
 '### Как читать YAML',
 'Расширение — окончание имени после точки. Файл с расширением yml написан в формате YAML. В строке ниже name — ключ, Status — его значение. Кавычки подчёркивают, что значение является текстом. Это пример структуры, его не нужно вставлять в задание.',
 block('yaml','name: "Status"\nchecks:\n  - lint\n  - test  # второй элемент'),
 'Двоеточие с пробелом отделяет ключ от значения. Если после двоеточия сразу перейти на новую строку, можно начать вложенный блок. В курсе один уровень — два пробела, без табуляции. Одинаковый отступ показывает соседей. Дефис с пробелом начинает элемент списка. Внутри runs-on дефис соединяет части имени. Решётка после пробела начинает комментарий. Краткая форма списка — [lint, test]. Запятая разделяет элементы. Не повторяй ключ в одной группе.',
 '### Как прочитать журнал',
 'Команда — инструкция программе. Интерпретатор Python читает инструкции из файла с расширением py. Синтаксис — правила записи этих инструкций. Рабочая папка — место, где команда по умолчанию ищет файлы. Терминал — окно для запуска команд. В тренажёре журнал появится под редактором. В нём знак $ перед командой обозначает приглашение терминала, вводить его не надо. Код выхода 0 означает успех. Ненулевой код сообщает об ошибке. Галочка отмечает успешное задание. В плане run означает запуск, а «старт» — отсутствие заданий, которых надо дождаться.',
 'В журнале строка вида test_change ... ok означает, что именованная проверка прошла. Время в секундах при повторе может меняться. Тренажёр моделирует отправку изменений. Он не подключается к твоему аккаунту. Ubuntu — операционная система исполнителя на GitHub. Действие (action) — готовая операция, например получение кода. Токен — временный ключ доступа. Для получения файлов ему достаточно чтения.')
const intros=[
 basics,
 'Слияние — включение изменений одной ветки в другую. В уроке 01 мы использовали одно событие. Теперь branch задаёт имя ветки, event — причину запуска. Параметры находятся в меню «… → Параметры запуска». Знак = отделяет имя поля тренажёра от значения. Для event доступны push (отправка), request (запрос на слияние) и manual (запуск оператором). Это не сравнение и не часть YAML. Несколько параметров вводят на отдельных строках.',
 'Параметр — настройка программы. Режим build берёт номер серверной из параметра ROOM, при его отсутствии выбирает 204 и создаёт файлы в папке dist. У режима программы build и у задания build одинаковые имена только для удобства.',
 'Python — язык программы и название её интерпретатора. Версия 3.13 читается как третья основная ветка и тринадцатый выпуск внутри неё. Точка в таком номере разделяет части версии.',
 'Файлы состоят из байтов — единиц хранения данных. SHA-256 вычисляет по ним контрольную сумму для сравнения. Проверке нужны и файлы, и ожидаемый номер. Команда verify проверяет уже созданную страницу без новой сборки.',
 'Архив объединяет несколько файлов для передачи. В уроке 03 порядок задавался зависимостью. Здесь дополнительно нужно передать результат через хранилище. preview — имя задания, которое откроет копию сборки.',
 'Сервер принимает запросы и возвращает ответы по правилам HTTP. Временная установка нужна для проверки ответа. Для опыта event=manual означает запуск всего сценария по кнопке. Параметр fault=1 моделирует ошибку ответа, fault=0 возвращает обычную работу. Оба задаются в меню «…», не в редакторе YAML.',
 ...advanced.map(t=>t.tools.map(([key,v])=>fmt(key)+' — '+v).join(' ')),
 'Вспомни зависимости из урока 03, передачу файлов из 06 и допуск к выпуску из 14. Здесь все задания относятся к одному workflow GitHub Actions.'
]
const observed=[
 'lint OK. В этом опыте ещё нет проверки поведения.',
 'push в release запускает lint. Для сравнения в задании потребуется другая ветка.',
 'План build ← test. Сверь, почему успех lint ещё не обязателен.',
 'Две копии lint. В журнале python · 3.13 и python · 3.14 означают выбранные версии в модели.',
 'Серверная 412 и SHA-256 OK.',
 'Сборка отправляет report, затем preview скачивает его и проверяет сумму.',
 'Выбран ручной запуск из release. Подтверждение новой страницы завершается staging OK.',
 ...advanced.map(t=>t.reason),
 'Показан успешный выпуск 412 без сбоя. В опыте с терминалом следующий кандидат 507 откатится к 412.'
]
const trial=[
 'Сравни test и lint в журнале. Измени только подпись name. Режим команды останется прежним.',
 'Замени release в примере на develop. Какие отправки теперь создадут запуск? Прогноз проверяй через план.',
 'Сравни ожидание одной и двух проверок. При отказе lint и зависимости только от test настоящая платформа может начать build. Модель останавливает запуск на первой ошибке.',
 'Замени вторую версию на 3.12 и пересчитай количество копий. Оно останется равным двум.',
 'Собери 517 дважды. При одинаковом содержимом контрольная сумма не изменится.',
 'Попробуй другое имя архива сначала у получателя, затем с обеих сторон. Что изменится при совпадении имён?',
 'Сравни запуск из release и из feature. Фильтр проверяет полную ссылку, в том числе префикс.',
 ...advanced.map(t=>t.check),
 'Проверь откат с другими номерами в отдельной папке. Ожидание — прежнее содержимое после сбоя, успешный выпуск при повторе без FAULT.']
const lookup=new Map([
 ['name','Подпись сценария или имя архива внутри with.'],['on','События, создающие запуск.'],['push','Отправка кода.'],['branches','Разрешённые ветки.'],['pull_request','Запрос на слияние GitHub.'],['workflow_dispatch','Возможность запуска по кнопке GitHub.'],
 ['permissions','Права временного ключа.'],['contents','Чтение файлов проекта.'],['jobs','Группа заданий.'],['runs-on','Машина, которая получит задание.'],['steps','Упорядоченные шаги.'],['needs','Задания, которых надо дождаться.'],['strategy','Параметры создания вариантов.'],['matrix','Сочетания значений.'],['py','Версии Python для GitHub.'],['with','Значения для действия выше.'],['python-version','Выбор Python для последующих шагов.'],['env','Общее окружение GitHub.'],['ROOM','Номер серверной, переданный как текст.'],['path','Каталог отправки или распаковки.'],['if','Условие выбора. Сравни значения слева и справа от ==.'],['environment','Название среды для установки.'],
 ['max-parallel','Верхняя граница одновременных копий задания.'],['retention-days','Срок хранения архива в днях.']
])
function annotate(line){
 const text=line.trim().replace(/^- /,'')
 const key=text.split(':')[0]
 if(text.startsWith('#'))return 'Комментарий. Пока не добавляет шагов.'
 if(text.includes('python ci.py '))return 'Вызов программы. '+({lint:'Проверяется оформление.',test:'Выполняются тесты.',build:'Создаётся пара файлов.',verify:'Проверяется готовая сборка без установки.',release:'Установка, запрос и возможный откат.'})[text.split('ci.py ')[1].split(' ')[0]]
 if(key==='uses')return 'Готовое действие. '+({checkout:'Получить исходники.','setup-python':'Выбрать Python.','upload-artifact':'Загрузить архив.','download-artifact':'Скачать архив.'})[text.split('/')[1].split('@')[0]]
 if(['build','test','lint','preview','deploy'].includes(key))return 'Начало задания. Имя не определяет команду.'
 if(!lookup.has(key))throw Error('Missing explanation for '+text)
 return lookup.get(key)
}
mkdirSync('../examples/mini',{recursive:true})
for(const [i,p] of practice.entries()){
 const t=topics[i],n=i+1,id=String(n).padStart(2,'0')
 const names=['site.yml']
 const startup=names.map(name=>{
  const original=read('../starters/'+id+'/'+name)
  return lines('#### '+filePlatform(name)+' · '+name,original.split('\n').map((line,i)=>`- ${i+1}. ${fmt(line.trim())} — ${annotate(line)}`).join('\n'))
 }).join('\n\n')
 const file=`../examples/mini/${id}.yml`
 // Lessons 08–15 use standalone workflow examples as their source.
 const source=n<=7?example(n,t):read(file)
 if(n<=7)publish(file,source+'\n')
 const g=preparation[i]
 const entries=rows=>'| Запись | Что означает |\n|---|---|\n'+rows.map(([key,meaning])=>'| '+fmt(key)+' | '+meaning+' |').join('\n')
 const demo=excerpts(g,source).map(({start,end,text})=>lines(
  (end===start?'Строка '+start:'Строки '+start+'–'+end)+' учебного файла',block('yaml',text))).join('\n\n')
 const preparationText=lines(
  '## Перед практикой',g.why,
  '### '+(n===1?'Что умеет ci.py':'Инструменты урока'),entries(g.tools),g.details&&lines('### Что делает каждая команда',entries(g.details)),g.note,
  '### Как читать запись',g.grammar,entries(g.parts),
  g.pattern&&lines('### Как совместить события',block('yaml',g.pattern),g.patternNote),
  '### Рабочий пример · '+examplePlatform(n),g.example,demo,
  '**Предскажи результат.** '+g.question,g.options.map((option,k)=>(k+1)+'. '+option).join('\n'),
  'В корне курса выполни '+fmt('./lab example '+n)+'. Эта команда запускает отдельный файл '+fmt('examples/mini/'+id+'.yml')+' и не меняет задание.',
  '**Ответ на вопрос.** '+g.options[g.correct]+'. '+g.reason,'В журнале найди '+fmt(g.evidence)+'.')
 const scenarios=g.cases?lines('### Сценарии для проверки',
  entries(scenarioKeys(g)),
  'Символ = связывает параметр со значением. Это настройки тренажёра, в YAML их вставлять не нужно. В терминале перед каждой парой укажи -e.',
  'Каждый опыт начинай с чистого поля в «… → Параметры запуска». Введи по одной паре имя=значение на строку, нажми «Применить», затем «Запустить». В терминале вместо этого используй одну из команд ниже. Сбрось параметры перед обычным запуском.',
  g.cases.map(([params,result])=>'- '+fmt('./lab run '+n+(params?' -e '+params.split(' ').join(' -e '):''))+' — '+result).join('\n')):''
 const solution=lines('## Решение с объяснением',
  'Сначала проверь свой вариант. Кнопка «Решение» в редакторе покажет различия по строкам. Для отдельного запуска эталона используй '+fmt('./lab demo '+n)+'.',
  ...names.map(name=>'['+filePlatform(name)+' · '+name+'](../solutions/'+id+'/'+name+') — '+explanation(n,name)))
 const intro=`Работай в ${names.map(fmt).join(' и ')}. Исходная программа ci.py уже подготовлена. Меняй только YAML. Параметры вводятся через «… → Параметры запуска», по одному на строку. Очищенное поле возвращает исходные условия.`
 const map=practiceMap[i],starter=read('../starters/'+id+'/site.yml')
 const points=map.points.map(([path,tip])=>{
  const line=locatePoint(starter,path)
  if(!line)throw Error('Проверь поле '+path+' в заготовке '+id)
  return '- '+fmt(pointLabel(path))+' (строка '+line+') — '+tip
 }).join('\n')
 const prep=lines('## Что подготовлено',p.start,intro,
  '### Первый запуск заготовки','До правки нажми «Запустить» или выполни '+fmt('./lab run '+n)+' без дополнительных параметров. В журнале найди '+fmt(map.before)+'. '+map.why,
  '### Где править',p.goal,'Номера строк относятся к исходному site.yml. Стрелка показывает вложенность полей. В тренажёре нажми на поле в разделе «Практика», чтобы перейти к нему.',points,
  '## Задание',p.steps.map((s,k)=>`${k+1}. ${s}`).join('\n'),
  '## Ожидаемый результат',block('text',p.result),p.files,scenarios,
  '### Ошибка и повторный запуск',p.failure,p.check,
  'Каждый запуск создаёт чистые папки. План только показывает зависимости. После «Запустить» читай журнал и раздел work во вкладке «Файлы». Демонстрация помечена demo. Проверка не обновляет эту вкладку и работает со своими входными данными.',
  'Сохрани имена заданий, версии действий и остальные поля, которые задание не просит менять. Проверка сравнивает действия, события, связи и параметры, затем запускает стандартный сценарий.')
 const context=[
  'Для команды используй рабочую папку с ci.py. В тренажёре достаточно кнопки учебного примера.',
  'Фрагмент заменяет поле on на верхнем уровне. Выше вложенных событий остаётся один общий ключ.',
  'Фрагмент находится внутри jobs рядом с lint и test.',
  'Поле strategy находится внутри job рядом с runs-on. Здесь показан фрагмент на том же уровне, что и steps.',
  'Поле env находится в корне. Поле steps — внутри задания сборки.',
  'Первый фрагмент — элемент steps после сборки. Второй показывает отдельное задание внутри jobs.',
  'Поле on находится в корне, а deploy — внутри jobs. Дальше у deploy будут получение исходников, скачивание архива и запуск release.',
  ...advanced.map(t=>'Пример GitHub Actions. Строки '+t.range.join('–')+' из отдельного workflow.'),
  'Для этого опыта нужна отдельная папка.'
 ][i]
 const intro15=n===15?'Сначала выполни команды из раздела «Подготовка» выше. Проверяй выпуск в той же временной папке. Для запуска примера курса через ./lab вернись в корень проекта в другом терминале.':''
 const theory=lines('## Теория','### С нуля · '+t.title,intros[i],t.why,t.tool,
 '### Минимальный пример',context,t.explain,block([1,15].includes(n)?'bash':'yaml',t.mini),'Ожидаемый эффект',block('text',t.output),
 '### Разбор синтаксиса',syntax[i].map(({tab,where,code,out,rows})=>lines(
  '#### '+tab,where,block(where.startsWith('Терминал')||where.startsWith('Та же папка')?'bash':where.startsWith('Параметры')||where.startsWith('Расположение')?'text':'yaml',code),
  '| Запись | Как читать |\n|---|---|\n'+rows.map(([k,v])=>`| ${fmt(k)} | ${v} |`).join('\n'),
  tab==='Журнал'?'**Строки журнала**':'**Результат**',block('text',out))).join('\n\n'),
 '### Пример по строкам',intro15||'Фрагмент показывает изучаемую часть. Полный пример запускается отдельно от редактора.',
 block(n===15?'bash':'yaml',t.code),t.lines.map((s,k)=>`${k+1}. ${s}`).join('\n'),t.detail,
 '### Порядок выполнения',t.trace.map(v=>'- '+v.replace('|',' — ')).join('\n'),t.extra,
 '### Как повторить пример',`Учебный пример для **${examplePlatform(n)}**. Во втором терминале в папке CICDLab выполни ${fmt('./lab example '+n)}. Здесь ./ означает текущую папку, lab — программу курса, example — отдельный опыт, число — номер урока. ${n===15?'Эта команда показывает только успешный выпуск для 412. Опыт с отказом выше выполняй вручную в отдельной папке.':'Пример использует готовый файл '+fmt('examples/mini/'+id+'.yml')+' и не меняет редактор.'}`,
 observed[i]+' Временные файлы примера удаляются, «Файлы» остаются от последнего запуска задания.',
 '### '+t.error[0],'До исправления',block(n===15?'bash':'yaml',t.error[1]),'После исправления',block(n===15?'bash':'yaml',t.error[2]),t.error[3],
 '### Проверь себя',t.question,'**Ответ.** '+t.answer,trial[i],
 '### Карта заготовки','Номера относятся к исходному файлу до редактирования. Вложенность видна в редакторе.',startup)
 const path=names.map(name=>`**${filePlatform(name)}** · [${name}](../work/${id}/${name})`).join(' · ')
 publish('../lessons/'+id+'.md',lines('# '+id+'. '+p.title,p.goal,`${p.minutes} мин · ${path} · [Пример для ${examplePlatform(n)}](${file})`,preparationText,prep,theory,'## Подсказка',g.transfer,p.hint,g.hint,solution)+'\n')
}
