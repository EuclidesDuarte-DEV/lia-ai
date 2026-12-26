"""Prepare a private, pinned Python runtime. No installer, pip or elevated permissions."""
import hashlib
import json
import os
import shutil
import sys
import tempfile
import time
import urllib.request
import zipfile
from pathlib import Path, PurePosixPath

HERE = Path(__file__).resolve().parent
MODEL = {
    'url': 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    'sha256': 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1',
}


def download(spec, dest):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(spec['url'], timeout=60) as src, dest.open('wb') as out:
                if not src.url.startswith('https://'):
                    raise ValueError('Conexao insegura')
                shutil.copyfileobj(src, out)
            if hashlib.sha256(dest.read_bytes()).hexdigest() != spec['sha256']:
                raise ValueError('Falha ao conferir o download. Tente novamente.')
            return
        except OSError:
            if attempt == 2:
                raise
            time.sleep(2)


def unpack(wheel, packages):
    with zipfile.ZipFile(wheel) as archive:
        for entry in archive.infolist():
            if entry.is_dir():
                continue
            parts = PurePosixPath(entry.filename).parts
            if not parts or '..' in parts or parts[0] == '/' or any(c in entry.filename for c in '\\:'):
                raise ValueError('Caminho invalido no pacote')
            if parts[0].endswith('.data'):
                if parts[1] not in ('purelib', 'platlib'):
                    continue
                parts = parts[2:]
            path = packages.joinpath(*parts)
            path.parent.mkdir(parents=True, exist_ok=True)
            with archive.open(entry) as src, path.open('wb') as out:
                shutil.copyfileobj(src, out)


def prepare(home):
    ready = home / 'motor'
    if not ready.exists():
        with tempfile.TemporaryDirectory(dir=home) as folder:
            work = Path(folder)
            stage = work / 'motor'
            stage.mkdir()
            wheels = json.loads((HERE / 'wheels.json').read_text(encoding='utf-8'))
            for i, (name, spec) in enumerate(wheels.items(), 1):
                print(f'[{i}/{len(wheels)}] Preparando {name}...', flush=True)
                wheel = work / 'download.whl'
                download(spec, wheel)
                unpack(wheel, stage / 'packages')
                wheel.unlink()
            print('Preparando detector das maos...', flush=True)
            download(MODEL, stage / 'hand_landmarker.task')
            stage.rename(ready)
    return ready


def start():
    home = Path(sys.executable).resolve().parent.parent
    ready = prepare(home)
    os.environ['MPLCONFIGDIR'] = str(home / 'mpl')
    sys.path[:0] = [str(HERE), str(ready / 'packages')]
    import lia_gestos
    return lia_gestos.main(ready / 'hand_landmarker.task', sys.argv[1:])


if __name__ == '__main__':
    try:
        sys.exit(start())
    except (Exception, KeyboardInterrupt) as exc:
        print(f'\nA LIA parou. {exc}\nConsulte LEIA-ME.txt para ajuda.')
        sys.exit(1)
