# Fonte de vídeo Libras A–Z

O vídeo recebido no chat (`lia_alfabeto_libras_A-Z.mp4`) tem aproximadamente 78 segundos e mostra o alfabeto A–Z. **Não contém frases rotuladas para tradução automática.** Não inserir vídeo de usuário no repositório sem autorização explícita.

O script `tools/prepare_libras_video.py` exporta 26 trechos locais, somente após revisão manual dos limites temporais por letra. Formato `timings.json`:

```json
[{"letter":"A","start":0,"end":2.7,"verified":true}]
```

O arquivo completo precisa conter A–Z na ordem. `verified:true` significa que alguém verificou visualmente o trecho; não atribuir esse valor automaticamente. O material de uma pessoa não serve como avaliação independente nem ensina frases. Para treino de sinais/frases, coletar gravações com consentimento e rotulagem, diversos sinalizantes e splits por pessoa.

Base externa identificada: LIBRAS-EQT-UECE, https://zenodo.org/records/21398895 , publicada com licença CC BY-NC 4.0. Verificar compatibilidade de licença antes de usar em produto e confirmar estrutura dos landmarks; não misturar 42 pontos de mãos com landmarks de corpo/face sem conversão documentada.
