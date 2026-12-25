"""Prepare manually reviewed A-Z clips from a local source video.
Requires ffmpeg. Does not infer sign labels, train a model, or upload video.
Usage: python tools/prepare_libras_video.py source.mp4 timings.json output_dir
Timings JSON: [{"letter":"A","start":0.0,"end":2.7,"verified":true}, ...]
"""
import argparse,json,re,subprocess
from pathlib import Path
def main():
 p=argparse.ArgumentParser();p.add_argument("video");p.add_argument("timings");p.add_argument("output");args=p.parse_args()
 video=Path(args.video);entries=json.loads(Path(args.timings).read_text(encoding="utf8"))
 if not video.is_file():raise ValueError("source video missing")
 if not isinstance(entries,list) or len(entries)!=26:raise ValueError("expected exactly 26 reviewed entries")
 labels=[x.get("letter") for x in entries]
 if labels!=list("ABCDEFGHIJKLMNOPQRSTUVWXYZ"):raise ValueError("entries must be A-Z in order")
 if not all(x.get("verified") is True for x in entries):raise ValueError("every timing must be manually verified")
 out=Path(args.output);out.mkdir(parents=True,exist_ok=True)
 previous=0
 for item in entries:
  start,end=item["start"],item["end"]
  if not all(isinstance(v,(int,float)) for v in (start,end)) or start<previous or end<=start:raise ValueError("invalid or overlapping time ranges")
  previous=end
  subprocess.run(["ffmpeg","-nostdin","-hide_banner","-loglevel","error","-y","-ss",str(start),"-i",str(video),"-t",str(end-start),"-an","-c:v","libx264","-pix_fmt","yuv420p",str(out/(item["letter"]+".mp4"))],check=True)
 print("26 reviewed clips exported to",out)
if __name__=="__main__":main()
