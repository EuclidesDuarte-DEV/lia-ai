// Shared between the router, upload validation and browser. No user input becomes a path.
const formats = [
 ['python','Python','py pyw'],['javascript','JavaScript','js mjs cjs'],['typescript','TypeScript','ts mts cts'],
 ['jsx','JSX','jsx'],['tsx','TSX','tsx'],['java','Java','java'],['cpp','C++','cpp cc cxx hpp','c++'],
 ['c','C','c h'],['csharp','C#','cs','c#'],['go','Go','go','golang'],['rust','Rust','rs'],
 ['php','PHP','php'],['ruby','Ruby','rb'],['swift','Swift','swift'],['kotlin','Kotlin','kt kts'],
 ['dart','Dart','dart'],['genexus','GeneXus','gx gxcode'],['html','HTML','html htm'],['css','CSS','css'],
 ['vue','Vue','vue'],['svelte','Svelte','svelte'],['scss','SCSS','scss'],['lua','Lua','lua'],
 ['r','R','r'],['scala','Scala','scala'],['bash','Bash','sh bash','shell'],['powershell','PowerShell','ps1'],
 ['sql','SQL','sql','sqlite sqlite3 mysql postgresql postgres pgsql plpgsql tsql mariadb'],
 ['json','JSON','json'],['yaml','YAML','yaml yml'],['xml','XML','xml'],['toml','TOML','toml'],
 ['graphql','GraphQL','graphql gql'],['prisma','Prisma','prisma'],['dockerfile','Dockerfile','dockerfile'],
 ['diff','Diff','diff patch'],['text','Texto','txt','plain plaintext']
];
export const languages=formats.map(([key,name,ext])=>({key,name,ext:ext.split(' ')[0]}));
const tags=new Map(),extensions=new Map();
for(const [index,[key,,ext,alias='']] of formats.entries()){
 for(const tag of [key,...ext.split(' '),...alias.split(' ').filter(Boolean)])tags.set(tag,languages[index]);
 for(const tag of ext.split(' '))extensions.set(tag,languages[index]);
}
export const language=tag=>tags.get(String(tag||'').toLowerCase());
export const sourceFormat=name=>extensions.get(String(name).toLowerCase().match(/(?:\.|^)([a-z0-9]+)$/)?.[1]);
export const sourceFile=name=>!!sourceFormat(name)&&sourceFormat(name).key!=='text';
export const sourceAccept=[...extensions.keys()].map(ext=>'.'+ext).join(',');
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const dialects=[['PostgreSQL',/\b(?:postgres(?:ql)?|pgsql|plpgsql)\b/],['SQL Server',/\b(?:sql server|mssql|t-?sql)\b/],
 ['MySQL',/\bmysql\b/],['MariaDB',/\bmariadb\b/],['Oracle',/\b(?:oracle|pl\/sql)\b/],
 ['Cloudflare D1',/\b(?:cloudflare d1|d1 da cloudflare)\b/],['SQLite',/\bsqlite3?\b/]];
const programming=/\b(?:programa[cç]ao|programar|codar|codig[o0]s?(?:[- ]fonte)?|codgo|codgio|debug(?:a[r]?|ging)?|depur(?:ar|e)|refator(?:e|ar|a)|compil(?:ar|acao|ador|a)|repositorio|pull request|algoritmos?|pseudocodigo|testes? (?:unitarios?|de integracao)|front[ -]?end|back[ -]?end|webhook|endpoint|full[ -]?stack|crud|api(?:s)?|framework|sdk|regex|stack trace|traceback|syntaxerror|indentationerror|typeerror|referenceerror|nameerror|nullpointerexception|valueerror|keyerror|npm|docker|node\.?js|react(?:js)?|angular|next\.?js|django|flask|fastapi|laravel|spring boot|pandas|git(?:hub)?|dotnet|flutter|workwithplus|gx18|pyton|phyton|pythom|javascipt|java script|banco (?:de )?dados|base de dados|chave estrangeira|foreign key|select .{0,90} from|create table|insert into|alter table|update \w+ set|tabela[s]? (?:no |em )?(?:sql|bd)|database|migracao (?:sql|do banco))\b/;
const taskWords=/\b(?:cria|criar|crie|faz|fazer|faca|monta|monte|desenvolv[ae]|escreva|gere|implemente|preciso de|quero|programe|build|create|write)\b/;
const output=/\b(?:video|vd|foto|imagem|ilustracao|pdf|documento|docx?|word|relatorio|slides?|apresentacao|pptx|xlsx|planilha|csv|infografico|musica|desenho|retrato)\b/;
const subject=/\b(?:script|codig[o0]|programa|funcao|sistema|site|aplicativo|app|software|pagina web|jogo|automacao|api|classe|modulo|rotina|plugin|bot|banco de dados|consulta|query|tabela|algoritmo|projeto|backend|frontend)\b/;
const syntax=/(?:^|\n)\s*(?:def\s+\w+\s*\(|(?:async\s+)?function\s+\w+\s*\(|(?:const|let|var)\s+\w+\s*=|import\s+[\w{]|#include\s*[<"]|(?:public |private )?(?:static )?(?:class|void)\s+\w+|from\s+[\w.]+\s+import|<\?php|<!doctype html|console\.log\(|print\(|(?:select|create table|insert into)\s+\S+)/i;
const follow=/^(?:agora|e (?:se|os?|as?|em|como|depois)|continue|continua|prossiga|mostre|reescreva|aplique|adicione|inclua|melhore|otimize|arrum\w*|corr\w*|consert\w*|explique|explica|deu erro|ainda (?:nao|da)|nao (?:funcionou|entendi|compila)|faca isso|mais testes|em vez|mude|troque|manda (?:o |ele )?completo)\b/;
function identify(q){
 if(/\bc\+\+/.test(q))return 'C++';
 if(/\bc#/.test(q))return 'C#';
 if(/\b(?:pyton|phyton|pythom|flask|django|fastapi|pandas)\b/.test(q))return 'Python';
 if(/\b(?:javascipt|java script|node\.?js)\b/.test(q))return 'JavaScript';
 if(/\b(?:genexus|workwithplus|gx18)\b/.test(q))return 'GeneXus';
 const hit=q.match(/\b(?:python|javascript|typescript|jsx|tsx|java|csharp|golang|rust|php|ruby|swift|kotlin|dart|html|css|scss|vue|svelte|lua|scala|bash|powershell|graphql|prisma|dockerfile|sql|json|yaml|xml|toml|js|ts|py)\b/);
 return language(hit?.[0])?.name||language(q.match(/\b(?:em|in|linguagem)\s+(c|r|go)\b/)?.[1])?.name;
}
export function codeIntent(text,names=[],previous){
 const q=fold(String(text||'').trim()),files=names.filter(sourceFile).map(n=>sourceFormat(n).name);
 const direct=syntax.test(q)||/^(?:\s*)```/m.test(q);
 const topic=q.split(/\n|```/)[0];
 const target=topic.search(output),dev=topic.search(subject);
 const goal=q.split('```')[0].trim()||topic;
 // A request for a lesson as a PDF or a photo of a snake is still a media request.
 if(!direct&&(
  /^(?:(?:e |agora |me |so |tambem |por favor |manda |mande |envie |envia |salve |exporte |em |no |num |como |um |arquivo |formato )+)(?:python|js|javascript|ts|typescript|html|css|json|sql|py)[.?! ]*$/.test(q)||
  /^(?:pesquise|busque|procure|consulte)\b/.test(q)||
  /\b(?:codigo (?:de |do |da |para )?(?:acesso|seguranca|convite|barras|pix|qr|verificacao|confirmacao|rastreio|rastreamento|cupom|desconto|whatsapp|ativacao|postal|vestimenta|defesa|transito|penal|civil)|qr code|programacao (?:da|de|do) (?:tv|cinema|evento|festival|jogo|show))\b/.test(q)&&!identify(q)&&!files.length&&!/\b(?:api|sistema|app|programar|script|site|funcao|automacao)\b/.test(q)||
  target>=0&&(dev<0||target<dev)&&!/\b(?:bug|erro|debug|refator\w*|compil\w*|em (?:python|javascript|php|java|html|c\+\+|c#))\b/.test(topic)&&
   (taskWords.test(topic)||/\b(?:sobre|ensinando|explicando|mostrando|exporte|salve|converta)\b/.test(topic))
 ))return null;
 const dialect=dialects.find(([,regex])=>regex.test(q))?.[0];
 const named=q.match(/\b[\w-]+\.(\w+)\b/g)?.find(sourceFile);
 const lang=identify(q)||sourceFormat(named)?.name;
 const databaseRequest=taskWords.test(topic)&&/\bbanco (?:novo )?(?:de dados |relacional )?(?:para|pra|com) (?:uma? |minh[ao] )?(?:loja|clientes?|pedidos?|tabelas?|projeto|escola|sistema|aplicativo|app|cadastro|site|vendas?|estoque)\b/.test(topic);
 const active=!!(databaseRequest||direct||files.length||dialect||lang||programming.test(q)||
  /\b(?:erro|bug) (?:na|no|de) (?:funcao|classe|script|build|programa|compilacao)\b/.test(q)||
  taskWords.test(q)&&/\b(?:script (?!de (?:video|filme|teatro))|site|pagina web|funcao|software|aplicativo|sistema (?:web|para|de)|app (?:de|para)|landing page|programa (?:que|para)|bot (?:que|para)|bd para)\b/.test(q));
 const continuing=!!previous&&q.length<500&&follow.test(q);
 const last=continuing?codeIntent(previous.user):null;
 if(!active&&!last&&!(continuing&&/```\w+/.test(previous.assistant||'')))return null;
 const db=databaseRequest||dialect||/\b(?:banco (?:de )?dados|base de dados|database|bd|sql|select|create table|chave estrangeira|insert into|alter table|foreign key)\b/.test(q)||files.includes('SQL')||(!lang&&last?.db);
 const task=/^(?:me )?(?:ensina|ensine|quero aprender|como funciona)\b/.test(goal)?'teach':
  /\b(?:corr(?:i[gj]|e[gc])\w*|arrum\w+|consert\w+|concert\w+|erro\w*|bug\w*|fix|debug\w*|trava\w*|traceback|\w+error|nao (?:funciona\w*|roda|compila))\b/.test(goal)?'fix':
  /\b(?:refator\w*|otimiz\w*|revis\w+|melhor\w+|review|analise)\b/.test(goal)?'review':
  /\b(?:testes?|tests?|pytest|junit|jest)\b/.test(goal)&&!/\b(?:implemente|sistema|crud|banco de dados|crie o codigo|crie uma? (?:funcao|script|api))\b/.test(goal)?'test':
  /\b(?:explic\w*|explique|ensine|ensina|aprender|entender|o que e|como funciona|explain)\b/.test(goal)&&!taskWords.test(goal)?'teach':'build';
 const fromLast=language(previous?.assistant?.match(/```([a-z+#0-9]+)/i)?.[1])?.name;
 return {task,db:Boolean(db),dialect:dialect||(db&&last?.dialect)||'',languages:[...new Set([lang,...files,(!lang&&!files.length&&continuing&&(last?.languages[0]||fromLast))].filter(Boolean))]};
}
export function hasCredential(text){
 return /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\b(?:gh[pousr]_[a-zA-Z0-9]{30,}|github_pat_[\w]{50,}|AKIA[A-Z0-9]{16}|sk-(?:proj-)?[A-Za-z0-9_-]{32,})\b|(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?):\/\/[^/\s:@]+:[^/\s@]+@/i.test(text);
}
