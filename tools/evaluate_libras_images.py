"""Evaluate the browser A-Z model on previously extracted landmarks, offline.
Input: NumPy archive with x (N,21,3), NaN for missing hands, and y (N,).
"""
from pathlib import Path
import json, numpy as np, subprocess, sys
root = Path(__file__).resolve().parents[1]
source = np.load(sys.argv[1], allow_pickle=False)
labels = source['y'].tolist()
assert source['x'].shape == (len(labels),21,3)
data = [h.tolist() if np.isfinite(h).all() else [] for h in source['x']]
js="""import {suggest} from './public/static/js/lia-libras-core.mjs';
import fs from 'node:fs';
const model=JSON.parse(fs.readFileSync('public/static/libras/az.json'));
console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(x=>suggest(x,model))));"""
pred=json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=root,input=json.dumps(data),text=True))
print('letra,acertos,erros,sem sugestao,sem deteccao (inclusos)')
for c in sorted(set(labels))+['Total']:
    mask=np.array([l==c or c=='Total' for l in labels])
    truth=np.array(labels)[mask];p=np.array(pred)[mask]
    print(c,sum(truth==p),sum((truth!=p)&(p!='')),sum(p==''),sum(not h and keep for h,keep in zip(data,mask)),sep=',')
