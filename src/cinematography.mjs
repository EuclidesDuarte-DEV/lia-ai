// Add only physical cues for things that are already in the description.
// Neither an implicit subject nor a camera move is needed for the default shot.
export function shotDirection(intent){
 const text=intent.original.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const cues=[];
 const active=text.replace(/\b(?:sem|nao|evite|without|avoid|not)\b[^,.;\n]{0,65}/g,' ');
 if(!/\b(?:cortes?|cenas|planos|montagem|transicao|time[- ]?lapse|cuts?|shots|scenes)\b/.test(active)){
  cues.push('One continuous shot. Establish the requested action immediately, show its progression through the middle and follow the same motion to the last frame.');
 }
 const locked=intent.details.some(x=>x.startsWith('Locked-off'));
 if(!locked){
  if(/\b(?:camera acompanha|camera segue|travelling lateral|tracking shot|follow shot)\b/.test(active))cues.push('Track smoothly at the pace of the subject. Keep lead room and visible parallax at different depths.');
  else if(/\b(?:camera se aproxima|aproximacao suave|dolly in|push in)\b/.test(active))cues.push('A slow physical push in, with a continuous change in perspective. The action continues independently.');
  else if(/\b(?:drone|vista aerea|aerial)\b/.test(active))cues.push('Maintain a coherent aerial perspective with a stable horizon.');
 }
 if(intent.realistic&&!/\b(?:nao realista|sem realismo|non[- ]realistic|unrealistic|stop[- ]motion|animacao 2d)\b/.test(text)){
  if(/\b(?:onda[s]?|ondas do mar|waves?|arrebentacao|surf)\b/.test(active)&&/\b(?:mar|oceano|ocean|praia|espuma|surf|rochas|shore|sea|foam)\b/.test(active))
   cues.push('The wave crest advances continuously. Foam follows the flow, spray falls back with gravity and reflections break along the moving surface.');
  if(/\b(?:carros?|cupe|automovel|automoveis|veiculo|caminhao|moto|coupe|car|motorcycle|truck)\b/.test(active)&&/\b(?:percorre|avanca|acelera|desce|dirigindo|seguindo|movimento|viaja|passa|faz a curva|drives|driving|moving)\b/.test(active)&&!/\b(?:parad[oa]|estacionad[oa]|voador|hovering|parked)\b/.test(text))
   cues.push('Match wheel rotation to travel speed, maintaining tire contact with the road. Rigid bodywork, continuous reflections and a stable contact shadow.');
  if(/\b(?:raposa|lobo|cachorro|gato|leao|onca|fox|wolf|dog|cat)\b/.test(active)&&/\b(?:caminha\w*|anda\w*|passos|atravessa|walk\w*|steps)\b/.test(active))
   cues.push('Each paw plants and bears weight before lifting. Shoulders and hips shift with the stride. Keep the silhouette and fur markings consistent.');
  if(/\b(?:passaro|ave|aguia|bird|eagle)\b/.test(active)&&/\b(?:voa\w*|bate as asas|flying|flaps)\b/.test(active))
   cues.push('Wing joints fold on recovery and extend on the downstroke, with continuous forward momentum.');
  cues.push('Live-action optics, stable exposure, directional light, fine material texture and natural motion blur on moving edges.');
 }
 return cues.join(' ');
}
