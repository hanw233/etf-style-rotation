import {readFileSync,writeFileSync} from 'node:fs';
const s=p=>readFileSync(p,'utf8');
const enc=JSON.stringify;
writeFileSync('worker/index.js','const MARKUP='+enc(s('src/page.html'))+';\nconst UI='+enc(s('src/ui.js'))+';\n'+['src/calendar.mjs','src/archive.mjs','src/core.js'].map(s).join('\n'));
