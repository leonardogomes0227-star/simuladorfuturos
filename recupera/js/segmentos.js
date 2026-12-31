// Lojas fictícias por tipo de negócio: produtos, dúvidas e textos próprios.
import { regrasPadrao } from './modelo.js';

const produto = (id, nome, preco, palavras) => ({ id, nome, preco, palavras });
const duvida = (palavras, resposta) => ({ palavras, resposta });

export const SEGMENTOS = {
  varejo: {
    rotulo: 'Loja de roupas',
    mensalidade: 497, // fictícia, só para o exemplo
    empresa: { nome: 'Loja Exemplo', telefone: '11900000000', pix: 'pix@lojaexemplo.com.br' },
    produtos: [
      produto('p1', 'Vestido midi', 189.9, ['vestido', 'midi']),
      produto('p2', 'Tênis casual', 249.9, ['tênis']),
      produto('p3', 'Bolsa tiracolo', 159.9, ['bolsa']),
      produto('p4', 'Jaqueta jeans', 279.9, ['jaqueta']),
    ],
    faq: [
      duvida(['horário', 'abre', 'fecha', 'aberto'], 'Abrimos de segunda a sábado, das 9h às 19h.'),
      duvida(['endereço', 'onde fica', 'localização'], 'Estamos na Rua das Flores, 120, Centro.'),
      duvida(['tamanho', 'tamanhos', 'numeração'], 'Temos do P ao GG e, nos calçados, do 34 ao 43. Qual é o seu?'),
      duvida(['entrega', 'frete', 'entregam'], 'Entregamos na cidade no mesmo dia para pedidos até as 16h.'),
    ],
    fechar: 'Vou levar',
    atendimento: { oferta: 'Quer que eu separe para você?', resumo: 'Resumo do pedido' },
  },
  delivery: {
    rotulo: 'Delivery',
    mensalidade: 297, // fictícia, só para o exemplo
    empresa: { nome: 'Pizzaria Exemplo', telefone: '11900000000', pix: 'pix@pizzariaexemplo.com.br' },
    produtos: [
      produto('p1', 'Pizza grande', 64.9, ['pizza']),
      produto('p2', 'Combo família', 99.9, ['combo']),
      produto('p3', 'Hambúrguer artesanal', 38.9, ['hambúrguer', 'burger']),
      produto('p4', 'Dúzia de esfihas', 42.9, ['esfiha', 'esfihas']),
    ],
    faq: [
      duvida(['horário', 'abre', 'fecha', 'aberto'], 'Atendemos todos os dias, das 11h às 23h.'),
      duvida(['entrega', 'taxa', 'entregam', 'demora'], 'Entregamos em até 50 minutos. A taxa depende do bairro. Qual é o seu?'),
      duvida(['sabor', 'sabores', 'cardápio'], 'Temos calabresa, marguerita, frango e quatro queijos. Qual você prefere?'),
    ],
    fechar: 'Quero pedir',
    atendimento: { oferta: 'Posso anotar o seu pedido?', resumo: 'Resumo do pedido' },
    followup: [
      { horas: 1, texto: 'Oi, {nome}! Ainda dá tempo de pedir. Posso anotar {produto} para você?' },
      { horas: 23, texto: 'Oi, {nome}! Ontem ficou faltando fechar o pedido. Quer {produto} hoje?' },
      { horas: 72, texto: '{nome}, quando bater a fome é só me chamar por aqui.' },
    ],
    reativacao: [
      { dias: 15, texto: 'Oi, {nome}! Faz 15 dias do seu último pedido na {empresa}. Bora repetir hoje?' },
      { dias: 30, texto: 'Oi, {nome}! Já faz um mês. Posso mandar o cardápio?' },
      { dias: 60, texto: '{nome}, sentimos sua falta por aqui. Quer pedir hoje?' },
    ],
  },
  clinica: {
    rotulo: 'Clínica de estética',
    mensalidade: 497, // fictícia, só para o exemplo
    empresa: { nome: 'Clínica Exemplo', telefone: '11900000000', pix: 'pix@clinicaexemplo.com.br' },
    produtos: [
      produto('p1', 'Limpeza de pele', 180, ['limpeza']),
      produto('p2', 'Drenagem linfática', 150, ['drenagem']),
      produto('p3', 'Design de sobrancelha', 70, ['sobrancelha']),
      produto('p4', 'Depilação a laser', 220, ['depilação', 'laser']),
    ],
    faq: [
      duvida(['horário', 'abre', 'fecha', 'aberto'], 'Atendemos de segunda a sábado, das 9h às 19h.'),
      duvida(['endereço', 'onde fica', 'localização'], 'Estamos na Rua das Flores, 120, Centro.'),
      duvida(['quanto tempo', 'demora', 'duração'], 'A sessão leva cerca de uma hora.'),
    ],
    fechar: 'Quero agendar',
    atendimento: { oferta: 'Quer que eu reserve um horário para você?', resumo: 'Resumo do agendamento' },
    followup: [
      { horas: 2, texto: 'Oi, {nome}! Ficou alguma dúvida sobre {produto}?' },
      { horas: 23, texto: 'Oi, {nome}, ainda temos horário esta semana para {produto}. Quer que eu reserve?' },
      { horas: 72, texto: '{nome}, vou encerrar por aqui para não te incomodar. Quando quiser agendar, é só me responder.' },
    ],
    reativacao: [
      { dias: 30, texto: 'Oi, {nome}! Faz um mês do seu último atendimento na {empresa}. Quer agendar o próximo?' },
      { dias: 60, texto: 'Oi, {nome}! Já faz dois meses. Posso ver um horário para você?' },
      { dias: 90, texto: '{nome}, quer que eu veja um horário para você nesta semana?' },
    ],
  },
  moveis: {
    rotulo: 'Loja de móveis',
    mensalidade: 897, // fictícia, só para o exemplo
    empresa: { nome: 'Móveis Exemplo', telefone: '11900000000', pix: 'pix@moveisexemplo.com.br' },
    produtos: [
      produto('p1', 'Sofá de 3 lugares', 2490, ['sofá']),
      produto('p2', 'Mesa de jantar', 1890, ['mesa']),
      produto('p3', 'Poltrona', 890, []),
      produto('p4', 'Guarda-roupa', 1690, ['armário']),
    ],
    faq: [
      duvida(['horário', 'abre', 'fecha', 'aberto'], 'Abrimos de segunda a sábado, das 9h às 18h.'),
      duvida(['entrega', 'frete', 'montagem', 'entregam'], 'A entrega leva até 7 dias úteis e a montagem está inclusa na cidade.'),
      duvida(['medida', 'medidas', 'tamanho'], 'Me diz o espaço que você tem e eu confiro se cabe.'),
    ],
    fechar: 'Vou querer',
    atendimento: { oferta: 'Quer que eu reserve para você?', resumo: 'Resumo do pedido' },
    followup: [
      { horas: 2, texto: 'Oi, {nome}! Conseguiu conferir as medidas? Se quiser, te ajudo com {produto}.' },
      { horas: 23, texto: 'Oi, {nome}, ainda pensando em {produto}? Posso reservar para você.' },
      { horas: 72, texto: '{nome}, vou encerrar por aqui para não te incomodar. Se ainda quiser {produto}, é só me responder.' },
    ],
  },
};

export const segmento = (id) => (Object.hasOwn(SEGMENTOS, id) ? SEGMENTOS[id] : SEGMENTOS.varejo);

export function regrasDo(id) {
  const s = segmento(id);
  const r = regrasPadrao();
  Object.assign(r.atendimento, s.atendimento);
  if (s.followup) r.followup.passos = structuredClone(s.followup);
  if (s.reativacao) r.reativacao.passos = structuredClone(s.reativacao);
  return r;
}

/** Coloca no estado a empresa, os produtos e as regras do segmento. */
export function aplicarSegmento(estado, id) {
  const s = segmento(id);
  return Object.assign(estado, {
    segmento: id, empresa: { cor: '', mensalidade: 0, ...s.empresa }, produtos: structuredClone(s.produtos), faq: structuredClone(s.faq), regras: regrasDo(id),
  });
}
