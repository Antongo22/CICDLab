import {advanced} from './advanced.js'
import {slide,flow,table,code} from './slide.js'
import {practice} from './course.js'
import {topics} from './topics.js'
import {experiments} from './experiments.js'
import {lecture,sections} from './lecture.js'

export {sections}
export const chapters=[],full=[]
export const address=page=>page.id+'/'+page.key
function chapter(id,title,lesson,section=''){chapters.push({id,title,lesson,section})}
function add(key,tab,card){
 const {id,lesson}=chapters.at(-1)
 full.push({...card,id,lesson,chapter:chapters.length-1,key,tab})
}
const intro=[
 ['start','Проект и Git',['Сайт','Версия','Ветки','CI и CD']],
 ['runner','От команды до результата',['Запуск','Команда','Статус','Опыт']],
 ['project','Файл настройки',['YAML','Пути','Машина','Шаги']]
]
intro.forEach(([id,title,tabs],i)=>{
 chapter(id,title,1,i?'':'С нуля')
 tabs.forEach((tab,k)=>add(k+1,tab,lecture[4*i+k]))
})
// Distinct questions on the reading path, including a transfer exercise in each chapter.
const predict=[
 ['Если убрать получение кода, что произойдёт первым?','Python не откроет файл. Ни проверка текста, ни тесты не начнут работу.'],
 ['Что изменится при добавлении второй ветки в список push?','Появятся запуски при отправке в обе перечисленные ветки. Условия PR сохранятся.'],
 ['Какой признак в плане выдаёт раннюю сборку?','У build нет одной из обязательных проверок среди предшественников.'],
 ['Что надо обновить, если ось py переименовали в runtime?','Ссылку в параметре действия. Обращение matrix.py больше не указывает на ось.'],
 ['Что будет, если исправить HTML после вычисления суммы?','verify вычислит другую сумму и остановит процесс.'],
 ['Какой путь ожидает проверка после распаковки?','dist/index.html и рядом dist/sha256.txt. Обоих файлов в корне недостаточно.'],
 ['Можно ли подставить в github.ref одно слово main?','Для ветки нужна полная ссылка с префиксом refs/heads/.'],
 ...advanced.map(t=>[t.question,t.reason]),
 ['Когда не потребуется откат?','Если ошибка обнаружена до замены, восстанавливать ещё нечего.']
]
function trace(t){
 return flow(...t.trace.map((row,i)=>[['list','play','check'][i],...row.split('|')]))
}
const cases=[
 'job называется build. Команда внутри — python ci.py lint.',
 'Источник PR — release, цель — feature. Фильтр release стоит у push.',
 'Длительности · lint 12 с, test 35 с, build 8 с. Свободны два исполнителя.',
 'В списке 3.13 и 3.14. Вход действия всегда 3.13.',
 'Получены файлы из версии 204. Сейчас нужен номер 305.',
 'Выполнены только needs и checkout. Файлы dist не хранятся в Git.',
 'Условие проверяет release. Выбрана ветка feature.',
 ...advanced.map(t=>t.example),
 'После ошибки в версии 507 снова доступна проверенная страница 412.'
]
const ids=n=>String(n).padStart(2,'0')
for(const [i,t] of topics.entries()){
 const n=i+1,p=practice[i],v=experiments[i],q=predict[i]
 const [error,before,after,result]=t.error
 const name=n===15?'Терминал · отдельная папка с ci.py':'GitHub Actions · site.yml'
 const make=(key,tab,...args)=>add(key,tab,slide(...args))
 chapter(ids(n),p.title,n,({1:'GitHub Actions',8:'GitHub Actions · Практика',15:'GitHub Actions · Финал'})[n])
 make(1,'Задача',t.title,t.why,flow(['file','Что уже есть',p.start.split('. ')[0]],['list','Задача',p.steps[0]]),
  t.tool,'Какой результат нужен в этом задании?',p.goal)
 make(2,'Пример','Начни с малого',t.tool,code([1,15].includes(n)?'Команда · в папке с ci.py':name+' · фрагмент',t.mini),
  t.explain,'Какой эффект даёт этот пример?',t.output)
 make(3,'Синтаксис','Разбор синтаксиса','Выбери фрагмент. Прочитай запись по частям и предскажи результат. Затем открой «Код и вывод».',{type:'syntax',lesson:n},
  t.detail,...q)
 make(4,'Строки',t.title,n===15?'Работай в отдельной папке. Выполняй каждую строку по очереди.':'Выбирай строки кода. Отступы показывают, к какому полю относится команда.',
  {type:'walk',name:name+(n===15?'':' · пример'),text:t.code,steps:t.lines.map((s,k)=>[k+1,k+1,s])},
  t.detail,'Что делает последняя строка фрагмента?',t.lines.at(-1))
 make(6,'Ход','Что происходит по шагам',t.why,trace(t),t.extra,'Чем завершается этот пример?',t.trace[2].split('|')[1])
 make(7,'Опыт',v.title,v.lead,v,p.failure,'Что проверить в собственном запуске?',p.check)
 make(5,'Ошибка',error,'Сравни две записи. Найди, какая часть влияет на результат.',
  {type:'fix',name,before,after,result},p.hint,'Как убедиться, что исправление сработало?',p.check)
 make(8,'Вопрос','Предскажи результат',t.question,code('Исходные данные',cases[i]),'Сначала сформулируй прогноз. Назови конкретное поле или действие, от которого зависит результат.','Как объяснить ответ своими словами?',t.answer)
 make(9,'Практика',p.title,p.goal,code('Ориентир для самопроверки',p.result),p.files,
  'Что проверить при повторном запуске?',p.check)
}
chapter('safety','Доступ и проверка версии',15,'Перед сдачей')
add(1,'Доступ',lecture[42])
add(2,'Данные',slide('Секреты и доступ','Секрет — пароль или ключ, позволяющий действовать от имени сервиса. В учебной программе используются только открытые значения.',
 table(['Место','Что допустимо'],['YAML','Общий номер ROOM'],['Журнал','Открытые результаты'],['Настройки доступа','Ключ для разрешённой среды']),
 'Изменения из запросов могут поменять запускаемый код. Чтение проекта и право выпуска выдавай отдельно. В рабочем сценарии курса действия закреплены идентификаторами коммитов.',
 'Почему маскирования в журнале недостаточно?','Программа с доступом к ключу может его использовать. Выдавай только необходимый доступ проверенным заданиям.'))
add(3,'Хранение',slide('Архив или кеш','Кеш сохраняет данные для ускорения повторной работы. Артефакт передаёт конкретный результат.',
 table(['Назначение','Пример','При потере'],['Кеш','Пакеты Python','Скачать снова'],['Артефакт','Готовый сайт','Остановить выпуск']),
 'При пересборке исходники или зависимости могут измениться. Сначала установи, какой результат прошёл проверку.',
 'Как выбрать нужный архив?', 'Сопоставить запуск, коммит, производителя и контрольную сумму.'))
chapter('end','Проверка сайта',15)
add(1,'Ответ',lecture[40])
add(2,'Сбой',lecture[41])
chapter('home','Самостоятельная работа',1)
add(1,'Запуск',lecture[43])
add(2,'Сдача',lecture[44])

// The short class is a self-contained script. The address identifies the related
// page to open with «Вся тема», not a dependency on reading that page first.
const links=[
 'start/1','start/2','start/3','start/4','runner/1','runner/2','runner/3','runner/4',
 'project/1','project/2','project/3','project/4',
 '01/4','02/4','02/7','03/2','03/3','03/7','04/3','04/4','05/2','05/7','06/2','06/7',
 '07/3','07/4','07/7','08/3','08/4','09/3','09/4','09/7','10/4','10/7','11/4','12/4',
 '13/2','13/4','14/3','14/7','end/1','end/2','safety/1','home/1','home/2'
]
export const lessonPlan=lecture.map((item,i)=>{
 const linked=full.find(page=>address(page)===links[i])
 if(!linked)throw Error('Missing page '+links[i])
 return {...linked,...item}
})
