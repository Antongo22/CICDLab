import {examplePlatform,workFiles} from './platform.js'
import samples from './samples.json' with {type:'json'}

export function references(id,original){
 const files=Object.fromEntries(workFiles(original).map(name=>['starters/'+id+'/'+name,{text:original[name]}]))
 files['examples/mini/'+id+'.yml']={text:samples.lessons[Number(id)-1].yaml}
 files['examples/intro/ci.py']={text:samples.program}
 return files
}
export function describeTreePath(path,id){
 const git=path.endsWith('/site.yml')
 const dirs={
  CICDLab:['Папка курса','Здесь показаны только файлы текущего урока. Замок означает режим чтения. Результаты запуска открываются внизу, во вкладке «Файлы».'],
  work:['Рабочие файлы','Здесь сохраняются твои изменения. «Проверить» читает файлы этого урока.'],
  ['work/'+id]:['Урок '+id,id==='15'?'Проверь оба файла. У каждой платформы свой процесс и свой каталог сборки.':'В этой папке ты редактируешь конфигурацию задания.'],
  starters:['Заготовки','Исходные версии заданий. Кнопка со стрелкой восстанавливает один рабочий файл после подтверждения.'],
  ['starters/'+id]:['Исходное состояние','Сравни с текущим текстом. Открытие заготовки ничего не меняет.'],
  examples:['Примеры курса','Тренажёр запускает учебные примеры отдельно от твоего задания.'],
  'examples/mini':['Учебные сценарии','По одному файлу с полным примером для каждой темы.'],
  'examples/intro':['Программа проекта','Исполнитель копирует отсюда ci.py в отдельную папку задания.'],
  'examples/intro/ci.py':['Генератор страницы','Это программа Python. Последнее слово команды выбирает режим. build создаёт страницу в dist, verify проверяет её, release устанавливает и запрашивает по HTTP.','python ci.py build'],
  ['examples/mini/'+id+'.yml']:['Пример из теории · '+examplePlatform(id),'Запускается кнопкой «Запустить учебный пример». У него свои входные данные. Просмотр и запуск не дают зачёта.','./lab example '+Number(id)]
 }
 if(dirs[path])return dirs[path]
 if(path.startsWith('starters/'))return ['Заготовка для '+(git?'GitHub':'GitLab'),'Здесь виден начальный текст. Чтобы продолжить решение, вернись к файлу в work.']
 if(git)return ['Сценарий GitHub Actions','В курсе используется короткий путь. В реальном проекте файл находится внутри .github/workflows. События задаёт on, задания — jobs.','.github/workflows/site.yml']
 return ['Процесс GitLab CI/CD','В проекте GitLab файл лежит в корне. Начальная точка обязательна. Команды каждого задания перечислены в script.','.gitlab-ci.yml']
}
