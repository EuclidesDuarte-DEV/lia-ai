# LIA AI — plataforma completa, independente e multiusuário

## Restrições permanentes
- Repositório e Worker exclusivos lia-ai; Educa+ Digital somente referência técnica, sem alterações ou compartilhamento de dados.
- Branch de produção v2-cloud-rc1. Previews não usam o D1 de produção.
- Nenhuma contratação, ativação de cobrança ou compartilhamento de conta ChatGPT sem autorização explícita.
- Dados pessoais, arquivos, histórico e memórias separados por usuário; não reutilizar tokens de sessão de terceiros.

## Ferramentas existentes e próximas etapas
- Chat e Neural: Workers AI + D1; validar latência, inferência real e isolamento.
- Voz: Dora Paradee-8M no navegador, Kokoro preservado, alternativa local; validar áudio real em desktop e iOS.
- Imagens, visão, leitura de PDF/DOCX: Workers AI. Verificar disponibilidade, quotas e formato real de retorno.
- Arquivos: PDF, DOCX, XLSX e CSV com geração nativa; validar abertura em aplicativos Office. Próximos: PPTX, edição de arquivos existentes, gráficos, tabelas avançadas.
- Pesquisa: Wikipédia com citações explícitas; ampliar com um provedor de busca autorizado.
- Vídeos e edição de imagens: infraestrutura isolada e provedor com condições e custos confirmados.
- Execução de Python, JavaScript e outros programas: serviço sandbox separado, sem acesso a credenciais, rede ou arquivos de outros usuários; limites de CPU, RAM, duração e armazenamento.
- Agentes: roteamento por ferramentas tipadas, permissões por conta, confirmação de efeitos externos, trilha de auditoria e cancelamento.

## OpenAI: duas rotas oficiais
1. Sign in with ChatGPT + uso do plano. O site LIA é hospedado remotamente; solicitar elegibilidade pelo formulário https://openai.com/form/sign-in-with-chatgpt-interest/. Cada usuário concede a própria permissão; o plano de uma pessoa não é cota compartilhada para todos. Documentação: https://developers.openai.com/siwc/token-sharing-open-source .
2. Responses API com faturamento separado, ferramentas oficiais (web search, image generation, code interpreter, file search). Documentação: https://developers.openai.com/api/docs/guides/tools . Somente habilitar após autorização de custos, configuração de limites e segredo próprio do projeto no Worker; por padrão, não há chamada nem cobrança OpenAI.

## Critérios de aceite
Cada capacidade deve declarar indisponibilidade, configuração, testes simulados ou execução real separadamente. Deploy verde não prova inferência real, voz audível, criação de arquivos válidos ou uso da cota gratuita. Testar conta pública, conta distinta, acesso não autorizado, cotas, cancelamento e erros do provedor. Não publicar dados privados do Neural ou tokens no GitHub.

## Media 14
Busca opcional em Openverse e Wikimedia Commons: títulos/metadados públicos enriquecem a descrição FLUX; não é cópia visual nem garantia de identidade. Sem histórico/anexos enviados. Clipe WebM local de 5 s com zoom de uma imagem gerada, não vídeo generativo. Adaptador FLUX 3 Video preparado, desabilitado por padrão e sujeito a autorização de custos e cota separada; nenhuma cobrança ativada.

## Video 15
Pedidos de vídeo seguem o fluxo temporal real FLUX 3 Video quando habilitado pelo operador e confirmado por geração; sem autorização, a interface declara indisponibilidade e oferece link para demonstração externa Wan 2.2 (sem integração automática ou garantia de cota). Clipe de foto/zoom somente por solicitação explícita. Nenhum plano ou cobrança alterado. Motor local Wan 2.2 exigirá GPU e serviço independente.

## Video 16
LTX-Video 13B Distilled via API pública Gradio, texto para vídeo de 3 segundos, sem token ou fallback pago. Consentimento antes de enviar prompt. Cota local conservadora 1 por conta/dia e 2 no projeto, além da cota compartilhada do provedor. Proxy de reprodução e download autenticado, URL de origem restrita ao Space, temporária. Testes simulados não comprovam disponibilidade da GPU. Nenhuma alteração no Educa+.

## Video 18
Diagnóstico real V17: TimeoutError. Autenticação HF opcional via segredo `LIA_HF_FREE_VIDEO_TOKEN` exclusivo da conta Premium; usar somente conta gratuita e sem créditos pagos. Nenhum token é incluído no GitHub, frontend ou logs. O token é enviado somente ao host fixo LTX, sem redirecionamentos; as cotas oficiais continuam válidas. Diagnóstico separa envio, fila, render e download. Sem credencial, acesso anônimo permanece experimental. Não há garantia de disponibilidade nem de geração sem custo fora do plano gratuito do provedor.

## Video 19
Corrige incompatibilidade confirmada: Workers com compatibility_date 2026-12-07 não aceita redirect:error por padrão. Transporte usa redirect:manual e rejeita redirecionamentos sem encaminhar credenciais. Erros de rede são separados por etapa e falhas D1 têm diagnóstico próprio. Testes locais não comprovam GPU nem download real. Referência https://developers.cloudflare.com/workers/configuration/compatibility-flags/#reject-redirects-in-fetch

## Video 20
A conta Premium autenticada com token HF próprio não consome os contadores diários internos de vídeo. Contas comuns continuam protegidas; cotas ZeroGPU oficiais permanecem e nenhum fallback pago ou rotação de credenciais ocorre. Duração selecionável de 0,3 a 8,5 s (padrão 6 s); pedidos longos sugerem 8,5 s, pedidos acima do limite exigem confirmação do ajuste. Duração efetiva lida do MP4. Fonte: https://huggingface.co/spaces/Lightricks/ltx-video-distilled/blob/main/app.py

## Studio 21
LTX quality mode 512×704 landscape, portrait/square options, multiscale texture; fast mode preserved. Original prompt retained with style-aware visual and motion instructions. FLUX 8 steps default, 4 for explicit fast. Professional PDF/Word headings, page numbers, paragraph spacing; Excel filters and alternating rows. No new paid model. Provider quotas apply. New output quality requires live visual validation.

## Neural 22
Gemma 4 preserved; adaptive reasoning, 200/1200/3600 token response plans, longer timeout for deep requests, 16 recent turns, query-ranked excerpts for long attachments (total up to 48k characters), deterministic bounded arithmetic with no eval. Better distinction between requests to write code/explain media and actual generation. No new provider, no paid plan activated, opt-in old memory recall unchanged, no weight training. Tests cover routing and simulated provider options, not model intelligence equivalence.

## Interface 23
Initial approved redesign: light default, dark option, central conversation, collapsible sidebar with real current-conversation messages and search, original avatar on the right (mobile overlay), voice controls, native floating window optional instead of forced auto-open; existing tools and backend unchanged. Single-conversation storage is preserved. Clear history uses existing confirmation. Independent threads/projects remain future work. No synthetic account names or history.

## Interface 24
Full-height original avatar, contain fit without additional cropping, compact voice icon toolbar, settings popover. No popup on sending text or starting mic; native Media Session enterpictureinpicture callback only when tab hidden, enabled by default, user/browser permission and active eligible media required. Explicit manual fallback lives in settings. Returning to visible tab should preserve active voice; explicit dismissal stops voice. No artificial audio/capture or permission bypass. Actual browser eligibility must be tested.

## Interface 25
Auto PiP native reason contentoccluded handles callback/visibility race. Explicit browser useraction remains manual. Re-enabling the checkbox clears prior dismissal; stale v24 dismissal is reset for this release. Automatic window closes on return without stopping voice. No automatic opening on message or mic click; no synthetic audio or capture. Chrome requires eligible active media/capture and permission; idle auto PiP is not guaranteed. Manual control remains in avatar settings. Tests simulate browser events, not actual Chrome eligibility.

## Interface 26 — semantic media prompts
Corrects common running/laughing typos, uses Gemma 4 to plan a concrete English scene for images and videos (current request only, no private memory, no new provider), validates JSON and falls back to deterministic action/framing anchors. Explicit close-ups, negation and requested style preserved by local rules and planner instructions. LTX negative prompt reduces unrelated torso crops for full-body running requests. One additional Workers AI inference per media request; existing external quotas apply. No automatic repeated generation. Prompt tests are not visual quality verification.

## Interface 27 — reference image to video
Optional authorized PNG/JPEG reference picker inside video confirmation. Explicit consent before upload to the existing account-scoped file store and then the public HF Space; public Space may temporarily expose uploaded files. Uses official Gradio upload + image_to_video endpoint; only authenticated account-owned reference IDs accepted, fixed host, no arbitrary source URLs. Synthetic provenance shown in chat; likeness is not guaranteed. Existing text-to-video remains unchanged, no paid fallback. No real reference images used in automated tests; actual I2V GPU output still needs validation.

## Interface 28 — attached reference routing and long video projects
Fixes both the backend router and original client attachment guard; explicit reference-video intent takes precedence over OCR. Existing attached photo reused with explicit external consent. Up to 60 requested seconds split into 1–8 independent LTX calls, no retry on quota or charge, optional continuity from prior generated frame (explicit opt-in), sports framing, style presets and experimental 1024×576 mode. Browser caches completed MP4 clips and assembles available scenes via MediaRecorder, MP4 where supported or WebM, without audio. Keep tab visible; if assembly fails clips remain downloadable. Actual duration and likeness may vary; no real provider or browser assembly guarantee from mocks. No changes to Educa+.
