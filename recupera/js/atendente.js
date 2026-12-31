// Decide a resposta automática por palavras-chave. No servidor, a IA pode informar o que a
// pessoa quis em `ia`; sem ela (ou se falhar), valem as palavras-chave.
import { contem, igualA, dinheiro } from './modelo.js';

const SAIR = ['parar', 'pare', 'sair', 'stop', 'não quero mais receber', 'não quero receber mensagens', 'para de mandar mensagem', 'não me mande mais mensagem'];
const HUMANO = ['desconto', 'negociar', 'mais barato', 'faz por', 'atendente', 'falar com alguém', 'falar com uma pessoa', 'humano', 'vendedor', 'troca', 'trocar', 'defeito', 'reclamação', 'reclamar', 'problema', 'cancelar', 'devolver', 'devolução'];
const FECHAR = ['pix', 'fechar', 'vou levar', 'vou querer', 'pode separar', 'como pago', 'como faço para pagar', 'link de pagamento', 'quero comprar', 'quero agendar', 'pode agendar', 'quero pedir'];
const CONFIRMA = ['sim', 'quero', 'eu quero', 'quero sim', 'sim quero', 'pode ser', 'ainda quero'];
const PRECO = ['preço', 'preços', 'valor', 'valores', 'quanto', 'custa', 'orçamento'];
const OI = ['oi', 'olá', 'ola', 'bom dia', 'boa tarde', 'boa noite', 'opa'];
const TCHAU = ['obrigado', 'obrigada', 'valeu', 'ok', 'ok obrigado', 'ok obrigada', 'beleza', 'muito obrigado', 'muito obrigada'];

export const pediuParaSair = (texto) => igualA(texto, SAIR);
export const acharProduto = (estado, texto) => estado.produtos.find((p) => contem(texto, [p.nome, ...p.palavras]));

const catalogo = (estado) => estado.produtos.map((p) => `• ${p.nome}: ${dinheiro(p.preco)}`).join('\n');

/**
 * @returns {{intencao:string, texto:string, produto?:object, humano?:string, encerra?:boolean}}
 * humano = motivo para chamar uma pessoa; encerra = não espera resposta (não gera retomada).
 */
export function responder(estado, cliente, { texto, formato = 'texto', produtoId, ia }) {
  const chamar = (motivo) => ({ intencao: 'humano', humano: motivo, texto: 'Vou chamar uma pessoa da equipe para te responder certinho, só um momento.' });
  // Áudio chega com a transcrição em `texto`; foto, com o produto reconhecido em `produtoId`.
  if (formato === 'audio' && !texto) return chamar('Mandou um áudio que não deu para entender');
  if (formato === 'imagem') {
    const visto = estado.produtos.find((p) => p.id === produtoId);
    if (!visto) return chamar('Mandou uma foto que a automação não reconheceu');
    if (!contem(texto, HUMANO)) return { intencao: 'preco', produto: visto, texto: `Achei! É ${visto.nome}, sai por ${dinheiro(visto.preco)}. ${estado.regras.atendimento.oferta}` };
  }
  if (contem(texto, HUMANO) || ia?.intencao === 'humano') return chamar('Quer negociar ou resolver um problema');

  // A IA só diz o que a pessoa quis. Preço, Pix e respostas saem sempre do cadastro da loja.
  const quer = (id) => (ia?.intencao ? ia.intencao === id : null);
  const produto = estado.produtos.find((p) => p.id === ia?.produtoId) || acharProduto(estado, texto);
  const interesse = produto || estado.produtos.find((p) => p.id === cliente.produtoId);
  const emNegociacao = ['orcamento', 'pagamento'].includes(cliente.etapa);

  if (quer('fechar') ?? (contem(texto, FECHAR) || (emNegociacao && igualA(texto, CONFIRMA)))) {
    if (interesse && !estado.empresa.pix) return { ...chamar('Quer pagar, mas a chave Pix não está cadastrada'), produto: interesse };
    if (interesse) return { intencao: 'fechar', produto: interesse, texto: resumoPedido(estado, interesse.nome, produto ? produto.preco : cliente.valorOrcamento || interesse.preco) };
    if (estado.produtos.length) return { intencao: 'catalogo', texto: `Que bom! Qual deles você quer?\n${catalogo(estado)}` };
  }
  const resposta = estado.faq[ia?.pergunta] || estado.faq.find((f) => contem(texto, f.palavras));
  if (ia?.intencao ? quer('preco') || quer('catalogo') : (contem(texto, PRECO) || (produto && !resposta))) {
    if (interesse) return { intencao: 'preco', produto: interesse, texto: `${interesse.nome} sai por ${dinheiro(interesse.preco)}. ${estado.regras.atendimento.oferta}` };
    if (estado.produtos.length) return { intencao: 'catalogo', texto: `Estes são os nossos preços:\n${catalogo(estado)}\nQual te interessou?` };
  }
  if (resposta) return { intencao: 'duvida', texto: resposta.resposta, produto };
  if (quer('tchau') ?? igualA(texto, TCHAU)) return { intencao: 'tchau', texto: 'Por nada! Qualquer coisa é só chamar.', encerra: true };
  if (quer('pensar') ?? contem(texto, ['vou pensar', 'vou ver', 'depois te falo'])) return { intencao: 'pensar', texto: 'Sem problema! Fico por aqui se precisar.' };
  if (quer('oi') ?? contem(texto, OI)) return { intencao: 'oi', texto: `Oi! Aqui é da ${estado.empresa.nome}. O que você está procurando?` };
  return chamar('Pergunta que a automação não sabe responder');
}

export const resumoPedido = (estado, item, valor) =>
  `${estado.regras.atendimento.resumo}:\n${item}: ${dinheiro(valor)}\n\nChave Pix: ${estado.empresa.pix}\nAssim que pagar, manda o comprovante aqui.`;
