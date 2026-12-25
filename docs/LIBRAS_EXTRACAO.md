# Extrair o vídeo A–Z para treinamento

O vídeo original `lia_alfabeto_libras_A-Z.mp4` é uma única demonstração do alfabeto, não 26 classes já validadas. Primeiro, marque os intervalos reais de cada letra com `verified:true` após revisão visual, usando o formato de `docs/LIBRAS_VIDEO_FONTE.md`.

Requer Python 3.11, `pip install mediapipe opencv-python`, e o modelo oficial `hand_landmarker.task` (MediaPipe Hand Landmarker) na pasta `tools/`.

```bash
python tools/extract_libras_video_landmarks.py lia_alfabeto_libras_A-Z.mp4 timings.json letras.jsonl --signer-id=video_original
```

O resultado `letras.jsonl` segue o formato de `tools/train_libras_sequences.py`: 42 landmarks por frame (21 por mão). Não publique os vídeos ou landmarks pessoais sem consentimento.

**Bloqueio científico:** um vídeo de uma única pessoa não permite avaliação independente entre pessoas; V124 exige três ou mais sinalizantes. Também é preciso confirmar os intervalos reais, testar letras dinâmicas e revisar sinais com pessoas fluentes em Libras. Não habilitar `approved_for_live_inference` sem avaliação e calibração de limiares. Isso é datilologia, não tradução de frases em Libras.
