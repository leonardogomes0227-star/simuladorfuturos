// Tela. Toda regra de negócio fica em motor.js; aqui só mostra e chama.
import { HORA, DIA, ETAPAS, ORIGENS, CANAIS, INTENCOES, novoEstado, dinheiro } from './modelo.js';
import * as M from './motor.js';
import { metricas, funil, porOrigem, porAnuncio, serieVendas, textoResumo } from './metricas.js';
import { carregar, salvar, validar } from './repositorio.js';
import { escolherCanal } from './canais.js';
import { SEGMENTOS } from './segmentos.js';
import { abrirDemo, fecharDemo } from './demo-tela.js';
import { esc, comLinks, hora, duracao, dataHora, contagem, icone, TRACOS } from './formato.js';
import { telaCampanhas, telaFluxos, telaEmpresas, foto, audio } from './telas.js';
import { telaCapa, ligarCapa } from './capa.js';
import { publicos, disparar, simularRespostas } from './campanhas.js';
import { montarLink, lerLink, corLegivel, corValida } from './link.js';
import { criarExemplo } from './exemplo.js';
import * as N from './nuvem.js';
import { telaEntrar, telaPrimeiraLoja, formConectar, painelConexoes, painelEquipe, listaModelos } from './nuvem-tela.js';

const $ = (s) => document.querySelector(s);

let estado = carregar() || criarExemplo();
// O relógio só anda com a página aberta: a demonstração reabre onde parou.
let salto = estado.agora - Date.now();
const agora = () => Date.now() + (aberta ? 0 : salto);
// Loja de verdade aberta: { id, versao }. Sem ela, tudo é demonstração neste navegador.
let aberta = null;
let lojas = [];
let conexoes = null;
let erroConexoes = '';
let equipe = null;
let linkDeAcesso = N.ligada() ? N.lerLinkDeAcesso(location.hash.slice(1)) : null;
if (linkDeAcesso) history.replaceState(null, '', '#entrar');
let selecionado = null;
let busca = '';
let periodo = 30;
let filtro = '';
let execucao = null;
let visita = null; // dados que vieram em um link personalizado

const TELAS = { hoje: ['Hoje', telaHoje], conversas: ['Conversas', telaConversas], clientes: ['Clientes', telaClientes], campanhas: ['Campanhas', () => telaCampanhas(estado, agora())], fluxos: ['Fluxos', () => telaFluxos(estado, agora(), execucao)], resultados: ['Resultados', telaResultados], empresas: ['Empresas', () => telaEmpresas(carteira())], automacoes: ['Regras', telaRegras], ajustes: ['Ajustes', telaAjustes] };
const PRINCIPAIS = ['hoje', 'conversas', 'campanhas', 'resultados']; // no celular; o resto fica em Mais
const rota = () => (Object.hasOwn(TELAS, location.hash.slice(1)) ? location.hash.slice(1) : 'hoje');

// ---------- Formatos ----------
const dataCurta = (t) => new Date(t).toLocaleDateString('pt-BR');
const avatar = (c) => `<span class="avatar" aria-hidden="true">${esc((c.nome || c.instagram || '#').split(/[ .]+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase())}</span>`;
const diaMes = (t) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
function nomeDia(t) {
  const d = (x) => new Date(x).setHours(0, 0, 0, 0);
  const n = Math.round((d(agora()) - d(t)) / DIA);
  return n === 0 ? 'Hoje' : n === 1 ? 'Ontem' : new Date(t).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
}
const telefone = (t) => (t ? t.replace(/^55(\d\d)(\d{4,5})(\d{4})$/, '($1) $2-$3') : '');
const contatoDe = (c) => [c.instagram && `@${c.instagram}`, telefone(c.telefone)].filter(Boolean).join(' · ');
const produtoDe = (c) => estado.produtos.find((p) => p.id === c.produtoId)?.nome || '';
const nomeAcao = (c, a) => {
  if (a.tipo === 'retomar') return 'Automação volta a atender';
  if (a.tipo === 'encerrar') return 'Marcar como esfriou';
  const passo = `${a.passo + 1}ª ${a.tipo === 'followup' ? 'retomada' : 'reativação'}`;
  return passo;
};

// ---------- Desenho ----------
function desenhar({ rolar = false } = {}) {
  const pendentes = estado.clientes.filter((c) => c.precisaHumano).length;
  const erros = estado.avisos.filter((a) => a.nivel === 'erro' && !a.lido).length;
  const contas = { conversas: pendentes, ajustes: erros };
  $('#nav').innerHTML = Object.entries(TELAS).filter(([id]) => !(aberta && id === 'empresas')).map(([id, [nome]]) => `<a href="#${id}" class="${PRINCIPAIS.includes(id) ? '' : 'extra'}" ${rota() === id ? 'aria-current="page"' : ''}>${icone(id)}<span>${nome}</span>${contas[id] ? `<span class="conta">${contas[id]}<span hidden> pendentes</span></span>` : ''}</a>`).join('') + `<button class="mais-nav ${PRINCIPAIS.includes(rota()) ? '' : 'ativo'}" data-acao="menu">${icone('mais')}<span>Mais</span>${erros ? `<span class="conta">${erros}</span>` : ''}</button>`;
  aplicarCor(estado.empresa.cor);
  desenharBarra();
  const fio = $('.mensagens');
  const pos = fio && fio.scrollTop;
  $('#tela').innerHTML = TELAS[rota()][1]();
  document.title = `${TELAS[rota()][0]} | Recupera`;
  const novoFio = $('.mensagens');
  if (novoFio) novoFio.scrollTop = rolar || pos == null ? novoFio.scrollHeight : pos;
}
function desenharBarra() {
  if (aberta) {
    $('#barra').innerHTML = `<span class="relogio"><b>${esc(estado.empresa.nome)}</b><span class="suave">${Object.values(estado.integracoes).every((x) => !x) ? 'Nenhum canal conectado' : 'Funcionando'}</span></span>
    ${lojas.length > 1 ? `<label class="segmento"><span class="oculto">Loja</span><select id="loja">${lojas.map((l) => `<option value="${l.id}" ${l.id === aberta.id ? 'selected' : ''}>${esc(l.nome)}</option>`).join('')}</select></label>` : ''}
    <button class="bt" data-acao="nova-loja">Nova loja</button><button class="bt" data-acao="sair">Sair</button>`;
    return;
  }
  $('#barra').innerHTML = `<span class="relogio"><b>${esc(estado.empresa.nome)}</b><span class="num suave">${estado.exemplo ? 'Dados fictícios' : 'Ambiente de teste'}, ${dataHora(agora())}</span></span>
    <label class="segmento"><span class="oculto">Tipo de negócio do exemplo</span><select id="segmento">${estado.exemplo ? '' : '<option value="" selected>Meus dados</option>'}${Object.entries(SEGMENTOS).map(([k, s]) => `<option value="${k}" ${estado.exemplo && k === estado.segmento ? 'selected' : ''}>${s.rotulo}</option>`).join('')}</select></label>
    <span class="grupo" role="group" aria-label="Avançar o relógio de teste"><span class="suave avancar">Avançar</span>
    <button class="bt" data-acao="avancar" data-h="2">+2h</button><button class="bt" data-acao="avancar" data-h="24">+1 dia</button><button class="bt" data-acao="avancar" data-h="720">+30 dias</button></span>
    <button class="bt" data-acao="simular">Simular cliente</button><a class="bt forte" href="#demonstracao">Ver funcionando</a>`;
}

// ---------- Teste guiado: a mesma automação, uma etapa por clique ----------
const ROTEIRO = [
  ['Receber um cliente', 'Alguém pergunta o preço no WhatsApp. O sistema responde na hora.'],
  ['Deixar ele sumir', 'O relógio pula até a hora do lembrete, que sai sozinho.'],
  ['Fazer ele voltar', 'O cliente responde ao lembrete e pede para comprar.'],
  ['Fechar a venda', 'Você registra a venda, e ela conta como recuperada.'],
];
function guia() {
  if (aberta || !estado.produtos.length) return '';
  const { passo = 0, clienteId } = estado.teste || {};
  const c = clienteId && M.acharCliente(estado, clienteId);
  if (passo && !c) return guiaCorpo(0);
  return guiaCorpo(passo);
}
function guiaCorpo(passo) {
  const fim = passo >= ROTEIRO.length;
  const [nome, texto] = fim ? ['Venda recuperada', 'O valor já entrou em Hoje e em Resultados.'] : ROTEIRO[passo];
  return `<section class="guia" aria-label="Teste você mesmo"><ol>${ROTEIRO.map(([n], i) => `<li class="${i < passo ? 'feito' : ''}" ${i === passo ? 'aria-current="step"' : ''}>${n}</li>`).join('')}</ol>
    <div class="guia-agora"><p><b>${fim ? nome : `Teste você mesmo: ${nome.toLowerCase()}`}</b><br>${texto}</p><span class="linha-botoes">${fim ? '<a class="bt forte" href="#resultados">Ver resultados</a><button class="bt" data-acao="testar" data-passo="0">Testar de novo</button>' : `<button class="bt forte" data-acao="testar" data-passo="${passo}">${nome}</button>`}</span></div></section>`;
}
function testar(passo) {
  const p = estado.produtos[0];
  const contato = { nome: 'Bia Teste', telefone: '11900009999', origem: 'whatsapp', detalhe: '' };
  if (passo === 0) {
    const velho = estado.teste && M.acharCliente(estado, estado.teste.clienteId);
    if (velho) M.excluirCliente(estado, velho.id);
    const r = M.receber(estado, { ...contato, texto: `${p.nome}: quanto custa?` }, agora());
    if (r.erro || r.ignorado) return r.erro || r.ignorado;
    estado.teste = { clienteId: r.cliente.id };
  }
  const c = M.acharCliente(estado, estado.teste.clienteId);
  if (passo === 1) {
    if (c.pausado) M.retomar(estado, c.id, agora());
    const a = M.proximaAcao(estado, c);
    if (a?.tipo !== 'followup') return 'Os lembretes estão desligados. Ligue em Regras.';
    salto += Math.max(0, a.quando - agora());
    M.avancar(estado, agora());
  }
  if (passo === 2) {
    const r = M.receber(estado, { ...contato, texto: SEGMENTOS[estado.segmento || 'varejo'].fechar }, agora());
    if (r.erro || r.ignorado) return r.erro || r.ignorado;
  }
  if (passo === 3) {
    const r = M.registrarVenda(estado, c.id, c.valorOrcamento || p.preco, agora());
    if (r.erro) return r.erro;
  }
  estado.teste.passo = passo + 1;
  selecionado = c.id;
  return '';
}

function telaHoje() {
  const t = agora();
  const m = metricas(estado, t, 30);
  const passos = estado.regras.followup.passos.map((p) => p.horas);
  const marcas = [2, 24, 72];
  const faixas = [['Até 2 horas', 'Conversa ainda quente'], ['2 a 24 horas', 'Começando a esquecer'], ['1 a 3 dias', 'Quase perdido'], ['Mais de 3 dias', 'No vácuo']].map(([titulo, sub], i) => ({ titulo, sub, i, clientes: [] }));
  const calados = estado.clientes.filter((c) => c.silencioDesde && !c.saiu).sort((a, b) => b.silencioDesde - a.silencioDesde);
  for (const c of calados) {
    const h = (t - c.silencioDesde) / HORA;
    const i = marcas.findIndex((x) => h < x);
    faixas[i < 0 ? 3 : i].clientes.push(c);
  }
  const emJogo = calados.reduce((s, c) => s + (c.valorOrcamento || 0), 0);
  const esperando = estado.clientes.filter((c) => c.precisaHumano).sort((a, b) => a.ultimaInteracaoEm - b.ultimaInteracaoEm);
  const proximos = estado.clientes.map((c) => ({ c, a: M.proximaAcao(estado, c) })).filter((x) => x.a && ['followup', 'reativacao'].includes(x.a.tipo) && escolherCanal(x.c, x.a.quando)).sort((x, y) => x.a.quando - y.a.quando).slice(0, 6);
  return `${guia()}
  <section class="abertura">
    <div class="manchete"><div><p class="valor num">${dinheiro(m.recuperado)}</p><h1>voltaram do vácuo nos últimos 30 dias</h1></div>
    <dl class="fatos num">
      <div><dt>vendas recuperadas</dt><dd>${m.vendasRecuperadas} de ${m.vendas}</dd></div>
      <div><dt>contatos novos</dt><dd>${m.novos}</dd></div>
      <div><dt>receberam resposta</dt><dd>${m.taxaResposta === null ? 'Sem dados' : `${Math.round(m.taxaResposta * 100)}%`}</dd></div>
    </dl></div>
    ${grafico(30)}
  </section>
  <section class="form">
    <div class="cabeca"><div><h2>Quem parou de responder</h2><p class="suave">${calados.length ? `${contagem(calados.length, 'pessoa', 'pessoas')} em silêncio, com ${dinheiro(emJogo)} em orçamentos.` : 'Ninguém em silêncio agora.'}</p></div></div>
    <div class="regua">${faixas.map((f) => `<div class="faixa f${f.i}"><header><h3>${f.titulo}</h3><p>${f.sub}</p></header>${f.clientes.slice(0, 4).map((c) => fichaSilencio(c, t, passos.length)).join('') || '<p class="pequeno">Ninguém aqui</p>'}${f.clientes.length > 4 ? `<button class="mais" data-acao="ver-silencio">Ver mais ${f.clientes.length - 4}</button>` : ''}</div>`).join('')}</div>
  </section>
  <div class="colunas">
    <div class="form pilha"><section class="painel"><h2>Esperando uma pessoa</h2>${esperando.length ? `<ul class="lista">${esperando.map((c) => `<li>${avatar(c)}<div><b>${esc(M.rotulo(c))}</b><br><span class="suave">${esc(c.precisaHumano)}, há ${duracao(t - c.ultimaInteracaoEm)}</span></div><button class="bt" data-acao="abrir" data-id="${esc(c.id)}">Responder</button></li>`).join('')}</ul>` : '<p class="vazio">Nenhum cliente esperando a equipe.</p>'}</section>
    <section class="painel"><h2>Onde cada cliente está</h2>${desenharFunil()}</section></div>
    <section class="painel"><h2>Próximos envios automáticos</h2>${proximos.length ? `<ul class="lista">${proximos.map(({ c, a }) => `<li>${avatar(c)}<div><button class="link" data-acao="abrir" data-id="${esc(c.id)}">${esc(M.rotulo(c))}</button><br><span class="suave">${nomeAcao(c, a)}</span></div><span class="num suave">${dataHora(a.quando)}</span></li>`).join('')}</ul>` : '<p class="vazio">Nenhum envio programado.</p>'}</section>
  </div>`;
}
function fichaSilencio(c, t, total) {
  const status = c.semPermissao || !escolherCanal(c, t) ? 'Só se responder no Direct' : c.pausado ? 'Automação pausada' : c.passoFollowup ? `${c.passoFollowup} de ${total} retomadas` : 'Aguardando 1ª retomada';
  return `<button class="ficha" data-acao="abrir" data-id="${esc(c.id)}"><b><span>${esc(M.rotulo(c))}</span><span class="num">${duracao(t - c.silencioDesde)}</span></b><small>${esc(produtoDe(c) || 'Sem produto definido')}${c.valorOrcamento ? `, ${dinheiro(c.valorOrcamento)}` : ''}</small><small>${status}</small></button>`;
}
function grafico(dias) {
  const serie = serieVendas(estado, agora(), dias);
  const maior = Math.max(...serie.map((x) => x.recuperado + x.outras));
  const passo = 10 ** Math.floor(Math.log10(maior || 1));
  const teto = [1, 2, 2.5, 5, 10].map((k) => k * passo).find((v) => v >= maior) || 1;
  const nome = (x) => (x.ate - x.de > DIA * 1.5 ? `${diaMes(x.de)} a ${diaMes(x.ate)}` : diaMes(x.de));
  const alt = (v) => `${(v / teto) * 100}%`;
  return `<figure class="grafico"><figcaption><b>${dias > 30 ? 'Vendas por semana' : 'Vendas por dia'}</b><span class="legenda"><span><i class="q rec"></i>Recuperadas</span><span><i class="q"></i>Outras</span></span></figcaption>
    ${maior ? `<div class="area"><span class="teto num">${dinheiro(teto).replace(/,00$/, '')}</span><div class="barras">${serie.map((x, i) => {
      const dica = `${nome(x)}\nRecuperadas: ${dinheiro(x.recuperado)}\nOutras: ${dinheiro(x.outras)}`;
      return `<div class="col ${i < serie.length / 4 ? 'esq' : i > serie.length * 0.75 ? 'dir' : ''}" tabindex="0" role="img" aria-label="${dica.replace(/\n/g, ', ')}" data-dica="${dica}">${x.outras ? `<i style="height:${alt(x.outras)}"></i>` : ''}${x.recuperado ? `<i class="rec" style="height:${alt(x.recuperado)}"></i>` : ''}</div>`;
    }).join('')}</div></div><div class="eixo num"><span>${diaMes(serie[0].de)}</span><span>${diaMes(serie[Math.floor(serie.length / 2)].de)}</span><span>${diaMes(serie.at(-1).ate)}</span></div>` : '<p class="vazio">As vendas aparecem aqui assim que a primeira for registrada.</p>'}</figure>`;
}
function desenharFunil() {
  const f = funil(estado);
  const max = Math.max(1, ...f.map((x) => x.quantos));
  return `<div class="funil">${f.map((x) => `<div title="${x.nome}: ${contagem(x.quantos, 'cliente', 'clientes')}"><span>${x.nome}</span><i style="width:${(x.quantos / max) * 100}%"></i><b class="num">${x.quantos}</b></div>`).join('')}</div>`;
}

function telaConversas() {
  const lista = estado.clientes.filter((c) => estado.mensagens.some((m) => m.clienteId === c.id)).sort((a, b) => !!b.precisaHumano - !!a.precisaHumano || b.ultimaInteracaoEm - a.ultimaInteracaoEm);
  if (!lista.length) return `<h1>Conversas</h1><section class="painel"><p>Nenhuma conversa ainda. Simule um cliente para ver o atendimento funcionando.</p><div><button class="bt forte" data-acao="simular">Simular cliente</button></div></section>`;
  const aberto = M.acharCliente(estado, selecionado);
  const c = aberto || lista[0];
  return `<h1>Conversas</h1>${estado.teste?.clienteId === c.id ? guia() : ''}<div class="chat ${aberto ? 'aberto' : ''}">
    <aside aria-label="Lista de conversas">${lista.map((x) => {
      const u = M.mensagensDe(estado, x.id).at(-1);
      return `<button class="contato" data-acao="abrir" data-id="${esc(x.id)}" ${x === c ? 'aria-current="true"' : ''}>${avatar(x)}<span class="resumo"><b><span>${esc(M.rotulo(x))}</span><time>${duracao(Math.max(0, agora() - u.em))}</time></b><span class="previa">${u.formato !== 'texto' && u.autor === 'cliente' ? (u.formato === 'audio' ? 'Áudio: ' : 'Foto') : ''}${u.autor === 'cliente' ? '' : u.autor === 'humano' ? 'Equipe: ' : 'Auto: '}${esc(u.texto)}</span>${x.precisaHumano ? '<span><span class="selo alerta">Esperando você</span></span>' : ''}</span></button>`;
    }).join('')}</aside>
    ${telaFio(c)}${telaDados(c)}</div>`;
}
function telaFio(c) {
  const situacao = c.saiu ? 'Pediu para não receber mensagens. Automação desligada.' : c.precisaHumano ? c.precisaHumano : c.pausado ? `Automação pausada${c.pausadoAte ? ` até ${dataHora(c.pausadoAte)}` : ''}.` : 'Automação atendendo.';
  let dia = '';
  const msgs = M.mensagensDe(estado, c.id).map((m) => {
    const separador = nomeDia(m.em) === dia ? '' : `<p class="dia"><span>${(dia = nomeDia(m.em))}</span></p>`;
    const corpo = m.formato === 'audio' ? audio(m.texto) : m.formato === 'imagem' ? `${foto(estado.produtos.find((p) => p.id === m.foto)?.nome)}${m.texto ? `<p>${esc(m.texto)}</p>` : ''}` : `<p>${comLinks(esc(m.texto))}</p>`;
    const autor = m.autor === 'cliente' ? '' : m.autor === 'humano' ? 'Equipe · ' : m.motivo ? `${{ followup: 'Retomada automática', reativacao: 'Reativação automática', campanha: 'Campanha' }[m.motivo]} · ` : 'Automação · ';
    const notas = [m.intencao && INTENCOES[m.intencao] && `<span class="entendeu">Entendeu: ${INTENCOES[m.intencao].toLowerCase()}</span>`, m.contexto && `<span class="suave">Em ${esc(m.contexto)}</span>`, m.modelo && !aberta && '<span class="aviso">Exige modelo aprovado pela Meta</span>', m.pendente && '<span class="suave">Enviando…</span>', m.status === 'recusada' && `<span class="aviso">Não entregue: ${esc(m.erro)}</span>`, m.status === 'falhou' && '<span class="aviso">Não enviada, canal fora do ar</span>', m.status === 'cancelada' && '<span class="aviso">Cancelada</span>'].filter(Boolean).join('<br>');
    return `${separador}<article class="msg ${m.autor} ${['falhou', 'recusada'].includes(m.status) ? 'falhou' : ''}">${corpo}<footer>${TRACOS[m.canal] ? icone(m.canal) : ''}${autor}${CANAIS[m.canal] || ''}${m.publica ? ' (comentário)' : ''} · ${hora(m.em)}${notas ? `<br>${notas}` : ''}</footer></article>`;
  }).join('');
  return `<section class="fio" aria-label="Conversa com ${esc(M.rotulo(c))}">
    <div class="estado ${c.precisaHumano ? 'alerta' : ''}"><div><button class="link voltar" data-acao="voltar">Voltar</button><b>${esc(M.rotulo(c))}</b><br><span class="pequeno">${esc(situacao)}</span></div>
    <button class="bt" data-acao="${c.pausado || c.saiu ? 'retomar' : 'pausar'}" data-id="${esc(c.id)}">${c.pausado || c.saiu ? 'Religar automação' : 'Pausar automação'}</button></div>
    <div class="mensagens" tabindex="0">${msgs}</div>
    <form class="escrever" data-form="responder" data-id="${esc(c.id)}"><textarea name="texto" aria-label="Sua resposta" rows="1" placeholder="Responder como equipe" required></textarea><button class="bt forte">Enviar</button></form></section>`;
}
function telaDados(c) {
  const vendas = estado.vendas.filter((v) => v.clienteId === c.id);
  return `<aside class="dados" aria-label="Dados do cliente">
    <div><h3>Cadastro</h3><p>${esc(contatoDe(c))}</p><p class="suave">${ORIGENS[c.origem.tipo] || ''}${c.origem.detalhe ? `: ${esc(c.origem.detalhe)}` : ''}</p><p><span class="selo ${c.etapa === 'comprou' ? 'verde' : ''}">${ETAPAS[c.etapa] || ''}</span></p></div>
    <div><h3>Compras</h3><p>${vendas.length ? `${contagem(vendas.length, 'compra', 'compras')}, ${dinheiro(vendas.reduce((s, v) => s + v.valor, 0))}` : 'Nenhuma ainda'}</p>${produtoDe(c) ? `<p class="suave">Interesse: ${esc(produtoDe(c))}</p>` : ''}</div>
    <div class="form"><button class="bt" data-acao="cobrar" data-id="${esc(c.id)}">Enviar Pix</button><button class="bt forte" data-acao="vender" data-id="${esc(c.id)}">Registrar venda</button>${aberta ? '' : `<button class="bt" data-acao="falar" data-id="${esc(c.id)}">Escrever como cliente</button>`}<button class="link" data-acao="editar" data-id="${esc(c.id)}">Editar cadastro</button></div></aside>`;
}

function telaClientes() {
  return `<div class="cabeca"><div><h1>Clientes</h1><p class="suave">Um cadastro por pessoa, venha ela do Instagram ou do WhatsApp.</p></div><button class="bt" data-acao="antigo">Adicionar cliente antigo</button></div>
  <section class="painel"><div class="busca"><label>Buscar<input type="search" id="busca" value="${esc(busca)}" placeholder="Nome, @ ou telefone"></label><label>Mostrar<select id="filtro">${Object.entries({ '': 'Todos', silencio: 'Em silêncio', ...ETAPAS }).map(([k, n]) => `<option value="${k}" ${k === filtro ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div><div class="rolagem" id="tabela">${tabelaClientes()}</div></section>`;
}
function tabelaClientes() {
  const q = busca.trim().toLowerCase().replace(/^@/, '');
  const digitos = q.replace(/\D/g, '');
  const lista = estado.clientes.filter((c) => !filtro || (filtro === 'silencio' ? c.silencioDesde && !c.saiu : c.etapa === filtro)).filter((c) => !q || c.nome.toLowerCase().includes(q) || c.instagram.includes(q) || (digitos && c.telefone.includes(digitos))).sort((a, b) => b.ultimaInteracaoEm - a.ultimaInteracaoEm);
  if (!lista.length) return `<p class="vazio">${q || filtro ? 'Nenhum cliente encontrado com esse filtro.' : 'Nenhum cliente cadastrado ainda.'}</p>`;
  return `<p class="suave pequeno num">${contagem(lista.length, 'cliente', 'clientes')}</p><table class="clientes"><thead><tr><th>Cliente</th><th>Origem</th><th>Etapa</th><th>Última interação</th><th class="dir">Comprou</th></tr></thead><tbody>${lista.map((c) => `<tr><td><div class="pessoa">${avatar(c)}<div><button class="link" data-acao="editar" data-id="${esc(c.id)}">${esc(M.rotulo(c))}</button><br><span class="suave pequeno">${esc(contatoDe(c))}</span></div></div></td><td>${ORIGENS[c.origem.tipo] || ''}${c.origem.detalhe ? `<br><span class="suave pequeno">${esc(c.origem.detalhe)}</span>` : ''}</td><td><span class="selo ${c.etapa === 'comprou' ? 'verde' : ''}">${ETAPAS[c.etapa] || ''}</span>${c.saiu ? ' <span class="selo erro">Não chamar</span>' : ''}</td><td class="num">${dataCurta(c.ultimaInteracaoEm)}</td><td class="dir num">${dinheiro(estado.vendas.filter((v) => v.clienteId === c.id).reduce((s, v) => s + v.valor, 0)).replace(/^R\$\s0,00$/, '<span class="suave">Nada ainda</span>')}</td></tr>`).join('')}</tbody></table>`;
}

const chave = (nome, ligado, texto = 'Ligado') => `<label class="chave"><input type="checkbox" name="${nome}" ${ligado ? 'checked' : ''}> ${texto}</label>`;
function telaRegras() {
  const r = estado.regras;
  const passos = (tipo, unidade, rotuloTempo) => r[tipo].passos.map((p, i) => `<div class="passo"><label>${rotuloTempo}<input type="number" min="1" step="1" required name="${tipo}.${i}.${unidade}" value="${Number(p[unidade])}"></label><label>Mensagem ${i + 1}<textarea name="${tipo}.${i}.texto" required>${esc(p.texto)}</textarea></label></div>`).join('');
  return `<div><h1>Regras da automação</h1><p class="suave">Nos textos, use {nome}, {produto}, {valor}, {empresa} e {link}.</p></div>
  <form class="form" data-form="regras">
    <section class="painel"><div class="cabeca"><h2>Comentário vira Direct</h2>${chave('comentario.ativo', r.comentario.ativo)}</div>
      <label>Palavras que ativam (separadas por vírgula)<input name="comentario.palavras" value="${esc(r.comentario.palavras.join(', '))}"></label>
      <div class="dupla"><label>Resposta pública<textarea name="comentario.publica" required>${esc(r.comentario.publica)}</textarea></label><label>Mensagem no Direct<textarea name="comentario.direct" required>${esc(r.comentario.direct)}</textarea></label></div>
      <p class="suave pequeno">A Meta permite uma única mensagem no Direct para quem só comentou. Peça uma resposta nela: é isso que libera a conversa.</p></section>
    <section class="painel"><div class="cabeca"><h2>Ponte para o WhatsApp</h2>${chave('ponte.ativo', r.ponte.ativo)}</div><label>Convite<textarea name="ponte.texto" required>${esc(r.ponte.texto)}</textarea></label><p class="suave pequeno">O {link} leva um código que junta os dois canais no mesmo cadastro.</p></section>
    <section class="painel"><div class="cabeca"><h2>Atendimento automático</h2>${chave('atendimento.ativo', r.atendimento.ativo)}</div>
      <label>Pergunta depois de passar o preço<input name="atendimento.oferta" required value="${esc(r.atendimento.oferta)}"></label>
      <div class="dupla"><label>Pausa depois que alguém da equipe responde (em horas)<input type="number" min="1" name="pausaHoras" required value="${Number(r.pausaHoras)}"></label>
      <div class="dupla"><label>Envia a partir das<input type="number" min="0" max="22" name="horario.inicio" required value="${Number(r.horario.inicio)}"></label><label>Até as<input type="number" min="1" max="24" name="horario.fim" required value="${Number(r.horario.fim)}"></label></div></div>
      <p class="suave pequeno">O horário vale para retomadas e reativações. Quem escreve recebe resposta a qualquer hora.</p></section>
    <section class="painel"><div class="cabeca"><h2>Retomada de quem sumiu</h2>${chave('followup.ativo', r.followup.ativo)}</div>${passos('followup', 'horas', 'Após (horas)')}
      <p class="suave pequeno">Até 24h da última mensagem do cliente o texto é livre. Depois, só pelo WhatsApp e com modelo aprovado pela Meta.</p></section>
    <section class="painel"><div class="cabeca"><h2>Reativação de quem já comprou</h2>${chave('reativacao.ativo', r.reativacao.ativo)}</div>${passos('reativacao', 'dias', 'Após (dias)')}</section>
    <p class="erro-form" role="alert"></p><div><button class="bt forte">Salvar regras</button></div>
  </form>`;
}

function telaResultados() {
  const t = agora();
  const m = metricas(estado, t, periodo);
  const origens = porOrigem(estado, t, periodo);
  const fila = estado.conversoes.filter((c) => c.status === 'na fila');
  return `<div class="cabeca"><h1>Resultados</h1><label>Período<select id="periodo">${[7, 30, 90].map((d) => `<option value="${d}" ${d === periodo ? 'selected' : ''}>Últimos ${d} dias</option>`).join('')}</select></label></div>
  <section class="abertura"><div class="manchete"><div><p class="valor num">${dinheiro(m.recuperado)}</p><h2>recuperados, de ${dinheiro(m.faturamento)} vendidos</h2></div>
    <dl class="fatos num"><div><dt>por retomada</dt><dd>${dinheiro(m.porFollowup)}</dd></div><div><dt>por reativação</dt><dd>${dinheiro(m.porReativacao)}</dd></div><div><dt>por campanha</dt><dd>${dinheiro(m.porCampanha)}</dd></div><div><dt>voltaram a responder</dt><dd>${m.voltaram}</dd></div></dl></div>${grafico(periodo)}</section>
  <p class="suave">Conta como recuperada a venda feita até 7 dias depois de o cliente responder a uma mensagem automática.${estado.exemplo ? ' Os números são de uma loja fictícia.' : ''}</p>
  <section class="painel"><h2>De onde veio o dinheiro</h2><div class="rolagem">${origens.length ? `<table class="num"><thead><tr><th>Origem</th><th class="dir">Contatos novos</th><th class="dir">Vendas</th><th class="dir">Faturamento</th></tr></thead><tbody>${origens.map((o) => `<tr><td>${esc(o.detalhe || o.tipo)}${o.detalhe ? `<br><span class="suave pequeno">${esc(o.tipo)}</span>` : ''}</td><td class="dir">${o.contatos}</td><td class="dir">${o.vendas}</td><td class="dir">${dinheiro(o.valor)}</td></tr>`).join('')}</tbody></table>` : '<p class="vazio">Nenhum contato ou venda neste período.</p>'}</div></section>
  ${painelAnuncios(t)}
  <div class="colunas"><section class="painel"><div class="cabeca"><h2>Resumo da semana</h2><button class="bt" data-acao="copiar-resumo">Copiar</button></div><pre>${esc(textoResumo(estado, t))}</pre><p class="suave pequeno">Gerado toda segunda às 9h. ${estado.resumos.length ? `Último: ${dataCurta(estado.resumos.at(-1).em)}.` : 'Nenhum gerado ainda.'}</p></section>
  <section class="painel"><h2>Conversões para a Meta</h2><p>${fila.length ? `${contagem(fila.length, 'venda pronta', 'vendas prontas')} para enviar, somando ${dinheiro(fila.reduce((s, c) => s + c.valor, 0))}.` : 'Nenhuma venda na fila.'}</p><p class="suave">Avisar a Meta sobre cada venda ajuda o anúncio a encontrar gente parecida com quem comprou.</p>${aberta ? `<p class="suave pequeno">${contagem(estado.conversoes.filter((c) => c.status === 'enviada').length, 'venda enviada', 'vendas enviadas')}. Só vai para a Meta a venda de quem chegou por anúncio com botão de WhatsApp, e com o conjunto de dados preenchido em Ajustes.</p>` : fila.length ? '<div><button class="bt" data-acao="conversoes">Simular envio</button></div>' : `<p class="suave pequeno">${contagem(estado.conversoes.length, 'venda já enviada', 'vendas já enviadas')} na simulação.</p>`}</section></div>`;
}

const linhaProduto = (p = { id: '', nome: '', preco: '', palavras: [] }) => `<div class="produto" data-id="${esc(p.id)}"><label>Produto<input data-c="nome" value="${esc(p.nome)}"></label><label>Preço (R$)<input data-c="preco" inputmode="decimal" value="${p.preco === '' ? '' : Number(p.preco).toFixed(2).replace('.', ',')}"></label><label>Outras palavras<input data-c="palavras" value="${esc(p.palavras.join(', '))}"></label><button type="button" class="bt" data-acao="tirar-linha">Remover</button></div>`;
const linhaFaq = (f = { palavras: [], resposta: '' }) => `<div class="pergunta"><label>Quando falar de<input data-c="palavras" value="${esc(f.palavras.join(', '))}"></label><label>Responder<input data-c="resposta" value="${esc(f.resposta)}"></label><button type="button" class="bt" data-acao="tirar-linha">Remover</button></div>`;
function telaAjustes() {
  const e = estado.empresa;
  const avisos = estado.avisos.slice(-12).reverse();
  return `<h1>Ajustes</h1>
  <div class="colunas">${aberta ? painelConexoes(conexoes, estado.integracoes, erroConexoes) : `<section class="painel"><h2>Canais</h2><p class="suave">Simulados por enquanto. Desligue um para ver o aviso de falha e o reenvio.</p><ul class="lista">${Object.entries(CANAIS).map(([id, nome]) => `<li><div><b>${nome}</b><br><span class="selo ${estado.integracoes[id] ? 'verde' : 'erro'}">${estado.integracoes[id] ? 'Conectado (simulado)' : 'Fora do ar'}</span></div><button class="bt" data-acao="canal" data-canal="${id}">${estado.integracoes[id] ? 'Simular queda' : 'Reconectar'}</button></li>`).join('')}</ul></section>`}
  <section class="painel"><div class="cabeca"><h2>Avisos</h2>${avisos.some((a) => !a.lido) ? '<button class="bt" data-acao="lidos">Marcar como lidos</button>' : ''}</div>${avisos.length ? `<ul class="lista">${avisos.map((a) => `<li><div>${a.nivel === 'erro' ? `<span class="selo ${a.lido ? '' : 'erro'}">Falha</span> ` : ''}${esc(a.texto)}<br><span class="suave pequeno">${dataHora(a.em)}</span></div></li>`).join('')}</ul>` : '<p class="vazio">Nenhum aviso.</p>'}</section></div>
  <form class="form" data-form="empresa">
    <section class="painel"><h2>Empresa</h2><div class="dupla"><label>Nome<input name="nome" required value="${esc(e.nome)}"></label><label>WhatsApp da loja (usado na ponte do Instagram)<input name="telefone" inputmode="tel" value="${esc(e.telefone)}"></label></div><div class="dupla"><label>Chave Pix<input name="pix" value="${esc(e.pix)}"></label><div class="dupla">${aberta ? `<label>Horário local<select name="fuso">${[[-2, 'Fernando de Noronha'], [-3, 'Brasília'], [-4, 'MS, MT, AM, RO, RR'], [-5, 'Acre']].map(([v, n]) => `<option value="${v}" ${v === e.fuso ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}<label ${aberta ? 'hidden' : ''}>Mensalidade (R$)<input name="mensalidade" inputmode="decimal" value="${e.mensalidade ? Number(e.mensalidade).toFixed(2).replace('.', ',') : ''}"></label><label>Cor da marca<input type="color" name="cor" value="${corValida(e.cor) || '#08783f'}"></label></div></div></section>
    <section class="painel"><h2>Produtos e preços</h2><div class="form" id="produtos">${estado.produtos.map(linhaProduto).join('')}</div><div><button type="button" class="bt" data-acao="mais-produto">Adicionar produto</button></div></section>
    <section class="painel"><h2>Perguntas frequentes</h2><div class="form" id="faq">${estado.faq.map(linhaFaq).join('')}</div><div><button type="button" class="bt" data-acao="mais-faq">Adicionar pergunta</button></div></section>
    <p class="erro-form" role="alert"></p><div><button class="bt forte">Salvar ajustes</button></div>
  </form>
  ${aberta ? `${painelEquipe(equipe)}<section class="painel"><h2>Dados</h2><p class="suave">Os dados desta loja ficam no banco e só quem tem acesso a ela enxerga.</p><div><button class="bt" data-acao="baixar">Baixar cópia</button></div></section>` : `<section class="painel"><h2>Dados</h2><p class="suave">Tudo fica só neste navegador. Baixe uma cópia antes de limpar.</p><div class="linha-botoes"><button class="bt" data-acao="baixar">Baixar cópia</button><button class="bt" data-acao="restaurar">Restaurar cópia</button><button class="bt" data-acao="exemplo">Recarregar exemplo</button><button class="bt perigo" data-acao="zerar">Começar do zero</button></div><input type="file" id="arquivo" accept="application/json,.json" hidden></section>`}`;
}

// ---------- Janelas ----------
function abrirJanela(titulo, corpo, { form, id = '', botao, semCancelar }) {
  const j = $('#janela');
  j.innerHTML = `<form class="form" data-form="${form}" data-id="${esc(id)}"><h2 id="janela-titulo">${titulo}</h2>${corpo}<p class="erro-form" role="alert"></p><div class="linha-botoes"><button class="bt forte">${botao}</button>${semCancelar ? '' : '<button type="button" class="bt" data-acao="fechar">Cancelar</button>'}</div></form>`;
  if (!j.open) j.showModal();
}
function janelaSimular(c) {
  const origens = ['comentario', 'story', 'direct', 'whatsapp', 'anuncio'];
  const atual = c ? (c.canal === 'instagram' ? 'direct' : 'whatsapp') : 'comentario';
  abrirJanela(c ? `Escrever como ${esc(M.rotulo(c))}` : 'Simular cliente', `
    <label>Por onde chegou<select name="origem">${origens.map((o) => `<option value="${o}" ${o === atual ? 'selected' : ''}>${ORIGENS[o]}</option>`).join('')}</select></label>
    <div class="dupla"><label>Nome<input name="nome" value="${esc(c?.nome || '')}"></label><label>@ do Instagram<input name="instagram" autocapitalize="none" value="${esc(c?.instagram || '')}"></label></div>
    <div class="dupla"><label>Telefone com DDD<input name="telefone" inputmode="tel" value="${esc(telefone(c?.telefone))}"></label><label>Post, Story ou anúncio<input name="detalhe" placeholder="Ex.: Reels Vestido midi"></label></div>
    <label>Tipo de mensagem<select name="formato"><option value="texto">Texto</option><option value="audio">Áudio</option><option value="imagem">Foto</option></select></label>
    <label class="so-foto">Produto que aparece na foto<select name="produtoId"><option value="">Não dá para reconhecer</option>${estado.produtos.map((p) => `<option value="${esc(p.id)}">${esc(p.nome)}</option>`).join('')}</select></label>
    <label>Mensagem, ou o que foi dito no áudio<textarea name="texto" placeholder="Ex.: Qual o preço?"></textarea></label>`, { form: 'simular', botao: 'Enviar mensagem' });
}
const janelaValor = (c, form, titulo, botao) => abrirJanela(titulo, `<label>Valor (R$)<input name="valor" inputmode="decimal" required value="${c.valorOrcamento ? c.valorOrcamento.toFixed(2).replace('.', ',') : ''}"></label>`, { form, id: c.id, botao });
const confirmar = (titulo, texto, form, botao, id) => abrirJanela(titulo, `<p>${texto}</p>`, { form, botao, id });

/** Aceita 1.234,56, 1234,56 e 1234.56. */
function lerValor(t) {
  let s = String(t).replace(/[^\d.,]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = s === '' ? NaN : Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}
const palavras = (t) => t.split(',').map((p) => p.trim()).filter(Boolean);

// ---------- Ações ----------
let tempoRecado;
function recado(t) { $('#recado').textContent = t; clearTimeout(tempoRecado); tempoRecado = setTimeout(() => { $('#recado').textContent = ''; }, 5000); }
function gravar(opcoes) {
  estado.agora = Math.max(estado.agora, agora());
  if (aberta) { desenhar(opcoes); salvarNuvem().then((ok) => { if (!ok) { desenhar(); recado('Chegou uma novidade enquanto você salvava. Confira e faça de novo.'); } }, falhaNuvem); return; }
  const ok = salvar(estado);
  desenhar(opcoes);
  if (!ok) recado('Não consegui salvar neste navegador. Baixe uma cópia em Ajustes.');
}
const pedirTroca = (id) => confirmar('Trocar de exemplo?', 'O que você cadastrou ou editou neste navegador será trocado pela loja fictícia. Baixe uma cópia em Ajustes se quiser guardar.', 'segmento', 'Trocar', id);
/** A empresa aberta entra com os dados atuais; as outras, com o exemplo de cada tipo. */
const exemplos = {};
function carteira() {
  const lista = Object.keys(SEGMENTOS).map((id) => (estado.exemplo && id === estado.segmento ? { id, estado, aberta: true } : { id, estado: (exemplos[id] ||= criarExemplo(id)) }));
  return estado.exemplo ? lista : [{ id: '', estado, aberta: true }, ...lista];
}
function aplicarCor(cor) {
  const c = corValida(cor);
  if (c) for (const v of ['--verde', '--marca']) document.documentElement.style.setProperty(v, corLegivel(c));
  else for (const v of ['--verde', '--marca']) document.documentElement.style.removeProperty(v);
}
function painelAnuncios(t) {
  const lista = porAnuncio(estado, t, periodo);
  if (!lista.length) return '';
  return `<section class="painel"><div class="cabeca"><div><h2>Quanto cada anúncio devolveu</h2></div><button class="bt" data-acao="investimento">Editar investimento</button></div><div class="rolagem"><table class="num"><thead><tr><th>Anúncio</th><th class="dir">Investido</th><th class="dir">Por contato</th><th class="dir">Vendido</th><th class="dir">Para cada R$ 1</th></tr></thead><tbody>${lista.map((a) => `<tr><td>${esc(a.detalhe)}</td><td class="dir">${a.investido ? dinheiro(a.investido) : 'Não informado'}</td><td class="dir">${a.porContato === null ? '' : dinheiro(a.porContato)}</td><td class="dir">${dinheiro(a.valor)}</td><td class="dir"><b>${a.retorno === null ? '' : dinheiro(a.retorno)}</b></td></tr>`).join('')}</tbody></table></div></section>`;
}
function trocarSegmento(id) { trocarEstado(criarExemplo(id)); recado(`Exemplo trocado para ${SEGMENTOS[id].rotulo.toLowerCase()}.`); }
function trocarEstado(novo) { estado = novo; salto = estado.agora - Date.now(); selecionado = null; gravar(); }
function abrirConversa(id) {
  selecionado = id;
  if (rota() === 'conversas') desenhar({ rolar: true }); else location.hash = 'conversas';
}

const ACOES = {
  avancar(b) {
    const antes = estado.mensagens.length;
    salto += Number(b.dataset.h) * HORA;
    M.avancar(estado, agora());
    gravar();
    const n = estado.mensagens.length - antes;
    recado(n ? `${contagem(n, 'mensagem automática enviada', 'mensagens automáticas enviadas')} nesse período.` : 'Nenhuma mensagem automática nesse período.');
  },
  testar(b) {
    M.avancar(estado, agora());
    const erro = testar(Number(b.dataset.passo));
    gravar({ rolar: true });
    if (erro) { recado(erro); return; }
    if (rota() !== 'conversas') location.hash = 'conversas';
  },
  simular: () => janelaSimular(),
  falar: (b, c) => janelaSimular(c),
  abrir: (b) => abrirConversa(b.dataset.id),
  'ver-silencio'() { filtro = 'silencio'; busca = ''; location.hash = 'clientes'; },
  voltar() { selecionado = null; desenhar(); },
  pausar(b, c) { M.pausar(estado, c.id, agora()); gravar(); },
  retomar(b, c) {
    if (c.saiu) return confirmar('Religar automação?', 'Esta pessoa pediu para não receber mensagens. Religue só se ela autorizou de novo.', 'religar', 'Religar', c.id);
    M.retomar(estado, c.id, agora()); gravar();
  },
  cobrar: (b, c) => janelaValor(c, 'cobrar', 'Enviar resumo e Pix', 'Enviar'),
  vender: (b, c) => janelaValor(c, 'vender', 'Registrar venda', 'Registrar'),
  editar: (b, c) => abrirJanela('Editar cadastro', `<label>Nome<input name="nome" value="${esc(c.nome)}"></label><label>@ do Instagram<input name="instagram" autocapitalize="none" value="${esc(c.instagram)}"></label><label>Telefone com DDD<input name="telefone" inputmode="tel" value="${esc(telefone(c.telefone))}"></label><div><button type="button" class="link" style="color:var(--erro)" data-acao="excluir" data-id="${esc(c.id)}">Excluir cliente e conversa</button></div>`, { form: 'editar', id: c.id, botao: 'Salvar' }),
  excluir: (b, c) => confirmar('Excluir cliente?', `Apaga o cadastro, a conversa e as vendas de ${esc(M.rotulo(c))}. Não dá para desfazer.`, 'excluir', 'Excluir', c.id),
  antigo: () => abrirJanela('Adicionar cliente antigo', '<p class="suave">Entra na reativação conforme a data da última compra.</p><label>Nome<input name="nome" required></label><label>Telefone com DDD<input name="telefone" inputmode="tel" required></label><div class="dupla"><label>Última compra<input type="date" name="data" required></label><label>Valor (R$)<input name="valor" inputmode="decimal"></label></div>', { form: 'antigo', botao: 'Adicionar' }),
  canal(b) { const c = b.dataset.canal; M.mudarIntegracao(estado, c, !estado.integracoes[c], agora()); gravar(); },
  lidos() { estado.avisos.forEach((a) => { a.lido = true; }); gravar(); },
  menu: () => abrirJanela('Mais telas', `<nav class="menu">${Object.entries(TELAS).filter(([id]) => !PRINCIPAIS.includes(id)).map(([id, [nome]]) => `<a href="#${id}">${icone(id)}${nome}</a>`).join('')}<a href="#inicio">${icone('hoje')}Página de abertura</a></nav>`, { form: 'menu', botao: 'Fechar', semCancelar: true }),
  execucao(b) { execucao = b.dataset.execucao; desenhar(); if (window.innerWidth < 760) $('.mapa').scrollIntoView({ block: 'start' }); },
  campanha(b) {
    const g = publicos(estado, agora()).find((p) => p.id === b.dataset.publico);
    abrirJanela('Nova campanha', `<p>${esc(g.nome)}: <b>${contagem(g.clientes.length, 'cliente vai', 'clientes vão')} receber.</b></p><label>Mensagem<textarea name="texto" required rows="4">${esc(g.texto)}</textarea></label><p class="suave pequeno">{nome}, {produto} e {empresa} são trocados para cada pessoa. No WhatsApp real, este texto precisa ser aprovado pela Meta antes.</p>`, { form: 'campanha', id: g.id, botao: 'Enviar campanha' });
  },
  respostas(b) {
    const n = simularRespostas(estado, b.dataset.campanha, agora(), SEGMENTOS[estado.segmento]?.fechar);
    gravar();
    recado(n ? `${contagem(n, 'cliente respondeu', 'clientes responderam')} na simulação.` : 'Ninguém respondeu nesta simulação.');
  },
  conversoes() { for (const c of estado.conversoes) c.status = 'enviada na simulação'; gravar(); recado('Vendas marcadas como enviadas. Nada saiu de verdade.'); },
  investimento: () => abrirJanela('Investimento por mês', `${porAnuncio(estado, agora(), 90).map((a, i) => `<label>${esc(a.detalhe)} (R$)<input name="v${i}" data-anuncio="${esc(a.detalhe)}" inputmode="decimal" value="${estado.investimento[a.detalhe] ? Number(estado.investimento[a.detalhe]).toFixed(2).replace('.', ',') : ''}"></label>`).join('')}`, { form: 'investimento', botao: 'Salvar' }),
  'abrir-empresa'(b) { const id = b.dataset.empresa; if (estado.exemplo && !estado.editado) { trocarSegmento(id); location.hash = 'hoje'; } else pedirTroca(id); },
  personalizar: () => abrirJanela('Preparar para um cliente', `<p class="suave">Gera um link com o nome e a cor da empresa. Quem abrir vê a página, a demonstração e o painel como se fossem dela.</p><label>Nome da empresa<input name="nome" required maxlength="60"></label><label>Tipo de negócio<select name="segmento">${Object.entries(SEGMENTOS).map(([k, s]) => `<option value="${k}" ${k === estado.segmento ? 'selected' : ''}>${s.rotulo}</option>`).join('')}</select></label><div class="dupla"><label>Produto principal<input name="produto" maxlength="60" placeholder="Opcional"></label><label>Preço (R$)<input name="preco" inputmode="decimal"></label></div><label>Cor da marca<input type="color" name="cor" value="#08783f"></label>`, { form: 'personalizar', botao: 'Gerar link' }),
  async 'copiar-link'(b) { try { await navigator.clipboard.writeText($('#link-pronto').value); b.textContent = 'Copiado'; } catch { $('#link-pronto').select(); } },
  'mais-produto': () => $('#produtos').insertAdjacentHTML('beforeend', linhaProduto()),
  'mais-faq': () => $('#faq').insertAdjacentHTML('beforeend', linhaFaq()),
  'tirar-linha': (b) => b.parentElement.remove(),
  async 'copiar-resumo'() {
    try { await navigator.clipboard.writeText(textoResumo(estado, agora())); recado('Resumo copiado.'); } catch { recado('O navegador bloqueou a cópia. Selecione o texto e copie.'); }
  },
  baixar() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(estado, null, 2)], { type: 'application/json' }));
    a.download = `recupera-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  restaurar: () => $('#arquivo').click(),
  exemplo: () => confirmar('Recarregar exemplo?', 'Os dados atuais serão trocados pela loja fictícia.', 'exemplo', 'Recarregar'),
  zerar: () => confirmar('Começar do zero?', 'Apaga clientes, conversas, vendas, produtos e regras deste navegador.', 'zerar', 'Apagar tudo'),
  fechar: () => $('#janela').close(),

  // Loja de verdade
  async sair() { await N.sair(); fecharNuvem(); location.hash = 'inicio'; },
  'nova-loja': () => abrirJanela('Nova loja', '<label>Nome da loja<input name="nome" required maxlength="80"></label>', { form: 'nova-loja', botao: 'Criar loja' }),
  esqueci: () => abrirJanela('Trocar a senha', '<p class="suave">Mandamos um link para você criar uma senha nova.</p><label>E-mail<input type="email" name="email" required autocomplete="username"></label>', { form: 'esqueci', botao: 'Mandar link' }),
  conectar: (b) => abrirJanela(`Conectar ${CANAIS[b.dataset.canal]}`, formConectar(b.dataset.canal), { form: 'conectar', botao: 'Conectar' }),
  desconectar: (b) => confirmar(`Desligar ${CANAIS[b.dataset.canal]}?`, 'As mensagens que estavam para sair ficam paradas até você conectar de novo.', 'desconectar', 'Desligar', b.dataset.canal),
  convidar: () => abrirJanela('Convidar pessoa', '<p class="suave">Ela vê e altera tudo desta loja. Se ainda não tiver conta, recebe um e-mail para criar a senha.</p><label>E-mail<input type="email" name="email" required></label>', { form: 'convidar', botao: 'Convidar' }),
  'tirar-pessoa': (b) => confirmar('Tirar acesso?', `${esc(b.dataset.email)} deixa de ver esta loja.`, 'tirar-pessoa', 'Tirar acesso', b.dataset.pessoa),
  async modelos(b) {
    b.disabled = true;
    try { const { modelos } = await N.servidor('modelos', aberta.id); abrirJanela('Textos em aprovação', listaModelos(modelos), { form: 'menu', botao: 'Fechar', semCancelar: true }); } catch (e) { falhaNuvem(e); }
    b.disabled = false;
  },
};

/** Cada formulário devolve {erro}, ou nada se deu certo. */
const FORMS = {
  responder(d, id) { selecionado = id; const r = M.responderManual(estado, id, d.texto, agora()); if (r.erro) recado(r.erro); return r; },
  simular(d) {
    if (d.formato === 'texto' && !d.texto.trim()) return { erro: 'Escreva a mensagem.' };
    if (d.origem === 'comentario' && d.formato !== 'texto') return { erro: 'Comentário só aceita texto.' };
    if (d.formato !== 'imagem') delete d.produtoId;
    const r = M.receber(estado, { ...d, texto: d.texto.trim(), detalhe: d.detalhe.trim() }, agora());
    if (r.erro) return r;
    if (r.ignorado) { recado(r.ignorado); return {}; }
    selecionado = r.cliente.id;
    if (rota() !== 'conversas') location.hash = 'conversas';
  },
  cobrar: (d, id) => M.enviarCobranca(estado, id, lerValor(d.valor), agora()),
  vender(d, id) {
    const r = M.registrarVenda(estado, id, lerValor(d.valor), agora());
    if (!r.erro) recado(r.venda.recuperada ? 'Venda registrada como recuperada pela automação.' : 'Venda registrada.');
    return r;
  },
  editar(d, id) {
    const r = M.editarCliente(estado, id, { ...d, confirmarUniao: d.confirmar === 'sim' }, agora());
    if (r.duplicado) {
      abrirJanela('Unir cadastros?', `<p>${esc(M.rotulo(r.duplicado))} já usa esse contato. Unir junta as conversas e as compras em um cadastro só e não dá para desfazer.</p>${['nome', 'instagram', 'telefone'].map((k) => `<input type="hidden" name="${k}" value="${esc(d[k])}">`).join('')}<input type="hidden" name="confirmar" value="sim">`, { form: 'editar', id, botao: 'Unir' });
      return { manter: true };
    }
    if (r.cliente && selecionado) selecionado = r.cliente.id;
    return r;
  },
  menu() {},
  async campanha(d, id) {
    // Quem está calado há mais de 24h só pode receber texto aprovado pela Meta.
    if (aberta && d.texto.trim() && publicos(estado, agora()).find((p) => p.id === id)?.clientes.some((c) => escolherCanal(c, agora()).modelo)) {
      const { modelos: [m] } = await N.servidor('modelos', aberta.id, { texto: d.texto.trim() });
      if (m.situacao !== 'APPROVED') return { erro: m.situacao === 'REJECTED' ? 'A Meta recusou este texto. Mude e tente de novo.' : 'Este texto foi para a aprovação da Meta, que costuma levar até 24 horas. Volte e envie com o mesmo texto quando for aprovado.' };
    }
    const r = disparar(estado, id, d.texto, agora());
    if (!r.erro) recado(`Campanha enviada para ${contagem(r.campanha.enviadas, 'cliente', 'clientes')}.`);
    return r;
  },
  investimento() {
    const novos = {};
    for (const i of document.querySelectorAll('[data-anuncio]')) {
      const v = i.value.trim() ? lerValor(i.value) : 0;
      if (Number.isNaN(v)) return { erro: 'Use só números nos valores.' };
      novos[i.dataset.anuncio] = v;
    }
    Object.assign(estado.investimento, novos);
    return {};
  },
  personalizar(d) {
    const preco = d.preco.trim() ? lerValor(d.preco) : 0;
    if (!d.nome.trim()) return { erro: 'Escreva o nome da empresa.' };
    if (!!d.produto.trim() !== preco > 0) return { erro: 'Para personalizar o produto, preencha o nome e o preço.' };
    const link = `${location.origin}${location.pathname}#para/${montarLink({ ...d, preco })}`;
    abrirJanela('Link pronto', `<p>Mande este link para ${esc(d.nome.trim())}. Os dados vão dentro do endereço, então ele funciona em qualquer aparelho.</p><label>Link<input id="link-pronto" readonly value="${esc(link)}"></label><div class="linha-botoes"><button type="button" class="bt forte" data-acao="copiar-link">Copiar link</button><a class="bt" href="${esc(link)}" target="_blank" rel="noopener">Abrir em outra aba</a></div>`, { form: 'menu', botao: 'Fechar', semCancelar: true });
    return { manter: true };
  },
  excluir(d, id) { M.excluirCliente(estado, id); if (selecionado === id) selecionado = null; },
  religar(d, id) { M.retomar(estado, id, agora()); },
  antigo(d) {
    const valor = d.valor.trim() ? lerValor(d.valor) : 0;
    if (Number.isNaN(valor)) return { erro: 'Valor inválido.' };
    return M.adicionarAntigo(estado, { ...d, valor, compraEm: new Date(`${d.data}T12:00:00`).getTime() }, agora());
  },
  regras(d) {
    const r = estado.regras;
    if (Number(d['horario.inicio']) >= Number(d['horario.fim'])) return { erro: 'O horário final precisa ser depois do inicial.' };
    for (const [tipo, u] of [['followup', 'horas'], ['reativacao', 'dias']]) {
      const tempos = r[tipo].passos.map((p, i) => Number(d[`${tipo}.${i}.${u}`]));
      if (tempos.some((t, i) => i && t <= tempos[i - 1])) return { erro: `Em ${tipo === 'followup' ? 'Retomada' : 'Reativação'}, cada mensagem precisa sair depois da anterior.` };
    }
    for (const k of ['comentario', 'ponte', 'atendimento', 'followup', 'reativacao']) r[k].ativo = d[`${k}.ativo`] === 'on';
    r.comentario.palavras = palavras(d['comentario.palavras']);
    r.comentario.publica = d['comentario.publica'];
    r.comentario.direct = d['comentario.direct'];
    r.ponte.texto = d['ponte.texto'];
    r.pausaHoras = Number(d.pausaHoras);
    r.horario = { inicio: Number(d['horario.inicio']), fim: Number(d['horario.fim']) };
    for (const [tipo, u] of [['followup', 'horas'], ['reativacao', 'dias']]) r[tipo].passos = r[tipo].passos.map((p, i) => ({ [u]: Number(d[`${tipo}.${i}.${u}`]), texto: d[`${tipo}.${i}.texto`] }));
    r.atendimento.oferta = d['atendimento.oferta'];
    estado.editado = true;
    recado('Regras salvas.');
  },
  empresa(d) {
    const ler = (el) => Object.fromEntries([...el.querySelectorAll('[data-c]')].map((i) => [i.dataset.c, i.value.trim()]));
    const produtos = [...document.querySelectorAll('.produto')].map((el) => ({ id: el.dataset.id || `p${++estado.seq}n`, ...ler(el) })).filter((p) => p.nome || p.preco);
    for (const p of produtos) {
      p.preco = lerValor(p.preco);
      if (!p.nome || !(p.preco > 0)) return { erro: 'Cada produto precisa de nome e de um preço maior que zero.' };
      p.palavras = palavras(p.palavras);
    }
    const faq = [...document.querySelectorAll('.pergunta')].map(ler).map((f) => ({ palavras: palavras(f.palavras), resposta: f.resposta })).filter((f) => f.palavras.length || f.resposta);
    if (faq.some((f) => !f.palavras.length || !f.resposta)) return { erro: 'Cada pergunta precisa das palavras e da resposta.' };
    const mensalidade = d.mensalidade.trim() ? lerValor(d.mensalidade) : 0;
    if (Number.isNaN(mensalidade)) return { erro: 'Mensalidade inválida.' };
    Object.assign(estado, { empresa: { ...estado.empresa, ...(d.fuso && { fuso: Number(d.fuso) }), nome: d.nome.trim(), telefone: d.telefone.trim(), pix: d.pix.trim(), mensalidade, cor: d.cor === '#08783f' ? '' : corValida(d.cor) }, produtos, faq });
    estado.editado = true;
    recado('Ajustes salvos.');
  },
  exemplo() { trocarEstado(criarExemplo(estado.segmento || 'varejo')); },
  segmento(d, id) { trocarSegmento(id); },
  zerar() { trocarEstado(novoEstado(Date.now())); location.hash = 'ajustes'; recado('Pronto. Comece pelo nome da empresa e pelos produtos.'); },
  async 'nova-loja'(d) { await criarLojaReal(d.nome.trim()); return { pronto: true }; },
  async esqueci(d) { await N.recuperarSenha(d.email.trim()); recado('Se esse e-mail tiver conta, o link chega em alguns minutos.'); return { pronto: true }; },
  async conectar(d) { await N.servidor('conectar', aberta.id, { ...d, dataset: d.conjunto }); await buscar(); conexoes = null; buscarConexoes(); recado('Conectado. As próximas mensagens já entram aqui.'); return { pronto: true }; },
  async convidar(d) { const r = await N.servidor('convidar', aberta.id, { email: d.email }); buscarEquipe(); recado(r.nova ? 'Convite enviado por e-mail.' : 'Acesso liberado. A pessoa já tem conta.'); return { pronto: true }; },
  async 'tirar-pessoa'(d, pessoa) {
    const minha = equipe?.find((p) => p.id === pessoa)?.voce;
    await N.servidor('tirar', aberta.id, { pessoa });
    if (minha) await abrirNuvem(); else buscarEquipe();
    return { pronto: true };
  },
  async desconectar(d, canal) { await N.servidor('desconectar', aberta.id, { canal }); await buscar(); conexoes = null; buscarConexoes(); return { pronto: true }; },
};

// ---------- Loja de verdade ----------
const EM_PAINEL = () => !document.body.matches('.em-demo, .em-capa, .em-entrada');
function falhaNuvem(e) {
  if (aberta) aberta.versao = 0; // o que está na tela pode não ter sido salvo: relê do banco
  if (e.status === 401) { fecharNuvem(); location.hash = 'entrar'; }
  recado(e.message);
}
function fecharNuvem() { aberta = null; conexoes = null; estado = carregar() || criarExemplo(); salto = estado.agora - Date.now(); selecionado = null; }
let filaSalvar = Promise.resolve();
/** true = salvo; false = alguém salvou antes, e `estado` já é o novo. */
function salvarNuvem() {
  const { id } = aberta;
  const vez = filaSalvar.then(async () => {
    if (aberta?.id !== id) return true;
    const versao = await N.salvarLoja(id, aberta.versao, estado);
    if (!versao) { await carregarLoja(id); return false; }
    aberta.versao = versao;
    // O envio acontece no servidor; a confirmação chega na próxima atualização.
    if (estado.mensagens.some((m) => m.pendente)) N.servidor('despachar', id).then(atualizar, () => {});
    return true;
  });
  filaSalvar = vez.catch(() => {});
  return vez;
}
async function carregarLoja(id) {
  const l = await N.abrirLoja(id);
  if (!l) throw new Error('Você não tem mais acesso a esta loja.');
  if (aberta && aberta.id !== id) return;
  estado = validar(l.estado);
  aberta = { id, versao: l.versao };
}
/** Relê a loja se mudou no banco. Devolve se mudou. */
async function buscar() {
  await filaSalvar;
  if (!aberta) return false;
  const { id, versao } = aberta;
  if (await N.versaoDaLoja(id) === versao || aberta?.id !== id || aberta.versao !== versao) return false;
  await carregarLoja(id);
  return true;
}
async function atualizar() {
  try { if (await buscar() && EM_PAINEL()) redesenharComCuidado(); } catch (e) { if (e.status === 401) falhaNuvem(e); }
}
async function buscarConexoes() {
  const { id } = aberta;
  try { const r = await N.servidor('conexoes', id); if (aberta?.id !== id) return; conexoes = r.conexoes; erroConexoes = ''; } catch (e) { erroConexoes = e.message; }
  // Só este bloco: redesenhar Ajustes inteiro apagaria o que está sendo digitado.
  if ($('#conexoes')) $('#conexoes').outerHTML = painelConexoes(conexoes, estado.integracoes, erroConexoes);
}
async function buscarEquipe() {
  const { id } = aberta;
  try { const r = await N.servidor('equipe', id); if (aberta?.id !== id) return; equipe = r.equipe; } catch { return; }
  if ($('#equipe')) $('#equipe').outerHTML = painelEquipe(equipe);
}
async function abrirNuvem(id) {
  lojas = await N.listarLojas();
  if (!lojas.length) { aberta = null; mostrarEntrada(telaPrimeiraLoja()); return; }
  let guardada; try { guardada = localStorage.getItem('recupera:loja'); } catch { /* sem armazenamento */ }
  const alvo = [id, guardada].find((x) => lojas.some((l) => l.id === x)) || lojas[0].id;
  await filaSalvar;
  aberta = null; selecionado = null; conexoes = null; equipe = null;
  await carregarLoja(alvo);
  try { localStorage.setItem('recupera:loja', alvo); } catch { /* sem armazenamento */ }
  document.body.classList.remove('em-entrada');
  buscarConexoes(); buscarEquipe();
  if (!EM_PAINEL()) return;
  if (location.hash === '#entrar') location.hash = 'hoje'; else desenhar({ rolar: true });
}
async function criarLojaReal(nome) {
  const novo = novoEstado(Date.now());
  Object.assign(novo, { nuvem: true, integracoes: { instagram: false, whatsapp: false } });
  Object.assign(novo.empresa, { nome, fuso: Math.min(-2, Math.max(-5, Math.round(-new Date().getTimezoneOffset() / 60))) });
  await abrirNuvem(await N.criarLoja(nome, novo));
  location.hash = 'ajustes';
}
function mostrarEntrada(html) { document.body.classList.add('em-entrada'); $('#tela').innerHTML = html; }
/** Rota #entrar, e painel de quem já entrou. Devolve true se tomou conta da tela. */
function conferirEntrada() {
  const pediu = location.hash === '#entrar';
  document.body.classList.toggle('em-entrada', pediu);
  if (pediu && (!N.logado() || linkDeAcesso)) {
    mostrarEntrada(telaEntrar({ ligada: N.ligada(), vencido: linkDeAcesso === 'vencido', novaSenha: N.logado() && ['invite', 'recovery'].includes(linkDeAcesso) }));
    if (linkDeAcesso === 'vencido' || !N.logado()) linkDeAcesso = null;
    document.title = 'Entrar | Recupera';
    return true;
  }
  if (!N.ligada() || !N.logado() || aberta || !(pediu || Object.hasOwn(TELAS, location.hash.slice(1)))) return false;
  mostrarEntrada('<p class="vazio">Abrindo sua loja…</p>');
  abrirNuvem().catch((e) => { falhaNuvem(e); if (e.status !== 401) mostrarEntrada(`<div class="entrada form"><h1>Não consegui abrir sua loja</h1><p>${esc(e.message)}</p><button class="bt forte" data-acao="tentar">Tentar de novo</button></div>`); });
  return true;
}
ACOES.tentar = () => conferirEntrada();
const FORMS_NUVEM = {
  async entrar(d) { await N.entrar(d.email.trim(), d.senha); linkDeAcesso = null; await abrirNuvem(); },
  async senha(d) { await N.trocarSenha(d.senha); linkDeAcesso = null; await abrirNuvem(); },
  criar: (d) => criarLojaReal(d.nome.trim()),
};
document.addEventListener('submit', async (e) => {
  const f = e.target.closest('[data-nuvem]');
  if (!f) return;
  e.preventDefault();
  const b = f.querySelector('button');
  b.disabled = true;
  try { await FORMS_NUVEM[f.dataset.nuvem](Object.fromEntries(new FormData(f))); } catch (erro) { f.querySelector('.erro-form').textContent = erro.message; }
  b.disabled = false;
});
const MUDAM = ['pausar', 'retomar', 'lidos']; // ações que alteram a loja: partem sempre do estado atual


document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-acao]');
  if (!b) return;
  const agir = () => ACOES[b.dataset.acao]?.(b, b.dataset.id && M.acharCliente(estado, b.dataset.id));
  if (aberta && MUDAM.includes(b.dataset.acao)) buscar().then(agir).catch(falhaNuvem); else agir();
});
/** Aplica o formulário sobre o estado mais novo do banco e salva; se alguém salvou no meio, repete. */
async function enviarNaNuvem(f) {
  const d = Object.fromEntries(new FormData(f));
  for (let i = 0; i < 4; i++) {
    await buscar();
    const r = await FORMS[f.dataset.form](d, f.dataset.id) || {};
    if (r.erro || r.manter || r.pronto) return r;
    if (await salvarNuvem()) return r;
  }
  return { erro: 'Muita gente está salvando ao mesmo tempo. Tente de novo.' };
}
document.addEventListener('submit', async (e) => {
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault();
  let r;
  if (N.ligada() && (aberta || f.dataset.form === 'esqueci')) {
    const botoes = [...f.querySelectorAll('button')];
    if (botoes[0]?.disabled) return;
    for (const b of botoes) b.disabled = true;
    try { r = aberta ? await enviarNaNuvem(f) : await FORMS[f.dataset.form](Object.fromEntries(new FormData(f))); } catch (erro) { r = { erro: erro.message }; if (aberta) aberta.versao = 0; if (erro.status === 401) falhaNuvem(erro); }
    for (const b of botoes) b.disabled = false;
    if (r.erro && !f.querySelector('.erro-form')) recado(r.erro);
    if (!r.erro && !r.manter) { if ($('#janela').open) $('#janela').close(); if (aberta && EM_PAINEL()) desenhar({ rolar: true }); return; }
  } else {
    M.avancar(estado, agora());
    r = await FORMS[f.dataset.form](Object.fromEntries(new FormData(f)), f.dataset.id) || {};
  }
  if (r.erro) { const el = f.querySelector('.erro-form'); if (el) el.textContent = r.erro; return; }
  if (r.manter) return;
  if ($('#janela').open) $('#janela').close();
  gravar({ rolar: true });
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.matches('.escrever textarea')) { e.preventDefault(); e.target.form.requestSubmit(); }
});
document.addEventListener('input', (e) => {
 if (e.target.id === 'busca') { busca = e.target.value; $('#tabela').innerHTML = tabelaClientes(); } });
document.addEventListener('change', async (e) => {
  if (e.target.id === 'loja') abrirNuvem(e.target.value).catch(falhaNuvem);
  if (e.target.id === 'segmento' && e.target.value) {
    const id = e.target.value;
    if (estado.exemplo && !estado.editado) return trocarSegmento(id);
    pedirTroca(id);
  }
  if (e.target.id === 'demo-segmento') location.replace(`#demonstracao/${e.target.value}${$('#demo').dataset.parte === 'cliente' ? '/cliente' : ''}`);
  if (e.target.id === 'filtro') { filtro = e.target.value; $('#tabela').innerHTML = tabelaClientes(); }
  if (e.target.id === 'periodo') { periodo = Number(e.target.value); desenhar(); }
  if (e.target.id === 'arquivo' && e.target.files[0]) {
    try { trocarEstado(validar(JSON.parse(await e.target.files[0].text()))); recado('Cópia restaurada.'); } catch (erro) { recado(erro instanceof SyntaxError ? 'Esse arquivo não é uma cópia válida.' : erro.message); }
    e.target.value = '';
  }
});
// ---------- Demonstração ----------
// #demonstracao usa a loja do painel; #demonstracao/clinica abre direto em um tipo de negócio.
function conferirDemo() {
  const [nome, pedido, parte] = location.hash.slice(1).split('/');
  if (nome !== 'demonstracao') { fecharDemo(); return false; }
  const outro = Object.hasOwn(SEGMENTOS, pedido || '') && !(estado.exemplo && pedido === estado.segmento);
  const id = outro ? pedido : Object.hasOwn(SEGMENTOS, estado.segmento || '') ? estado.segmento : 'varejo';
  $('#janela').close();
  aplicarCor(outro ? '' : estado.empresa.cor);
  abrirDemo(id, outro ? {} : estado, (verPainel) => {
    if (verPainel && outro && estado.exemplo && !estado.editado) trocarSegmento(id);
    location.hash = verPainel ? 'hoje' : 'inicio';
  }, parte === 'cliente' ? 'cliente' : 'dia');
  return true;
}

// ---------- Abertura e link personalizado ----------
function conferirCapa() {
  const [nome, codigo] = location.hash.slice(1).split('/');
  if (nome === 'para') {
    visita = lerLink(codigo || '');
    // Só troca o painel se a pessoa ainda não mexeu em nada neste navegador.
    if (visita && estado.exemplo && !estado.editado) trocarEstado(criarExemplo(visita.segmento, Date.now(), visita));
  }
  const capa = ['', 'inicio', 'para'].includes(nome);
  document.body.classList.toggle('em-capa', capa);
  $('#capa').hidden = !capa;
  if (!capa) return false;
  if ($('#janela').open) $('#janela').close();
  const id = visita?.segmento || (Object.hasOwn(SEGMENTOS, estado.segmento || '') ? estado.segmento : 'varejo');
  const doPainel = estado.exemplo && estado.empresa.nome !== SEGMENTOS[id].empresa.nome ? { nome: estado.empresa.nome, produto: estado.produtos[0], cor: estado.empresa.cor } : null;
  const propria = visita || doPainel;
  aplicarCor(propria?.cor || estado.empresa.cor);
  $('#capa').innerHTML = telaCapa(propria, id);
  ligarCapa();
  document.title = 'Recupera: traga de volta quem pediu preço e sumiu';
  return true;
}
$('#janela').addEventListener('close', desenharBarra);
window.addEventListener('hashchange', () => {
  const demo = conferirDemo();
  const entrada = conferirEntrada();
  if (conferirCapa() || demo || entrada) return window.scrollTo(0, 0);
  if ($('#janela').open) $('#janela').close(); if (rota() !== 'conversas') selecionado = null; desenhar({ rolar: true }); window.scrollTo(0, 0); });

setInterval(() => {
  if (document.body.classList.contains('em-demo') || document.body.classList.contains('em-capa')) return;
  if (aberta || document.body.classList.contains('em-entrada')) return;
  M.avancar(estado, agora());
  salvar(estado);
  redesenharComCuidado();
}, 30e3);
setInterval(() => { if (aberta && !document.hidden && EM_PAINEL()) atualizar(); }, 8e3);
document.addEventListener('visibilitychange', () => { if (aberta && !document.hidden) atualizar(); });
/** Não redesenha por cima de quem está digitando. */
function redesenharComCuidado() {
  if ($('#janela').open || document.activeElement?.matches('#tela input, #tela textarea, #tela select') || ['automacoes', 'ajustes'].includes(rota()) || $('.escrever textarea')?.value) desenharBarra(); else desenhar();
}

if (!conferirEntrada()) gravar({ rolar: true });
conferirDemo();
conferirCapa();
sessionStorage.removeItem('recupera:tentativas');
