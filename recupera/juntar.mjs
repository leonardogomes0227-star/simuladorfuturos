// Junta js/ e css/ em js/site.js e css/site.css, que são os arquivos que o site carrega,
// e o motor em supabase/functions/recupera/motor.js, que o servidor usa.
// Rode `npm run juntar` depois de mudar qualquer arquivo de js/ ou css/; o teste avisa se esquecer.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const pasta = fileURLToPath(new URL('.', import.meta.url));
const ESTILOS = ['css/app.css', 'css/capa.css', 'css/demo.css'];

/** Muda sempre que um arquivo de origem muda. */
export function versao() {
  const fontes = [...readdirSync(`${pasta}js`).filter((f) => f.endsWith('.js') && f !== 'site.js').sort().map((f) => `js/${f}`), ...ESTILOS];
  const h = createHash('sha256');
  for (const f of fontes) h.update(f).update(readFileSync(pasta + f));
  return h.digest('hex').slice(0, 10);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const v = versao();
  const esbuild = (args, input) => execFileSync('npx', ['--yes', 'esbuild@0.28.2', ...args], { cwd: pasta, input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] });
  const js = esbuild(['js/app.js', '--bundle', '--minify', '--format=esm', '--target=es2022', '--charset=utf8']);
  const css = esbuild(['--loader=css', '--minify', '--charset=utf8'], ESTILOS.map((f) => readFileSync(pasta + f, 'utf8')).join('\n'));
  writeFileSync(`${pasta}js/site.js`, `/* ${v} */\n${js}`);
  // O servidor usa o mesmo motor do painel.
  const motor = esbuild(['--bundle', '--format=esm', '--target=es2022', '--charset=utf8'], "export * from './js/motor.js'; export { normalizarTelefone } from './js/modelo.js'; export { pediuParaSair } from './js/atendente.js';");
  writeFileSync(`${pasta}../supabase/functions/recupera/motor.js`, `/* ${v} gerado por npm run juntar */\n${motor}`);
  writeFileSync(`${pasta}css/site.css`, `/* ${v} */\n${css}`);
  const pagina = readFileSync(`${pasta}index.html`, 'utf8').replace(/(site\.(?:js|css))\?v=\w*/g, `$1?v=${v}`);
  writeFileSync(`${pasta}index.html`, pagina);
  console.log(`Versão ${v}: ${Math.round(js.length / 1024)} KB de código e ${Math.round(css.length / 1024)} KB de estilo.`);
}
