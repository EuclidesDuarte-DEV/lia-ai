# LIA AI V2.0 Cloud

Assistente independente de Felipe Euclides, com interface e avatar originais, chat, ferramentas de documentos e memória Neural em D1.

## Estado

Repositório inicializado. O pacote completo `LIA_AI_V2_0_CLOUD_RC1.zip` precisa ser importado antes de qualquer publicação. A versão online anterior deve permanecer intacta até a validação da candidata.

## Infraestrutura

- Worker exclusivo: `lia-ai`.
- D1 exclusivo: `lia-ai`. Nunca utilizar os bancos de Educa+ Digital.
- Workers AI ou Ollama por gateway privado; Kokoro e ferramentas especializadas requerem motor configurado.
- Neural: integração somente leitura de conhecimentos publicados e revisados; sem importar dados dos alunos.
- Segredos exclusivamente na Cloudflare ou GitHub Secrets, nunca no repositório.

Sem contratação de serviços pagos. Testes e preview antes de promover produção.
