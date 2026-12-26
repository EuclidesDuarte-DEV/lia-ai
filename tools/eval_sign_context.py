from pathlib import Path
import numpy as np, json, subprocess, collections
seq=[]
for folder in sorted(Path('VisuAll2K26.github.io/computer/treino/pontos/palavras').iterdir()):
 for f in sorted(folder.glob('20*.npz'))[::3]:
  a=np.load(f);s=a['aspecto'].item();fps=float(a['fps'])
  rows=[]
  for p in a['corpo'][::max(1,round(fps/10))].astype(float)*[s,1,s]:
   pose=p[[0,11,12,13,14]]
   hands=[h.tolist() for h in p[33:].reshape(2,21,3) if np.isfinite(h).all() and h[0,0]]
   rows.append([hands,pose.tolist() if np.isfinite(pose).all() else None])
  seq.append([f.parent.name,rows])
js="""import {recover} from './public/static/js/lia-motion.mjs'; import {extendedWord,phraseReader,suggest} from './public/static/js/lia-libras-core.mjs';
import fs from 'node:fs';
const load=name=>JSON.parse(fs.readFileSync('public/static/libras/'+name+'.json'));
const motion=load('motion134');const old=load('words'),extra=load('extra133'),az=load('az'),seq=JSON.parse(fs.readFileSync(0,'utf8'));

const outputs=seq.map(([name,rows])=>{
 const read=phraseReader({letter:h=>suggest(h,az),onlyWords:true,detectOi:true,recognizeWord:f=>recover(f,motion,extendedWord(f,old,extra))});
 return [name,rows.concat(Array(6).fill([[],null])).map(([h,p],t)=>read(Object.assign(h,{pose:p}),100*t).word).filter(Boolean).join(' ')]
});console.log(JSON.stringify(outputs));"""
out=json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=Path(__file__).resolve().parents[1],input=json.dumps(seq),text=True))
print(collections.Counter(tuple(x) for x in out))
