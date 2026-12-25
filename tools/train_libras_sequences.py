"""Train an experimental Libras sequence classifier from consented, labeled landmark samples.
Input JSONL: {"signer_id":"p01","label":"OLA","frames":[[[x,y,z],...], ...]}.
Each frame has exactly 42 landmarks (two hands x 21); missing hands use zeros.
Do not interpret this isolated-sign classifier as sentence translation.
"""
import argparse,json,collections,math,random
from pathlib import Path

def features(frames, steps=16):
    if not isinstance(frames,list) or len(frames)<4: raise ValueError("need >=4 frames")
    sampled=[frames[round(i*(len(frames)-1)/(steps-1))] for i in range(steps)]
    output=[]
    for frame in sampled:
        if len(frame)!=42: raise ValueError("42 landmarks required")
        for hand in (frame[:21],frame[21:]):
            if any(len(p)!=3 or not all(isinstance(v,(int,float)) and math.isfinite(v) for v in p) for p in hand): raise ValueError("invalid landmarks")
            wrist=hand[0];scale=max(0.001,math.dist(hand[0],hand[9]))
            output.extend([round((v-wrist[j])/scale,5) for p in hand for j,v in enumerate(p)])
    return output

def distances(vector,train):
    return sorted(((sum((a-b)**2 for a,b in zip(vector,t["vector"])),t["label"]) for t in train),key=lambda x:x[0])

def nearest(vector,train):
    return distances(vector,train)[0][1]

def main():
    p=argparse.ArgumentParser();p.add_argument("dataset");p.add_argument("--output",default="libras-model.json");args=p.parse_args()
    samples=[]
    for line in Path(args.dataset).read_text(encoding="utf-8").splitlines():
        if not line.strip():continue
        item=json.loads(line)
        if not item.get("signer_id") or not item.get("label"):raise ValueError("signer_id and label required")
        samples.append({"signer":str(item["signer_id"]),"label":str(item["label"]),"vector":features(item["frames"])})
    signers=sorted(set(x["signer"] for x in samples));labels=sorted(set(x["label"] for x in samples))
    if len(signers)<3 or len(labels)<2:raise ValueError("At least 3 signers and 2 labels required for a signer-independent split")
    rng=random.Random(42);rng.shuffle(signers);test=set(signers[:max(1,round(len(signers)*.2))])
    train=[x for x in samples if x["signer"] not in test];holdout=[x for x in samples if x["signer"] in test]
    if set(x["label"] for x in train)!=set(labels) or not holdout:raise ValueError("Every label must be represented in training")
    predictions=[(x,distances(x["vector"],train)) for x in holdout]
    correct=sum(d[0][1]==x["label"] for x,d in predictions)
    per_label={label:{"tested":sum(x["label"]==label for x,_ in predictions),"correct":sum(x["label"]==label and d[0][1]==label for x,d in predictions)} for label in labels}
    # Thresholds estimated from independent signers, not from training memorization.
    correct_distances=sorted(d[0][0] for x,d in predictions if d[0][1]==x["label"])
    wrong_distances=sorted(d[0][0] for x,d in predictions if d[0][1]!=x["label"])
    # No automatic approval: dataset quality, real-camera tests, and external review are mandatory.
    threshold=correct_distances[min(len(correct_distances)-1,int(.9*(len(correct_distances)-1)))] if correct_distances else None
    if wrong_distances and threshold is not None:threshold=min(threshold,wrong_distances[0]*.9)
    min_separation=None
    if predictions:
        margins=sorted(d[1][0]-d[0][0] for _,d in predictions if len(d)>1 and d[1][0]>=d[0][0])
        min_separation=margins[max(0,int(.1*(len(margins)-1)))] if margins else None
    report={"signers":len(signers),"labels":labels,"train":len(train),"test":len(holdout),"holdout_accuracy":round(correct/len(holdout),4),"per_label":per_label,"suggested_max_distance":threshold,"suggested_min_separation":min_separation,"note":"Experimental isolated-sign nearest-neighbor baseline; not validated for real-world Libras conversations"}
    model={"schema":"lia-libras-sequence-v1","steps":16,"labels":labels,"examples":[{"label":x["label"],"vector":x["vector"]} for x in train],"evaluation":report,"max_distance":threshold,"min_separation":min_separation,"approved_for_live_inference":False}
    Path(args.output).write_text(json.dumps(model,ensure_ascii=False),encoding="utf-8")
    print(json.dumps(report,ensure_ascii=False,indent=2))
if __name__=="__main__":main()
