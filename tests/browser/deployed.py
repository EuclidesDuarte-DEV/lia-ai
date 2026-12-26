"""Match live test assets to the Worker revision using the production check."""
import json
import os
import subprocess
import time


def wait_for_production():
    sha = os.getenv("GITHUB_SHA")
    if not sha or os.getenv("GITHUB_EVENT_NAME") != "push":
        return
    for i in range(1, 37):
        url = f"https://lia-ai.educamaisdigital.workers.dev/api/health?verify={sha}-{i}"
        result = subprocess.run(["curl", "--silent", "--show-error", "--fail", "--max-time", "8", url],
                                capture_output=True, text=True)
        try:
            health = json.loads(result.stdout) if result.returncode == 0 else {}
        except ValueError:
            health = {}
        revision = health.get("production_commit")
        if revision == sha and health.get("database") and not health.get("preview"):
            return
        if i == 1 or i % 6 == 0:
            print("Waiting for Worker", sha[:8], "current", str(revision)[:8], "curl", result.returncode)
        time.sleep(5)
    raise RuntimeError("Worker has not deployed the requested revision")
