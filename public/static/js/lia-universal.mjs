// Choose by actual runtime APIs, not browser name or assumed OS version.
// A capability is not a permission grant or proof of background operation.
export function universalCapabilities({win=globalThis.window,doc=globalThis.document,nav=globalThis.navigator,video}={}){
 let webkit=false,canvas=false;
 const probe=video||doc?.createElement?.('video');
 try{webkit=typeof probe?.webkitSetPresentationMode==='function'&&!!probe.webkitSupportsPresentationMode?.('picture-in-picture');}catch{}
 try{canvas=typeof doc?.createElement?.('canvas')?.captureStream==='function'&&!!probe&&'srcObject' in probe;}catch{}
 const documentPiP=typeof win?.documentPictureInPicture?.requestWindow==='function';
 const videoPiP=!!doc?.pictureInPictureEnabled&&typeof probe?.requestPictureInPicture==='function';
 const speech=typeof win?.SpeechRecognition==='function'||typeof win?.webkitSpeechRecognition==='function';
 const capture=typeof nav?.mediaDevices?.getDisplayMedia==='function';
 const mode=documentPiP?'interactive':videoPiP||webkit?'video':'inline';
 return {mode,documentPiP,videoPiP,webkit,composedVideo:canvas&&(videoPiP||webkit),speech,microphone:typeof nav?.mediaDevices?.getUserMedia==='function',capture,mediaActions:typeof nav?.mediaSession?.setActionHandler==='function'};
}
export function universalSummary(c){
 return [
 c.mode==='interactive'?'Janela HTML interativa disponível.':c.mode==='video'?'Vídeo flutuante disponível; teclado externo não garantido.':'Chat na página; use o PiP manual do navegador se disponível.',
 c.composedVideo?'Vídeo com respostas: experimental.':'Vídeo com respostas não detectado.',
 c.capture?'Captura: depende do seletor e da autorização do sistema.':'Captura ao vivo não disponibilizada; use um print autorizado.',
 c.speech?'Reconhecimento de voz detectado; exige permissão.':c.microphone?'Microfone detectado; reconhecimento de voz depende do navegador.':'Use texto ou ditado do teclado do sistema.'
 ];
}
