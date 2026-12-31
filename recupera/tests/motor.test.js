import test from 'node:test';
import assert from 'node:assert/strict';
import { novoEstado, HORA, DIA, preencher, contem } from '../js/modelo.js';
import * as M from '../js/motor.js';
import { metricas, porOrigem } from '../js/metricas.js';
import { criarExemplo } from '../js/exemplo.js';
import { validar } from '../js/repositorio.js';

const T0 = new Date(2026, 5, 10, 10, 0).getTime(); // quarta, 10h
function loja() {
  const s = novoEstado(T0);
  s.empresa = { nome: 'Teste', telefone: '11900000000', pix: 'chave' };
  s.produtos = [{ id: 'p1', nome: 'Vestido', preco: 100, palavras: ['vestido'] }, { id: 'p2', nome: 'Tênis', preco: 200, palavras: ['tenis'] }];
  s.faq = [{ palavras: ['horário'], resposta: 'Das 9h às 19h.' }];
  return s;
}
const zap = (s, texto, t, extra = {}) => M.receber(s, { origem: 'whatsapp', telefone: '11911112222', nome: 'Ana Lima', texto, ...extra }, t);
const auto = (s, motivo) => s.mensagens.filter((m) => m.motivo === motivo);

test('palavra inteira, sem acento; e texto sem nome continua natural', () => {
  assert.ok(contem('Qual o PRECO?', ['preço']));
  assert.ok(!contem('oitenta', ['oi']));
  assert.equal(preencher('Oi, {nome}! Tudo?', { nome: '' }), 'Oi! Tudo?');
  assert.equal(preencher('{nome}, vou encerrar', { nome: '' }), 'Vou encerrar');
});

test('comentário com palavra-chave vira resposta pública e Direct; sem palavra-chave não cria nada', () => {
  const s = loja();
  assert.ok(M.receber(s, { origem: 'comentario', instagram: 'x', texto: 'Lindo!' }, T0).ignorado);
  assert.equal(s.clientes.length, 0);
  M.receber(s, { origem: 'comentario', instagram: '@Ana', texto: 'preço?', detalhe: 'Reels vestido' }, T0);
  assert.deepEqual(s.mensagens.map((m) => [m.autor, m.publica]), [['cliente', true], ['automacao', true], ['automacao', false]]);
  assert.match(s.mensagens[2].texto, /Vestido[\s\S]*wa\.me\/5511900000000/);
});

test('quem só comentou não pode ser chamado de novo', () => {
  const s = loja();
  const { cliente } = M.receber(s, { origem: 'comentario', instagram: 'ana', texto: 'preço?' }, T0);
  M.avancar(s, T0 + 6 * DIA);
  assert.equal(auto(s, 'followup').length, 0);
  assert.equal(cliente.etapa, 'esfriou');
});

test('código da ponte junta Instagram e WhatsApp, inclusive com cadastro já existente', () => {
  const s = loja();
  zap(s, 'oi', T0);
  const { cliente } = M.receber(s, { origem: 'comentario', instagram: 'ana', texto: 'preço?' }, T0 + HORA);
  zap(s, `Oi! Vim do Instagram (cód. ${cliente.codigo})`, T0 + HORA + 1000);
  assert.equal(s.clientes.length, 1);
  assert.equal(s.clientes[0].instagram, 'ana');
  assert.equal(s.clientes[0].telefone, '5511911112222');
  assert.ok(s.mensagens.every((m) => m.clienteId === s.clientes[0].id));
});

test('código não captura cadastro que já tem outro telefone', () => {
  const s = loja();
  const { cliente } = zap(s, 'oi', T0);
  M.receber(s, { origem: 'whatsapp', telefone: '11933334444', texto: `cód. ${cliente.codigo}` }, T0 + 1000);
  assert.equal(s.clientes.length, 2);
});

test('follow-up sai em 2h, 23h e 3 dias, e depois esfria', () => {
  const s = loja();
  const { cliente } = zap(s, 'quanto é o vestido?', T0);
  assert.equal(cliente.etapa, 'orcamento');
  M.avancar(s, T0 + 5 * DIA);
  assert.deepEqual(auto(s, 'followup').map((m) => (m.em - T0) / HORA), [2, 23, 72]);
  assert.deepEqual(auto(s, 'followup').map((m) => m.modelo), [false, false, true]);
  assert.equal(cliente.etapa, 'esfriou');
});

test('avançar de uma vez ou aos poucos dá o mesmo resultado', () => {
  const [a, b] = [loja(), loja()];
  for (const s of [a, b]) zap(s, 'quanto é o vestido?', T0);
  M.avancar(a, T0 + 5 * DIA);
  for (let t = T0; t <= T0 + 5 * DIA; t += HORA / 2) M.avancar(b, t);
  assert.deepEqual(a.mensagens, b.mensagens);
});

test('nada automático sai fora do horário e passos acumulados viram um só', () => {
  const s = loja();
  s.regras.followup.passos = [{ horas: 1, texto: 'a' }, { horas: 2, texto: 'b' }];
  zap(s, 'quanto é o vestido?', T0 + 9.5 * HORA); // 19h30
  M.avancar(s, T0 + 2 * DIA);
  assert.deepEqual(auto(s, 'followup').map((m) => [m.texto, new Date(m.em).getHours()]), [['b', 8]]);
});

test('resposta do cliente zera a sequência e a venda conta como recuperada', () => {
  const s = loja();
  const { cliente } = zap(s, 'quanto é o vestido?', T0);
  M.avancar(s, T0 + 3 * HORA);
  zap(s, 'quero', T0 + 4 * HORA);
  assert.equal(cliente.etapa, 'pagamento');
  M.registrarVenda(s, cliente.id, 100, T0 + 5 * HORA);
  const m = metricas(s, T0 + 6 * HORA, 7);
  assert.deepEqual([m.voltaram, m.recuperado, m.faturamento], [1, 100, 100]);
  M.registrarVenda(s, cliente.id, 50, T0 + 7 * HORA); // segunda venda não conta de novo
  assert.equal(metricas(s, T0 + 8 * HORA, 7).recuperado, 100);
});

test('venda sem retomada não é creditada à automação', () => {
  const s = loja();
  const { cliente } = zap(s, 'quanto é o vestido?', T0);
  M.registrarVenda(s, cliente.id, 100, T0 + HORA);
  assert.equal(metricas(s, T0 + HORA, 7).recuperado, 0);
});

test('humano respondeu: automação silencia, e volta depois da pausa se o cliente sumir', () => {
  const s = loja();
  const { cliente } = zap(s, 'tem desconto?', T0);
  assert.ok(cliente.pausado && cliente.precisaHumano);
  M.avancar(s, T0 + HORA);
  M.responderManual(s, cliente.id, 'Faço por 90', T0 + HORA);
  M.avancar(s, T0 + 12 * HORA);
  assert.equal(auto(s, 'followup').length, 0);
  M.avancar(s, T0 + 2 * DIA);
  assert.ok(auto(s, 'followup').length >= 1);
});

test('cliente escreveu durante a pausa: automação não responde nem volta sozinha', () => {
  const s = loja();
  const { cliente } = zap(s, 'quanto é o vestido?', T0);
  M.responderManual(s, cliente.id, 'Oi, aqui é a Bia', T0 + 1000);
  const antes = s.mensagens.length;
  zap(s, 'e o horário?', T0 + HORA);
  M.avancar(s, T0 + 5 * DIA);
  assert.equal(s.mensagens.length, antes + 1);
  assert.ok(cliente.pausado && cliente.precisaHumano);
});

test('quem pede para parar não recebe mais nada, nem reativação', () => {
  const s = loja();
  const { cliente } = zap(s, 'quanto é o vestido?', T0);
  M.registrarVenda(s, cliente.id, 100, T0 + 1000);
  zap(s, 'Parar', T0 + 2000);
  const n = s.mensagens.length;
  M.avancar(s, T0 + 120 * DIA);
  assert.equal(s.mensagens.length, n);
});

test('reativação em 30, 60 e 90 dias; cliente muito antigo recebe uma mensagem só', () => {
  const s = loja();
  const { cliente } = zap(s, 'quanto é o vestido?', T0);
  M.registrarVenda(s, cliente.id, 100, T0);
  M.adicionarAntigo(s, { nome: 'Velho', telefone: '11955556666', compraEm: T0 - 100 * DIA, valor: 10 }, T0);
  M.avancar(s, T0 + 100 * DIA);
  assert.equal(auto(s, 'reativacao').filter((m) => m.clienteId === cliente.id).length, 3);
  assert.equal(auto(s, 'reativacao').filter((m) => m.clienteId !== cliente.id).length, 1);
});

test('canal fora do ar gera aviso e reenvia ao voltar', () => {
  const s = loja();
  zap(s, 'quanto é o vestido?', T0);
  M.mudarIntegracao(s, 'whatsapp', false, T0 + HORA);
  assert.ok(zap(s, 'oi', T0 + HORA).erro);
  M.avancar(s, T0 + 3 * HORA);
  assert.equal(auto(s, 'followup')[0].status, 'falhou');
  assert.ok(s.avisos.some((a) => a.nivel === 'erro' && !a.lido));
  M.mudarIntegracao(s, 'whatsapp', true, T0 + 4 * HORA);
  assert.equal(auto(s, 'followup')[0].status, 'enviada');
});

test('editar para um telefone já usado pede confirmação antes de unir', () => {
  const s = loja();
  zap(s, 'oi', T0);
  const { cliente } = M.receber(s, { origem: 'direct', instagram: 'ana', texto: 'oi' }, T0);
  const dados = { nome: 'Ana', instagram: 'ana', telefone: '(11) 91111-2222' };
  assert.ok(M.editarCliente(s, cliente.id, dados, T0).duplicado);
  assert.equal(s.clientes.length, 2);
  M.editarCliente(s, cliente.id, { ...dados, confirmarUniao: true }, T0);
  assert.equal(s.clientes.length, 1);
});

test('exemplo: números fecham, sobrevive a backup e gera resumo às segundas', () => {
  const s = criarExemplo('varejo', T0);
  const m = metricas(s, s.agora, 30);
  assert.ok(Math.abs(m.porFollowup + m.porReativacao + m.porCampanha - m.recuperado) < 0.01);
  assert.ok(m.porFollowup > 0 && m.porReativacao > 0);
  assert.ok(Math.abs(porOrigem(s, s.agora, 30).reduce((t, l) => t + l.valor, 0) - m.faturamento) < 0.01);
  assert.ok(s.resumos.length >= 6 && s.resumos.every((r) => new Date(r.em).getDay() === 1));
  assert.deepEqual(validar(JSON.parse(JSON.stringify(s))), s);
  assert.throws(() => validar({ foo: 1 }));
  assert.ok(s.clientes.some((c) => c.precisaHumano));
});

test('gráfico soma o mesmo que as vendas do período', async () => {
  const { serieVendas } = await import('../js/metricas.js');
  const s = criarExemplo('varejo', T0);
  for (const dias of [7, 30, 90]) {
    const serie = serieVendas(s, s.agora, dias);
    const esperado = s.vendas.filter((v) => v.em >= serie[0].de).reduce((t, v) => t + v.valor, 0);
    assert.ok(Math.abs(serie.reduce((t, x) => t + x.recuperado + x.outras, 0) - esperado) < 0.01);
  }
});

test('todo segmento tem exemplo coerente e proporção crível de vendas recuperadas', async () => {
  const { SEGMENTOS } = await import('../js/segmentos.js');
  for (const id of Object.keys(SEGMENTOS)) {
    const s = criarExemplo(id, T0);
    const m = metricas(s, s.agora, 30);
    const parte = m.vendasRecuperadas / m.vendas;
    assert.ok(m.vendas >= 12 && parte > 0.1 && parte < 0.4, `${id}: ${m.vendasRecuperadas} de ${m.vendas}`);
    assert.equal(s.clientes.filter((c) => c.precisaHumano).length, 1, id);
    assert.ok(!s.mensagens.some((x) => /\{\w+\}|undefined|NaN/.test(x.texto)), id);
  }
});

test('o dia da loja fecha a conta dos dois lados, em qualquer segmento e com loja própria', async () => {
  const { SEGMENTOS } = await import('../js/segmentos.js');
  const { criarDia } = await import('../js/demo.js');
  const propria = { empresa: { nome: 'Minha' }, produtos: [{ id: 'x', nome: 'Cinto', preco: 80, palavras: [] }] };
  for (const [id, dados] of [...Object.keys(SEGMENTOS).map((k) => [k, {}]), ['varejo', propria]]) {
    const d = criarDia(id, dados);
    const compraram = (lado) => d.quadros.at(-1).lados[lado].pessoas.filter((p) => ['comprou', 'voltou'].includes(p.estado)).length;
    assert.deepEqual([compraram('sem'), compraram('com')], [1, 3], id);
    assert.ok(d.total.com > d.total.sem && d.quadros.every((q) => q.fala), id);
    assert.ok(d.quadros.every((q, i) => !i || q.minuto > d.quadros[i - 1].minuto), id);
  }
});

test('seja o cliente: some, é chamado, compra e conta como recuperado; e respeita quem pede para parar', async () => {
  const { SEGMENTOS } = await import('../js/segmentos.js');
  const { criarConversa } = await import('../js/demo.js');
  for (const id of Object.keys(SEGMENTOS)) {
    const c = criarConversa(id, {}, 'Léo', T0);
    c.falar(c.sugestoes()[0][1]);
    assert.equal(c.sugestoes()[0][0], 'sumir', id);
    assert.ok(c.sumir().horas >= 1);
    assert.equal(c.ver().mensagens.at(-1).motivo, 'followup');
    c.falar('Quero sim');
    assert.equal(c.sugestoes()[0][0], 'pagar', id);
    c.pagar();
    assert.equal(c.ver().venda.recuperada, 'followup', id);
  }
  const c = criarConversa('varejo', {}, '', T0);
  c.falar('Quanto custa o vestido?');
  while (c.ver().proxima) c.sumir();
  assert.equal(c.ver().mensagens.filter((m) => m.motivo).length, 3);
  c.falar('parar');
  assert.ok(c.ver().ficha.saiu && !c.ver().proxima);
});

test('áudio é entendido pela transcrição e foto pelo produto reconhecido', () => {
  const s = loja();
  const { cliente } = zap(s, 'quanto é o vestido?', T0, { formato: 'audio' });
  assert.equal(cliente.etapa, 'orcamento');
  zap(s, '', T0 + 1000, { formato: 'imagem', produtoId: 'p2' });
  assert.equal(cliente.valorOrcamento, 200);
  zap(s, '', T0 + 2000, { formato: 'imagem' });
  assert.ok(cliente.precisaHumano);
});

test('campanha respeita quem saiu, não repete na semana e recebe o crédito da venda', async () => {
  const K = await import('../js/campanhas.js');
  const s = loja();
  const { cliente } = zap(s, 'quanto é o vestido?', T0);
  zap(s, 'quanto é o vestido?', T0, { telefone: '11922223333', nome: 'Bia' });
  M.avancar(s, T0 + 20 * DIA);
  zap(s, 'parar', T0 + 20 * DIA, { telefone: '11922223333' });
  const t = T0 + 21 * DIA;
  const { campanha } = K.disparar(s, 'esfriaram', 'Oi, {nome}!', t);
  assert.equal(campanha.enviadas, 1);
  assert.ok(K.disparar(s, 'esfriaram', 'De novo', t + DIA).erro);
  zap(s, 'quanto é o vestido?', t + HORA);
  M.registrarVenda(s, cliente.id, 100, t + 2 * HORA);
  assert.deepEqual(K.resultado(s, campanha), { voltaram: 1, vendas: 1, valor: 100 });
  assert.equal(metricas(s, t + DIA, 30).porCampanha, 100);
});

test('campanha não sai fora do horário', async () => {
  const K = await import('../js/campanhas.js');
  const s = loja();
  zap(s, 'quanto é o vestido?', T0);
  const noite = T0 + 20 * DIA + 12 * HORA;
  assert.match(K.disparar(s, 'esfriaram', 'Oi', noite).erro, /horário/);
});

test('cada entrada deixa um rastro com nós conhecidos do mapa', async () => {
  const { movimentoDoFluxo } = await import('../js/metricas.js');
  const s = criarExemplo('clinica', T0);
  const nos = Object.keys(movimentoDoFluxo(s, s.agora, 30));
  assert.ok(s.execucoes.length > 100 && s.execucoes.length <= 200);
  for (const e of s.execucoes) for (const p of e.passos) assert.ok(nos.includes(p.no), p.no);
});

test('link personalizado vai e volta com acento, e link estragado é recusado', async () => {
  const L = await import('../js/link.js');
  const d = L.lerLink(L.montarLink({ nome: 'Açaí da Praça', segmento: 'delivery', produto: 'Açaí 500 ml', preco: 22.5, cor: '#FFCC00' }));
  assert.deepEqual([d.nome, d.produto.nome, d.produto.preco, d.cor], ['Açaí da Praça', 'Açaí 500 ml', 22.5, '#ffcc00']);
  assert.equal(L.lerLink('%%%'), null);
  assert.equal(L.lerLink(L.montarLink({ nome: 'x', segmento: '__proto__' })), null);
  assert.equal(L.lerLink(L.montarLink({ nome: 'x', segmento: 'varejo', cor: 'red;}' })).cor, '');
  assert.notEqual(L.corLegivel('#ffcc00'), '#ffcc00');
  assert.equal(L.corLegivel('#0f766e'), '#0f766e');
  const s = criarExemplo('delivery', T0, d);
  assert.equal(s.empresa.nome, 'Açaí da Praça');
  assert.ok(s.mensagens.some((m) => m.texto.includes('Açaí 500 ml sai por')));
});

test('o site publicado foi gerado a partir dos arquivos atuais (npm run juntar)', async () => {
  const { readFileSync } = await import('node:fs');
  const { versao } = await import('../juntar.mjs');
  const ler = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const v = versao();
  for (const f of ['js/site.js', 'css/site.css']) {
    assert.ok(ler(f).startsWith(`/* ${v} */`), `${f} está desatualizado: rode npm run juntar`);
    assert.ok(ler('index.html').includes(`${f}?v=${v}`), f);
  }
});
