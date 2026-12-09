# VM para o motor de vídeo da LIA

Esta configuração instala o motor próprio do [Vídeo 43](../../docs/LIA_MOTOR_VIDEO_PROPRIO.md) em uma VM Ubuntu 24.04 x86-64 com GPU NVIDIA e driver compatível com CUDA 12.6 já instalado. Use uma máquina própria ou uma instância cuja cobrança esteja coberta por autorização. A configuração é independente do Worker e do banco da LIA.

## Provisionamento

1. Ao criar a VM, use `cloud-init.yaml` como dados de inicialização. Deixe SSH acessível somente pela rede administrativa. O ComfyUI e o relay escutam em loopback. O Wan2.2 5B requer cerca de 18 GB em downloads de pesos. Reserve espaço adicional para o ambiente Python, os caches e os vídeos.
2. Confira a instalação com `sudo cloud-init status --wait`, `nvidia-smi` e `systemctl status lia-video-comfy lia-video-relay`. O script verifica CUDA no PyTorch, confere os pesos por SHA-256 e espera a fila do ComfyUI responder antes de iniciar o relay.
3. Na VM, publique somente o relay em `http://127.0.0.1:8792` por um [Cloudflare Tunnel nomeado](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/) ou outro endpoint HTTPS que você administre. Configure a origem HTTPS em `LIA_VIDEO_MOTOR_URL` no Worker `lia-ai`.
4. Cadastre no Worker, como segredo `LIA_VIDEO_MOTOR_TOKEN`, o conteúdo gerado em `/etc/lia-video/token`. Leia o valor somente no terminal autorizado. Nunca o cole no chat, no repositório ou nos dados de inicialização da VM.

O provisionamento pode ser repetido com `sudo /usr/local/sbin/lia-video-bootstrap` após corrigir uma falha. Os pesos já verificados e o segredo existente são reutilizados. Se o driver da imagem ainda não expuser a GPU, corrija a imagem da VM antes de repetir.

## Verificação

Confira no chat da conta Premium se **Status dos recursos** indica o motor próprio para vídeo por texto. Envie um clipe breve e confira se a fila progride, se o MP4 abre e se a cena tem o movimento solicitado. A disponibilidade depende da GPU e da máquina ligada. A documentação do [ComfyUI](https://docs.comfy.org/tutorials/video/wan/wan2_2) indica 8 GB de VRAM para o Wan2.2 5B com offload. A GTX 1650 de 4 GB precisa de um ensaio de capacidade antes do uso regular.
