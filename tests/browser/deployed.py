"""Live tests started by a push need matching client assets from the Worker."""
import json
import os
import time
from urllib.request import urlopen


def wait_for_production():
    sha = os.getenv("GITHUB_SHA")
    if not sha or os.getenv("GITHUB_EVENT_NAME") != "push":
        return
    for i in range(36):
        try:
            url = f"https://lia-ai.educamaisdigital.workers.dev/api/health?browser={sha}-{i}"
            with urlopen(url, timeout=6) as response:
                if json.load(response).get("production_commit") == sha:
                    return
        except (OSError, ValueError):
            pass
        time.sleep(5)
    raise RuntimeError("Worker has not deployed the requested revision")
