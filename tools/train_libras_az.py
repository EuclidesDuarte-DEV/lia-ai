# SPDX-License-Identifier: GPL-3.0-only
"""Train the isolated posture model. python tools/train_libras_az.py librasign.zip gabiru.zip
Dataset: https://www.kaggle.com/datasets/heitorccf/librasign version 1, GPL-3.0.
Use OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 for reproducibility.
"""
from pathlib import Path
import hashlib, json, string, sys, zipfile
import numpy as np
from sklearn.cluster import KMeans
from scipy.spatial.distance import cdist

ABC = string.ascii_uppercase
ROOT = Path(__file__).resolve().parents[1]
PAIRS = [(4, 8), (4, 12), (4, 6), (4, 10), (8, 12), (12, 16), (16, 20),
         (4, 5), (8, 5), (12, 9), (16, 13), (20, 17)]

def features(hands):
    relative = hands - hands[..., :1, :]
    scale = np.sqrt((relative**2).sum(axis=-1).mean(axis=-1))
    relative /= scale[..., None, None]
    distances = [np.linalg.norm(relative[..., a, :] - relative[..., b, :], axis=-1)
                 for a, b in PAIRS]
    return np.concatenate([ (relative * [1, 1, .55]).reshape(*scale.shape, 63),
                            np.stack(distances, axis=-1)*1.2 ], axis=-1)

def train(groups, k):
    return np.array([np.round(KMeans(k, n_init=8, random_state=42).fit(features(group)).cluster_centers_, 4)
                     for group in groups])

def distances(hands, centers):
    n, k, f = centers.shape
    mirror = [1, -1]
    return np.minimum.reduce([cdist(features(hands*[m, 1, 1]), centers.reshape(-1,f))
                              .reshape(len(hands),n,k).min(axis=2) for m in mirror])

def predict(d, limits, ratio):
    a, b = np.sort(d, axis=1)[:,:2].T
    best = d.argmin(axis=1)
    return np.where((a < limits[best]) & (a < b*ratio), best, -1)

def main(path, second):
    sha=hashlib.sha256(Path(path).read_bytes()).hexdigest()
    assert sha=='f1ca1f53d47bbba99b64c6f5815f740a200b354a6ddf7f939f6b78655313b8dd'
    with zipfile.ZipFile(path) as data:
        x=np.array([np.loadtxt(data.open('landmarks/'+c+'.csv'), delimiter=',').reshape(1000,21,3)
                    for c in ABC])
    # Assume 4:3 camera for source. At runtime use actual pixel dimensions.
    x *= [4/3,1,4/3]
    assert hashlib.sha256(Path(second).read_bytes()).hexdigest()=='c9fd3f32efac8c2ee0454b69e580c4cc7ac8a166a43121db28289931d5fc8d42'
    with zipfile.ZipFile(second) as data:
        rows=data.read('dataset_libras.csv').splitlines()[1:]
    labels=np.array([chr(row[0]) for row in rows])
    extra=np.loadtxt([row[2:] for row in rows],delimiter=',').reshape(-1,21,3)
    extra *= [-4/3,1,4/3]
    groups=[[x[i], extra[labels==c]] if c in labels else [x[i]] for i,c in enumerate(ABC)]
    def split(a,b):
        return [np.concatenate([source[a:b] for source in group]) for group in groups]
    def evaluate(a,b,centers):
        parts=split(a,b)
        return (distances(np.concatenate(parts),centers),
                np.repeat(np.arange(26),[len(g) for g in parts]))
    centers=train(split(0,700), 8)
    val, target=evaluate(700,800,centers)
    limits=np.clip([np.quantile(val[target==i,i],.97)*1.35 for i in range(26)],1.25,1.8).round(4)
    ratio=.82
    model=dict(schema='lia-az-posture-1',source='Heitor Câmara Fernandes / LibraSign v1 (GPL-3.0), Gabiru420 (MIT)',
               labels=ABC,pairs=PAIRS,ratio=ratio,limits=limits.tolist(),centers=centers.tolist())
    (ROOT/'public/static/libras/az.json').write_text(json.dumps(model,separators=(',',':'))+'\n')
    d,gt=evaluate(800,1000,centers)
    y=predict(d,limits,ratio)
    print('letter,correct,wrong,rejected')
    for i,c in enumerate(ABC):
        a=y[gt==i]
        print(c,sum(a==i),sum((a!=i)&(a>=0)),sum(a<0),sep=',')
    print('Total',sum(y==gt),sum((y!=gt)&(y>=0)),sum(y<0),sep=',')
if __name__=='__main__':
    main(*sys.argv[1:])
