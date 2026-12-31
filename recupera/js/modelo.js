// Formato dos dados, textos padrão e utilitários. Sem DOM.
export const HORA = 3600e3;
export const DIA = 24 * HORA;

export const ETAPAS = {
  novo: 'Novo contato',
  conversando: 'Conversando',
  orcamento: 'Recebeu preço',
  pagamento: 'Aguardando pagamento',
  comprou: 'Comprou',
  esfriou: 'Esfriou',
};
export const ORIGENS = {
  comentario: 'Comentário no Instagram',
  story: 'Resposta a Story',
  direct: 'Direct do Instagram',
  whatsapp: 'WhatsApp direto',
  anuncio: 'Anúncio',
  importado: 'Cliente antigo',
};
export const INTENCOES = {
  preco: 'Pediu preço', fechar: 'Quer comprar', duvida: 'Tirou uma dúvida', catalogo: 'Quer ver opções', oi: 'Começou a conversa',
  tchau: 'Agradeceu', pensar: 'Vai pensar', humano: 'Precisa de uma pessoa', sair: 'Pediu para parar',
};
export const CANAIS = { instagram: 'Instagram', whatsapp: 'WhatsApp' };

export function novoEstado(agora) {
  return {
    versao: 1,
    segmento: null, // tipo de negócio do exemplo
    exemplo: false, // dados fictícios
    editado: false, // a pessoa mudou ajustes ou regras
    seq: 0,
    agora,
    processadoAte: agora,
    ultimoResumoEm: agora,
    empresa: { nome: 'Minha empresa', telefone: '', pix: '', cor: '', mensalidade: 0 },
    produtos: [],
    faq: [],
    regras: regrasPadrao(),
    integracoes: { instagram: true, whatsapp: true },
    clientes: [], mensagens: [], vendas: [], retornos: [], conversoes: [], avisos: [], resumos: [], campanhas: [], execucoes: [],
    investimento: {}, // anúncio → gasto por mês
  };
}

export function regrasPadrao() {
  return {
    horario: { inicio: 8, fim: 20 },
    pausaHoras: 12,
    ponte: { ativo: true, texto: 'Se preferir, continua comigo no WhatsApp: {link}' },
    atendimento: { ativo: true, oferta: 'Quer que eu separe para você?', resumo: 'Resumo do pedido' },
    comentario: {
      ativo: true,
      palavras: ['preço', 'valor', 'quanto', 'eu quero', 'quero', 'tem no'],
      publica: 'Te chamei no Direct! 💚',
      direct: 'Oi, {nome}! Vi seu comentário sobre {produto}. Me responde aqui que já te passo o preço e os detalhes.',
    },
    followup: {
      ativo: true,
      passos: [
        { horas: 2, texto: 'Oi, {nome}! Ficou alguma dúvida sobre {produto}?' },
        { horas: 23, texto: 'Oi, {nome}, passando para saber se ainda quer {produto}. Se quiser, já deixo separado para você.' },
        { horas: 72, texto: '{nome}, vou encerrar por aqui para não te incomodar. Se ainda quiser {produto}, é só me responder.' },
      ],
    },
    reativacao: {
      ativo: true,
      passos: [
        { dias: 30, texto: 'Oi, {nome}! Faz um mês da sua última compra na {empresa}. Quer ver o que chegou de novo?' },
        { dias: 60, texto: 'Oi, {nome}! Sentimos sua falta por aqui. Posso te mostrar as novidades?' },
        { dias: 90, texto: '{nome}, separei algumas opções com a sua cara. Quer dar uma olhada?' },
      ],
    },
  };
}

export const semAcento = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const limpo = (t) => ` ${semAcento(t).replace(/[^a-z0-9]+/g, ' ').trim()} `;
/** Procura palavras inteiras, sem diferenciar acento ou maiúscula. */
export function contem(texto, palavras) {
  const alvo = limpo(texto);
  return palavras.some((p) => limpo(p).trim() && alvo.includes(limpo(p)));
}
/** Relógio de parede da loja: leia com getUTC*. Sem fuso definido, vale o do aparelho. */
export const deslocamento = (estado, t) => (Number.isFinite(estado.empresa.fuso) ? estado.empresa.fuso * HORA : -new Date(t).getTimezoneOffset() * 60e3);
export const igualA = (texto, frases) => frases.some((f) => limpo(f) === limpo(texto));

/** Telefone só com dígitos e com o 55 na frente. Vazio se não parecer telefone. */
export function normalizarTelefone(t) {
  let d = String(t ?? '').replace(/\D/g, '');
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  // O WhatsApp ainda informa celulares antigos sem o 9: sem isto, a mesma pessoa viraria dois cadastros.
  if (/^55\d\d[6-9]\d{7}$/.test(d)) d = `${d.slice(0, 4)}9${d.slice(4)}`;
  return d.length >= 12 && d.length <= 15 ? d : '';
}
export const normalizarInstagram = (t) => String(t ?? '').trim().replace(/^@/, '').toLowerCase();

export const dinheiro = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Troca {nome}, {produto} etc. Sem nome, "Oi, {nome}!" vira "Oi!". */
export function preencher(modelo, dados) {
  let t = String(modelo);
  if (!dados.nome) {
    t = t.replace(/^\{nome\}[,!]?\s*/, '').replace(/,?\s*\{nome\}/g, '');
    t = t.charAt(0).toUpperCase() + t.slice(1);
  }
  return t.replace(/\{(\w+)\}/g, (tudo, k) => (dados[k] === undefined ? tudo : dados[k]));
}
