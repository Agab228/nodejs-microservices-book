const fs=require('node:fs');
const read=name=>{const file=`ci-reports/${name}`;return fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')):null;};
const clean=value=>String(value).replaceAll('|','\\|').replaceAll('\n',' ');
const lines=['# Результаты тестов',''];
const unit=read('unit.json');
lines.push('## Модульные тесты','');
if(unit){lines.push(`Успешно: **${unit.numPassedTests}**, ошибок: **${unit.numFailedTests}**, пропущено: **${unit.numPendingTests}**.`, '', '| Тест | Результат |','| --- | --- |');for(const suite of unit.testResults)for(const test of suite.assertionResults)lines.push(`| ${clean(test.fullName)} | ${test.status} |`);}
else lines.push('Отчёт не создан: тестовый шаг не завершился или не запускался.');
lines.push('','## Сквозные интеграционные тесты','');
const integration=read('integration.json');
if(integration){lines.push(`Итог: **${integration.status}**. Проверено сценариев: **${integration.checks.length}**.`, '', '| Сценарий | Результат |','| --- | --- |');for(const check of integration.checks)lines.push(`| ${clean(check.name)} | ${check.status} |`);if(integration.error)lines.push('',`Ошибка: ${clean(integration.error)}`);}
else lines.push('Отчёт не создан: сквозные тесты не запускались или завершились до записи отчёта.');
const text=lines.join('\n')+'\n';
fs.mkdirSync('ci-reports',{recursive:true});fs.writeFileSync('ci-reports/summary.md',text);
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,text);
console.log(text);

