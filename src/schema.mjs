// Additive installation using only the bound, dedicated D1.
const statements=[
  "CREATE TABLE IF NOT EXISTS lia2_sessions (hash TEXT PRIMARY KEY, expires INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS lia2_limits (key TEXT PRIMARY KEY, hits INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS lia2_turns (id INTEGER PRIMARY KEY AUTOINCREMENT, user TEXT NOT NULL, assistant TEXT NOT NULL, created_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS lia2_memory (id TEXT PRIMARY KEY, fact TEXT NOT NULL, created_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS lia2_kb (id TEXT PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL, keywords TEXT NOT NULL, source TEXT NOT NULL, revision TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('published','draft','archived')))",
  "CREATE TABLE IF NOT EXISTS lia2_files (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS lia2_outputs (id TEXT PRIMARY KEY, title TEXT NOT NULL, format TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS lia2_sync (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
  "INSERT OR IGNORE INTO lia2_kb VALUES\n('verified-bc-pix','Pix: confira o recebedor','Antes de confirmar um Pix, confira nome do beneficiário e valor. Verifique pedidos urgentes de dinheiro por um canal conhecido.','pix seguranca pagamento beneficiario','https://www.bcb.gov.br/estabilidadefinanceira/pix-seguranca','educa-code-v11196','published'),\n('verified-bc-bank','Falsa central bancária','Não realize procedimentos nem forneça dados em ligação inesperada. Encerre o contato e use canal oficial do banco obtido independentemente.','banco central ligacao telefone seguranca','https://www.bcb.gov.br/meubc/faqs/p/cuidado-com-ligacoes-de-falsas-centrais-de-atendimento','educa-code-v11196','published'),\n('verified-bc-family','Falso familiar e voz criada com IA','Áudio e vídeo não comprovam identidade. Confirme pedidos de familiares pelo número conhecido ou pessoalmente.','familia whatsapp video voz deepfake pix','https://www.bcb.gov.br/meubc/faqs/p/dicas-gerais-para-evitar-golpes','educa-code-v11196','published'),\n('verified-cert-sms','Links em mensagens e SMS','Desconfie de links inesperados. Acesse o serviço pelo aplicativo oficial ou endereço digitado diretamente; não informe senhas ou códigos.','sms mensagem link phishing entrega encomenda','https://cartilha.cert.br/','educa-code-v11196','published'),\n('research-central-2026','Falsa central bancária com número aparentemente oficial','Desligue e procure o banco pelo aplicativo ou número oficial obtido independentemente. Bancos não exigem Pix para teste de segurança.','central banco pix ligacao whatsapp sms','https://portal.febraban.org.br/noticia/4471/pt-br','educa-code-v11200','published'),\n('research-inss-prova-2026','Falsa prova de vida do INSS','Confira diretamente no Meu INSS ou na Central 135. Não forneça documentos e códigos por contatos inesperados.','inss prova vida aposentadoria sms','https://www.gov.br/inss/pt-br/assuntos/noticias/inss-alerta-aposentados-sao-vitimas-de-golpe-envolvendo-falsa-prova-de-vida/','educa-code-v11200','published'),\n('research-inss-biometria-2026','Boato de bloqueio por biometria do INSS','Confirme no Meu INSS e canais oficiais antes de tomar providências ou compartilhar documentos.','inss biometria bloqueio beneficio','https://www.gov.br/inss/pt-br/assuntos/noticias/inss-esclarece-e-falsa-a-informacao-de-que-vai-bloquear-beneficio-de-quem-nao-tiver-documento-com-biometria','educa-code-v11200','published'),\n('research-deepfake-video-2026','Deepfake em videochamada de familiar','Mesmo vendo rosto e ouvindo voz familiar, confirme a identidade por contato antigo, pergunta combinada ou verificação presencial quando possível.','deepfake video familia whatsapp voz','https://nic.br/noticia/releases/vai-usar-ia-novo-fasciculo-do-cert-br-da-dicas-de-como-tirar-proveito-da-tecnologia-de-forma-segura-e-responsavel/','educa-code-v11200','published'),\n('research-clonagem-voz-2026','Clonagem de voz em ligação pedindo ajuda','Encerre o contato e ligue para a pessoa usando número previamente conhecido antes de qualquer decisão financeira.','clonagem voz familia ligacao video','https://nic.br/noticia/releases/vai-usar-ia-novo-fasciculo-do-cert-br-da-dicas-de-como-tirar-proveito-da-tecnologia-de-forma-segura-e-responsavel/','educa-code-v11200','published')",
  "CREATE TABLE IF NOT EXISTS lia3_users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, salt TEXT NOT NULL, password_hash TEXT NOT NULL, created_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS lia3_sessions (hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES lia3_users(id), expires INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS lia3_sessions_expiry ON lia3_sessions(expires)",
  "CREATE TABLE IF NOT EXISTS lia3_auth_limits (key TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS lia3_turns (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, user TEXT NOT NULL, assistant TEXT NOT NULL, created_at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS lia3_turns_user ON lia3_turns(user_id,id)",
  "CREATE TABLE IF NOT EXISTS lia3_memory (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, fact TEXT NOT NULL, created_at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS lia3_memory_user ON lia3_memory(user_id,created_at)",
  "CREATE TABLE IF NOT EXISTS lia3_files (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS lia3_files_user ON lia3_files(user_id)",
  "CREATE TABLE IF NOT EXISTS lia3_outputs (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL, format TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS lia3_outputs_user ON lia3_outputs(user_id)",
  "CREATE TABLE IF NOT EXISTS lia4_preferences (user_id TEXT PRIMARY KEY, recall INTEGER NOT NULL DEFAULT 0, openai INTEGER NOT NULL DEFAULT 0)"
];
export async function ensureSchema(env){
 if(!env.DB)throw Error('D1 binding missing');
 try{const row=await env.DB.prepare("SELECT value FROM lia3_meta WHERE key='schema_version'").bind().first();if(Number(row?.value)>=7)return;}catch{}
 await env.DB.batch(statements.map(q=>env.DB.prepare(q)));
 const columns=()=>env.DB.prepare('PRAGMA table_info(lia3_turns)').bind().all();
 if(!(await columns()).results.some(c=>c.name==='thread_id')){
  try{await env.DB.prepare("ALTER TABLE lia3_turns ADD COLUMN thread_id TEXT NOT NULL DEFAULT ''").bind().run();}
  catch(error){if(!(await columns()).results.some(c=>c.name==='thread_id'))throw error;}
 }
 const sql=[
  'CREATE TABLE IF NOT EXISTS lia5_threads(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,created_at INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS lia5_threads_owner ON lia5_threads(user_id,created_at)',
  'CREATE INDEX IF NOT EXISTS lia5_turns_thread ON lia3_turns(user_id,thread_id,id)',
  'CREATE TABLE IF NOT EXISTS lia3_meta (key TEXT PRIMARY KEY,value TEXT NOT NULL)',
  "CREATE TABLE IF NOT EXISTS lia6_companion (user_id TEXT PRIMARY KEY,hash TEXT NOT NULL UNIQUE,session_hash TEXT NOT NULL,thread_id TEXT NOT NULL,expires INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS lia7_text_panel (session_hash TEXT PRIMARY KEY REFERENCES lia3_sessions(hash) ON DELETE CASCADE,hash TEXT NOT NULL UNIQUE,thread_id TEXT NOT NULL,expires INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS lia7_text_expiry ON lia7_text_panel(expires)",
  "INSERT OR REPLACE INTO lia3_meta VALUES('schema_version','7')"
 ];
 await env.DB.batch(sql.map(q=>env.DB.prepare(q)));
}
