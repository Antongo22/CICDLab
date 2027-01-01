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
 model('Какую ветку проверяет PR','Фильтр branches разрешает только main. Выбирай источник и цель.',[choice('Откуда','feature','fix'),choice('Куда','main','develop')],(a,b)=>[
  ['feature','fix'][a]+' → '+['main','develop'][b],b?'Нет запуска':'Тесты запущены',b?'Цель develop не совпала с main.':'Оба источника подходят, если изменения направлены в main.']),
 model('Сколько уровней у ветки','Сравни список main и release/* с тремя именами.',[choice('Ветка','main','release/v1','release/a/b')],i=>[
  ['main','release/v1','release/a/b'][i],i===2?'Нет запуска':'Ветка подходит',['Точное совпадение.','После release/ один сегмент.','Звёздочка не захватывает второй слеш.'][i]]),
 model('Запуск и пропуск','Выбери событие и результат тестов. Разрешены push и pull_request.',[source,passed],(a,b)=>[
  ['push','pull_request','workflow_dispatch'][a],a===2?'Нет запуска':b?'test завершился ошибкой':a?'Только test':'test → build',
  a===2?'Событие отсутствует в on.':b?'Не выполнена зависимость build.':a?'Условие build ложно для PR.':'Проверки прошли при push.']),
 model('Две версии Python','Измени лимит матрицы и число доступных исполнителей.',[choice('Лимит','1','2'),choice('Свободно','1','2')],(a,b)=>[
  'Матрица 3.13 и 3.14','Одновременно до '+(Math.min(a,b)+1),'Всего две копии. Одновременный запуск ограничивают и лимит, и наличие машин.']),
 model('Где искать архив','В build опубликован site. Выбери имя для загрузки и срок хранения.',[choice('Имя','site','draft'),choice('Срок','1','3')],(a,b)=>[
  'Дней хранения · '+[1,3][b],a?'Архив не найден':'Файлы в dist/',a?'Имя draft отсутствует. Срок не влияет на имя.':'Получатель нашёл site в текущем запуске.']),
 model('Сборка по запросу','В on есть только workflow_dispatch. Меняй событие и ветку.',[source,branch],(a,b)=>[
  ['push','pull_request','workflow_dispatch'][a]+' · '+['main','feature'][b],a===2?'build → verify':'Нет запуска',
  a===2?'В модели можно выбрать любую ветку.':'Выбери ручной запуск. Отправка и PR не объявлены.']),
 model('Проверка до установки','Выбран ручной запуск. Измени результат preview и ветку.',[choice('Preview','Успех','Ошибка'),branch],(a,b)=>[
  'Ручной запуск · '+['main','feature'][b],a||b?'Выпуска нет':'Установка в staging',
  a?'Обязательная проверка не пройдена.':b?'Ветка не соответствует условию.':'Все зависимости и условие выполнены.']),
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
