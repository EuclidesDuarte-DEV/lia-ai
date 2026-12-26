"""Offline build for the on-demand local editors. --refresh is maintainer-only."""
import hashlib
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile

base = Path(__file__).resolve().parents[1]
vendor = base / "tools"
out = base / "public/static/lia-code-65"
archives = {"sqlite": ["sql-wasm.js", "sql-wasm.wasm", "sqlite-license.txt"],
            "syntax": ["parsers.mjs", "parsers-license.txt"]}
digests = {"sqlite": "22f18e4499094d8bdb931d80020cf6a236f2556f96dab057ba527ebb9729bc1e", "syntax": "5abef2aa2839a7227c02b77d3bf5625757aaff9ee41170fc90a7017344b92ae5"}


def pack(folder, name):
    dest = vendor / ("code-" + name + ".zip")
    with zipfile.ZipFile(dest, "w") as z:
        for asset in archives[name]:
            z.writestr(zipfile.ZipInfo(asset), (folder / asset).read_bytes(), zipfile.ZIP_DEFLATED, 9)
    print(name, hashlib.sha256(dest.read_bytes()).hexdigest())


def refresh(folder):
    libs = {"common":"1.5.7", "lr":"1.4.14", "highlight":"1.2.5", "javascript":"1.5.8",
            "python":"1.1.22", "java":"1.2.4", "cpp":"1.1.6", "rust":"1.0.3", "css":"1.3.9", "php":"1.0.6"}
    subprocess.run(["npm", "install", "--no-fund", "--no-audit", "--ignore-scripts", "--save-exact",
                    "sql.js@1.17.0", "esbuild@0.28.2", *[f"@lezer/{k}@{v}" for k,v in libs.items()]],
                   cwd=folder, check=True)
    modules = folder / "node_modules"
    sql = modules / "sql.js"
    for asset in archives["sqlite"][:2]:
        (folder / asset).write_bytes((sql / "dist" / asset).read_bytes())
    (folder / "sqlite-license.txt").write_text("sql.js 1.17.0\n" + (sql / "LICENSE").read_text()
                                                + "\n" + (sql / "AUTHORS").read_text())
    pack(folder, "sqlite")
    licenses = []
    source = []
    for mod, version in libs.items():
        licenses.append(f"@lezer/{mod} {version}\n" + (modules / "@lezer" / mod / "LICENSE").read_text())
        if mod not in {"lr","common","highlight"}:
            source.append("export {parser as " + mod + "} from '@lezer/" + mod + "';")
    (folder / "parsers-license.txt").write_text("\n\n".join(licenses))
    (folder / "entry.mjs").write_text("\n".join(source))
    subprocess.run([modules / ".bin/esbuild", "entry.mjs", "--bundle", "--format=esm", "--minify",
                    "--outfile=parsers.mjs"], cwd=folder, check=True)
    pack(folder, "syntax")


if sys.argv[1:] == ["--refresh"]:
    with tempfile.TemporaryDirectory() as temp:
        refresh(Path(temp))
else:
    out.mkdir(parents=True, exist_ok=True)
    for key, assets in archives.items():
        path = vendor / ("code-" + key + ".zip")
        if hashlib.sha256(path.read_bytes()).hexdigest() != digests[key]:
            raise SystemExit("Unexpected editor bundle " + key)
        with zipfile.ZipFile(path) as source:
            for name in assets:
                (out / name).write_bytes(source.read(name))
