import {readFileSync,writeFileSync} from 'node:fs';
const file=new URL('../public/assistente.html',import.meta.url);
const h=readFileSync(file,'utf8');
if(!h.includes('app.js?v=office6')||!h.includes('</head>'))throw Error('Assistant version missing');
writeFileSync(file,h.replace('app.js?v=office6','app.js?v=neural7')
 .replace('</head>','<link rel="stylesheet" href="/static/css/lia-reasoning.css?v=58"></head>'));
// The chat request is wired after media and workflow transforms, in workflow-ui.
