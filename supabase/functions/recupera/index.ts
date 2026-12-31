// Ponto de entrada no Supabase. A lógica está em servidor.js; aqui só entram as chaves.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { criarServidor } from './servidor.js';
import { criarBanco } from './banco.js';
import { criarMeta } from './meta.js';
import { criarIa } from './ia.js';

const env = (n: string) => Deno.env.get(n) || '';
// Projetos novos usam SUPABASE_SECRET_KEYS; os antigos, a chave service_role.
const chaves = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}');
const chave = chaves.default || Object.values(chaves)[0] || env('SUPABASE_SERVICE_ROLE_KEY');
const sb = createClient(env('SUPABASE_URL'), chave, { auth: { persistSession: false, autoRefreshToken: false } });
const chaveIa = env('ANTHROPIC_API_KEY');

const atender = criarServidor({
  banco: criarBanco(sb),
  meta: criarMeta({ fetch, versao: env('META_VERSAO') || undefined, hosts: { whatsapp: env('META_HOST_TESTE'), instagram: env('META_HOST_TESTE') } }),
  entender: chaveIa ? criarIa({ chave: chaveIa, modelo: env('MODELO_IA') || undefined, baseURL: env('IA_HOST_TESTE') || undefined }) : null,
  config: { verificacao: env('META_VERIFICACAO'), segredosApp: [env('META_APP_SECRET'), env('INSTAGRAM_APP_SECRET')], segredoRelogio: env('SEGREDO_RELOGIO'), site: env('SITE') },
  // Responde logo para a Meta e termina o trabalho em segundo plano.
  // deno-lint-ignore no-explicit-any
  depois: (p: Promise<unknown>) => (globalThis as any).EdgeRuntime?.waitUntil(p),
});
Deno.serve(atender);
