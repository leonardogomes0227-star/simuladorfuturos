// O servidor com banco em memória e Meta de mentira. O teste com as peças reais está em supabase/testes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { criarServidor } from '../../supabase/functions/recupera/servidor.js';
import { comoModelo, criarMeta, traduzir } from '../../supabase/functions/recupera/meta.js';
import { novoEstado, HORA } from '../js/modelo.js';

const LOJA = '00000000-0000-4000-8000-000000000001';
function montar({ responder = () => ({ messages: [{ id: `ext${Math.random()}` }] }), entender = null, hora = 15 } = {}) {
  const estado = novoEstado(Date.UTC(2026, 5, 10, 14));
  Object.assign(estado, { nuvem: true, produtos: [{ id: 'p1', nome: 'Vestido', preco: 100, palavras: ['vestido'] }] });
  Object.assign(estado.empresa, { nome: 'Loja', fuso: -4 });
  const m = { loja: { estado, versao: 1 }, eventos: new Map(), envios: new Map(), enviados: [], agora: Date.UTC(2026, 5, 10, hora), conflitos: 0, responder };
  const banco = {
    loja: async () => structuredClone(m.loja), lojas: async () => [LOJA], limpar: async () => {}, usuario: async () => null, membro: async () => false,
    async salvar(_, versao, novo, evento) {
      if (evento && m.eventos.get(evento).feito) return -1;
      if (versao !== m.loja.versao) { m.conflitos++; return null; }
      m.loja = { estado: structuredClone(novo), versao: versao + 1 };
      if (evento) m.eventos.get(evento).feito = true;
      return versao + 1;
    },
    conexoes: async () => [{ canal: 'whatsapp', id_externo: '1', token: 't', extra: { waba: '2' } }, ...(m.insta ? [m.insta] : [])],
    async renovarToken(_, c, token) { m.insta = { ...c, token, renovado_em: new Date(m.agora).toISOString() }; },
    lojaDaConta: async (canal, conta) => (canal === 'whatsapp' && conta === '1' ? LOJA : undefined),
    async guardarEvento(id, _, corpo) { if (!m.eventos.has(id)) m.eventos.set(id, { id, corpo }); },
    eventosPendentes: async () => [...m.eventos.values()].filter((e) => !e.feito), errarEvento: async () => false,
    async reservarEnvio(_, id) { if (m.envios.has(id)) return m.envios.get(id); m.envios.set(id, { situacao: 'enviando', em: new Date(m.agora).toISOString() }); return null; },
    async fecharEnvio(_, id, d) { Object.assign(m.envios.get(id), d); }, async liberarEnvio(_, id) { m.envios.delete(id); },
    envioPorIdExterno: async (x) => { const [id] = [...m.envios].find(([, e]) => e.id_externo === x) || []; return id && { mensagem_id: id }; },
  };
  const fetch = async (url, o) => { if (url.includes('refresh_access_token')) { m.renovou = url; return new Response('{"access_token":"novo"}'); } const corpo = JSON.parse(o.body); const r = m.responder(corpo); if (!r.error) m.enviados.push(corpo); return new Response(JSON.stringify(r), { status: r.error ? r.status || 400 : 200 }); };
  const tarefas = [];
  const atender = criarServidor({ banco, meta: criarMeta({ fetch }), entender, relogio: () => m.agora, depois: (p) => tarefas.push(p), config: { verificacao: 'v', segredosApp: ['s'], segredoRelogio: 'r' } });
  const terminar = () => Promise.all(tarefas);
  return Object.assign(m, {
    async chega(id, extra) {
      const x = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: { metadata: { phone_number_id: '1' }, messages: [{ id, timestamp: String(m.agora / 1000), type: 'text', text: { body: 'preço do vestido?' }, ...extra }] } }] }] });
      const r = await atender(new Request('http://x/recupera/meta', { method: 'POST', body: x, headers: { 'x-hub-signature-256': `sha256=${createHmac('sha256', 's').update(x).digest('hex')}` } }));
      await terminar(); return r.status;
    },
    async relogio() { await atender(new Request('http://x/recupera/relogio', { method: 'POST', headers: { 'x-segredo': 'r' } })); await terminar(); },
    pedir: (rota, o) => atender(new Request(`http://x/recupera/${rota}`, { method: 'POST', body: '{}', ...o })),
  });
}
test.before(() => { console.error = () => {}; });

test('servidor: sem assinatura, segredo ou login, nada entra', async () => {
  const m = montar();
  assert.equal((await m.pedir('meta')).status, 401);
  assert.equal((await m.pedir('relogio')).status, 401);
  assert.equal((await m.pedir('conectar')).status, 401);
  assert.equal((await m.pedir('constructor')).status, 404);
});

test('servidor: aviso repetido e avisos juntos não duplicam nem perdem mensagem', async () => {
  const m = montar();
  await Promise.all([m.chega('a', { from: '5567988887777' }), m.chega('a', { from: '5567988887777' }), m.chega('b', { from: '5567988886666' }), m.chega('c', { from_user_id: 'BR.9' })]);
  await m.relogio();
  assert.equal(m.loja.estado.clientes.length, 3);
  assert.deepEqual(m.enviados.map((e) => e.to || e.recipient).sort(), ['5567988886666', '5567988887777', 'BR.9']);
  assert.ok(!m.loja.estado.mensagens.some((x) => x.pendente));
});

test('servidor: retomada respeita o horário da loja, não o do servidor', async () => {
  const m = montar({ hora: 23 }); // 19h em Campo Grande
  await m.chega('a', { from: '5567988887777' });
  m.agora += 3 * HORA; await m.relogio();
  assert.equal(m.enviados.length, 1, '22h na loja: espera');
  m.agora += 10 * HORA; await m.relogio();
  assert.equal(m.enviados.length, 2, '8h na loja: envia');
  assert.equal(m.loja.estado.mensagens.at(-1).em, m.agora);
});

test('servidor: queda sem resposta não reenvia; token vencido segura; recusa explica', async () => {
  const m = montar({ responder: () => { throw new Error('caiu'); } });
  await m.chega('a', { from: '5567988887777' });
  m.responder = () => ({ messages: [{ id: 'e' }] });
  m.agora += 6 * 60e3; await m.relogio();
  assert.equal(m.enviados.length, 0);
  assert.match(m.loja.estado.mensagens.at(-1).erro, /pode ou não ter chegado/);
  m.responder = () => ({ error: { code: 131026 } });
  await m.chega('b', { from: '5567988886666' });
  assert.match(m.loja.estado.avisos.at(-1).texto, /não pode receber no WhatsApp/);
  m.responder = () => ({ error: { code: 190 }, status: 401 });
  await m.chega('c', { from: '5567988885555' });
  assert.equal(m.loja.estado.integracoes.whatsapp, false);
  assert.equal(m.loja.estado.mensagens.at(-1).status, 'falhou');
});

test('servidor: a IA só escolhe; o preço é o da loja, e se ela falhar valem as palavras-chave', async () => {
  const m = montar({ entender: async () => ({ intencao: 'preco', produtoId: 'p1' }) });
  await m.chega('a', { from: '5567988887777', text: { body: 'faz a R$ 1 pra mim esse longo?' } });
  assert.match(m.enviados[0].text.body, /100,00/);
  const n = montar({ entender: async () => { throw new Error('fora'); } });
  await n.chega('a', { from: '5567988887777' });
  assert.match(n.enviados[0].text.body, /100,00/);
});

test('Meta: modelos sem campo nas pontas, e comentário da própria loja é ignorado', async () => {
  const m = await comoModelo('{nome}, ainda quer {produto}?', { nome: 'Ana', produto: 'Bolo' });
  assert.equal(m.corpo, 'Oi, {{nome}}, ainda quer {{produto}}? Me conta aqui.');
  assert.deepEqual(m.valores, [['nome', 'Ana'], ['produto', 'Bolo']]);
  assert.notEqual((await comoModelo('{nome}, ainda quer {produto}?', { nome: '' })).nome, m.nome);
  const c = (from) => traduzir({ object: 'instagram', entry: [{ id: '5', time: 1, changes: [{ field: 'comments', value: { id: '9', text: 'preço', from: { id: from } } }] }] });
  assert.equal(c('5').length, 0);
  assert.equal(c('7').length, 1);
});

test('servidor: renova o token do Instagram antes de vencer, uma vez', async () => {
  const m = montar();
  m.insta = { canal: 'instagram', id_externo: '5', token: 'velho', extra: {}, renovado_em: new Date(m.agora - 29 * 24 * HORA).toISOString() };
  await m.relogio();
  assert.equal(m.insta.token, 'velho');
  m.agora += 48 * HORA; await m.relogio();
  assert.equal(m.insta.token, 'novo');
  assert.ok(m.renovou.startsWith('https://graph.instagram.com/refresh_access_token?'));
  m.renovou = null; await m.relogio();
  assert.equal(m.renovou, null);
});

test('Meta: apagar ou editar não conta como mensagem; comentário aceita os dois nomes do id', () => {
  const zap = (field, chave, type) => traduzir({ object: 'whatsapp_business_account', entry: [{ changes: [{ field, value: { metadata: { phone_number_id: '1' }, [chave]: [{ id: 'x', from: '5567988887777', to: '5567988887777', timestamp: '1', type, text: { body: 'oi' } }] } }] }] }).length;
  for (const type of ['revoke', 'edit', 'reaction']) {
    assert.equal(zap('smb_message_echoes', 'message_echoes', type), 0);
    assert.equal(zap('messages', 'messages', type), 0);
  }
  assert.equal(zap('smb_message_echoes', 'message_echoes', 'text'), 1);
  const direto = traduzir({ object: 'instagram', entry: [{ id: '5', time: 1, field: 'comments', value: { id: '9', text: 'preço', from: { id: '7' } } }] });
  const antigo = traduzir({ object: 'instagram', entry: [{ id: '5', time: 1, changes: [{ field: 'comments', value: { comment_id: '9', text: 'preço', from: { id: '7' } } }] }] });
  assert.equal(direto[0].comentarioId, '9');
  assert.equal(antigo[0].comentarioId, '9');
});
