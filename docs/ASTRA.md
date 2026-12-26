# LIA V58 · Modelo e raciocínio

No topo de `/conversar`, abra **LIA AI** e escolha um nível. A aba mantém o nível na sessão. O motor padrão sempre é a LIA. A autorização de uso externo vale para um envio digitado no chat principal e fica apenas na memória da página.

## Como os níveis funcionam

| Opção | LIA com Workers AI | GPT-6.3 Astra |
| --- | --- | --- |
| Automático | Seleciona um perfil conforme o pedido e o contexto disponível | Seleciona `low`, `medium` ou `high` pela pergunta atual |
| Baixo | Resposta direta | `low` |
| Médio | Explicação com exemplo quando útil | `medium` |
| Alto | Conferência de restrições e solução | `high` |
| Extra alto | Conferência de hipóteses, alternativas e casos de borda | `xhigh` |
| Máximo | Segunda abordagem quando possível e análise de limites | `max` |

Os perfis nativos ajustam as instruções, o limite de saída e o tempo disponível. O Gemma recebe a opção de pensamento ativada a partir de Alto. A opção Astra envia o parâmetro `reasoning.effort` à [API da OpenAI](https://developers.openai.com/api/docs/models/gpt-6.3-astra). Um nível maior pode aumentar a espera e o consumo. A resposta nova indica o motor e o nível efetivo quando disponíveis.

## Integração opcional

O Astra vem desativado. Publicar o código com as variáveis ausentes mantém os perfis da LIA disponíveis. A [cobrança da API](https://help.openai.com/pt-br/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform) é separada da assinatura do ChatGPT.

Se o responsável pelo projeto aprovar o custo e a organização tiver acesso ao modelo, configure apenas o Worker independente `lia-ai`.

1. Cadastre `OPENAI_API_KEY` como segredo do Worker. Mantenha a chave fora do Git, do navegador e dos arquivos públicos.
2. Defina `OPENAI_MODEL=gpt-6.3-astra`, `LIA_OPENAI_ENABLED=true` e `LIA_ASTRA_ENABLED=true`. O Worker preserva as variáveis configuradas no painel. Para desligar o Astra, defina `LIA_ASTRA_ENABLED=false`.
3. Na conta Premium, abra `/neural`, autorize o motor OpenAI e salve as preferências. No chat, selecione Astra e o nível desejado e confirme **Autorizar uma pergunta paga**.

O Worker valida o plano, as preferências e a confirmação de cada envio. Visitantes, contas gratuitas e ambientes de prévia não usam o Astra. O limite adicional é de duas solicitações por conta e cinco no projeto por dia. Tentativas que falharem após a reserva também podem consumir cota. O teto padrão de saída é de 8.192 tokens, incluindo raciocínio. A variável opcional `LIA_ASTRA_OUTPUT_LIMIT` aceita inteiros de 512 a 25.000. Cada nível também tem seu próprio teto. Uma resposta incompleta pode gerar custo. O Worker informa o erro e não repete a chamada.

A API recebe as instruções do motor e o texto da pergunta atual, com `store: false`. Histórico, memórias e anexos ficam fora dessa chamada. A LIA guarda a pergunta e a resposta concluída no histórico da conta. Voz, acompanhamento de tela e ferramentas continuam nos fluxos da LIA.

## Verificação local

Execute `npm run build`, depois `npm test`. Para o teste visual, instale Playwright para Python e Chromium no ambiente de testes e execute `python3 tests/browser/reasoning.py`. Use `LIA_TEST_CHROME` para indicar outro executável do Chromium. Os testes simulam a API e dispensam uma chave real.
