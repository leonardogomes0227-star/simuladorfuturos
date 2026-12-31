// Rotas e filas. Tudo que fala com fora (banco, Meta, IA) vem por parâmetro, para poder testar.
import * as M from './motor.js';
import { assinaturaValida, traduzir, comoModelo } from './meta.js';

const MIN = 60e3;
const json = (dados, status = 200) => new Response(JSON.stringify(dados), { status, headers: { 'Content-Type': 'application/json', ...CORS } });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, content-type, apikey', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const MOTIVOS = { 131026: 'a pessoa não pode receber no WhatsApp', 131047: 'passou de 24h da última mensagem dela', 131049: 'a Meta limitou mensagens de divulgação para esta pessoa', 131050: 'a pessoa bloqueou mensagens de divulgação', 132001: 'o texto ainda não foi aprovado pela Meta', 132015: 'a Meta pausou este texto', 131042: 'falta a forma de pagamento na conta da Meta' };

/** @param {{banco: any, meta: any, entender?: any, config: any, relogio?: () => number, depois?: (p: Promise<any>) => any}} partes */
export function criarServidor({ banco, meta, entender = null, config, relogio = Date.now, depois = (p) => p }) {
  const registrarErro = (onde, e) => console.error(onde, e?.message || e);

  /** Lê, altera e salva. Se alguém salvou no meio, repete sobre o estado novo. */
  async function mudar(loja, fn, evento = null) {
    for (let i = 0; i < 8; i++) {
      const { estado, versao } = await banco.loja(loja);
      const r = fn(estado);
      if (r === false) return { estado };
      const v = await banco.salvar(loja, versao, estado, evento);
      if (v === -1) return { estado, repetido: true };
      if (v) return { estado, r };
      await new Promise((ok) => { setTimeout(ok, 20 + Math.random() * 100 * (i + 1)); });
    }
    throw new Error('Muita gente salvando ao mesmo tempo.');
  }

  // ---------- Entrada ----------
  async function preparar(loja, e, conexao) {
    const { estado } = await banco.loja(loja);
    const evento = { ...e };
    const conhecido = estado.clientes.find((c) => (e.ig && c.ig === e.ig) || (e.wa && c.wa === e.wa) || (e.telefone && c.telefone === M.normalizarTelefone(e.telefone)));
    if (e.canal === 'instagram' && !e.instagram && !conhecido?.instagram) {
      try { Object.assign(evento, await meta.perfil(conexao, e.ig)); } catch (erro) { registrarErro('perfil', erro); }
    }
    const automatico = !conhecido?.pausado && !conhecido?.saiu && estado.regras.atendimento.ativo;
    if (!entender || e.origem === 'comentario' || e.formato === 'audio' || !automatico || M.pediuParaSair(e.texto)) return evento;
    try {
      const foto = e.midia ? await meta.baixarFoto(conexao, e.midia) : null;
      const conversa = conhecido ? M.mensagensDe(estado, conhecido.id).slice(-6).map((m) => `${m.autor === 'cliente' ? 'Cliente' : 'Loja'}: ${m.texto}`).join('\n') : '';
      const ia = await entender(estado, conversa, e.texto, foto);
      if (foto) evento.produtoId = ia?.produtoId;
      evento.ia = ia;
    } catch (erro) { registrarErro('ia', erro); } // sem IA, valem as palavras-chave
    return evento;
  }

  async function processarEvento(loja, { id, corpo: e }) {
    const agora = relogio();
    if (e.tipo === 'mensagem') {
      const conexao = (await banco.conexoes(loja)).find((c) => c.canal === e.canal);
      if (!conexao) throw new Error('Canal sem conexão.');
      const { midia, tipo, conta, id: _, em, ...evento } = await preparar(loja, e, conexao);
      return mudar(loja, (s) => {
        const r = M.receber(s, evento, agora);
        // A janela de 24h conta de quando a pessoa escreveu, não de quando processamos.
        if (r.cliente && e.origem !== 'comentario') r.cliente.janela[e.canal] = Math.min(agora, em || agora);
        return r;
      }, id);
    }
    if (e.tipo === 'eco') {
      const nosso = await banco.envioPorIdExterno(e.id);
      return mudar(loja, (s) => {
        const c = M.acharPorContato(s, e);
        const igual = c && s.mensagens.some((m) => m.clienteId === c.id && m.autor !== 'cliente' && m.texto === e.texto && Math.abs(m.em - e.em) < 10 * MIN);
        if (!nosso && !igual) M.respostaDeFora(s, e, agora);
      }, id);
    }
    if (e.tipo === 'falhou') {
      const envio = await banco.envioPorIdExterno(e.idExterno);
      return mudar(loja, (s) => { if (envio) recusar(s, envio.mensagem_id, e.codigo, e.motivo, agora); }, id);
    }
    if (e.tipo === 'mudou') {
      return mudar(loja, (s) => {
        const antigo = M.normalizarTelefone(e.telefoneAntigo);
        const c = s.clientes.find((x) => (e.de && x.wa === e.de) || (antigo && x.telefone === antigo));
        if (c) Object.assign(c, { wa: e.wa || c.wa, telefone: M.normalizarTelefone(e.telefone) || c.telefone });
      }, id);
    }
    return mudar(loja, () => {}, id);
  }

  async function processarEventos(loja) {
    for (const ev of await banco.eventosPendentes(loja)) {
      try { await processarEvento(loja, ev); } catch (erro) {
        registrarErro('evento', erro);
        const ultima = await banco.errarEvento(ev.id, String(erro.message).slice(0, 300));
        if (ultima) await mudar(loja, (s) => M.avisar(s, 'erro', 'Uma mensagem recebida não pôde ser processada. Confira a conversa direto no WhatsApp ou no Instagram.', relogio()));
      }
    }
  }

  // ---------- Saída ----------
  function recusar(s, idMensagem, codigo, motivo, agora) {
    const m = s.mensagens.find((x) => x.id === idMensagem);
    if (!m || m.status === 'recusada') return;
    m.status = 'recusada';
    delete m.pendente;
    m.erro = MOTIVOS[codigo] || motivo || 'a Meta não aceitou';
    const c = M.acharCliente(s, m.clienteId);
    M.avisar(s, 'erro', `Mensagem para ${c ? M.rotulo(c) : 'um cliente'} não foi entregue: ${m.erro}.`, agora, m.clienteId);
  }

  async function despachar(loja) {
    const { estado } = await banco.loja(loja);
    const conexoes = Object.fromEntries((await banco.conexoes(loja)).map((c) => [c.canal, c]));
    const resultados = [];
    const parados = new Set(); // canal que falhou agora: o resto espera a próxima volta
    for (const m of estado.mensagens.filter((x) => x.pendente).slice(0, 40)) {
      if (parados.has(m.canal)) continue;
      const conexao = conexoes[m.canal];
      const cliente = M.acharCliente(estado, m.clienteId);
      if (!conexao) { parados.add(m.canal); resultados.push({ caiu: m.canal }); continue; }
      const anterior = await banco.reservarEnvio(loja, m.id);
      if (anterior) { // outra execução já pegou esta mensagem
        if (anterior.situacao === 'ok') resultados.push({ id: m.id, ok: true });
        else if (anterior.situacao === 'erro') resultados.push({ id: m.id, motivo: anterior.erro });
        else if (relogio() - Date.parse(anterior.em) > 5 * MIN) resultados.push({ id: m.id, motivo: 'a conexão caiu durante o envio e ela pode ou não ter chegado' });
        else parados.add(m.canal); // ainda saindo: mantém a ordem
        continue;
      }
      try {
        const modelo = m.modelo ? await comoModelo(m.base || m.texto, M.dadosTexto(estado, cliente)) : null;
        const idExterno = await meta.enviar(conexao, m, cliente, modelo);
        await banco.fecharEnvio(loja, m.id, { situacao: 'ok', id_externo: idExterno });
        resultados.push({ id: m.id, ok: true, texto: modelo && modelo.valores.reduce((t, [c, v]) => t.replaceAll(`{{${c}}}`, v), modelo.corpo) });
      } catch (erro) {
        registrarErro('envio', erro);
        if (erro.semAcesso) { await banco.liberarEnvio(loja, m.id); parados.add(m.canal); resultados.push({ caiu: m.canal }); } else if (erro.passageiro && relogio() - m.em < 24 * 60 * MIN) { await banco.liberarEnvio(loja, m.id); parados.add(m.canal); } else if (erro.status) {
          const motivo = MOTIVOS[erro.codigo] || erro.message;
          await banco.fecharEnvio(loja, m.id, { situacao: 'erro', erro: motivo });
          resultados.push({ id: m.id, motivo });
        } else parados.add(m.canal); // sem resposta: pode ter saído, então não repete
      }
    }
    for (const x of estado.conversoes.filter((v) => v.status === 'na fila').slice(0, 20)) {
      const clique = M.acharCliente(estado, x.clienteId)?.anuncio;
      if (!clique) { resultados.push({ conversao: x.id, status: 'sem clique identificado' }); continue; }
      if (!conexoes.whatsapp?.extra.dataset) continue;
      try { await meta.venda(conexoes.whatsapp, x, clique); resultados.push({ conversao: x.id, status: 'enviada' }); } catch (erro) {
        registrarErro('venda', erro);
        if (erro.status && !erro.passageiro && !erro.semAcesso) resultados.push({ conversao: x.id, status: 'recusada pela Meta' });
      }
    }
    if (!resultados.length) return;
    await mudar(loja, (s) => {
      const agora = relogio();
      for (const r of resultados) {
        if (r.caiu) {
          for (const m of s.mensagens) if (m.pendente && m.canal === r.caiu) { delete m.pendente; m.status = 'falhou'; }
          if (s.integracoes[r.caiu]) M.mudarIntegracao(s, r.caiu, false, agora);
        } else if (r.conversao) {
          const x = s.conversoes.find((v) => v.id === r.conversao);
          if (x) x.status = r.status;
        } else if (r.ok) {
          const m = s.mensagens.find((v) => v.id === r.id);
          if (m) { delete m.pendente; if (r.texto) m.texto = r.texto; }
        } else recusar(s, r.id, null, r.motivo, agora);
      }
    });
  }

  async function girar(loja) {
    await processarEventos(loja);
    await mudar(loja, (s) => {
      const foto = () => JSON.stringify({ ...s, agora: 0, processadoAte: 0 });
      const antes = foto();
      M.avancar(s, relogio());
      return antes !== foto(); // nada venceu: não salva, para não atrapalhar quem está no painel
    });
    await despachar(loja);
    for (const c of await banco.conexoes(loja)) {
      // Renova com um mês de folga. Falhou: tenta de novo na próxima volta, e o token atual segue valendo.
      if (c.canal !== 'instagram' || relogio() - Date.parse(c.renovado_em) < 30 * 24 * 60 * MIN) continue;
      if (new Date(relogio()).getUTCMinutes() !== 0) continue; // no máximo uma tentativa por hora
      try { await banco.renovarToken(loja, c, await meta.renovar(c)); } catch (e) { registrarErro('renovar', e); }
    }
  }
  const seguro = (loja, fn) => fn(loja).catch((e) => registrarErro(`loja ${loja}`, e));

  async function girarTodas() {
    const fila = await banco.lojas();
    await Promise.all(Array.from({ length: 5 }, async () => { while (fila.length) await seguro(fila.shift(), girar); }));
    await banco.limpar();
  }

  // ---------- Rotas ----------
  async function receberMeta(req) {
    const bruto = await req.text();
    if (!(await assinaturaValida(bruto, req.headers.get('x-hub-signature-256'), config.segredosApp))) return json({ erro: 'Assinatura inválida.' }, 401);
    let corpo;
    try { corpo = JSON.parse(bruto); } catch { return json({ erro: 'Corpo inválido.' }, 400); }
    const lojas = new Set();
    for (const e of traduzir(corpo)) {
      const loja = await banco.lojaDaConta(e.canal, e.conta);
      if (!loja) continue;
      await banco.guardarEvento(e.id, loja, e); // guarda antes de responder: a Meta não reenvia o que confirmamos
      lojas.add(loja);
    }
    depois(Promise.all([...lojas].map((l) => seguro(l, async (x) => { await processarEventos(x); await despachar(x); }))));
    return json({ ok: true });
  }

  const PAINEL = {
    async despachar(loja) { await despachar(loja); return {}; },
    async conexoes(loja) { return { conexoes: (await banco.conexoes(loja)).map((c) => ({ canal: c.canal, id: c.id_externo, waba: c.extra.waba || '', dataset: c.extra.dataset || '', nome: c.extra.nome || '' })) }; },
    async conectar(loja, d) {
      const texto = (v) => String(v || '').trim();
      const c = { canal: d.canal, id_externo: texto(d.id), token: texto(d.token), extra: d.canal === 'whatsapp' ? { waba: texto(d.waba), dataset: texto(d.dataset) } : {} };
      if (!['whatsapp', 'instagram'].includes(c.canal)) throw new Error('Canal inválido.');
      if (![c.id_externo, ...(c.canal === 'whatsapp' ? [c.extra.waba] : [])].every((v) => /^\d{5,25}$/.test(v)) || (c.extra.dataset && !/^\d{5,25}$/.test(c.extra.dataset))) throw new Error('Os identificadores da Meta têm só números. Confira se copiou o campo certo.');
      if (c.token.length < 20) throw new Error('Cole o token de acesso completo.');
      c.extra.nome = await meta.conferir(c); // só salva se o token abrir mesmo esta conta
      if (!(await banco.salvarConexao(loja, c))) throw new Error('Esta conta já está ligada a outra loja.');
      await mudar(loja, (s) => { if (s.integracoes[c.canal]) return false; M.mudarIntegracao(s, c.canal, true, relogio()); return true; });
      await despachar(loja);
      return { nome: c.extra.nome };
    },
    async desconectar(loja, d) {
      await banco.removerConexao(loja, d.canal);
      await mudar(loja, (s) => { if (!s.integracoes[d.canal]) return false; M.mudarIntegracao(s, d.canal, false, relogio()); return true; });
      return {};
    },
    async equipe(loja, d, usuario) { return { equipe: (await banco.equipe(loja)).map((p) => ({ ...p, voce: p.id === usuario })) }; },
    async convidar(loja, d) {
      const email = String(d.email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new Error('Confira o e-mail.');
      if ((await banco.equipe(loja)).length >= 15) throw new Error('Esta loja já tem 15 pessoas.');
      return { nova: await banco.convidar(loja, email, config.site) };
    },
    async tirar(loja, d) {
      if (!/^[0-9a-f-]{36}$/.test(d.pessoa)) throw new Error('Pessoa inválida.');
      if (!(await banco.tirar(loja, d.pessoa))) throw new Error('A loja precisa ter pelo menos uma pessoa.');
      return {};
    },
    /** Situação dos textos que precisam de aprovação; pede a aprovação dos que faltam. */
    async modelos(loja, d) {
      const conexao = (await banco.conexoes(loja)).find((c) => c.canal === 'whatsapp');
      if (!conexao) throw new Error('Conecte o WhatsApp primeiro.');
      const { estado: s } = await banco.loja(loja);
      const textos = d.texto ? [String(d.texto).slice(0, 900)] : [...s.regras.followup.passos, ...s.regras.reativacao.passos].map((p) => p.texto);
      const existentes = new Map((await meta.modelos(conexao)).map((m) => [m.name, m]));
      const lista = [];
      for (const texto of textos) {
        const situacoes = [];
        for (const nome of texto.includes('{nome}') ? ['Ana', ''] : ['Ana']) {
          const m = await comoModelo(texto, { nome });
          let situacao = existentes.get(m.nome)?.status;
          if (!situacao) { situacao = (await meta.pedirModelo(conexao, m)).status || 'PENDING'; existentes.set(m.nome, { status: situacao }); }
          situacoes.push(situacao);
        }
        const pior = situacoes.find((x) => x !== 'APPROVED') || 'APPROVED';
        lista.push({ texto, situacao: pior });
      }
      return { modelos: lista };
    },
  };

  return async function atender(req) {
    const url = new URL(req.url);
    const rota = url.pathname.split('/').filter(Boolean).at(-1);
    try {
      if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
      if (rota === 'meta' && req.method === 'GET') {
        const q = url.searchParams;
        const ok = config.verificacao && q.get('hub.mode') === 'subscribe' && q.get('hub.verify_token') === config.verificacao;
        return ok ? new Response(q.get('hub.challenge'), { headers: { 'Content-Type': 'text/plain' } }) : json({ erro: 'Código de verificação errado.' }, 403);
      }
      if (req.method !== 'POST') return json({ erro: 'Não encontrado.' }, 404);
      if (rota === 'meta') return await receberMeta(req);
      if (rota === 'relogio') {
        if (!config.segredoRelogio || req.headers.get('x-segredo') !== config.segredoRelogio) return json({ erro: 'Sem acesso.' }, 401);
        depois(girarTodas().catch((e) => registrarErro('relogio', e)));
        return json({ ok: true });
      }
      if (!Object.hasOwn(PAINEL, rota)) return json({ erro: 'Não encontrado.' }, 404);
      const usuario = await banco.usuario((req.headers.get('authorization') || '').replace(/^Bearer /i, ''));
      if (!usuario) return json({ erro: 'Entre de novo na sua conta.' }, 401);
      const d = await req.json().catch(() => ({}));
      if (!/^[0-9a-f-]{36}$/.test(d.loja) || !(await banco.membro(d.loja, usuario))) return json({ erro: 'Sem acesso a esta loja.' }, 403);
      return json(await PAINEL[rota](d.loja, d, usuario));
    } catch (e) {
      registrarErro(rota, e);
      return json({ erro: rota === 'meta' ? 'Falha ao receber.' : e.message }, rota === 'meta' ? 500 : 400);
    }
  };
}
