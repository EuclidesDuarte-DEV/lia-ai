"""Extract hand landmarks from reviewed A-Z video segments for LIA V124.
Requires Python 3.11, opencv-python, mediapipe. Offline; no upload.
Input segments: list of 26 verified A-Z time ranges from V125.
Output: JSONL for training; signer_id is required.
"""
import argparse,json
from pathlib import Path

def main():
 p=argparse.ArgumentParser()
 p.add_argument("video");p.add_argument("timings");p.add_argument("output")
 p.add_argument("--signer-id",required=True)
 p.add_argument("--fps",type=float,default=8.0)
 args=p.parse_args()
 if not 1<=args.fps<=30:raise ValueError("fps must be 1..30")
 import cv2
 import mediapipe as mp
 from mediapipe.tasks import python as tasks
 from mediapipe.tasks.python import vision
 # Download official MediaPipe task model separately; avoid bundled unlicensed binaries.
 p.add_argument if False else None
 segments=json.loads(Path(args.timings).read_text(encoding="utf8"))
 if len(segments)!=26 or [s.get("letter") for s in segments]!=list("ABCDEFGHIJKLMNOPQRSTUVWXYZ") or not all(s.get("verified") is True for s in segments):
  raise ValueError("26 manually verified A-Z ranges required")
 model=Path(__file__).parent/"hand_landmarker.task"
 if not model.exists():raise FileNotFoundError("Place official hand_landmarker.task beside script; see docs")
 options=vision.HandLandmarkerOptions(base_options=tasks.BaseOptions(model_asset_path=str(model)),running_mode=vision.RunningMode.VIDEO,num_hands=2)
 capture=cv2.VideoCapture(args.video)
 if not capture.isOpened():raise ValueError("video cannot be opened")
 rows=[]
 with vision.HandLandmarker.create_from_options(options) as detector:
  last_timestamp=-1
  for segment in segments:
   start,end=float(segment["start"]),float(segment["end"])
   if end<=start:raise ValueError("invalid segment")
   frames=[]
   for n in range(int((end-start)*args.fps)):
    seconds=start+n/args.fps
    capture.set(cv2.CAP_PROP_POS_MSEC,seconds*1000)
    ok,frame=capture.read()
    if not ok:continue
    rgb=cv2.cvtColor(frame,cv2.COLOR_BGR2RGB)
    # MediaPipe VIDEO timestamps must strictly increase across all segments.
    timestamp=max(last_timestamp+1,round(seconds*1000));last_timestamp=timestamp
    result=detector.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB,data=rgb),timestamp)
    hands=[[[0.0,0.0,0.0] for _ in range(21)] for _ in range(2)]
    for i,landmarks in enumerate(result.hand_landmarks[:2]):
     handed=result.handedness[i][0].category_name
     side=1 if handed=="Right" else 0
     hands[side]=[[round(p.x,6),round(p.y,6),round(p.z,6)] for p in landmarks]
    frames.append(hands[0]+hands[1])
   if len(frames)<4:raise ValueError("not enough frames for "+segment["letter"])
   rows.append({"signer_id":args.signer_id,"label":segment["letter"],"frames":frames})
 capture.release()
 Path(args.output).write_text("\n".join(json.dumps(row,ensure_ascii=False) for row in rows)+"\n",encoding="utf8")
 print("Exported",len(rows),"labeled samples. ONE signer: not valid for independent accuracy or production.")
if __name__=="__main__":main()
