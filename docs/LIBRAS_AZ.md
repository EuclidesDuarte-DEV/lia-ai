# Libras na conversa da LIA

Em /conversar, Falar em Libras fica junto à LIA. Um toque inicia a câmera.
Mostre as duas mãos por cerca de meio segundo. Quando aparecer “Pode sinalizar”,
comece. A posição inicial é descartada. O atalho de uma mão permite iniciar
a leitura sem o gesto de duas mãos. A LIA e a câmera ficam lado a lado.

A leitura automática junta letras mantidas por 600 ms ou mais e tenta reconhecer
um sinal isolado ao retirar as mãos por 400 ms ou ao completar 4 s. Uma sequência
que já gerou letras não gera também uma palavra. Para repetir uma letra, tire a
mão do quadro por meio segundo. Se necessário, escolha apenas letras ou apenas
palavras nas opções. A separação automática é experimental e não foi incluída
nos resultados das amostras já recortadas da versão anterior.

O código solicita apenas
vídeo e usa MediaPipe Tasks Vision 0.10.14 no navegador. O carregamento depende
de jsDelivr e Google Storage. O componente não envia quadros ao chat. A mudança para
Ver resposta, a saída ou a ocultação da aba encerram a captura. As sugestões entram
em um rascunho. Enviar à LIA manda só o texto ao chat. O envio após dois
segundos sem mãos é opcional e começa desligado. Revise as sugestões antes de enviar.
Modelos antigos de sequência ainda exigem a marca de aprovação.

## Saída

O próprio avatar soletra a resposta com os 26 recortes autorizados reunidos em
lia-az-v132.mp4 (1.417 quadros). Não é preciso selecionar um arquivo. Os cortes
seguem a ordem indicada, sem certificação linguística. Há ambiguidades como O/P.
A soletração simplifica acentos e mantém números e símbolos apenas no texto.
Não há tradução gramatical de frases nem envio ao VLibras.

## Reconhecimento V132

O detector de “oi” avalia a transição O para I. Em simulação com recortes
concatenados acertou 12 de 12 variações, mas também disparou para OJ, PI e PJ.
Essas combinações não medem a precisão do sinal contínuo em pessoas diferentes.
Para ensinar uma palavra em Meus sinais, repita três vezes com uma pausa sem
mãos entre as repetições. Os exemplos resumidos ficam na memória da página.
Use o modo pessoal para evitar que letras interfiram. Recarregar apaga o treino.

## Modelos e limites dos testes

- A–Z usa 8 centros por classe, com postura relativa ao punho, distâncias entre
  dedos, comparação espelhada, margem e estabilidade temporal. Duas bases
  somam 47 mil amostras. Por letra e fonte foram separadas 700 para treino,
  100 para calibração e 200 para teste. Das 9.400 de teste, 9.238 acertos,
  4 erros e 158 abstenções. As bases não identificam participantes, e quadros
  correlacionados podem superestimar a generalização. H, J, K, X e Z são
  aproximações estáticas, sem classificação da trajetória.
- Teste externo em 1.153 imagens de 21 letras da divisão test de
  https://www.kaggle.com/datasets/larissadesouzacosta/libras (Apache 2.0).
  Foram usados 12 px de borda replicada, redimensionamento cúbico para 256 px e
  21 pontos da mão com os limiares de detecção 0,35 e presença 0,4.
  O modelo JS teve 801 acertos, 39 erros e 313 abstenções, incluindo 3 falhas
  de detecção. N, R e S concentraram os erros. Sem teste independente nas cinco
  letras de movimento. Este teste não simula uma conversa.
- Palavras usa 800 sequências de 20 sinais, de oito participantes da versão de
  MINDS-Libras preparada por João Pedro Santos. Treino nos IDs 01, 02, 05, 06
  e 08 (476 de 500 sequências após filtragem), calibração em 10 e avaliação nos
  IDs 11 e 12. O modelo linear usa configuração dos dedos, trajetória, segunda
  mão, média, dispersão e quatro intervalos temporais. Os dados de origem foram
  interpretados como 16:9 a 30 fps. A câmera usa suas dimensões reais e cerca
  de 10 medições por segundo. A captura de 4 s é iniciada pela pessoa.
  Depois do filtro de movimento, distância ao padrão e margem entre classes,
  o JS acertou 146, errou 1 e recusou 53 de 200. Medo não teve acerto e ruim
  teve um em dez. Houve iterações com consulta aos resultados. Para uma
  validação definitiva é necessário um teste novo com outros participantes.
  Palavras fora do vocabulário podem produzir sugestões equivocadas.
- Os modelos não interpretam diálogos contínuos, gramática ou expressões
  faciais. Não substituem um intérprete. Os testes de navegador utilizaram
  câmera simulada. O desempenho com usuários reais ainda não foi avaliado.

## Reprodução

Consulte public/static/libras/NOTICE.txt para fontes e licenças. Guarde os ZIPs
fora das pastas públicas. Use Python 3.12, NumPy 2.3.5, SciPy 1.17,
scikit-learn 1.8 e Node 22 ou posterior. Os scripts verificam as versões dos
arquivos por hash. O leitor MINDS só percorre literais e não executa pickle.

```sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
python tools/train_libras_az.py librasign.zip gabiru.zip
python tools/read_minds.py
python tools/train_minds.py
python tools/evaluate_libras_images.py eval.npz
npm run build
npm test
```

Use o nome minds.zip para a base de palavras. O teste externo usa pontos
pré-extraídos em eval.npz com campos x (N,21,3 em coordenadas quadradas e
NaN para detecção ausente) e y (N rótulos A–Z). Preserve a privacidade dos
participantes e não publique o arquivo.

## Leitura automática V131

Reprodução dos pontos dos mesmos dois participantes de teste, uma sequência
isolada por vez a 10 Hz, com seis intervalos vazios ao final de cada uma.
O modo combinado de letras e palavras acertou 140 sinais, sugeriu um resultado
errado em 5 e se absteve em 55. Esses 200 exemplos não testam a ativação por
duas mãos nem diálogos espontâneos. O teste visual de ativação usou câmera e
detecções simuladas, nos formatos de computador e celular.

## Frases com pausas V133

O modo inicial prioriza palavras. Para soletrar na entrada, selecione Letras
A–Z ou Letras e palavras em Como sinalizar e ajustar a leitura. Na entrada
por palavras, mantenha a posição final por cerca de um segundo ou retire as
mãos por meio segundo. O leitor separa movimentos, tenta reconhecer cada um
e escreve os termos em ordem, sem inventar conectivos. É possível corrigir o
rascunho antes de enviar. Uma rejeição explícita desliga o envio automático.
Sinais curtos demais ou desconhecidos podem passar despercebidos. A pausa
pode dividir um gesto longo. Este modo não traduz uma conversa livre.

Além do detector de oi e das 20 classes anteriores, extra133.json habilita
13 sugestões experimentais. A regressão logística usa mãos em 2D com
orientações espelhadas, 168 atributos e classes concorrentes de repouso e
do vocabulário anterior. O leitor testa a diferença entre as duas maiores
pontuações e a distância ao centro antes de aceitar um novo termo. Sábado
ficou fora das sugestões após os testes. Não há dados de câmera no modelo.

Para reproduzir, clone os dois repositórios MIT nas revisões de NOTICE.txt
na mesma pasta que minds.npz e rode, a partir dela, com o caminho do projeto,
`OPENBLAS_NUM_THREADS=1 python lia-ai/tools/train_more_signs.py`.
A divisão usa os últimos 25% arredondados para cima por palavra do VisuAll,
dois vídeos por termo do Senac e os IDs 10, 11 e 12 do MINDS para avaliação.
Os dois primeiros conjuntos não garantem pessoas distintas. Os limiares foram
ajustados após inspecionar resultados. Não é uma avaliação independente.

Na simulação a 10 Hz com intervalos sem mãos entre clipes, entre 56 amostras
dos 13 novos termos, 40 corretas e 16 sem resposta. Para os 20 anteriores,
200 corretas, 95 sem resposta e 5 incorretas ou com termos a mais em 300.
O conjunto adicional de repouso e sábado teve 9 abstenções. Em outra
simulação com pausas visíveis artificiais, 41 das 56 novas amostras foram
reconhecidas, incluindo um de dois exemplos de mãe. Não se mediu o
desempenho em diálogos espontâneos com transições naturais.

## Rosto, corpo e revisão em português V134

Em Frases com pausas, a opção Ler rosto e corpo neste aparelho inicia dois
detectores MediaPipe adicionais, Pose Landmarker Lite e Face Landmarker.
Os arquivos dos modelos vêm de Google Storage e a biblioteca de jsDelivr.
A análise de pontos ocorre no navegador. O chat recebe o texto enviado.
Se faltar um detector, a leitura continua com os recursos disponíveis.
É possível desativar ambos no painel. Ao fechar ou ocultar, a captura para.

Quando o leitor anterior se abstém, dois classificadores adicionais usam
trajetória das mãos e, quando disponíveis, posições relativas ao nariz,
ombros e cotovelos. Resultados fortes conflitantes são recusados. O modelo
adiciona adeus, máquina e aprendizado. Sábado continua desabilitado.

Elevação sustentada das duas sobrancelhas e oscilações horizontais da cabeça
são pistas experimentais de pergunta e negação. Uma pista interrompe o envio
automático. A pessoa pode aceitar uma sugestão ou editar o texto. As regras
de português cobrem alguns sujeitos, quatro verbos e complementos conhecidos.
Não há interpretação completa da gramática de Libras. Expressões podem ter
mais de uma função. A validação facial usou dados simulados, sem avaliação
linguística com pessoas. Referência conceitual da UFSC em
https://www.libras.ufsc.br/colecaoLetrasLibras/eixoFormacaoEspecifica/linguaBrasileiraDeSinaisII/scos/cap19324/1.html

Para reproduzir, siga a preparação V133 e obtenha também talking-hands na
revisão de NOTICE.txt. Instale h5py e, do diretório dos dados, execute
`OPENBLAS_NUM_THREADS=1 python lia-ai/tools/train_motion.py` e
`python lia-ai/tools/eval_sign_pairs.py`. A divisão preserva os grupos de
V133. Para os três novos termos, os últimos 25% dos IDs de amostra, arredondados
para cima, ficaram fora do ajuste de pesos. A simulação com pausa sem mãos
acertou 8/8, 2/2 e 2/2, respectivamente. São poucos exemplos.

O teste de pares reutiliza 40 clipes de cinco termos em pares com uma pausa
artificial. Com o modelo anterior foram 24 pares completos. Com a recuperação
pelas mãos foram 27. Com pose em quadros alternados foram 34 completos, 6
incompletos e nenhum termo estranho ao par. A margem foi ajustada com base
nessas medições. O teste não é independente e não mede conversação contínua.

## Revisão V135

Ajustamos os pesos de motion134.json com 39 clipes adicionais do VisuAll
e passamos a comparar o resultado original com os classificadores de posição
e movimento. Repouso detectado ou conflito entre mão e corpo impede a sugestão.
Uma classificação corporal forte do vocabulário adicional pode substituir uma
leitura só das mãos. O modelo permanece experimental.

Em cada pasta, dos arquivos 20*.npz em ordem alfabética, reservamos os índices
0, 3, 6 e assim por diante. Com os 21 clipes reservados, a simulação acertou
13 de 13 para pessoa, 2 de 3 para surdo e não sugeriu nada em 4 de 5 de repouso.
Houve duas sugestões erradas, vontade e esquina. Os clipes foram inspecionados
na avaliação de V134. Não representam um teste cego com pessoas novas.
Para reproduzir, execute tools/eval_sign_context.py no diretório dos dados.

O teste de 40 pares passou a 36 completos com corpo e 27 apenas com mãos.
Em 377 clipes separados do treino de pesos, o leitor simulando a entrada dos
pontos teve 250 resultados corretos, 123 sem resposta e 4 incorretos. Essas
medições não validam o reconhecimento ao vivo nem a interpretação facial.
