// Loja de verdade: login, dados no Supabase e pedidos ao servidor.
// Com PROJETO vazio, o site é só a demonstração e nada daqui é usado.
export const PROJETO = { url: '', chave: '' }; // endereço do projeto e chave pública (publishable ou anon)

const CHAVE = 'recupera:sessao';
let sessao = null;
export const ligada = () => !!(PROJETO.url && PROJETO.chave);
export const logado = () => !!sessao;

function guardar(s) {
  sessao = s && { token: s.access_token, renovar: s.refresh_token, vence: Date.now() + s.expires_in * 1000, email: s.user?.email || sessao?.email || '' };
  try { if (sessao) localStorage.setItem(CHAVE, JSON.stringify(sessao)); else localStorage.removeItem(CHAVE); } catch { /* sem armazenamento, a sessão dura só esta página */ }
}
try { sessao = JSON.parse(localStorage.getItem(CHAVE)); } catch { sessao = null; }

async function pedir(caminho, { corpo, metodo = corpo ? 'POST' : 'GET', token } = {}) {
  let r;
  try {
    r = await fetch(PROJETO.url + caminho, { method: metodo, headers: { apikey: PROJETO.chave, 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: corpo && JSON.stringify(corpo) });
  } catch { throw new Error('Sem conexão com o servidor. Confira sua internet.'); }
  const dados = await r.json().catch(() => null);
  if (r.ok) return dados;
  const erro = new Error(dados?.erro || { invalid_credentials: 'E-mail ou senha errados.', weak_password: 'Use uma senha mais forte, com pelo menos 8 caracteres.', same_password: 'Use uma senha diferente da atual.', over_email_send_rate_limit: 'Muitos pedidos. Espere alguns minutos.' }[dados?.error_code] || 'O servidor não respondeu como esperado. Tente de novo.');
  erro.status = r.status;
  throw erro;
}

let renovando = null;
async function token() {
  if (!sessao) throw Object.assign(new Error('Entre na sua conta.'), { status: 401 });
  if (sessao.vence - Date.now() < 60e3) {
    renovando ||= pedir('/auth/v1/token?grant_type=refresh_token', { corpo: { refresh_token: sessao.renovar } }).then(guardar, (e) => { if (e.status) guardar(null); throw e; }).finally(() => { renovando = null; });
    await renovando;
  }
  return sessao.token;
}
const api = async (caminho, opcoes) => pedir(caminho, { ...opcoes, token: await token() });

export const entrar = async (email, senha) => guardar(await pedir('/auth/v1/token?grant_type=password', { corpo: { email, password: senha } }));
export const recuperarSenha = (email) => pedir(`/auth/v1/recover?redirect_to=${encodeURIComponent(location.origin + location.pathname)}`, { corpo: { email } });
export const trocarSenha = (senha) => api('/auth/v1/user', { metodo: 'PUT', corpo: { password: senha } });
export async function sair() { try { await api('/auth/v1/logout?scope=local', { metodo: 'POST' }); } catch { /* sai deste aparelho mesmo sem rede */ } guardar(null); }
/** Convite e troca de senha chegam com a sessão no endereço. Devolve o tipo do link, se for um. */
export function lerLinkDeAcesso(hash) {
  const q = new URLSearchParams(hash);
  if (q.get('error_code')) return 'vencido';
  if (!q.get('access_token') || !q.get('refresh_token')) return null;
  guardar({ access_token: q.get('access_token'), refresh_token: q.get('refresh_token'), expires_in: Number(q.get('expires_in')) || 3600 });
  return q.get('type') || 'acesso';
}

export const listarLojas = () => api('/rest/v1/lojas?select=id,nome&order=nome');
export const criarLoja = (nome, estado) => api('/rest/v1/rpc/criar_loja', { corpo: { p_nome: nome, p_estado: estado } });
export const abrirLoja = async (id) => (await api(`/rest/v1/lojas?select=id,versao,estado&id=eq.${id}`))[0];
export const versaoDaLoja = async (id) => (await api(`/rest/v1/lojas?select=versao&id=eq.${id}`))[0]?.versao;
/** Devolve a nova versão, ou null se alguém salvou antes. */
export const salvarLoja = (id, versao, estado) => api('/rest/v1/rpc/salvar_loja', { corpo: { p_loja: id, p_versao: versao, p_estado: estado } });
export const servidor = (rota, loja, dados) => api(`/functions/v1/recupera/${rota}`, { corpo: { ...dados, loja } });
