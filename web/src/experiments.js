// Small deterministic models for the slides. Never execute student code in the browser.
const choice=(caption,...options)=>({caption,options})
const model=(title,lead,fields,compute)=>({type:'experiment',title,lead,fields,compute})
const source=choice('Событие','Push','Запрос','Вручную')
const branch=choice('Ветка','main','feature')
const passed=choice('Тесты','Успех','Ошибка')
const version=choice('Версия','3.13','3.14')
const arg=choice('Режим','lint','test')
const files=choice('Файлы','Получены','Нет кода')
const run=(a,b)=>[`python ci.py ${['lint','test'][a]}`,b?'Нет ci.py · остановка':a?'Ran 2 tests · OK':'lint OK',b?'Получение кода должно завершиться до команды.':a?'Проверены замена номера и отказ для неверных данных.':'Проверены только текст программы и пробелы.']
const room={caption:'ROOM',value:'412'}
function page(num,damage){
 const valid=/^[1-9]\d{2}$/.test(num)
 return [`ROOM = "${num}"`,!valid?'Ошибка номера':damage?'SHA-256 не совпадает':`Серверная ${num} · SHA-256 OK`,!valid?'Нужны три цифры, первая от 1 до 9. Файлов нет.':damage?'Страницу изменили после сборки. Выпуск остановится.':'Страница совпадает с исходной суммой и ожидаемым номером.']
}
const change=choice('После сборки','Без правок','Подмена')
const transfer=choice('Архив','Есть','Отсутствует')
const fault=choice('Ответ сайта','Верный','Подмена')
const tests=choice('Проверки','Обе прошли','Сбой test','Сбой lint')
export const experiments=[
 model('Что выбирает режим','Измени последнее слово команды. Затем убери получение файлов.',[arg,files],run),
 model('Две причины запуска','Здесь push разрешён только в main. У запроса ветка означает цель слияния.',[source,branch],(s,b)=>[
  ['push','pull_request','workflow_dispatch'][s]+' · '+['main','feature'][b],s===1||(!s&&!b)?'test запущен':'Нет запуска',
  s===1?'Для запроса нет ограничения по цели.':s===2?'Ручное событие здесь не объявлено.':b?'Ветка не входит в список push.':'Основная ветка подходит.']),
 model('Сборка ждёт обе проверки','Сравни граф с одной и двумя зависимостями при сбое тестов.',[choice('Ждать','Только lint','Обе'),passed],(all,bad)=>[
  all?'build ← lint, test':'build ← lint',all&&bad?'Сборка заблокирована':'Сборка разрешена',
  bad&&!all?'Риск ошибки. Сбой тестов не блокирует build без этой зависимости.':'Сборка учитывает только указанные задания.']),
 model('Какой Python выбран','Меняй значение оси и способ передачи в настройку Python.',[version,choice('Выбор','Из матрицы','Всегда 3.13')],(v,f)=>[
  'matrix.py = '+['3.13','3.14'][v], 'Python '+['3.13','3.14'][f?0:v],v&&f?'Вторая копия повторяет первую. Сравни параметр с названием задания.':'Модель показывает запрошенную версию. Реальный Python здесь не запускается.']),
 model('Номер серверной','Введи 517, затем 000. Проверь, что изменит подмена страницы после сборки.',[room,change],page),
 model('Найти сборку','В хранилище ожидается site. Меняй доступность архива и запрашиваемое имя.',[transfer,choice('Скачать','site','draft')],(missing,other)=>[
  'download · '+(other?'draft':'site'),missing||other?'Архив не найден':'dist/index.html · SHA-256 OK',
  missing?'Производитель не сохранил результат.':other?'Отправили site, а запросили draft.':'Содержимое site восстановлено в dist.']),
 model('Ручной запуск GitHub','Сборка разрешена для main, запросов и ручного запуска. Выпуск требует ручного запуска из main.',[source,branch],(s,b)=>[
  ['push','pull_request','workflow_dispatch'][s]+' · '+['main','feature'][b],s===2&&!b?'build → deploy':!s&&b?'Нет запуска':'Только build',
  s!==2?'Условие ручного запуска ложно.':b?'Полная ссылка отличается от refs/heads/main.':'Оба сравнения истинны. Создан новый запуск.']),
 model('Задание GitLab','Проверь, как доступность исполнителя меняет журнал команды.',[arg,choice('Runner','Свободен','Занят')],(a,b)=>b?['job test','Pending · ожидание','Команда ещё не началась. Проверять её вывод пока рано.']:run(a,0)),
 model('Отбор GitLab','Разрешены запросы и отправки в main. Для запроса переменная ветки отсутствует.',[source,branch],(s,b)=>[
  ['push','merge_request_event','web'][s]+' · '+(s===1?'ветка не задана':['main','feature'][b]),s===1||(!s&&!b)?'Есть pipeline':'Нет pipeline',
  s===1?'Сработало правило для MR независимо от ветки.':s===2?'web создаёт новый запуск и не равен push.':b?'Имя ветки не совпало.':'Оба условия правила push истинны.']),
 model('Порядок стадий','Может ли build начать работу до результатов тестирования?',[choice('build','В check','В package'),tests],(later,bad)=>[
  later?'check → package':'check · lint, test, build',!later?'Возможен ранний старт':bad?'Сборка остановлена':'Сборка разрешена',
  !later?'Задания одной стадии без зависимостей могут начать одновременно.':bad?'Обязательная проверка завершилась ошибкой.':'Следующая стадия дождалась обеих проверок.']),
 model('Подстановка в образ','Выбери вариант PY и проверь, меняется ли тег контейнера.',[version,choice('Тег','Переменная','Постоянный')],(v,f)=>[
  'PY = '+['3.13','3.14'][v],'python:'+['3.13','3.14'][f?0:v]+'-slim',f?'Оба варианта запросят один образ.':'Runner выбирает образ до выполнения команд.']),
 model('Общий номер','Удали значение или измени номер. Сравни результат с отсутствующей переменной.',[room,choice('Переменная','Задана','Нет ключа')],(v,missing)=>missing?['ROOM отсутствует','Серверная 204','Использовано значение программы по умолчанию.']:page(v,0)),
 model('Получение в GitLab','Задание preview зависит от build. Измени настройки обеих сторон.',[transfer,choice('artifacts','true','false')],(missing,off)=>[
  'preview ← build',missing||off?'Нет dist/index.html':'SHA-256 OK',off?'Ожидание осталось, получение выключено.':missing?'Передача разрешена, но производитель ничего не сохранил.':'В preview получены страница и сумма.']),
 model('Подтверждение в GitLab','Выбери источник и реши, подтверждать ли ожидающую работу.',[choice('Источник','Push в main','Запрос','web'),choice('Кнопка','Ожидание','Нажата')],(s,yes)=>[
  ['push · main','merge_request_event','web'][s],s===2?'Нет pipeline':s?'Только build':yes?'Выпуск в staging':'deploy · manual',
  s===2?'Источник web не прошёл общий отбор.':s?'У MR нет задания выпуска.':yes?'Получен архив этого же запуска.':'Обязательное задание ждёт человека.']),
 model('Отказ после установки','В чистом каталоге предыдущая версия — 101. Измени ответ или сорви проверку до установки.',[choice('Архив','Целый','Повреждён'),fault],(bad,broken)=>[
  bad?'verify → ошибка суммы':broken?'HTTP 200 · maintenance':'HTTP 200 · серверная 305',bad?'Установки не было':broken?'Откат к 101 · код 1':'Установлена 305 · код 0',
  bad?'Остановились до записи, откат не требуется.':broken?'Ответ получен, но отличается от сборки. Прежняя страница восстановлена и проверена.':'Совпадают и статус, и содержимое.'])
]
export function experimentView(v,esc,reset){
 const controls=v.fields.map(({caption,options,value},k)=>`<div class="v-pair"><span>${esc(caption)}</span>${options?
  `<div class="v-choices">${options.map((label,j)=>`<button data-index="${k}" data-value="${j}">${esc(label)}</button>`).join('')}</div>`:
  `<input class="v-input" data-index="${k}" aria-label="${esc(caption)}" value="${esc(value)}" maxlength="6">`}</div>`).join('')
 return `<div class="v-pane"><div class="v-caption">Опыт · меняй данные${reset}</div><div class="v-body">${controls}<div class="v-example" aria-live="polite"><small>Вход</small><pre id="vSource"></pre><small>Результат модели</small><pre id="vOutput"></pre></div><div id="vStatus"></div></div></div>`
}
export function attachExperiment(v,area){
 const state=[]
 const find=s=>area.querySelector(s)
 const controls=Array.from(area.querySelectorAll('[data-index]'))
 function paint(){
  for(const el of controls){
   if(el.tagName==='BUTTON')el.setAttribute('aria-pressed',el.dataset.value===String(state[el.dataset.index]))
  }
  const [input,output,why]=v.compute(...state)
  find('#vSource').textContent=input
  find('#vOutput').textContent=output
  find('#vStatus').textContent=why
 }
 for(const el of controls){
  if(el.tagName==='BUTTON')el.onclick=()=>{state[el.dataset.index]=+el.dataset.value;paint()}
  else el.oninput=()=>{state[el.dataset.index]=el.value;paint()}
 }
 find('#vReset').onclick=()=>{
  v.fields.forEach((f,i)=>state[i]=f.value??0)
  for(const el of controls)if(el.tagName==='INPUT')el.value=state[el.dataset.index]
  paint()
 }
 find('#vReset').click()
}
