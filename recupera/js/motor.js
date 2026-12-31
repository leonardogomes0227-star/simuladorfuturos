// Regras do sistema: entrada, cadastro único, retomada, reativação, pausa e venda.
// Funções sem DOM que alteram o `estado` recebido; o horário sempre vem de fora.
import { HORA, DIA, INTENCOES, ORIGENS, contem, normalizarTelefone, normalizarInstagram, preencher, dinheiro, deslocamento } from './modelo.js';
import { responder, pediuParaSair, acharProduto, resumoPedido } from './atendente.js';
import { entregar, escolherCanal } from './canais.js';
import { textoResumo } from './metricas.js';

const JANELA_RECUPERACAO = 7 * DIA; // venda até 7 dias depois do retorno conta como recuperada

const novoId = (estado, prefixo) => `${prefixo}${++estado.seq}`;
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function novoCodigo(estado) {
  let codigo;
  do codigo = [...crypto.getRandomValues(new Uint8Array(6))].map((n) => LETRAS[n % LETRAS.length]).join('');
  while (estado.clientes.some((c) => c.codigo === codigo));
  return codigo;
}

export const acharCliente = (estado, id) => estado.clientes.find((c) => c.id === id);
export const mensagensDe = (estado, id) => estado.mensagens.filter((m) => m.clienteId === id).sort((a, b) => a.em - b.em);

export function avisar(estado, nivel, texto, agora, clienteId = null) {
  estado.avisos.push({ id: novoId(estado, 'a'), nivel, texto, em: agora, clienteId, lido: nivel === 'info' });
}

/** Guarda o caminho de cada execução: é o que a tela Fluxos mostra. */
export function rastrear(estado, execucao) {
  estado.execucoes.push({ id: novoId(estado, 'e'), ok: true, ...execucao });
  if (estado.execucoes.length > 200) estado.execucoes.shift();
}

function criarCliente(estado, dados, agora) {
  const c = {
    id: novoId(estado, 'c'), codigo: novoCodigo(estado),
    nome: '', instagram: '', telefone: '',
    ig: '', wa: '', // identificadores da Meta; desde 2026 o WhatsApp pode não informar o número
    origem: { tipo: 'whatsapp', detalhe: '' },
    canal: 'whatsapp', etapa: 'novo', produtoId: null, valorOrcamento: 0,
    criadoEm: agora, ultimaInteracaoEm: agora, janela: { instagram: 0, whatsapp: 0 },
    silencioDesde: null, passoFollowup: 0, semPermissao: false,
    ultimaCompraEm: null, passoReativacao: 0,
    ultimoToque: null, recuperacao: null,
    pausado: false, pausadoAte: null, precisaHumano: '', saiu: false,
    ...dados,
  };
  estado.clientes.push(c);
  return c;
}

/** Junta dois cadastros da mesma pessoa. O mais antigo fica, com a origem dele. */
export function unir(estado, a, b, agora) {
  if (a === b) return a;
  const [fica, sai] = a.criadoEm <= b.criadoEm ? [a, b] : [b, a];
  const recente = a.ultimaInteracaoEm >= b.ultimaInteracaoEm ? a : b;
  const juntos = {
    nome: fica.nome || sai.nome,
    instagram: fica.instagram || sai.instagram,
    telefone: fica.telefone || sai.telefone,
    ig: fica.ig || sai.ig,
    wa: fica.wa || sai.wa,
    anuncio: recente.anuncio || fica.anuncio || sai.anuncio,
    janela: { instagram: Math.max(a.janela.instagram, b.janela.instagram), whatsapp: Math.max(a.janela.whatsapp, b.janela.whatsapp) },
    ultimaCompraEm: Math.max(a.ultimaCompraEm || 0, b.ultimaCompraEm || 0) || null,
    passoReativacao: Math.max(a.passoReativacao, b.passoReativacao),
    produtoId: recente.produtoId || fica.produtoId || sai.produtoId,
    valorOrcamento: recente.valorOrcamento || fica.valorOrcamento || sai.valorOrcamento,
    recuperacao: a.recuperacao || b.recuperacao,
    ultimoToque: a.ultimoToque || b.ultimoToque,
    pausado: a.pausado || b.pausado,
    pausadoAte: a.pausado && b.pausado ? recente.pausadoAte : a.pausadoAte || b.pausadoAte,
    precisaHumano: a.precisaHumano || b.precisaHumano,
    saiu: a.saiu || b.saiu,
  };
  for (const k of ['etapa', 'canal', 'silencioDesde', 'passoFollowup', 'semPermissao', 'ultimaInteracaoEm']) juntos[k] = recente[k];
  Object.assign(fica, juntos);
  for (const lista of ['mensagens', 'vendas', 'retornos', 'conversoes', 'avisos', 'execucoes']) {
    for (const item of estado[lista]) if (item.clienteId === sai.id) item.clienteId = fica.id;
  }
  estado.clientes = estado.clientes.filter((c) => c !== sai);
  avisar(estado, 'info', `Dois cadastros de ${rotulo(fica)} viraram um só.`, agora, fica.id);
  return fica;
}

export const rotulo = (c) => c.nome || (c.instagram ? `@${c.instagram}` : c.telefone) || 'Sem nome';

function identificar(estado, e, agora) {
  const telefone = normalizarTelefone(e.telefone);
  const instagram = normalizarInstagram(e.instagram);
  const codigo = e.canal === 'whatsapp' && /c[oó]d\.?\s*([A-Z0-9]{6})\b/i.exec(e.texto || '')?.[1].toUpperCase();
  const achados = [
    e.ig && estado.clientes.find((c) => c.ig === e.ig),
    e.wa && estado.clientes.find((c) => c.wa === e.wa),
    instagram && estado.clientes.find((c) => c.instagram === instagram),
    telefone && estado.clientes.find((c) => c.telefone === telefone),
    // O código só liga a um cadastro que ainda não tem telefone.
    codigo && estado.clientes.find((c) => c.codigo === codigo && (!c.telefone || c.telefone === telefone)),
  ].filter(Boolean);
  let cliente = achados[0];
  for (const outro of achados.slice(1)) cliente = unir(estado, cliente, outro, agora);
  if (!cliente) cliente = criarCliente(estado, { origem: { tipo: e.origem, detalhe: e.detalhe || '' }, canal: e.canal }, agora);
  cliente.nome ||= String(e.nome || '').trim();
  cliente.instagram ||= instagram;
  cliente.telefone ||= telefone;
  if (e.ig) cliente.ig = e.ig;
  if (e.wa) cliente.wa = e.wa;
  if (e.anuncio) cliente.anuncio = e.anuncio; // clique no anúncio, para devolver a venda à Meta
  return cliente;
}

export const dadosTexto = (estado, c) => {
  const numero = normalizarTelefone(estado.empresa.telefone);
  return {
    nome: c.nome.split(' ')[0],
    empresa: estado.empresa.nome,
    produto: estado.produtos.find((p) => p.id === c.produtoId)?.nome || 'o que você viu',
    valor: dinheiro(c.valorOrcamento),
    link: `https://wa.me/${numero}?text=${encodeURIComponent(`Oi! Vim do Instagram (cód. ${c.codigo})`)}`,
  };
};

function registrar(estado, c, m) {
  const msg = { id: novoId(estado, 'm'), clienteId: c.id, formato: 'texto', modelo: false, publica: false, status: 'recebida', ...m };
  for (const k of Object.keys(msg)) if (msg[k] === undefined) delete msg[k];
  estado.mensagens.push(msg);
  c.ultimaInteracaoEm = m.em;
  return msg;
}

export function enviar(estado, c, m) {
  const msg = registrar(estado, c, { autor: 'automacao', ...m });
  msg.status = entregar(estado, msg).ok ? 'enviada' : 'falhou';
  if (estado.nuvem && msg.status === 'enviada') msg.pendente = true; // o servidor entrega e confirma
  if (msg.status === 'falhou') avisar(estado, 'erro', `Mensagem para ${rotulo(c)} não saiu: ${m.canal === 'whatsapp' ? 'WhatsApp' : 'Instagram'} fora do ar. Ela vai sozinha quando a conexão voltar.`, m.em, c.id);
  return msg;
}

/** Entrada única: comentário, Story, Direct, WhatsApp ou clique em anúncio. */
export function receber(estado, evento, agora) {
  const e = { formato: 'texto', texto: '', origem: 'whatsapp', ...evento };
  e.canal = e.canal || (['comentario', 'story', 'direct'].includes(e.origem) ? 'instagram' : 'whatsapp');
  if (!normalizarInstagram(e.instagram) && !normalizarTelefone(e.telefone) && !e.ig && !e.wa) return { erro: 'Informe o @ do Instagram ou um telefone com DDD.' };
  if (e.canal === 'whatsapp' && !normalizarTelefone(e.telefone) && !e.wa) return { erro: 'Para chegar pelo WhatsApp, informe um telefone com DDD.' };
  if (e.canal === 'instagram' && !normalizarInstagram(e.instagram) && !e.ig) return { erro: 'Para chegar pelo Instagram, informe o @ da pessoa.' };
  // Em uma loja real a mensagem já chegou: registra, e a resposta espera o canal voltar.
  if (!estado.nuvem && !estado.integracoes[e.canal]) return { erro: `O ${e.canal === 'whatsapp' ? 'WhatsApp' : 'Instagram'} está desconectado. Reconecte em Ajustes.` };
  avancar(estado, agora);
  const antes = { clientes: estado.clientes.length, mensagens: estado.mensagens.length };
  const r = e.origem === 'comentario' ? receberComentario(estado, e, agora) : receberMensagem(estado, e, agora);
  if (r.cliente) rastrearEntrada(estado, e, r.cliente, antes, agora);
  return r;
}

function rastrearEntrada(estado, e, c, antes, agora) {
  const novas = estado.mensagens.slice(antes.mensagens);
  const respostas = novas.filter((m) => m.autor === 'automacao');
  const { intencao } = novas[0];
  const n = estado.clientes.length - antes.clientes;
  const passos = [
    { no: e.origem, texto: `${ORIGENS[e.origem]}${e.detalhe ? `: ${e.detalhe}` : ''}` },
    { no: 'cadastro', texto: n > 0 ? 'Criou o cadastro' : n < 0 ? 'Juntou dois cadastros da mesma pessoa' : 'Reconheceu a pessoa' },
  ];
  if (e.formato !== 'texto') passos.push({ no: 'midia', texto: e.formato === 'audio' ? 'Transcreveu o áudio' : 'Analisou a foto' });
  if (intencao) passos.push({ no: 'atendimento', texto: `Entendeu: ${INTENCOES[intencao].toLowerCase()}` });
  if (respostas.length) passos.push({ no: intencao === 'fechar' ? 'pix' : 'atendimento', texto: intencao === 'fechar' ? 'Mandou o resumo e o Pix' : e.origem === 'comentario' ? 'Respondeu no comentário e no Direct' : 'Respondeu na hora' });
  if (c.precisaHumano) passos.push({ no: 'pausa', texto: `Chamou uma pessoa: ${c.precisaHumano.toLowerCase()}` });
  else if (c.silencioDesde === agora) {
    const a = proximaAcao(estado, c);
    if (a?.tipo === 'followup' && escolherCanal(c, a.quando)) passos.push({ no: 'retomada', texto: `Programou a retomada para daqui a ${Math.max(1, Math.round((a.quando - agora) / HORA))}h, se não responder` });
  }
  rastrear(estado, { clienteId: c.id, gatilho: rotulo(c), em: agora, ok: respostas.every((m) => m.status !== 'falhou'), passos });
}

function receberComentario(estado, e, agora) {
  const { comentario, ponte } = estado.regras;
  if (!comentario.ativo || !contem(e.texto, comentario.palavras)) {
    return { ignorado: 'Comentário sem palavra-chave: nada foi enviado e nenhum cadastro foi criado.' };
  }
  const c = identificar(estado, e, agora);
  registrar(estado, c, { autor: 'cliente', canal: 'instagram', texto: e.texto, em: agora, publica: true, contexto: e.detalhe });
  if (c.saiu || c.pausado) return { cliente: c };
  const produto = acharProduto(estado, `${e.texto} ${e.detalhe || ''}`);
  if (produto) c.produtoId = produto.id;
  c.canal = 'instagram';
  enviar(estado, c, { canal: 'instagram', texto: comentario.publica, em: agora, publica: true, comentarioId: e.comentarioId });
  let texto = preencher(comentario.direct, dadosTexto(estado, c));
  if (podePonte(estado, c)) texto += `\n\n${preencher(ponte.texto, dadosTexto(estado, c))}`;
  enviar(estado, c, { canal: 'instagram', texto, em: agora, comentarioId: e.comentarioId });
  if (c.etapa === 'esfriou') c.etapa = 'novo';
  comecarSilencio(c, agora);
  return { cliente: c };
}

const podePonte = (estado, c) => estado.regras.ponte.ativo && !c.telefone && !c.wa && !!normalizarTelefone(estado.empresa.telefone);

function comecarSilencio(c, agora) {
  c.silencioDesde = agora;
  c.passoFollowup = 0;
  c.semPermissao = false;
}

function receberMensagem(estado, e, agora) {
  const c = identificar(estado, e, agora);
  const primeiraNoDirect = e.canal === 'instagram' && !c.janela.instagram;
  const entrada = registrar(estado, c, { autor: 'cliente', canal: e.canal, texto: e.texto, formato: e.formato, foto: e.produtoId || '', em: agora, contexto: e.origem === 'story' ? e.detalhe || 'Story' : '' });
  c.canal = e.canal;
  c.janela[e.canal] = agora;
  const toque = c.ultimoToque;
  Object.assign(c, { silencioDesde: null, passoFollowup: 0, semPermissao: false, ultimoToque: null });

  if (c.saiu) { // quem pediu para sair só volta a receber automação se uma pessoa religar
    c.precisaHumano = 'Tinha pedido para não receber mensagens e escreveu de novo';
    return { cliente: c };
  }
  if (e.formato === 'texto' && pediuParaSair(e.texto)) {
    c.saiu = true;
    entrada.intencao = 'sair';
    enviar(estado, c, { canal: e.canal, texto: 'Tudo bem, não vou mais te mandar mensagens. Se precisar, é só chamar.', em: agora });
    return { cliente: c };
  }
  if (toque) {
    c.recuperacao = { tipo: toque.tipo, em: agora, campanhaId: toque.campanhaId || null };
    estado.retornos.push({ clienteId: c.id, tipo: toque.tipo, em: agora, campanhaId: toque.campanhaId || null });
  }
  if (c.etapa === 'novo' || c.etapa === 'esfriou') c.etapa = 'conversando';
  if (c.pausado || !estado.regras.atendimento.ativo) {
    c.precisaHumano = 'Está esperando a sua resposta';
    c.pausadoAte = null; // a automação não volta sozinha com cliente esperando uma pessoa
    return { cliente: c };
  }

  const contexto = e.detalhe && acharProduto(estado, e.detalhe);
  if (contexto && !c.produtoId) c.produtoId = contexto.id;
  const r = responder(estado, c, e);
  entrada.intencao = r.intencao;
  if (r.produto) c.produtoId = r.produto.id;
  if (r.intencao === 'preco') Object.assign(c, { etapa: 'orcamento', valorOrcamento: r.produto.preco });
  if (r.intencao === 'fechar') {
    if (acharProduto(estado, e.texto) || !c.valorOrcamento) c.valorOrcamento = r.produto.preco;
    c.etapa = 'pagamento';
  }
  if (r.humano) Object.assign(c, { pausado: true, pausadoAte: null, precisaHumano: r.humano });
  let texto = r.texto;
  if (primeiraNoDirect && !r.humano && podePonte(estado, c)) texto += `\n\n${preencher(estado.regras.ponte.texto, dadosTexto(estado, c))}`;
  enviar(estado, c, { canal: e.canal, texto, em: agora });
  if (!r.humano && !r.encerra) comecarSilencio(c, agora);
  return { cliente: c };
}

/** Uma pessoa respondeu: a automação silencia por algumas horas. */
export function responderManual(estado, id, texto, agora) {
  const c = acharCliente(estado, id);
  if (!texto.trim()) return { erro: 'Escreva a mensagem antes de enviar.' };
  const via = escolherCanal(c, agora, { humano: true });
  if (!via) return { erro: 'O Instagram não deixa mandar outra mensagem até a pessoa responder, e não há telefone no cadastro.' };
  if (estado.nuvem && via.modelo) return { erro: 'Passou de 24h da última mensagem da pessoa. A Meta só aceita um texto já aprovado: use Campanhas.' };
  enviar(estado, c, { autor: 'humano', texto: texto.trim(), em: agora, ...via });
  pausar(estado, id, agora, estado.regras.pausaHoras);
  c.precisaHumano = '';
  comecarSilencio(c, agora);
  return { cliente: c };
}

export const acharPorContato = (estado, { ig, wa, telefone }) => {
  const tel = normalizarTelefone(telefone);
  return estado.clientes.find((c) => (ig && c.ig === ig) || (wa && c.wa === wa) || (tel && c.telefone === tel));
};

/** A equipe respondeu pelo aplicativo do Instagram ou do WhatsApp: registra e silencia a automação. */
export function respostaDeFora(estado, { canal, texto, ...contato }, agora) {
  const c = acharPorContato(estado, contato);
  if (!c) return { ignorado: 'Conversa que não passou pelo sistema.' };
  registrar(estado, c, { autor: 'humano', canal, texto, em: agora, status: 'enviada' });
  pausar(estado, c.id, agora, estado.regras.pausaHoras);
  c.precisaHumano = '';
  comecarSilencio(c, agora);
  return { cliente: c };
}

export function pausar(estado, id, agora, horas = null) {
  Object.assign(acharCliente(estado, id), { pausado: true, pausadoAte: horas ? agora + horas * HORA : null });
}

export function retomar(estado, id, agora) {
  const c = acharCliente(estado, id);
  Object.assign(c, { pausado: false, pausadoAte: null, precisaHumano: '', saiu: false });
  if (c.silencioDesde) c.silencioDesde = agora;
}

export function enviarCobranca(estado, id, valor, agora) {
  const c = acharCliente(estado, id);
  if (!(valor > 0)) return { erro: 'Informe um valor maior que zero.' };
  if (!estado.empresa.pix) return { erro: 'Cadastre a chave Pix em Ajustes antes de cobrar.' };
  const item = estado.produtos.find((p) => p.id === c.produtoId)?.nome || 'Pedido';
  const r = responderManual(estado, id, resumoPedido(estado, item, valor), agora);
  if (!r.erro) Object.assign(c, { etapa: 'pagamento', valorOrcamento: valor });
  return r;
}

export function registrarVenda(estado, id, valor, agora) {
  const c = acharCliente(estado, id);
  if (!(valor > 0)) return { erro: 'Informe um valor maior que zero.' };
  const recuperada = c.recuperacao && agora - c.recuperacao.em <= JANELA_RECUPERACAO ? c.recuperacao.tipo : null;
  const venda = { id: novoId(estado, 'v'), clienteId: id, valor, em: agora, recuperada, campanhaId: recuperada ? c.recuperacao.campanhaId : null, produtoId: c.produtoId };
  estado.vendas.push(venda);
  if (!['whatsapp', 'importado'].includes(c.origem.tipo)) {
    estado.conversoes.push({ id: novoId(estado, 'x'), clienteId: id, vendaId: venda.id, evento: 'Purchase', valor, em: agora, status: 'na fila' });
  }
  Object.assign(c, {
    etapa: 'comprou', ultimaCompraEm: agora, passoReativacao: 0, valorOrcamento: 0,
    silencioDesde: null, passoFollowup: 0, recuperacao: null, ultimoToque: null,
    pausado: false, pausadoAte: null, precisaHumano: '',
  });
  const passos = [{ no: 'venda', texto: `Venda de ${dinheiro(valor)}${recuperada ? ', recuperada pela automação' : ''}` }];
  if (estado.conversoes.at(-1)?.vendaId === venda.id) passos.push({ no: 'conversao', texto: `Ligou a venda a ${c.origem.detalhe || ORIGENS[c.origem.tipo]}` });
  rastrear(estado, { clienteId: id, gatilho: rotulo(c), em: agora, passos });
  const via = !c.saiu && escolherCanal(c, agora);
  if (via && !via.modelo) enviar(estado, c, { texto: 'Pagamento confirmado! Obrigado pela confiança. 💚', em: agora, ...via });
  return { cliente: c, venda };
}

export function adicionarAntigo(estado, { nome, telefone, compraEm, valor }, agora) {
  const tel = normalizarTelefone(telefone);
  if (!tel) return { erro: 'Informe um telefone com DDD.' };
  if (estado.clientes.some((c) => c.telefone === tel)) return { erro: 'Já existe um cliente com esse telefone.' };
  if (!compraEm || compraEm > agora) return { erro: 'Informe a data da última compra, no passado.' };
  const c = criarCliente(estado, {
    nome: String(nome || '').trim(), telefone: tel, origem: { tipo: 'importado', detalhe: '' },
    etapa: 'comprou', ultimaCompraEm: compraEm, criadoEm: compraEm, ultimaInteracaoEm: compraEm,
  }, agora);
  if (valor > 0) estado.vendas.push({ id: novoId(estado, 'v'), clienteId: c.id, valor, em: compraEm, recuperada: null, produtoId: null });
  return { cliente: c };
}

export function editarCliente(estado, id, dados, agora) {
  const c = acharCliente(estado, id);
  const telefone = normalizarTelefone(dados.telefone);
  const instagram = normalizarInstagram(dados.instagram);
  if (dados.telefone?.trim() && !telefone) return { erro: 'Telefone inválido. Use DDD + número.' };
  if (!telefone && !instagram) return { erro: 'Deixe pelo menos o @ ou o telefone.' };
  const outros = estado.clientes.filter((o) => o !== c && ((telefone && o.telefone === telefone) || (instagram && o.instagram === instagram)));
  if (outros.length && !dados.confirmarUniao) return { duplicado: outros[0] };
  Object.assign(c, { nome: dados.nome.trim(), telefone, instagram });
  let final = c;
  for (const o of outros) final = unir(estado, final, o, agora);
  return { cliente: final };
}

export function excluirCliente(estado, id) {
  for (const lista of ['mensagens', 'vendas', 'retornos', 'conversoes', 'avisos', 'execucoes']) estado[lista] = estado[lista].filter((i) => i.clienteId !== id);
  estado.clientes = estado.clientes.filter((c) => c.id !== id);
}

/** Liga ou desliga um canal. Ao religar, reenvia o que ficou parado. */
export function mudarIntegracao(estado, canal, ligada, agora) {
  estado.integracoes[canal] = ligada;
  const nome = canal === 'whatsapp' ? 'WhatsApp' : 'Instagram';
  rastrear(estado, { clienteId: null, gatilho: nome, em: agora, ok: ligada, passos: [{ no: 'aviso', texto: ligada ? 'Conexão voltou, reenviando o que ficou parado' : 'Conexão caiu, aviso enviado ao responsável' }] });
  if (!ligada) return avisar(estado, 'erro', `${nome} desconectou.`, agora);
  let n = 0;
  for (const m of estado.mensagens) {
    if (m.canal !== canal || m.status !== 'falhou') continue;
    const c = acharCliente(estado, m.clienteId);
    // Mensagem automática perde o sentido se o cliente saiu, foi pausado ou já escreveu de novo.
    const velha = m.autor === 'automacao' && (c.saiu || c.pausado || c.janela[canal] > m.em);
    m.status = velha ? 'cancelada' : 'enviada';
    if (!velha) { m.em = agora; n++; if (estado.nuvem) m.pendente = true; }
  }
  avisar(estado, 'info', n ? `${nome} voltou. ${n} ${n === 1 ? 'mensagem parada foi enviada' : 'mensagens paradas foram enviadas'}.` : `${nome} conectado.`, agora);
}

// ---------- Agenda ----------

export function dentroDoHorario(estado, quando) {
  const { inicio, fim } = estado.regras.horario;
  const fuso = deslocamento(estado, quando);
  const d = new Date(quando + fuso);
  if (d.getUTCHours() >= inicio && d.getUTCHours() < fim) return quando;
  if (d.getUTCHours() >= fim) d.setUTCDate(d.getUTCDate() + 1);
  d.setUTCHours(inicio, 0, 0, 0);
  return d.getTime() - fuso;
}

/** Próximo passo automático de um cliente, ou null. */
export function proximaAcao(estado, c) {
  if (c.saiu) return null;
  if (c.pausado) return c.pausadoAte ? { tipo: 'retomar', quando: Math.max(c.pausadoAte, estado.processadoAte) } : null;
  const { followup, reativacao } = estado.regras;
  const passo = (tipo, regra, atual, base, unidade) => {
    if (!regra.ativo || atual >= regra.passos.length) return null;
    const hora = (i) => dentroDoHorario(estado, Math.max(base + unidade(regra.passos[i]), estado.processadoAte));
    let i = atual;
    // Se dois passos cairiam juntos, manda só o mais recente.
    while (i + 1 < regra.passos.length && hora(i + 1) <= hora(i)) i++;
    return { tipo, passo: i, quando: hora(i) };
  };
  if (c.etapa === 'comprou') return passo('reativacao', reativacao, c.passoReativacao, c.ultimaCompraEm, (p) => p.dias * DIA);
  if (!c.silencioDesde || c.etapa === 'esfriou') return null;
  const envio = passo('followup', followup, c.passoFollowup, c.silencioDesde, (p) => p.horas * HORA);
  if (envio) return envio;
  const ultimo = followup.passos.at(-1)?.horas || 0;
  return { tipo: 'encerrar', quando: Math.max(c.silencioDesde + ultimo * HORA + DIA, estado.processadoAte) };
}

function executar(estado, c, acao) {
  const agora = acao.quando;
  if (acao.tipo === 'retomar') return Object.assign(c, { pausado: false, pausadoAte: null });
  if (acao.tipo === 'encerrar') return Object.assign(c, { etapa: 'esfriou', silencioDesde: null });
  const regra = estado.regras[acao.tipo];
  const campo = acao.tipo === 'followup' ? 'passoFollowup' : 'passoReativacao';
  // Já recebeu uma campanha há pouco: pula este passo para não insistir.
  if (acao.tipo === 'reativacao' && c.ultimoToque && agora - c.ultimoToque.em < 7 * DIA) { c[campo] = acao.passo + 1; return undefined; }
  const via = escolherCanal(c, agora);
  if (!via) {
    c.semPermissao = true;
    c[campo] = regra.passos.length;
    return avisar(estado, 'info', `Não dá para chamar ${rotulo(c)} de novo: falta responder no Direct ou ter telefone.`, agora, c.id);
  }
  const msg = enviar(estado, c, { texto: preencher(regra.passos[acao.passo].texto, dadosTexto(estado, c)), em: agora, motivo: acao.tipo, base: via.modelo ? regra.passos[acao.passo].texto : undefined, ...via });
  c[campo] = acao.passo + 1;
  c.ultimoToque = { tipo: acao.tipo, em: agora };
  const retomada = acao.tipo === 'followup';
  return rastrear(estado, { clienteId: c.id, gatilho: rotulo(c), em: agora, ok: msg.status === 'enviada', passos: [
    { no: 'cadastro', texto: retomada ? 'Percebeu que a pessoa parou de responder' : 'Percebeu que a pessoa não compra há um tempo' },
    { no: retomada ? 'retomada' : 'reativacao', texto: `${msg.status === 'enviada' ? 'Enviou' : 'Tentou enviar'} a ${acao.passo + 1}ª mensagem pelo ${via.canal === 'whatsapp' ? 'WhatsApp' : 'Instagram'}` },
  ] });
}

function proximoResumo(estado) {
  const fuso = deslocamento(estado, estado.ultimoResumoEm);
  const d = new Date(estado.ultimoResumoEm + fuso);
  d.setUTCHours(9, 0, 0, 0);
  while (d.getUTCDay() !== 1 || d.getTime() - fuso <= estado.ultimoResumoEm) d.setUTCDate(d.getUTCDate() + 1);
  return d.getTime() - fuso;
}

/** Executa em ordem tudo que venceu até `ate`. */
export function avancar(estado, ate) {
  // Com mensagens de verdade, o que atrasou sai agora (se for horário), nunca com data passada.
  if (estado.nuvem) estado.processadoAte = Math.max(estado.processadoAte, ate);
  for (;;) {
    let alvo = { quando: proximoResumo(estado), resumo: true };
    for (const c of estado.clientes) {
      const a = proximaAcao(estado, c);
      if (a && a.quando < alvo.quando) alvo = { ...a, c };
    }
    if (alvo.quando > ate) break;
    estado.processadoAte = Math.max(estado.processadoAte, alvo.quando);
    if (alvo.resumo) {
      estado.resumos.push({ em: alvo.quando, texto: textoResumo(estado, alvo.quando) });
      estado.ultimoResumoEm = alvo.quando;
    } else executar(estado, alvo.c, alvo);
  }
  estado.processadoAte = Math.max(estado.processadoAte, ate);
  estado.agora = Math.max(estado.agora, ate);
}
