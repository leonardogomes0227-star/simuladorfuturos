// Telas de Campanhas, Fluxos e Empresas. Recebem o estado e devolvem HTML.
import { DIA, dinheiro } from './modelo.js';
import { esc, dataHora, contagem, icone } from './formato.js';
import { publicos, resultado } from './campanhas.js';
import { metricas, movimentoDoFluxo } from './metricas.js';
import { SEGMENTOS } from './segmentos.js';

export function telaCampanhas(estado, agora) {
  const feitas = estado.campanhas.slice().reverse();
  return `<div><h1>Campanhas</h1><p class="suave">Clientes que já conhecem a sua empresa e estão parados. Quem recebeu mensagem de venda nos últimos 7 dias fica de fora.</p></div>
  <section class="publicos">${publicos(estado, agora).map((g) => `<article class="publico"><div><h2>${esc(g.nome)}</h2><p class="suave">${g.clientes.length} de ${contagem(g.total, 'cliente pode', 'clientes podem')} receber agora</p></div>
    <div class="publico-valor"><b class="num">${dinheiro(g.valor)}</b><span class="suave">${g.rotulo}</span></div>
    <button class="bt forte" data-acao="campanha" data-publico="${g.id}" ${g.clientes.length ? '' : 'disabled'}>Criar campanha</button></article>`).join('')}</section>
  <section class="painel"><h2>Campanhas enviadas</h2>${feitas.length ? `<ul class="lista">${feitas.map((k) => {
    const r = resultado(estado, k);
    return `<li class="campanha"><div><b>${esc(k.nome)}</b><br><span class="suave">${dataHora(k.em)}</span><p class="citacao">${esc(k.texto)}</p></div>
      <dl class="fatos num"><div><dt>enviadas</dt><dd>${k.enviadas}</dd></div><div><dt>voltaram</dt><dd>${r.voltaram}</dd></div><div><dt>vendas</dt><dd>${r.vendas}</dd></div><div><dt>faturado</dt><dd>${dinheiro(r.valor)}</dd></div></dl>
      ${!estado.nuvem && !r.voltaram && k.enviadas && agora - k.em < 7 * DIA ? `<button class="bt" data-acao="respostas" data-campanha="${esc(k.id)}">Simular respostas</button>` : ''}</li>`;
  }).join('')}</ul>` : '<p class="vazio">Nenhuma campanha enviada ainda. Escolha um grupo acima para começar.</p>'}</section>`;
}

const MAPA = [
  ['Entrada', 'De onde a pessoa chega', [['comentario', 'Comentário'], ['story', 'Story'], ['direct', 'Direct'], ['whatsapp', 'WhatsApp'], ['anuncio', 'Anúncio']]],
  ['Memória e atendimento', 'Quem é e o que quer', [['cadastro', 'Cadastro único'], ['atendimento', 'Respostas'], ['midia', 'Áudio e foto'], ['pausa', 'Com a equipe']]],
  ['Recuperação', 'O que traz de volta', [['retomada', 'Retomada'], ['reativacao', 'Reativação'], ['campanha', 'Campanha'], ['pix', 'Pix enviado'], ['venda', 'Venda']]],
  ['Anúncios', 'O que deu dinheiro', [['conversao', 'Venda atribuída']]],
  ['Controle', 'O que você acompanha', [['aviso', 'Falhas'], ['resumo', 'Resumo do dono']]],
];
export function telaFluxos(estado, agora, escolhida) {
  const n = movimentoDoFluxo(estado, agora, 30);
  const lista = estado.execucoes.slice(-40).reverse();
  const atual = lista.find((e) => e.id === escolhida) || lista[0];
  const ativos = new Map((atual?.passos || []).map((p, i) => [p.no, i + 1]));
  return `<div><h1>Fluxos</h1><p class="suave">Tudo que o sistema faz, passo a passo. Escolha uma execução para ver o caminho dela no mapa. Os números são dos últimos 30 dias.</p></div>
  <section class="mapa" aria-label="Mapa do sistema">${MAPA.map(([nome, sub, nos], i) => `<div class="camada c${i}"><header><h2>${nome}</h2><p>${sub}</p></header>${nos.map(([id, r]) => `<div class="no ${ativos.has(id) ? 'aceso' : ''} ${id === 'aviso' && n.aviso ? 'falha' : ''}" ${ativos.has(id) ? `style="--ordem:${ativos.get(id)}"` : ''}><span>${r}</span><b class="num">${n[id]}</b></div>`).join('')}</div>`).join('')}</section>
  <div class="execucoes"><section class="painel"><h2>Execuções</h2>${lista.length ? `<div class="execucao-lista">${lista.map((e) => `<button data-acao="execucao" data-execucao="${esc(e.id)}" ${e === atual ? 'aria-current="true"' : ''}><span class="bola ${e.ok ? '' : 'ruim'}"></span><span><b>${esc(e.gatilho)}</b><br><span class="suave pequeno">${esc(e.passos.at(-1).texto)}</span></span><time class="num suave pequeno">${dataHora(e.em)}</time></button>`).join('')}</div>` : '<p class="vazio">Nenhuma execução ainda. Simule um cliente para ver o caminho dele aqui.</p>'}</section>
  <section class="painel fixo">${atual ? `<div class="cabeca"><h2>${esc(atual.gatilho)}</h2><span class="selo ${atual.ok ? 'verde' : 'erro'}">${atual.ok ? 'Concluída' : 'Com falha'}</span></div><ol class="trilha">${atual.passos.map((p) => `<li>${esc(p.texto)}</li>`).join('')}</ol>${atual.clienteId ? `<div><button class="bt" data-acao="abrir" data-id="${esc(atual.clienteId)}">Abrir conversa</button></div>` : ''}` : '<p class="vazio">Escolha uma execução.</p>'}</section></div>`;
}

/** `empresas`: [{id, estado, aberta}] */
export function telaEmpresas(empresas) {
  const linhas = empresas.map((e) => ({ ...e, m: metricas(e.estado, e.estado.agora, 30), falhas: Object.values(e.estado.integracoes).filter((x) => !x).length, esperando: e.estado.clientes.filter((c) => c.precisaHumano).length }));
  const soma = (f) => linhas.reduce((t, l) => t + f(l), 0);
  return `<div class="cabeca"><div><h1>Empresas</h1><p class="suave">A sua visão: todos os clientes que você atende, em um lugar só.</p></div><button class="bt forte" data-acao="personalizar">Preparar para um cliente</button></div>
  <dl class="fatos grandes num"><div><dt>sua receita por mês</dt><dd>${dinheiro(soma((l) => l.estado.empresa.mensalidade))}</dd></div><div><dt>recuperado para os clientes em 30 dias</dt><dd>${dinheiro(soma((l) => l.m.recuperado))}</dd></div><div><dt>empresas com falha agora</dt><dd>${linhas.filter((l) => l.falhas).length}</dd></div></dl>
  <section class="painel"><div class="rolagem"><table class="empresas num"><thead><tr><th>Empresa</th><th>Situação</th><th class="dir">Mensalidade</th><th class="dir">Recuperado</th><th class="dir">Para cada R$ 1 pago</th><th></th></tr></thead><tbody>${linhas.map((l) => `<tr><td><b>${esc(l.estado.empresa.nome)}</b><br><span class="suave pequeno">${l.id ? SEGMENTOS[l.id].rotulo : 'Seus dados'}</span></td>
    <td>${l.falhas ? '<span class="selo erro">Canal fora do ar</span>' : '<span class="selo verde">Funcionando</span>'}${l.esperando ? `<br><span class="suave pequeno">${contagem(l.esperando, 'cliente esperando', 'clientes esperando')}</span>` : ''}</td>
    <td class="dir">${l.estado.empresa.mensalidade ? dinheiro(l.estado.empresa.mensalidade) : 'Sem valor'}</td><td class="dir">${dinheiro(l.m.recuperado)}</td><td class="dir">${l.estado.empresa.mensalidade ? dinheiro(l.m.recuperado / l.estado.empresa.mensalidade) : ''}</td>
    <td class="dir">${l.aberta ? '<span class="suave">Aberta</span>' : `<button class="bt" data-acao="abrir-empresa" data-empresa="${l.id}">Abrir</button>`}</td></tr>`).join('')}</tbody></table></div>
  <p class="suave pequeno">Empresas, valores e mensalidades são fictícios. A mensalidade da empresa aberta muda em Ajustes.</p></section>`;
}

/** Foto simulada dentro da conversa. */
export const foto = (nome) => `<span class="foto">${icone('foto')}<span>Foto recebida${nome ? `<br><b>Reconheceu: ${esc(nome)}</b>` : ''}</span></span>`;
export const audio = (texto) => `<span class="audio" aria-label="Áudio">${icone('audio')}<i></i></span>${texto ? `<p class="transcricao">${esc(texto)}</p>` : ''}`;
