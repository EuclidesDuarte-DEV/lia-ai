# Liberação individual de imagens
Configurar exclusivamente no Worker de produção lia-ai a variável LIA_UNLIMITED_IMAGE_USER_ID com o ID imutável de uma conta existente em lia3_users, localizado no D1 dedicado lia-ai. Não registrar e-mail, senha ou token no GitHub. Não usar OWNER_EMAIL nem promover a conta a administrador. A configuração ausente mantém as cotas anteriores. A conta selecionada não consome a cota interna das contas comuns. O provedor Workers AI mantém suas próprias cotas, limites e eventuais cobranças; não alterar o plano da Cloudflare nem recursos do Educa+ Digital.

## Ativação sem acesso ao painel
O código reconhece uma conta existente previamente autorizada mediante impressão SHA-256 do identificador de e-mail normalizado, com data-limite anterior à implantação. O identificador não é uma senha; a sessão continua exigindo autenticação normal. Não há e-mail em texto claro nem senha no repositório. Cadastros posteriores não recebem o benefício. A configuração explícita LIA_UNLIMITED_IMAGE_USER_ID tem prioridade. LIA_IMAGE_BOOTSTRAP_DISABLED=true desativa a regra automática. O benefício não confere privilégios administrativos nem remove cotas do provedor.


## Premium 9
A mesma autorização individual existente isenta as cotas internas diárias de conversa e geração de documentos, inclusive se a cota global das contas comuns estiver esgotada. Cotas próprias da OpenAI, autenticação, segurança, armazenamento, anexos, voz e limites reais do provedor permanecem independentes. A regra não concede administração nem altera planos ou cobrança.
