# LIA Libras — treinamento experimental

A V123 detecta pontos das mãos. Este script prepara um **classificador experimental de sinais isolados** a partir de sequências rotuladas. Não traduz frases de Libras.

## Dados
Arquivo JSONL com um registro por amostra:
```json
{"signer_id":"p01","label":"OLA","frames":[...]}
```
Cada frame contém 42 trios `[x,y,z]` (21 pontos por mão, ordem estável; zeros para mão ausente). No mínimo 4 frames por amostra. Use participantes com consentimento explícito e mantenha os dados brutos fora do repositório.

## Treino
```bash
python tools/train_libras_sequences.py dados.jsonl --output modelo-experimental.json
```
Somente biblioteca padrão Python. Exige pelo menos três participantes e duas classes; separa participantes de treino e teste, sem vazamento por pessoa. O baseline usa vizinho mais próximo e informa acurácia em participantes não vistos. Isso **não** comprova desempenho real, não cobre expressões faciais ou gramática de Libras e não deve ser apresentado como tradução pronta.

O modelo gerado contém `approved_for_live_inference:false`. Não habilitar interpretação automática no chat sem dataset autorizado, validação com pessoas fluentes em Libras, análise de confusão por sinal, limiar de abstenção e testes de privacidade, acessibilidade e desempenho. 
