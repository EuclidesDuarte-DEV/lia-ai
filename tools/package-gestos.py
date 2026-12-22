"""Build a reproducible, source-only download. No cached webcam data or binaries."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
src = root / 'desktop' / 'gestos'
dest = root / 'public' / 'static' / 'LIA-Gestos-Windows.zip'
dest.parent.mkdir(parents=True, exist_ok=True)
with ZipFile(dest, 'w') as archive:
    for name in ('LEIA-ME.txt', 'Iniciar-LIA-Gestos.cmd', 'bootstrap.py',
                 'Navegar-com-LIA.cmd', 'halo.py', 'wheels.json', 'gestures.py', 'lia_gestos.py'):
        data = (src / name).read_text(encoding='utf-8').replace('\n', '\r\n')
        info = ZipInfo(name, (2026, 12, 21, 0, 0, 0))
        info.create_system = 0
        info.external_attr = 0x20
        archive.writestr(info, data.encode('utf-8'), compress_type=ZIP_DEFLATED)
print(f'{dest.name} pronto ({dest.stat().st_size} bytes)')
