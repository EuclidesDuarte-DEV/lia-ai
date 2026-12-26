from pathlib import Path
import json, numpy as np,subprocess
base=Path('VisuAll2K26.github.io/computer/treino/pontos/palavras')
seq=[]
for name in ['ajudar','computador','conversar','pessoa','surdo']:
 files=sorted((base/name.upper()).glob('*meu*.npz'))
 for file in files[int(len(files)*.75):]:
  a=np.load(file)
  rows=[[h.tolist() for h in row if np.isfinite(h).all()] for row in a['corpo'][::3,33:].astype(float).reshape(-1,2,21,3)]
  rows=[r+[p[[0,11,12,13,14]].astype(float).tolist()] for r,p in zip(rows,a['corpo'][::3]) if r]
  seq.append([name,rows+rows[-1:]*12])
js="""import {recover} from './public/static/js/lia-motion.mjs'; import {extendedWord,phraseReader,suggest} from './public/static/js/lia-libras-core.mjs';
import fs from 'node:fs';
const load=name=>JSON.parse(fs.readFileSync('public/static/libras/'+name+'.json'));
const motion=load('motion134');const old=load('words'),extra=load('extra133'),az=load('az'),seq=JSON.parse(fs.readFileSync(0,'utf8'));
let ok=0,missing=0,wrong=0;
for(let i=0;i<seq.length;i++){
const read=phraseReader({letter:h=>suggest(h,az),onlyWords:true,detectOi:true,recognizeWord:f=>extendedWord(f,old,extra)||recover(f,motion)});
let j=(i+17)%seq.length;
const desired=[seq[i][0],seq[j][0]],events=seq[i][1].concat(seq[j][1]).map((r,t,seqFrames)=>read(Object.assign(r.slice(0,-1),{pose:t%2?seqFrames[t-1].at(-1):r.at(-1)}),t*100).word).filter(Boolean);
if(events.join(' ')==desired.join(' '))ok++;
else if(events.length<2&&events.every(x=>desired.includes(x)))missing++;
else wrong++;
}console.log({ok,missing,wrong});"""
subprocess.run(['node','--input-type=module','-e',js],cwd=Path(__file__).resolve().parents[1],input=json.dumps(seq),text=True,check=True)
