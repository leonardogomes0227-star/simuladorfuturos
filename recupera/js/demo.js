// Roteiro da demonstração automática. Usa o motor de verdade em um estado à parte,
// então nada do painel é alterado. Aqui não há DOM: devolve os passos prontos para a tela tocar.
import { novoEstado, HORA, dinheiro } from './modelo.js';
import { receber, registrarVenda, avancar, mensagensDe } from './motor.js';
import { aplicarSegmento, segmento } from './segmentos.js';
import { metricas, textoResumo } from './metricas.js';

const MIN = 60e3;
const PESSOA = { nome: 'Dani Rocha', instagram: 'dani.exemplo', telefone: '11900000099' };
const leitura = (texto) => Math.min(4200, 1500 + texto.length * 18);

/**
 * @param {string} idSegmento
 * @param {{empresa?:object, produtos?:object[]}} propria dados da loja do painel, se for a dela
 */
export function criarRoteiro(idSegmento, propria = {}, hoje = Date.now()) {
  const inicio = new Date(hoje).setHours(14, 0, 0, 0);
  const s = aplicarSegmento(novoEstado(inicio), idSegmento);
  const base = segmento(idSegmento).empresa;
  if (propria.empresa) s.empresa = { nome: propria.empresa.nome || base.nome, telefone: propria.empresa.telefone || base.telefone, pix: propria.empresa.pix || base.pix };
  if (propria.produtos?.length) s.produtos = structuredClone(propria.produtos);
  const produto = s.produtos[0];
  const espera = s.regras.followup.passos[0].horas;

  const passos = [];
  const cenas = [];
  let visiveis = [];
  let vistas = 0;
  let agora = inicio;
  let tela = 'post';
  let tom = 0;
  const passo = (dura, extra = {}) => passos.push({ cena: cenas.length - 1, tela, tom, relogio: agora, mensagens: visiveis, dura, ...extra });
  const cena = (titulo, texto) => cenas.push({ titulo, texto });
  const novas = () => {
    const todas = s.clientes[0] ? mensagensDe(s, s.clientes[0].id) : [];
    const lista = todas.slice(vistas);
    vistas = todas.length;
    return lista;
  };
  const mostrar = (m) => {
    if (m.autor !== 'cliente') passo(900, { digitando: true });
    visiveis = [...visiveis, m];
    passo(leitura(m.texto));
  };
  const entra = (evento) => { const r = receber(s, evento, agora); if (r.erro) throw new Error(r.erro); return novas(); };

  cena('Alguém pede o preço no seu Reels', 'Na correria, esse comentário costuma ficar para depois.');
  passo(1800);
  const [comentario, publica, direct] = entra({ ...PESSOA, telefone: '', origem: 'comentario', texto: 'Qual o preço?', detalhe: `Reels ${produto.nome}` });
  mostrar(comentario);
  mostrar(publica);

  tela = 'direct';
  visiveis = [];
  cena('A resposta sai na hora, no Direct', 'E já convida a pessoa para continuar no WhatsApp.');
  mostrar(direct);

  tela = 'whatsapp';
  visiveis = [];
  agora += 2 * MIN;
  cena('A conversa segue no WhatsApp', 'O sistema sabe que é a mesma pessoa e de qual post ela veio.');
  entra({ origem: 'whatsapp', telefone: PESSOA.telefone, texto: `Oi! Vim do Instagram (cód. ${s.clientes[0].codigo})` }).forEach(mostrar);
  agora += MIN;
  cena('Mandou áudio? Ele entende', 'Transcreve, descobre o que a pessoa quer e responde na hora.');
  entra({ origem: 'whatsapp', telefone: PESSOA.telefone, formato: 'audio', texto: 'Então, eu queria saber quanto custa' }).forEach(mostrar);

  cena('E então, silêncio', 'A pessoa viu o preço e sumiu. É aqui que a venda se perde.');
  const parou = agora;
  for (const [i, parte] of [0.25, 0.5, 0.75, 1].entries()) {
    agora = parou + parte * espera * HORA;
    tom = Math.min(3, i + 1);
    passo(i === 3 ? 1700 : 1100, { silencio: agora - parou });
  }

  agora = parou + espera * HORA;
  tom = 1;
  cena('O sistema não esquece', `${espera === 1 ? 'Uma hora' : `${espera} horas`} depois, a retomada sai sozinha.`);
  avancar(s, agora);
  novas().forEach(mostrar);

  agora += 6 * MIN;
  tom = 0;
  cena('A pessoa volta e decide', 'O resumo e o Pix vão na mesma conversa.');
  entra({ origem: 'whatsapp', telefone: PESSOA.telefone, texto: 'Quero sim' }).forEach(mostrar);

  agora += 4 * MIN;
  const { venda } = registrarVenda(s, s.clientes[0].id, s.clientes[0].valorOrcamento, agora);
  novas().forEach(mostrar);
  tela = 'dono';
  visiveis = [];
  cena(`${dinheiro(venda.valor)} recuperados`, 'Uma venda que ia ficar no vácuo. E o dono recebe o resumo toda segunda.');
  mostrar({ autor: 'automacao', texto: textoResumo(s, agora) });
  passo(0, { fim: true });
  return { cenas, passos, empresa: s.empresa.nome, produto: produto.nome, pessoa: PESSOA, metricas: metricas(s, agora, 7) };
}
