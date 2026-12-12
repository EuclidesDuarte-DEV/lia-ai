"""Run LIA's authenticated video relay alongside a loopback-only ComfyUI."""
import argparse
import hmac
import json
import math
import os
import re
import secrets
import shutil
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener

MODEL = "wan2.2_ti2v_5B_fp16.safetensors"
ENCODER = "umt5_xxl_fp8_e4m3fn_scaled.safetensors"
VAE = "wan2.2_vae.safetensors"
JOBS = "/v1/video/jobs"
JOB_ID = r"[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}"
JOB_PATH = re.compile(rf"^/v1/video/jobs/({JOB_ID})(/file)?$")
NEGATIVE = "static frame, camera-only zoom, deformed bodies, inconsistent movement, cropped subject, slideshow"


def workflow(prompt, duration, aspect, quality):
    """Build the stock Wan2.2 TI2V 5B graph using the local model files."""
    wide, short = {"fast": (512, 320), "quality": (640, 384), "hd": (832, 480)}[quality]
    width, height = (short, wide) if aspect == "portrait" else (short, short) if aspect == "square" else (wide, short)
    frames = math.ceil((duration * 24 - 1) / 4) * 4 + 1

    def node(class_type, **inputs):
        return {"class_type": class_type, "inputs": inputs}

    return {
        "1": node("UNETLoader", unet_name=MODEL, weight_dtype="default"),
        "2": node("CLIPLoader", clip_name=ENCODER, type="wan", device="default"),
        "3": node("VAELoader", vae_name=VAE),
        "4": node("ModelSamplingSD3", model=["1", 0], shift=8),
        "5": node("CLIPTextEncode", clip=["2", 0], text=prompt),
        "6": node("CLIPTextEncode", clip=["2", 0], text=NEGATIVE),
        "7": node("Wan22ImageToVideoLatent", vae=["3", 0], width=width, height=height, length=frames, batch_size=1),
        "8": node("KSampler", model=["4", 0], positive=["5", 0], negative=["6", 0], latent_image=["7", 0],
                  seed=secrets.randbits(48), steps=20, cfg=5, sampler_name="uni_pc", scheduler="simple", denoise=1),
        "9": node("VAEDecode", samples=["8", 0], vae=["3", 0]),
        "10": node("CreateVideo", images=["9", 0], fps=24, bit_depth=8, chroma_subsampling="420"),
        "11": node("SaveVideo", video=["10", 0], filename_prefix="video/lia-owned", format="mp4", codec="h264"),
    }


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *_args, **_kwargs):
        return None


class Comfy:
    def __init__(self, port):
        self.origin = f"http://127.0.0.1:{port}"
        self.opener = build_opener(NoRedirect())

    def request(self, path, body=None, headers=None):
        request_headers = dict(headers or {})
        if body is not None:
            request_headers["Content-Type"] = "application/json"
        req = Request(self.origin + path, None if body is None else json.dumps(body).encode(), request_headers)
        return self.opener.open(req, timeout=15)

    def get_json(self, path, body=None):
        with self.request(path, body) as response:
            return json.load(response)

    def job(self, job_id):
        record = self.get_json("/history/" + job_id).get(job_id)
        if not record:
            queue = self.get_json("/queue")
            for key, status in (("queue_running", "running"), ("queue_pending", "queued")):
                if any(isinstance(entry, list) and len(entry) > 1 and entry[1] == job_id for entry in queue.get(key, [])):
                    return status, None
            # ComfyUI can move a job into history between the two requests.
            record = self.get_json("/history/" + job_id).get(job_id)
        if record:
            for output in record.get("outputs", {}).values():
                for kind in ("videos", "gifs", "images"):
                    for item in output.get(kind, []):
                        if item.get("type") == "output" and re.fullmatch(r"lia-owned_[A-Za-z0-9_.-]+\.mp4", item.get("filename", "")) and item.get("subfolder") == "video":
                            return "done", item
            return "failed", None
        return "missing", None


class Relay(BaseHTTPRequestHandler):
    server_version = "LIA-Video"
    def json_response(self, status, data):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def authorized(self):
        header = self.headers.get("Authorization", "").encode()
        expected = ("Bearer " + self.server.token).encode()
        if hmac.compare_digest(header, expected):
            return True
        self.json_response(401, {"error": "authentication"})
        return False

    def do_POST(self):
        if not self.authorized():
            return
        if self.path != JOBS:
            return self.json_response(404, {"error": "path"})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 8192:
                raise ValueError()
            spec = json.loads(self.rfile.read(size))
            prompt, duration = spec["prompt"], spec["duration_seconds"]
            if not isinstance(prompt, str) or not 8 <= len(prompt) <= 2048:
                raise ValueError()
            if type(duration) not in (int, float) or not 0.3 <= duration <= 8.5:
                raise ValueError()
            graph = workflow(prompt, duration, spec["aspect"], spec["quality"])
            if spec["aspect"] not in ("landscape", "portrait", "square"):
                raise ValueError()
        except (AttributeError, ValueError, TypeError, KeyError):
            return self.json_response(422, {"error": "invalid video parameters"})
        try:
            with self.server.submit_lock:
                queue = self.server.comfy.get_json("/queue")
                if len(queue.get("queue_pending", [])) >= 4:
                    return self.json_response(429, {"error": "queue full"})
                response = self.server.comfy.get_json("/prompt", {"prompt": graph})
            job_id = response["prompt_id"]
            if not re.fullmatch(JOB_ID, job_id):
                raise ValueError()
            self.json_response(202, {"id": job_id})
        except (OSError, ValueError, KeyError):
            self.json_response(502, {"error": "ComfyUI submission failed"})

    def do_GET(self):
        if not self.authorized():
            return
        match = JOB_PATH.fullmatch(self.path)
        if not match:
            return self.json_response(404, {"error": "path"})
        job_id, download = match.groups()
        try:
            status, file = self.server.comfy.job(job_id)
        except (OSError, ValueError, TypeError):
            return self.json_response(502, {"error": "ComfyUI unavailable"})
        if status == "missing":
            return self.json_response(404, {"error": status})
        if not download:
            return self.json_response(200, {"status": status})
        if status != "done":
            return self.json_response(409, {"error": "video unavailable"})
        query = urlencode({key: file[key] for key in ("type", "subfolder", "filename")})
        range_header = self.headers.get("Range", "")
        headers = {"Range": range_header} if re.fullmatch(r"bytes=\d*-\d*", range_header) else {}
        try:
            upstream = self.server.comfy.request("/view?" + query, headers=headers)
        except OSError:
            return self.json_response(502, {"error": "output unavailable"})
        with upstream:
            self.send_response(upstream.status)
            self.send_header("Content-Type", "video/mp4")
            self.send_header("Cache-Control", "no-store")
            for key in ("Content-Length", "Content-Range", "Accept-Ranges"):
                if key in upstream.headers:
                    self.send_header(key, upstream.headers[key])
            self.end_headers()
            try:
                shutil.copyfileobj(upstream, self.wfile, 65536)
            except (BrokenPipeError, ConnectionResetError):
                pass


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--comfy-port", type=int, default=8188)
    parser.add_argument("--port", type=int, default=8792)
    args = parser.parse_args()
    token = os.environ.get("LIA_VIDEO_MOTOR_TOKEN", "")
    if len(token) < 32:
        parser.error("Set LIA_VIDEO_MOTOR_TOKEN to a private random token of at least 32 characters.")
    with ThreadingHTTPServer(("127.0.0.1", args.port), Relay) as server:
        server.token = token
        server.comfy = Comfy(args.comfy_port)
        server.submit_lock = threading.Lock()
        server.serve_forever()


if __name__ == "__main__":
    main()
