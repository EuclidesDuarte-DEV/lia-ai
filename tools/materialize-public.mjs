// Materialize the reviewed public frontend before any Wrangler build.
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const archive='LIA_AI_V2_0_CLOUD_RC1_PUBLIC.zip';
if(existsSync(archive)){
  const hash=createHash('sha256').update(readFileSync(archive)).digest('hex');
  if(hash!=='d716c60bc488242561a37bf729f8e02fd24889085b270d5912a1bbe823411463') throw Error('Public RC1 archive integrity check failed');
  const extractor=`import zipfile, pathlib, stat, shutil
with zipfile.ZipFile('LIA_AI_V2_0_CLOUD_RC1_PUBLIC.zip') as z:
    assert sum(x.file_size for x in z.infolist()) < 10000000
    for x in z.infolist():
        p=pathlib.PurePosixPath(x.filename)
        assert not p.is_absolute() and len(p.parts)>=2 and p.parts[0]=='public' and '..' not in p.parts and '.git' not in p.parts and not stat.S_ISLNK(x.external_attr >> 16)
        if x.is_dir():
            continue
        dst=pathlib.Path(*p.parts)
        dst.parent.mkdir(parents=True, exist_ok=True)
        with z.open(x) as source, dst.open('wb') as out:
            shutil.copyfileobj(source,out)
`;
  execFileSync('python3',['-c',extractor],{stdio:'inherit'});
}
execFileSync('python3',['tests/test_gestures.py'],{stdio:'inherit'});
execFileSync('python3',['tools/package-gestos.py'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/verify-assets.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--test','tests/cloud.test.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--test','tests/creative-intelligence.test.mjs','tests/cinema.test.mjs','tests/natural-media.test.mjs','tests/cast.test.mjs','tests/video-context.test.mjs','tests/orchestrator.test.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/update-account-ui.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','public/portal-assets/lia-access.js'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/update-voice-ui.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/fix-mobile-voice.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/fast-voice-ui.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/public-tools-ui.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/office-ui.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/learning-ui.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/provider-ui.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/image-routing-ui.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/floating-ui.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/media-ui.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/interface-ui.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/avatar-ui.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/screen-ui.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/workflow-ui.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/studio-ui.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/modes-ui.mjs'],{stdio:'inherit'});
execFileSync('python3',['tools/code-vendor.py'],{stdio:'inherit'});
execFileSync(process.execPath,['tools/code-ui.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','public/static/js/lia-companion.mjs'],{stdio:'inherit'});
execFileSync('python3',['-c',`
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from shutil import copyfile
source = Path('mobile/ios/Safari/Resources')
with ZipFile('public/static/lia-companion-r23.zip','w',ZIP_DEFLATED) as package:
    for name in ['manifest.json','popup.html','popup.css','popup.js','lia-bridge.js','pin.js','float.html','float.js']:
        package.write(source / name, name)
copyfile('public/static/lia-companion-r23.zip','public/static/lia-companion-r22.zip')
`],{stdio:'inherit'});
execFileSync(process.execPath,['--check','public/static/js/lia-interface.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','public/static/js/lia-libras.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--test','tests/libras.test.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--test','tests/interface-ui.test.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','public/static/js/lia-video-clip.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','public/static/js/lia-video-project.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','public/static/js/lia-video-join.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','public/static/js/lia-video-motion.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','public/static/js/lia-floating.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','public/static/js/lia-image-intent.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','public/static/js/lia-learning-panel.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','public/static/js/lia-provider-choice.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','public/static/js/lia-paradee-wasm.js'],{stdio:'inherit'});
execFileSync(process.execPath,['--test','tests/chat-stream.test.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','public/static/js/lia-browser-voice.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','public/static/js/lia-kokoro-worker.js'],{stdio:'inherit'});
execFileSync(process.execPath,['--check','public/static/js/app.js'],{stdio:'inherit'});
execFileSync(process.execPath,['--test','tests/voice-ui.test.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--test','tests/avatar-states.test.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--test','tests/screen-share.test.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--test','tests/safari-companion.test.mjs'],{stdio:'inherit'});
execFileSync(process.execPath,['--test','tests/native-companion.test.mjs'],{stdio:'inherit'});
console.log('LIA RC1 source ready. Production and real model readiness are not asserted.');
