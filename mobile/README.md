# LIA AI Mobile — native prototype
Same LIA Worker and account, no Educa+ resources. This is an early native source prototype, not a released app.
- Android: MediaProjection requires consent, foreground notification and explicit capture via notification. Open LIA to review the frame and submit a question. Protected surfaces remain protected. No background upload or remote click control.
- iOS: ReplayKit broadcast extension, system broadcast picker, App Group. Schedule one local capture in 8 seconds, switch apps, return and review it. Stop broadcast in Control Center. No continuous server streaming, no background conversation yet.
- Native wrappers load only https://lia-ai.educamaisdigital.workers.dev/conversar and hand one user-selected JPEG to the existing web UI; existing account and quota apply. Frames are never sent automatically.
- Build Android using Gradle 8.9 + JDK 17 + Android SDK 35. iOS requires macOS, Xcode and XcodeGen; configure bundle IDs, signing and matching App Group entitlement for both targets. The placeholder group group.dev.liaai.mobile must be registered to your team.
- Real device validation required; no app store publishing or paid developer membership has been authorized.

## Safari Companion R1
Safari extension included in the iOS project. The user opens LIA in Safari and signs in, then opens the extension on a permitted web page. It reads only user-selected text or a bounded excerpt when the user taps “Ler página”, shows an editable preview, and sends only after a separate confirmation. An already-open LIA conversation tab relays the request using its existing session; no token is exported. The result is shown inside the extension. No all-sites permission, background collection, cross-app screen capture, automatic clicking, or raw page retention. The web app alone cannot install the extension. Protected Safari pages remain unavailable. The source requires installation of a signed iOS app and enabling the Safari extension. Simulator build does not prove real-device permissions or session behavior.

## Native Companion R2 — explicit background questions
- iOS: native AVPlayer picture-in-picture for the avatar (video only). Enable the local Siri consent toggle, start the system ReplayKit broadcast, and invoke the LIA screen-question Shortcut from another app. ReplayKit captures one frame after the command and the AppIntent uses the existing native web session to ask the same LIA endpoint. Siri can present the reply; its overlay may obscure the captured screen. No continuously open microphone, interactive arbitrary PiP controls or automatic clicking. Device signing, App Group and real hardware testing remain necessary.
- Android: full-display MediaProjection request on Android 14+, native avatar PiP, ongoing private notification with explicit question reply (keyboard or system dictation). Close the notification after submitting; capture occurs about three seconds later. Only the requested frame is sent. Native text-to-speech and notification display the answer. No continuous microphone recording or background capture uploads.
- Both use the current account and existing daily quotas. The native screen question currently uses the main conversation, not whichever web thread was open. The avatar's mouth is not synchronized with these native answers. System-protected windows remain protected. Never display credentials or personal banking information during a question.

## Native Companion R3
Separate plain conversation and visual questions. Siri/Shortcuts offers both commands; a plain conversation uses /api/chat and never requests a ReplayKit frame. Android provides separate notification reply actions; text-to-speech drives the native avatar speaking state, request processing drives the thinking state. Android PiP also includes open and stop controls. iOS uses AVPlayerLooper to reduce abrupt idle loops; Siri speech does not drive its lips. Both conversation modes use the main account conversation and existing quotas. No always-listening microphone, automated taps, or hidden capture. iOS signing and real device testing are still required.

## Native R4
Android: tap Ativar acompanhamento, grant notifications then system display consent. The main Activity waits for a real virtual display before opening PiP. Tap the system PiP controls to select Conversar, Ver tela or Parar tela. The temporary question dialog sends only explicit text, closes, and visual requests capture once after three seconds. Native notification controls remain available. iOS: a ReplayKit frame heartbeat distinguishes live capture from a stale broadcast flag; Siri screen questions require a recent heartbeat. The iOS simulator artifact is not installable on an iPhone. A valid signing team and App Group provisioning are required; no paid enrollment was purchased. Test with non-sensitive pages. No automatic mouse/tap control.

## Mobile R14

O link `liaai://acompanhar?chat=<UUID>` abre o aplicativo instalado. Ele carrega o endereço fixo da LIA e a mesma conversa depois da identificação da conta. A autorização de captura continua no seletor do sistema. O link transporta apenas o identificador da conversa. O Worker confere a propriedade em cada consulta. O ditado Android usa o reconhecedor escolhido pelo sistema, com preferência por processamento local, e permite revisar a pergunta antes do envio. No iOS 26, a transmissão usa ReplayKit. A opção Encerrar acompanhamento pede à extensão que finalize a transmissão, retira a autorização de Atalhos e fecha o vídeo do app.

Na web, a análise periódica exige captura ativa, prévia local da região e autorização específica. A LIA consulta uma região alterada a cada 30 segundos, sujeita às cotas existentes. Ela encerra a análise em caso de falha, suspensão detectada, mudança de dimensões ou revogação. A tela inteira pode conter senhas ou dados bancários em qualquer região: interrompa antes de abri-los. Não há detecção infalível desses dados. O modo periódico não grava as imagens nem suas respostas no histórico. Os sistemas móveis podem suspender páginas fora de primeiro plano. WebRTC, Media Session, uma PWA instalada e a comunicação entre abas não concedem permissão de captura do sistema.

## Mobile R15
O painel web móvel agora oferece botão explícito Falar e acesso visível ao aplicativo instalado. O link atualiza o identificador da conversa no toque. O app iOS observa mudanças de URL da conversa para manter a mesma thread nos Atalhos; as frases de Siri incluem Falar com LIA AI e Ver a tela com LIA AI. O PiP web permanece vídeo, sem teclado ou microfone garantidos fora da página. No iOS 26 a captura fora do navegador ainda requer ReplayKit, assinatura e instalação nativa. Nenhuma captura automática foi adicionada.

## Mobile R16 — chat nativo por notificações (iOS)
No app instalado, toque Ativar chat fora da LIA e autorize notificações. Em outro aplicativo, abra a Central de Notificações, pressione a notificação LIA AI e toque Conversar para escrever ou ditar. A resposta chega como uma nova notificação com a mesma ação. O modo é texto apenas, não captura a tela e exige autenticação do aparelho. Para visão use o atalho ReplayKit separado. A Apple pode limitar o tempo de execução em segundo plano; respostas longas ficam sujeitas aos limites de notificação e do sistema. Desative prévias sensíveis nos Ajustes e use Encerrar chat para revogar. Ainda requer compilação, assinatura e teste em aparelho real; não adiciona teclado ao PiP do Safari.

## Mobile R17 — Atalhos sem instalar a LIA
A página móvel permite gerar uma chave exclusiva, válida por no máximo 24 horas e revogável, para consultar a mesma conversa por Siri/Atalhos. O endpoint POST /api/companion/ask recebe question e retorna response; Authorization: Bearer <chave>. Uma nova chave substitui a anterior. Logout invalida a autorização vinculada à sessão. Não use a chave em links, não exporte o atalho com ela. A API também aceita um JPEG escolhido explicitamente (frame data URL + confirm_screen:true); não captura a tela por conta própria. O usuário configura o Atalho do sistema manualmente. Não existe teclado HTML dentro do PiP iOS. O recurso não garante continuidade do vídeo quando o sistema suspende o navegador. Requer teste real no iPhone.

## Mobile R18 — controles experimentais de mídia
No painel web móvel, abra as opções do avatar e autorize os comandos experimentais. Quando o PiP está ativo, a Media Session tenta registrar togglemicrophone, nexttrack e previoustrack. Apenas um comando explícito recebido do sistema alterna a voz ou repete a resposta. Os controles são removidos ao fechar o PiP; o microfone é encerrado. Aceitação da API não prova que o iPhone oferece os botões nem que executa JavaScript em segundo plano. Não concede captura de tela. Atalhos R17 permanece disponível.

## Mobile R19 — acompanhar mudanças na tela inteira (web)
O seletor do sistema deve conceder a superfície monitor; browser, window e unknown não são aceitos como tela inteira. O usuário escolhe Tela inteira em Acompanhar mudanças na tela, revisa uma prévia local e autoriza 10 minutos. A cada 5 segundos a LIA tenta ler um novo quadro e compara uma miniatura local; envia apenas mudanças relevantes, no máximo a cada 30 segundos. As cotas de visão existentes continuam válidas. Nenhum quadro ou análise periódica é salvo no histórico. O modo para ao revogar, pausar, perder quadros, alterar dimensões, detectar suspensão prolongada ou sair da página. A API pode não estar disponível (por exemplo Safari iOS 26), ou a página pode ser suspensa em segundo plano. Não se afirma captura real de outros apps até testar em um aparelho compatível. Pare antes de abrir dados sensíveis.

## Mobile R20 — avatar com respostas em vídeo (experimental)
Modo separado do avatar original: compõe vídeo e texto via Canvas.captureStream. Prepare e depois abra PiP com um segundo toque. O texto é somente leitura e pode refletir a resposta de uma pergunta por Atalhos quando a página ainda executa JavaScript. Não é teclado nem chat HTML dentro do PiP, não concede microfone ou visão de outras telas. Alguns navegadores rejeitam MediaStream em PiP ou suspendem os quadros em segundo plano. Volte ao avatar original se ocorrer. Nenhuma mídia adicional é enviada pelo compositor. Teste real no iPhone pendente.

## R21 — compatibilidade universal por recursos
A página verifica APIs no dispositivo em vez de selecionar por marca ou sistema: janela HTML se disponível; PiP de vídeo padrão ou WebKit; vídeo composto apenas se houver Canvas.captureStream e PiP programático; controles manuais do navegador ou chat na página quando não houver API. O diagnóstico Compatibilidade neste dispositivo informa APIs detectadas, não permissões concedidas. A captura inteira continua condicionada à concessão monitor e quadros recentes. Os testes de perfis são simulados, não certificam aparelhos Android/iOS/tablets. O modo composto invalida respostas atrasadas ao fechar e limpa o acompanhamento. Nenhum serviço pago ou instalação obrigatória foi adicionado.

## R22 · Chat compacto e outras abas

Abra [a conversa compacta](https://lia-ai.educamaisdigital.workers.dev/conversar?companhia=1) ou toque em **Ativar acompanhamento**. Quando o navegador dispõe de Document Picture-in-Picture, o fluxo de desktop permite digitar na janela independente. Sem esse recurso, a LIA abre um chat móvel dentro da página. Arraste pelo título, minimize e reabra pelo botão de status. O × encerra o acompanhamento.

- **Opções → Abrir site com a LIA** abre uma página HTTPS isolada. Toque no botão da LIA para conversar ao lado da página. O site pode recusar a incorporação. Formulários, autenticação e permissões do site incorporado são limitados. A LIA não lê o conteúdo automaticamente.
- **Opções → Abrir conversa em outra janela** preserva a conversa selecionada. Use as janelas lado a lado quando o sistema permitir. O navegador pode abrir apenas uma aba. O canal entre abas da mesma origem envia apenas um aviso de atualização. Cada janela consulta o histórico da sessão atual.
- **Opções → Escolher print** envia uma imagem só com a pergunta seguinte. Remova ou oculte dados sensíveis antes. **Compartilhar tela** aparece quando a API está disponível. O sistema escolhe o que pode ser compartilhado. O indicador distingue aba, janela, tela inteira ou ausência de captura. Pare antes de acessar bancos, senhas ou mensagens privadas.
- **Opções → Vídeo, Atalhos e outros recursos** permite experimentar as alternativas do aparelho. O PiP de vídeo não recebe teclado. O navegador pode suspender voz e processamento. Workers, WebRTC, PWA e controles de mídia não concedem permissão de captura nem uma janela de sistema interativa.

### Extensão opcional de teste

Use apenas em navegadores que aceitam extensões Manifest V3 locais. Baixe o ZIP gerado pelo build em /static/lia-companion-r22.zip e extraia os arquivos. Em Chromium para computador, use Carregar sem compactação em chrome://extensions no modo de desenvolvedor. No Firefox, use o carregamento temporário pelo about:debugging e selecione manifest.json. No iPhone, a extensão Safari exige o app assinado e a autorização do usuário. O ZIP não se instala diretamente no iOS.

Mantenha a conversa da LIA aberta na mesma janela do navegador. Em outra aba, abra a extensão e escolha a conversa. Uma pergunta comum não anexa a página. Para analisar texto ou uma imagem, toque em Ler página autorizada ou Ver print desta aba, confira a prévia e confirme. O envio é vinculado à aba e ao endereço, e a prévia expira em 45 segundos. O bloqueio de campos sensíveis não detecta todos os casos. Revise sempre. O acesso à aba não inclui outros aplicativos.

## R23 · Levar a LIA para outra aba

Em um navegador móvel que permita PiP de vídeo e não ofereça captura web, **Ativar acompanhamento** tenta abrir o vídeo do sistema no próprio toque. Se o aparelho oferecer um seletor de tela, a autorização ocorre separadamente. No chat compacto, use **Flutuar fora da aba** e aguarde “PiP ativo” antes de trocar de aplicativo. O sistema escolhe os cantos disponíveis. Quando o navegador exigir controles manuais, toque em **Controles de vídeo** e procure o ícone de PiP. Se o sistema não apresentar a janela, o chat continua disponível na aba original.

O vídeo do sistema não recebe teclado nem compartilha outras telas. Para usar a voz, toque em **Falar** e autorize o microfone. A escuta depende do navegador em segundo plano. **Recolher vídeo** fecha o PiP. O × do chat encerra o acompanhamento completo. Dentro da página, arraste o título ou o botão minimizado. Em **Abrir site com a LIA**, use **Abrir em outra aba** para sites que bloqueiam incorporação.

### Fixar chat nesta aba

A extensão experimental está em /static/lia-companion-r23.zip. Mantenha a conversa da LIA aberta e, na outra página HTTPS, abra a extensão e escolha **Fixar chat nesta aba**. O atalho padrão em teclados compatíveis é Alt + Shift + L. O chat fica naquela página até fechar ou navegar para um novo documento. A extensão verifica a aba de destino e responde uma única vez ao pedido de conexão daquela janela. As mensagens ficam em um quadro da própria extensão. O painel não lê a tela nem transfere o histórico anterior. O usuário pode digitar, usar o ditado do teclado e ouvir a resposta se o navegador oferecer síntese de voz. Algumas páginas e navegadores recusam a inclusão do painel.

O ZIP é para navegadores que aceitam extensões locais. No iPhone, a extensão do Safari requer o aplicativo assinado e a permissão do usuário. Instalar a extensão no computador não ativa a mesma função no Chrome do iPhone.

## R24 — Tela de Início

O endereço `/conversar?companhia=1&inicio=1` abre o chat compacto. O manifesto usa o rosto original como ícone e não ativa câmera, microfone ou gravação. No Safari, use Compartilhar → Adicionar à Tela de Início. O ícone abre o chat. Para o vídeo aparecer sobre outros aplicativos, a sessão precisa entrar em Picture in Picture (PiP) pelo sistema. O texto continua no chat, nos atalhos ou nos outros controles disponíveis na plataforma.

- Android — no app, toque em **Abrir avatar flutuante**. O vídeo local funciona sem conceder acesso à tela. Toque no PiP para ver **Conversar**. Para analisar uma tela, use **Ativar acompanhamento** e confirme o diálogo do Android. O widget oferece entradas separadas para avatar e chat.
- iPhone e iPad — no app assinado, abra o avatar, aguarde **Flutuar na Tela de Início** e confira se o sistema abriu o PiP. Um dispositivo sem PiP pode usar o widget da LIA e o chat por notificação mediante autorização. O widget é adicionado manualmente. O build de simulador não é instalável em aparelho físico.
- A janela flutuante depende de permissões, do sistema, do modo de economia e da aplicação em primeiro plano. Teste a saída para Início e outro app. Verifique a imagem exibida e o encerramento da sessão.

## Visão da LIA e integração opcional com Gemini Live

Em **Visão da LIA**, escolha foto, câmera ou quadro novo de uma tela já compartilhada. Uma prévia local expira em 60 segundos. A câmera desliga ao tirar a foto, fechar ou ocultar a página. A imagem é enviada por escolha explícita. A rota padrão usa Workers AI e as cotas já existentes. Ela pode usar a conversa ativa e a última observação da sessão. A imagem e o novo turno visual ficam fora do histórico permanente. Ocultar a página interrompe a requisição local, sem desfazer um envio já iniciado.

Project Astra é o projeto de pesquisa do Google DeepMind. O adaptador opcional usa a API pública Gemini Live com uma imagem por pergunta, sem prometer acesso a um modelo chamado Astra. Antes de habilitar, verifique a disponibilidade regional e gratuita de gemini-4-live em um projeto Google sem faturamento. Nunca habilite em um projeto pago. O Worker não consegue consultar a conta de faturamento do Google.

1. Somente no Worker lia-ai, configure LIA_GEMINI_LIVE_KEY como segredo e LIA_GEMINI_FREE_TIER como true após a verificação independente. Com qualquer um ausente, o provedor fica desativado.
2. Entre com a conta Premium, abra Visão da LIA, escolha Gemini Live e confirme o envio da imagem e da pergunta. O Google pode usar dados gratuitos para aprimorar seus produtos. Não envie informações confidenciais.
3. O Worker envia uma autorização de uso único, válida por 60 segundos para abrir a sessão e até 5 minutos no total. A conexão envia a imagem e o texto diretamente ao Google, sem o histórico Neural. Ao concluir ou cancelar, o socket fecha. A LIA usa sua voz original para ler a transcrição. O indicador de configuração não comprova inferência.
4. Desative removendo a opção LIA_GEMINI_FREE_TIER. Nunca coloque a chave no cliente, em commits, links ou logs.

Referências [Astra](https://deepmind.google/models/project-astra/), [tokens efêmeros](https://aistudio.google.com/docs/live-api/ephemeral-tokens), [protocolo](https://aistudio.google.com/docs/live-api/get-started-websocket) e [preços](https://aistudio.google.com/docs/pricing).
