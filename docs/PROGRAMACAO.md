# LIA Programação · V65

Na página [Conversar](https://lia-ai.educamaisdigital.workers.dev/conversar), abra **Modos → Programação** ou escreva diretamente no chat. A LIA reconhece pedidos de criação, correção, revisão, testes e explicação. O modo automático usa a profundidade alta para programação e respeita a escolha manual de esforço.

## Revisar um projeto

1. Descreva o resultado esperado e o que aconteceu. Inclua a mensagem de erro e a versão da linguagem ou ferramenta quando souber.
2. Cole o código ou anexe até três fontes de texto no chat. Cada arquivo aceita até 500 KB e 60 mil caracteres. Mencione o nome da função e a linha se o arquivo for grande. A análise pode usar apenas trechos.
3. Use **Editar** em um bloco da resposta para fazer ajustes. **Verificar sintaxe** funciona para Python, JavaScript, TypeScript, JSX, TSX, Java, C++, Rust, PHP, CSS e JSON. O analisador pode apontar falsos positivos e deixar erros passar. Ele não compila o projeto nem executa os testes da aplicação.
4. Baixe cada trecho ou use o ZIP quando houver vários blocos de código. Confira os nomes, as pastas e as dependências antes de usar. O ZIP agrupa trechos de uma resposta e pode incluir exemplos alternativos.

Um pedido útil para GeneXus é “Revise este Procedure do GeneXus 18. Mostre onde declarar as variáveis, preserve as regras e me dê um cenário de teste.”

## Criar um banco

Peça “Crie um banco SQLite para uma loja com clientes, produtos, pedidos e itens. Use centavos para valores, inclua dados de exemplo e mostre o total por pedido em um único bloco SQLite.”

Abra o bloco no SQLite, revise e toque em **Executar SQL**. O editor também tem um exemplo de escola. O teste usa um banco temporário novo a cada execução. Para manter as tabelas, deixe o esquema, as inserções e a consulta no mesmo roteiro. O editor mostra a última consulta, com até 40 linhas na prévia. Se o roteiro criar tabelas permanentes e passar nas verificações, use **Baixar banco .sqlite**. Guarde também o script SQL.

SQL de PostgreSQL, MySQL, MariaDB, Oracle, D1 ou SQL Server pode ser pedido no chat. Teste os recursos específicos no ambiente correspondente. A ferramenta local executa apenas SQLite. Ela não se conecta a bancos de produção.

## Privacidade e limites

Abrir o arquivo no editor e realizar verificações locais mantém o conteúdo no dispositivo. Preparar uma mensagem curta preenche o rascunho. Para códigos longos, **Anexar à LIA** envia o arquivo ao serviço da conversa e deixa a pergunta pronta para revisão. O envio de anexos pelo clipe também ocorre ao selecioná-los. Retire chaves privadas, senhas e dados pessoais antes de qualquer envio. A detecção automática de credenciais cobre apenas alguns padrões.

A integração usa o modelo já configurado, mantém as cotas do chat e não exige assinatura adicional. Os diagnósticos e o contexto orientam a resposta. Os pesos do modelo permanecem os mesmos.

## Manutenção

O build restaura as dependências locais do editor pelos dois pacotes verificados em `tools/code-vendor.py`. As licenças de sql.js e Lezer acompanham os recursos estáticos. Para atualizar os pacotes, revise as versões e use `python3 tools/code-vendor.py --refresh` em ambiente de desenvolvimento. Confira as licenças e os hashes antes de atualizar o manifesto. O build normal dispensa essa etapa e não baixa dependências do editor pela rede.

Use `npm run build`, `npm test`, `npm run verify:assets` e `python3 tests/browser/reasoning.py` com Playwright e Chromium. A suíte de navegador usa respostas simuladas da IA e o SQLite real no navegador. Ela abre o banco baixado com outra implementação de SQLite para conferir dados, referências e integridade.
