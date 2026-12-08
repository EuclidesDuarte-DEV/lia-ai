// Preserve requested artistic style; no private history or additional external provider.
export function visualPrompt(prompt,kind){
 const original=String(prompt).trim();const normalized=original.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const stylized=/\b(?:anime|cartoon|desenho|ilustracao|ilustrado|aquarela|pintura|pixel art|quadrinhos|vetor|logo|logotipo|3d|surreal|animation|animated|abstract|abstrat[oa])\b/.test(normalized);
 const realistic=!stylized||/\b(?:fotorrealista|photorealistic|realista)\b/.test(normalized);
 let detail=realistic?'Natural photographic lighting, believable proportions, authentic textures, realistic skin and fabric where applicable, coherent composition, no artificial oversmoothing.':'Maintain the exact requested visual style, clear composition and coherent details.';
 if(kind==='video'){
  detail+=' Continuous temporal motion, consistent subject and environment, anatomically plausible movement, natural timing, no frozen frames or unintended jump cuts.';
  if(/\b(?:rindo|risada|gargalh|laugh|laughing)/.test(normalized))detail+=' The subject visibly laughs throughout the shot: mouth opens naturally in laughter, cheeks lift, eyes crinkle, shoulders move rhythmically; the expression is joyful, not neutral.';
  if(/\b(?:correndo|correr|corrida|running|jogging)\b/.test(normalized))detail+=' Show a sustained running gait, alternating arm and leg movement, natural foot contact, and forward movement through the requested environment.';
  if(/\b(?:dancando|dancar|dance|dancing)\b/.test(normalized))detail+=' Show continuous coordinated body movement matching the requested dance.';
 }
 return (original+'\\n'+detail).slice(0,2048).replace(/\\n/g,'\n');
}
export function videoProfile(quality='fast',aspect='landscape'){
 const high=quality==='quality';
 const [height,width]=high?(aspect==='portrait'?[704,512]:aspect==='square'?[576,576]:[512,704]):(aspect==='portrait'?[448,320]:aspect==='square'?[384,384]:[320,448]);
 return {height,width,texture:high,quality:high?'quality':'fast'};
}
