// Compare the two runs of this check, never a saved demo or a teaching example.
const differences={
 1:'В GitHub команда записана в steps → run. В GitLab та же команда находится в script, а образ с Python задан в default → image.',
 2:'В GitHub события задаёт on, в GitLab — workflow → rules. Обе настройки разрешают push в main и проверку запроса на слияние.',
 3:'В GitHub build ждёт lint и test через needs. В GitLab обе проверки идут в стадии check, а сборка — в следующей стадии package.',
 4:'В GitHub matrix.py выбирает версию для setup-python. В GitLab PY подставляется в имя образа. Локально обе копии используют установленный Python.',
 5:'В GitHub номер серверной задаёт env → ROOM, в GitLab — variables → ROOM. Обе сборки получают 305 и проверяют страницу.',
 6:'В GitHub build загружает архив site, а preview скачивает его. В GitLab artifacts → paths сохраняет dist/, а needs передаёт файлы в preview.',
 7:'В GitHub workflow_dispatch запускает весь процесс вручную. В GitLab push запускает сборку, а кнопка подтверждает только deploy.',
 15:'Обе конфигурации проверяют код, собирают страницу для серверной 305 и выпускают её в staging. В GitHub вручную стартует весь процесс, в GitLab подтверждается deploy.'
}

export function comparison(n,output){
 if(!differences[n]||output.includes('✗'))return null
 const runs=Array.from(output.matchAll(/^▶ (GitHub|GitLab) · (.+)$/gm))
 if(runs.length!==2||runs[0][1]!=='GitHub'||runs[1][1]!=='GitLab')return null
 const platforms=runs.map((match,i)=>{
  const log=output.slice(match.index,runs[i+1]?.index).split(/\n(?:\n(?:GitLab CI\/CD|Для сравнения)|✓ Урок )/)[0].trim()
  const jobs=Array.from(log.matchAll(/^  (.+?) ← .+ · run$/gm),m=>m[1])
  const tests=Array.from(log.matchAll(/^Ran (\d+) tests? in /gm)).reduce((count,m)=>count+Number(m[1]),0)
  const room=log.match(/^dist\/index\.html · (серверная \d+)$/m)?.[1]
  const results=[tests&&'Тесты · '+tests,room,...(log.match(/^(?:SHA-256|staging) OK$/gm)||[])].filter(Boolean)
  return {event:match[2],log,jobs,results}
 })
 return {platforms,explanation:differences[n]}
}

export function comparisonBody(n,result,{esc,codebox}){
 const source=n===15?'Твой файл':'Эталон урока '+String(n+7).padStart(2,'0')
 const cards=result.platforms.map(({event,jobs,results},i)=>`
  <section><h3>${i?'GitLab CI/CD':'GitHub Actions'}</h3>
   <small>${i?source+' · .gitlab-ci.yml':'Твой файл · site.yml'}</small>
   <p>${esc(event)}${i&&(n===7||n===15)?' · deploy подтверждён':''}</p>
   <div class="job-list">${jobs.map(name=>`<span>✓ ${esc(name)}</span>`).join('')}</div>
   <div class="job-results">${esc(results.join(' · '))}</div>
  </section>`).join('')
 return `<div class="comparison">
  <p>${n===15?'Оба твоих сценария прошли локальную проверку.':'Тренажёр локально запустил тот же процесс для GitLab. Парный урок нужно пройти отдельно.'}</p>
  <div class="run-cards">${cards}</div>
  <p>${esc(result.explanation)}</p>
  <div class="compare-actions">
   <button id="compareYaml" class="secondary" aria-expanded="false" aria-controls="pairedYaml">Показать .gitlab-ci.yml</button>
   <button id="compareNext" class="primary">${n===15?'К итогам':'Дальше'} →</button>
  </div>
  <div id="pairedYaml" hidden></div>
  <details><summary>Журнал GitLab CI/CD</summary>${codebox(result.platforms[1].log)}</details>
  <details><summary>Журнал GitHub Actions</summary>${codebox(result.platforms[0].log)}</details>
 </div>`
}
