// Números do painel e do resumo semanal. Tudo sai das mesmas listas, então sempre bate.
import { DIA, ETAPAS, ORIGENS, dinheiro } from './modelo.js';

const soma = (vendas) => vendas.reduce((t, v) => t + v.valor, 0);

export function metricas(estado, agora, dias) {
  const no = (em) => em > agora - dias * DIA && em <= agora;
  const vendas = estado.vendas.filter((v) => no(v.em));
  const recuperadas = vendas.filter((v) => v.recuperada);
  // Taxa de resposta: de quem escreveu no período, quantos receberam resposta depois.
  const escreveu = new Map();
  for (const m of estado.mensagens) if (m.autor === 'cliente' && no(m.em)) escreveu.set(m.clienteId, Math.max(m.em, escreveu.get(m.clienteId) || 0));
  const respondidos = [...escreveu].filter(([id, em]) => estado.mensagens.some((m) => m.clienteId === id && m.autor !== 'cliente' && m.status === 'enviada' && m.em >= em)).length;
  return {
    novos: estado.clientes.filter((c) => no(c.criadoEm) && c.origem.tipo !== 'importado').length,
    voltaram: new Set(estado.retornos.filter((r) => no(r.em)).map((r) => r.clienteId)).size,
    vendas: vendas.length,
    faturamento: soma(vendas),
    vendasRecuperadas: recuperadas.length,
    recuperado: soma(recuperadas),
    porFollowup: soma(recuperadas.filter((v) => v.recuperada === 'followup')),
    porReativacao: soma(recuperadas.filter((v) => v.recuperada === 'reativacao')),
    taxaResposta: escreveu.size ? respondidos / escreveu.size : null,
  };
}

export const funil = (estado) => Object.entries(ETAPAS).map(([etapa, nome]) => {
  const lista = estado.clientes.filter((c) => c.etapa === etapa);
  return { etapa, nome, quantos: lista.length };
});

export function porOrigem(estado, agora, dias) {
  const no = (em) => em > agora - dias * DIA && em <= agora;
  const linhas = new Map();
  for (const c of estado.clientes) {
    const novo = no(c.criadoEm) && c.origem.tipo !== 'importado';
    const vendas = estado.vendas.filter((v) => v.clienteId === c.id && no(v.em));
    if (!novo && !vendas.length) continue;
    const chave = `${c.origem.tipo}|${c.origem.detalhe}`;
    const l = linhas.get(chave) || { tipo: ORIGENS[c.origem.tipo], detalhe: c.origem.detalhe, contatos: 0, vendas: 0, valor: 0 };
    l.contatos += novo ? 1 : 0;
    l.vendas += vendas.length;
    l.valor += soma(vendas);
    linhas.set(chave, l);
  }
  return [...linhas.values()].sort((a, b) => b.valor - a.valor || b.contatos - a.contatos);
}

export function textoResumo(estado, agora) {
  const m = metricas(estado, agora, 7);
  return [
    `Resumo da semana: ${estado.empresa.nome}`,
    '',
    `Novos contatos: ${m.novos}`,
    `Clientes que voltaram a responder: ${m.voltaram}`,
    `Vendas fechadas: ${m.vendas} (${dinheiro(m.faturamento)})`,
    `Vendas recuperadas: ${m.vendasRecuperadas} (${dinheiro(m.recuperado)})`,
    `Taxa de resposta: ${m.taxaResposta === null ? 'sem mensagens' : `${Math.round(m.taxaResposta * 100)}%`}`,
  ].join('\n');
}
