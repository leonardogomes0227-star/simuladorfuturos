// Campanhas: escolher um grupo de clientes, mandar uma mensagem e medir o que voltou.
import { DIA, preencher } from './modelo.js';
import { escolherCanal } from './canais.js';
import { enviar, dadosTexto, dentroDoHorario, receber, registrarVenda, rastrear, avancar } from './motor.js';

const INTERVALO = 7 * DIA; // ninguém recebe duas mensagens de venda na mesma semana

export function publicos(estado, agora) {
  const total = (c) => estado.vendas.filter((v) => v.clienteId === c.id).reduce((s, v) => s + v.valor, 0);
  const dias = estado.regras.reativacao.passos[0]?.dias || 30;
  const compradores = estado.clientes.filter((c) => c.etapa === 'comprou').sort((a, b) => total(b) - total(a));
  const grupos = [
    { id: 'esfriaram', nome: 'Pediram preço e não compraram', texto: 'Oi, {nome}! Você perguntou sobre {produto} e ficou no ar. Ainda posso te ajudar?', rotulo: 'em orçamentos parados', lista: estado.clientes.filter((c) => c.etapa === 'esfriou'), valor: (c) => c.valorOrcamento },
    { id: 'inativos', nome: `Não compram há mais de ${dias} dias`, texto: 'Oi, {nome}! Faz um tempo que você não passa na {empresa}. Quer ver as novidades?', rotulo: 'já gastos na loja', lista: compradores.filter((c) => agora - c.ultimaCompraEm > dias * DIA), valor: total },
    { id: 'melhores', nome: 'Quem mais comprou', texto: '{nome}, você está entre nossos melhores clientes. Quer ver em primeira mão o que chegou?', rotulo: 'já gastos na loja', lista: compradores.slice(0, 10), valor: total },
  ];
  return grupos.map(({ lista, valor, ...g }) => {
    const recente = (c) => estado.mensagens.some((m) => m.clienteId === c.id && m.motivo && agora - m.em < INTERVALO);
    const podem = lista.filter((c) => !c.saiu && !c.pausado && !recente(c) && escolherCanal(c, agora));
    return { ...g, total: lista.length, clientes: podem, valor: podem.reduce((s, c) => s + (valor(c) || 0), 0) };
  });
}

export function disparar(estado, idPublico, texto, agora) {
  avancar(estado, agora);
  const g = publicos(estado, agora).find((p) => p.id === idPublico);
  if (!texto.trim()) return { erro: 'Escreva a mensagem da campanha.' };
  if (!g?.clientes.length) return { erro: 'Ninguém deste grupo pode receber mensagem agora.' };
  if (dentroDoHorario(estado, agora) !== agora) return { erro: `Fora do horário de envio, das ${estado.regras.horario.inicio}h às ${estado.regras.horario.fim}h. Avance o relógio ou mude em Regras.` };
  const campanha = { id: `k${++estado.seq}`, nome: g.nome, texto: texto.trim(), em: agora, enviadas: 0 };
  estado.campanhas.push(campanha);
  for (const c of g.clientes) {
    const via = escolherCanal(c, agora);
    const m = enviar(estado, c, { texto: preencher(campanha.texto, dadosTexto(estado, c)), em: agora, motivo: 'campanha', campanhaId: campanha.id, base: via.modelo ? campanha.texto : undefined, ...via });
    if (m.status === 'enviada') campanha.enviadas++;
    c.ultimoToque = { tipo: 'campanha', em: agora, campanhaId: campanha.id };
  }
  rastrear(estado, { clienteId: null, gatilho: `Campanha: ${g.nome}`, em: agora, ok: campanha.enviadas === g.clientes.length, passos: [
    { no: 'cadastro', texto: `Separou ${g.clientes.length} de ${g.total} clientes que podem receber` },
    { no: 'campanha', texto: `Enviou ${campanha.enviadas} mensagens` },
  ] });
  return { campanha };
}

export function resultado(estado, campanha) {
  const vendas = estado.vendas.filter((v) => v.campanhaId === campanha.id);
  return { voltaram: estado.retornos.filter((r) => r.campanhaId === campanha.id).length, vendas: vendas.length, valor: vendas.reduce((s, v) => s + v.valor, 0) };
}

/** Só para demonstração: 1 em cada 5 responde, e metade desses compra. */
export function simularRespostas(estado, idCampanha, agora, fechar = 'Vou levar') {
  const alvos = estado.clientes.filter((c) => c.ultimoToque?.campanhaId === idCampanha && c.telefone);
  let n = 0;
  for (const [i, c] of alvos.entries()) {
    if (i % 5) continue;
    const p = estado.produtos.find((x) => x.id === c.produtoId) || estado.produtos[i % Math.max(1, estado.produtos.length)];
    if (!p) break;
    const base = { origem: 'whatsapp', telefone: c.telefone };
    if (receber(estado, { ...base, texto: `${p.nome}: quanto custa?` }, agora).erro) break;
    if (n++ % 2 === 0 && c.valorOrcamento) {
      receber(estado, { ...base, texto: fechar }, agora);
      registrarVenda(estado, c.id, c.valorOrcamento, agora);
    }
  }
  return n;
}
