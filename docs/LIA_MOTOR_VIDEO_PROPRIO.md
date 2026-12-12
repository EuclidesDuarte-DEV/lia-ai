# Motor próprio de vídeo da LIA

O Worker `lia-ai` usa o motor próprio para pedidos de vídeo por texto da conta Premium quando `LIA_VIDEO_MOTOR_URL` e `LIA_VIDEO_MOTOR_TOKEN` estão configurados. O chat acompanha a fila e entrega o MP4 na mesma conversa. Pedidos já enviados também aparecem em **Vídeos recentes**. O ComfyUI mantém os arquivos no disco do motor. Salve o MP4 quando precisar de uma cópia, pois a consulta depende do histórico do ComfyUI e da disponibilidade da máquina.

## Máquina do motor

1. Instale uma versão recente do [ComfyUI](https://docs.comfy.org/installation) na máquina com GPU. Os nós de vídeo devem incluir `Wan22ImageToVideoLatent`, `CreateVideo` e `SaveVideo`.
2. Instale os pesos do [workflow oficial Wan2.2 5B](https://docs.comfy.org/tutorials/video/wan/wan2_2) nas seguintes pastas do ComfyUI.

   | Pasta | Arquivo |
   | --- | --- |
   | `models/diffusion_models` | `wan2.2_ti2v_5B_fp16.safetensors` |
   | `models/text_encoders` | `umt5_xxl_fp8_e4m3fn_scaled.safetensors` |
   | `models/vae` | `wan2.2_vae.safetensors` |

3. Inicialize o ComfyUI em `127.0.0.1:8188`. Gere um segredo aleatório de pelo menos 32 caracteres e disponibilize-o ao processo do relay como `LIA_VIDEO_MOTOR_TOKEN`. Execute `python tools/lia-video-motor.py` na mesma máquina. O relay escuta apenas em `127.0.0.1:8792`.
4. Disponibilize somente o relay em um endpoint HTTPS autorizado, por exemplo com um [Cloudflare Tunnel nomeado](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/). Mantenha o ComfyUI em loopback. O relay exige o token em todos os endpoints e aceita apenas o workflow Wan fixo.
5. Configure a origem HTTPS do relay como `LIA_VIDEO_MOTOR_URL` nas variáveis do Worker `lia-ai`. Configure `LIA_VIDEO_MOTOR_TOKEN` como segredo do mesmo Worker. Mantenha o segredo fora do código, dos prompts e dos arquivos versionados.

## Operação

O Wan2.2 5B gera movimento em clipes de até 8,5 s por cena no chat. O modo rápido usa 512 × 320 em paisagem, o padrão 640 × 384 e o ampliado 832 × 480. A viabilidade depende da GPU, da RAM, do offload e da duração. A GTX 1650 de 4 GB precisa de um teste local antes de ser considerada operacional. A geração usa a capacidade da própria máquina e depende de ela estar ligada, do armazenamento e da fila. Projetos de várias cenas podem ser montados pelo navegador, com continuidade visual aproximada.

Os pedidos com fotos continuam no fluxo de referência existente e exigem autorização antes de enviar material ao Hugging Face. O motor próprio gera os pedidos por texto da conta Premium sem usar a cota dessa GPU pública.
