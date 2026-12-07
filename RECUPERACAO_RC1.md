# Recuperação da candidata V2.0 RC1

Esta branch não é produção. Não promover antes de validar o ambiente real.

O ZIP original LIA_AI_V2_0_CLOUD_RC1.zip (SHA-256 f676fb5a0196c1afd6264141f1d0b36412496c31f7efcc6ad774202b30990b3f) pode ser importado nesta branch pelo workflow import-rc1.yml, acionado por um push humano contendo o ZIP na raiz. Ele confere o arquivo original, preserva o guardião de deploy, executa os testes e registra o código completo. Não publica no Cloudflare. Não enviar o ZIP para main.

A transferência em oito partes do vídeo original também está nesta branch; restore-avatar.yml recompõe e verifica SHA-256 e Git SHA. A importação completa torna essas partes dispensáveis.

Para publicar, ainda é necessário acesso autenticado ao Worker lia-ai e ao D1 exclusivo, configuração de segredos, confirmação de franquia gratuita e teste real do modelo, voz e interface em preview. Não usar recursos do Educa+ Digital.
