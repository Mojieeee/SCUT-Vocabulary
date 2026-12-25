import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const path = name => fileURLToPath(new URL(name, import.meta.url));
const read = name => readFileSync(path(name),'utf8');
const hash = data => createHash('sha256').update(data).digest('hex');
// 原始文件按字节打包，构建和运行都不改写题干、选项或答案。
const expected = new Map(read('manifest.sha256').trim().split(/\r?\n/).map(row => row.split(/\s+/).reverse()));
const books = Array.from({length:10}, (_, i) => {
  const name = 'problemSet/unit_' + (i+1) + '.json';
  const data = readFileSync(path(name));
  if (expected.get(name) !== hash(data)) throw Error(name + ' 与原版题库不一致');
  return data.toString('base64');
});
const logo = readFileSync(path('assets/icon.svg')).toString('base64');
const picture = name => readFileSync(path('assets/'+name+'.webp')).toString('base64');
const css = [read('app.css'),read('custom.css'),read('glass.css')].join('\n');
const js = ['core.mjs','icons.js','app.js','custom.js','glass.js'].map(n => read(n).replace(/^export /gm,'')).join('\n');
const html = read('template.html').replaceAll('{LOGO}',logo).replace('{DAY}',()=>picture('day')).replace('{NIGHT}',()=>picture('night')).replace('{CSS}',()=>css).replace('{DATA}',()=>JSON.stringify(books)).replace('{SCRIPT}',()=>js);
writeFileSync(process.argv[2] || path('../app.html'),html);
console.log('10 个文件校验通过。网页 SHA-256',hash(html));
