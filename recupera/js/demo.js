// As duas partes da demonstração, sem DOM.
// 1. criarDia: o mesmo dia de loja contado duas vezes, sem e com o sistema (roteiro fictício).
// 2. criarConversa: quem assiste vira o cliente e conversa com o motor de verdade, em um estado à parte.
import { novoEstado, HORA, INTENCOES, contem } from './modelo.js';
import { receber, registrarVenda, avancar, proximaAcao, mensagensDe, responderManual, retomar } from './motor.js';
import { aplicarSegmento, segmento } from './segmentos.js';

function lojaDe(id, propria, agora) {
  const s = aplicarSegmento(novoEstado(agora), id);
  const base = segmento(id).empresa;
  if (propria.empresa) s.empresa = { ...s.empresa, nome: propria.empresa.nome || base.nome, telefone: propria.empresa.telefone || base.telefone, pix: propria.empresa.pix || base.pix };
  if (propria.produtos?.length) s.produtos = structuredClone(propria.produtos);
  return s;
}

const h = (hora, min = 0) => hora * 60 + min;
/**
 * @returns {{empresa, pessoas, quadros, total:{sem,com}, recuperado}}
 * quadro = {minuto, fala, lados: {sem|com: {pessoas: [{estado, texto}], vendido}}}
 */
export function criarDia(id, propria = {}) {
  const s = lojaDe(id, propria, 0);
  const espera = s.regras.followup.passos[0].horas * 60;
  const quer = (i) => s.produtos[i % s.produtos.length];
  const pessoas = [
    ['Marina', h(9, 10), 0, 'Qual o preço?', 'instagram'], ['Carlos', h(10, 5), 2, 'Quanto custa?', 'whatsapp'],
    ['Jéssica', h(11, 30), 3, 'Ainda tem?', 'instagram'], ['Rafael', h(12, 20), 1, 'Faz um desconto?', 'whatsapp'],
    ['Bia', h(14, 15), 0, 'Mandou um áudio', 'whatsapp'], ['Otávio', h(16), 2, 'Quanto tá?', 'instagram'],
    ['Lúcia', h(19, 40), 1, 'Consigo hoje?', 'whatsapp'], ['Igor', h(22, 50), 0, 'Qual o valor?', 'instagram'],
  ].map(([nome, chega, p, pergunta, canal]) => ({ nome, chega, pergunta, canal, produto: quer(p).nome, valor: quer(p).preco }));

  // [minuto, lado, pessoa, estado, texto]
  const ev = [];
  const e = (minuto, lado, i, estado, texto) => ev.push([minuto, lado, i, estado, texto]);
  pessoas.forEach((p, i) => { e(p.chega, 'sem', i, 'espera', ''); e(p.chega, 'com', i, 'atendida', 'Respondida na hora'); });
  e(h(11), 'sem', 1, 'comprou', 'Comprou');
  e(h(14, 30), 'sem', 0, 'tarde', 'Respondida 5h depois');
  e(h(17), 'sem', 0, 'perdida', 'Comprou em outra loja');
  e(h(17), 'sem', 4, 'tarde', 'Ouviram o áudio 2h depois');
  e(h(19, 40), 'sem', 4, 'perdida', 'Não respondeu mais');
  for (const i of [2, 3, 5]) e(h(22, 50), 'sem', i, 'perdida', 'Ninguém respondeu');
  for (const i of [6, 7]) e(h(23, 59), 'sem', i, 'perdida', 'Ninguém viu');

  e(h(10, 15), 'com', 1, 'comprou', 'Comprou em 10 minutos');
  e(h(9, 10) + espera, 'com', 0, 'chamada', 'Sumiu, e foi chamada de volta');
  e(h(9, 25) + espera, 'com', 0, 'voltou', 'Voltou e comprou');
  e(h(12, 20), 'com', 3, 'equipe', 'Passou para a equipe');
  e(h(14, 15) + espera, 'com', 4, 'chamada', 'Sumiu, e foi chamada de volta');
  e(h(17), 'com', 4, 'amanha', 'Vai pensar');
  e(h(19, 52), 'com', 6, 'comprou', 'Comprou à noite');
  for (const i of [2, 5, 7]) e(h(23, 59), 'com', i, 'amanha', 'Será lembrada amanhã'.replace('lembrada', i === 2 ? 'lembrada' : 'lembrado'));

  const falas = {
    [h(9, 10)]: 'A loja abre e a primeira mensagem chega.', [h(10, 5)]: 'Tem gente no balcão. O celular fica de lado.',
    [h(10, 15)]: 'Carlos queria comprar logo. De um lado, já comprou.', [h(11)]: 'Do outro, alguém enfim respondeu o Carlos.',
    [h(9, 10) + espera]: 'Marina viu o preço e sumiu. Só um lado foi atrás.', [h(9, 25) + espera]: 'E ela voltou para comprar.',
    [h(11, 30)]: 'Mais uma pergunta de preço no Instagram.', [h(12, 20)]: 'Hora do almoço. Pediram desconto, então entra uma pessoa.',
    [h(14, 15)]: 'Um áudio. Quem tem tempo de ouvir agora?', [h(14, 30)]: 'Marina recebe resposta. Cinco horas depois.',
    [h(14, 15) + espera]: 'Bia parou de responder. O sistema percebe.', [h(16)]: 'O movimento aumenta e as mensagens acumulam.',
    [h(17)]: 'Quem esperou demais comprou em outro lugar.', [h(19, 40)]: 'Fim do dia. Ninguém mais olha o celular.',
    [h(19, 52)]: 'Lúcia comprou à noite, sem ninguém da equipe.', [h(22, 50)]: 'Ainda tem gente perguntando o preço.',
    [h(23, 59)]: 'O dia acabou.',
  };
  const atual = { sem: pessoas.map(() => null), com: pessoas.map(() => null) };
  ev.sort((a, b) => a[0] - b[0]);
  const vendido = (lado) => pessoas.reduce((t, p, i) => t + (['comprou', 'voltou'].includes(atual[lado][i]?.estado) ? p.valor : 0), 0);
  const quadros = [...new Set(ev.map((x) => x[0]))].map((minuto) => {
    for (const [, lado, i, estado, texto] of ev.filter((x) => x[0] === minuto)) atual[lado][i] = { estado, texto, em: minuto };
    const lados = {};
    for (const lado of ['sem', 'com']) {
      lados[lado] = { vendido: vendido(lado), pessoas: atual[lado].map((x, i) => {
        if (!x) return null;
        const parado = minuto - pessoas[i].chega;
        const texto = x.estado !== 'espera' ? x.texto : parado < 60 ? 'Sem resposta' : `Sem resposta há ${Math.floor(parado / 60)}h`;
        return { estado: x.estado, texto, novo: x.em === minuto };
      }) };
    }
    return { minuto, fala: falas[minuto], lados };
  });
  const fim = quadros.at(-1).lados;
  return { empresa: s.empresa.nome, pessoas, quadros, total: { sem: fim.sem.vendido, com: fim.com.vendido }, recuperado: pessoas[0].valor };
}

/** Conversa ao vivo. Cada método devolve {erro?}; `ver()` devolve o que a tela precisa. */
export function criarConversa(id, propria = {}, nome = '', hoje = Date.now()) {
  let agora = new Date(hoje).setHours(14, 0, 0, 0);
  const s = lojaDe(id, propria, agora);
  const pessoa = { nome: nome.trim().slice(0, 24) || 'Dani', telefone: '11900000099' };
  const produto = s.produtos[0];
  let venda = null;
  let sumicos = 0;
  const cliente = () => s.clientes[0];
  const entrega = s.faq.some((f) => contem('vocês entregam', f.palavras));

  function falar(texto, formato = 'texto') {
    if (!texto.trim()) return { erro: 'Escreva uma mensagem.' };
    if (cliente()) agora += 60e3;
    return receber(s, { origem: 'whatsapp', ...pessoa, texto: texto.trim().slice(0, 300), formato }, agora);
  }
  return {
    falar,
    produto, empresa: s.empresa.nome,
    /** Pula até a próxima mensagem automática. Devolve quantas horas passaram. */
    sumir() {
      const c = cliente();
      const a = c && proximaAcao(s, c);
      if (!a || a.tipo === 'retomar') return { horas: 0 };
      const antes = agora;
      agora = a.quando;
      avancar(s, agora);
      sumicos++;
      return { horas: Math.round((agora - antes) / HORA), parou: a.tipo === 'encerrar' };
    },
    equipe() {
      agora += 4 * 60e3;
      const r = responderManual(s, cliente().id, `Oi, ${pessoa.nome}! Aqui é da equipe. Consigo te ajudar com isso, sim.`, agora);
      retomar(s, cliente().id, agora);
      return r;
    },
    pagar() {
      agora += 3 * 60e3;
      receber(s, { origem: 'whatsapp', ...pessoa, texto: 'Pix enviado, segue o comprovante', formato: 'texto' }, agora);
      const m = s.mensagens;
      // O comprovante não pede resposta: a confirmação sai com o registro da venda.
      if (m.at(-1).autor === 'automacao') m.pop();
      ({ venda } = registrarVenda(s, cliente().id, cliente().valorOrcamento, agora + 1000));
      return {};
    },
    sugestoes() {
      const c = cliente();
      if (venda) return [];
      if (!c) return [['falar', `Quanto custa ${produto.nome}?`], ['audio', 'Mandar um áudio'], ['falar', entrega ? 'Vocês entregam?' : 'Qual o horário?'], ['falar', 'Faz um desconto?']];
      if (c.saiu) return [];
      if (c.precisaHumano) return [['equipe', 'Ver a equipe responder']];
      if (c.etapa === 'pagamento') return [['pagar', 'Já paguei'], ['sumir', 'Sumir sem pagar']];
      const sumir = proximaAcao(s, c) ? [['sumir', 'Sumir sem responder']] : [];
      if (c.etapa === 'orcamento') return sumicos ? [['falar', 'Quero sim'], ...sumir, ['falar', 'Parar']] : [...sumir, ['falar', 'Quero sim'], ['falar', 'Faz um desconto?']];
      return [['falar', `Quanto custa ${produto.nome}?`], ...sumir];
    },
    ver() {
      const c = cliente();
      const mensagens = c ? mensagensDe(s, c.id) : [];
      const a = c && !venda ? proximaAcao(s, c) : null;
      return {
        agora, mensagens, venda, sumicos, nome: pessoa.nome,
        ficha: c && { interesse: s.produtos.find((p) => p.id === c.produtoId)?.nome || 'Ainda não sabe', valor: c.valorOrcamento || venda?.valor || 0, precisaHumano: c.precisaHumano, saiu: c.saiu },
        entendeu: INTENCOES[mensagens.findLast((m) => m.intencao)?.intencao] || '',
        passos: s.execucoes.at(-1)?.passos.map((p) => (p.no === 'whatsapp' ? 'Recebeu pelo WhatsApp' : p.texto)) || [],
        proxima: a?.tipo === 'followup' ? { horas: Math.max(1, Math.round((a.quando - agora) / HORA)), n: a.passo + 1 } : a?.tipo === 'encerrar' ? { fim: true } : null,
      };
    },
  };
}
