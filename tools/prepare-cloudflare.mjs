// Preparation only: does not publish or change remote resources.
import { existsSync, readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const video = 'public/static/videos/lia-lovable-referencia.mp4';
const expected = 'e18122af1b8d8901b4f7e84446ac032b1e22bffdde768f0935fde7e1f1ba0a5b';
if (!existsSync(video) && existsSync('.lia-media-parts')) {
  const parts = readdirSync('.lia-media-parts').filter(x => /^\d{2}\.part$/.test(x)).sort();
  if (parts.join(',') !== '00.part,01.part,02.part,03.part,04.part,05.part,06.part,07.part') throw Error('Conjunto de mídias incompleto.');
  const restored = Buffer.concat(parts.map(x => readFileSync('.lia-media-parts/' + x)));
  if (restored.length !== 3761976 || createHash('sha256').update(restored).digest('hex') !== expected) throw Error('Mídia original não confere.');
  mkdirSync('public/static/videos', { recursive: true });
  writeFileSync(video, restored, { flag: 'wx' });
}
execFileSync(process.execPath, ['tools/verify-assets.mjs'], { stdio: 'inherit' });
execFileSync(process.execPath, ['--test', 'tests/cloud.test.mjs'], { stdio: 'inherit' });
execFileSync(process.execPath, ['--check', 'public/static/js/app.js'], { stdio: 'inherit' });
if (!existsSync('wrangler.toml')) execFileSync(process.execPath, ['tools/configure.mjs'], { stdio: 'inherit' });
const cfg = readFileSync('wrangler.toml', 'utf8');
if (!/^name\s*=\s*"lia-ai"\s*$/m.test(cfg) || !/^database_name\s*=\s*"lia-ai"\s*$/m.test(cfg) || !/^database_id\s*=\s*"[0-9a-f-]{36}"\s*$/im.test(cfg)) throw Error('Configuração não corresponde ao Worker e D1 exclusivos.');
if (/educa-digital/i.test(cfg)) throw Error('Configuração menciona o projeto Educa+ Digital: publicação bloqueada.');
console.log('Pré-validação concluída. Nenhum deploy foi realizado.');
