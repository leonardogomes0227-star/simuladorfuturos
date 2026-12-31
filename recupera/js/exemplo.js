// Loja fictícia. A história passa pelo motor de verdade, então os números sempre fecham.
import { novoEstado, HORA, DIA } from './modelo.js';
import { receber, responderManual, registrarVenda, adicionarAntigo, avancar } from './motor.js';

export function criarExemplo(hoje = Date.now()) {
  const d = new Date(hoje);
  d.setHours(15, 30, 0, 0);
  const fim = d.getTime();
  const s = novoEstado(fim - 45 * DIA);
  s.empresa = { nome: 'Loja Exemplo', telefone: '11900000000', pix: 'pix@lojaexemplo.com.br' };
  s.produtos = [
    { id: 'p1', nome: 'Vestido midi', preco: 189.9, palavras: ['vestido', 'midi'] },
    { id: 'p2', nome: 'Tênis casual', preco: 249.9, palavras: ['tênis', 'tenis'] },
    { id: 'p3', nome: 'Bolsa tiracolo', preco: 159.9, palavras: ['bolsa'] },
    { id: 'p4', nome: 'Jaqueta jeans', preco: 279.9, palavras: ['jaqueta'] },
  ];
  s.faq = [
    { palavras: ['horário', 'abre', 'fecha', 'aberto'], resposta: 'Abrimos de segunda a sábado, das 9h às 19h.' },
    { palavras: ['endereço', 'onde fica', 'localização'], resposta: 'Estamos na Rua das Flores, 120, Centro.' },
    { palavras: ['tamanho', 'tamanhos', 'numeração'], resposta: 'Temos do P ao GG e, nos calçados, do 34 ao 43. Qual é o seu?' },
    { palavras: ['entrega', 'frete', 'entregam'], resposta: 'Entregamos na cidade no mesmo dia para pedidos até as 16h.' },
  ];

  const P = {
    ana: { nome: 'Ana Ribeiro', instagram: 'ana.exemplo', telefone: '11900000001' },
    bruno: { nome: 'Bruno Lima', telefone: '11900000002' },
    carla: { nome: 'Carla Dias', instagram: 'carla.exemplo' },
    diego: { nome: 'Diego Souza', telefone: '11900000004' },
    elisa: { nome: 'Elisa Martins', instagram: 'elisa.exemplo' },
    fabio: { nome: 'Fábio Nunes', telefone: '11900000006' },
    gabi: { nome: 'Gabriela Reis', instagram: 'gabi.exemplo' },
    helena: { nome: 'Helena Prado', telefone: '11900000008' },
    igor: { nome: 'Igor Matos', telefone: '11900000009' },
    julia: { nome: 'Júlia Campos', instagram: 'julia.exemplo' },
    lucas: { nome: 'Lucas Teixeira', telefone: '11900000011' },
    marina: { nome: 'Marina Alves', instagram: 'marina.exemplo' },
  };
  const REELS = 'Reels Vestido midi';
  const TENIS = 'Anúncio Tênis casual';
  const JAQUETA = 'Anúncio Jaqueta jeans';
  const id = (p) => s.clientes.find((c) => (p.instagram && c.instagram === p.instagram) || (p.telefone && c.telefone === `55${p.telefone}`)).id;
  const codigo = (p) => s.clientes.find((c) => c.id === id(p)).codigo;
  const roteiro = [];
  // horas antes de "agora" (15h30)
  const em = (dias, horas, fn) => roteiro.push([fim - dias * DIA - horas * HORA, fn]);
  const diz = (p, origem, texto, detalhe = '', extra = {}) => (t) => {
    const r = receber(s, { ...p, origem, texto, detalhe, ...extra }, t);
    if (r.erro) throw new Error(r.erro);
  };
  const vende = (p, valor) => (t) => registrarVenda(s, id(p), valor, t);

  // Cliente antigo que volta com a mensagem de 30 dias e compra de novo
  em(44, 0, () => adicionarAntigo(s, { nome: P.diego.nome, telefone: P.diego.telefone, compraEm: fim - 50 * DIA, valor: 249.9 }, fim - 44 * DIA));
  em(19, 2, diz(P.diego, 'whatsapp', 'Oi! Quanto está a jaqueta?'));
  em(19, 1.9, diz(P.diego, 'whatsapp', 'Vou levar'));
  em(19, 1.5, vende(P.diego, 279.9));
  // Comentou, foi para o WhatsApp, sumiu, voltou e comprou
  em(12, 5, (t) => diz({ nome: P.ana.nome, instagram: P.ana.instagram }, 'comentario', 'Qual o preço?', REELS)(t));
  em(12, 4.8, (t) => diz({ telefone: P.ana.telefone }, 'whatsapp', `Oi! Vim do Instagram (cód. ${codigo(P.ana)})`)(t));
  em(12, 4.7, diz({ telefone: P.ana.telefone }, 'whatsapp', 'Quanto é o vestido?'));
  em(11, 3, diz({ telefone: P.ana.telefone }, 'whatsapp', 'Quero sim'));
  em(11, 2.5, vende(P.ana, 189.9));
  // Compra direta, sem precisar de retomada
  em(9, 6, diz(P.bruno, 'anuncio', 'Oi, quanto custa o tênis?', TENIS));
  em(9, 5.8, diz(P.bruno, 'whatsapp', 'Vou levar, aceita pix?'));
  em(9, 5, vende(P.bruno, 249.9));
  // Sumiu depois do preço e voltou no dia seguinte
  em(5, 4, diz(P.igor, 'anuncio', 'Valor da jaqueta?', JAQUETA));
  em(4, 4, diz(P.igor, 'whatsapp', 'Oi, ainda quero'));
  em(4, 3.5, vende(P.igor, 279.9));
  // Esfriou
  em(8, 3, diz(P.lucas, 'anuncio', 'Preço do tênis?', TENIS));
  // Em silêncio agora, em pontos diferentes
  em(3, 5, diz(P.fabio, 'anuncio', 'Quanto é o tênis?', TENIS));
  em(1, 5, diz(P.elisa, 'story', 'Quanto custa essa bolsa?', 'Story Bolsa tiracolo'));
  em(0, 5, diz(P.helena, 'whatsapp', 'Oi, quanto está o vestido midi?'));
  em(0, 3, diz({ nome: P.carla.nome, instagram: P.carla.instagram }, 'comentario', 'Eu quero! Quanto?', REELS));
  em(0, 1, diz(P.gabi, 'direct', 'Qual o valor da bolsa?'));
  em(0, 0.4, diz({ nome: P.marina.nome, instagram: P.marina.instagram }, 'comentario', 'Preço?', REELS));
  // Pedindo uma pessoa
  em(0, 2, diz(P.julia, 'direct', 'Quanto é a jaqueta?'));
  em(0, 1.5, diz(P.julia, 'direct', 'Tem desconto levando duas?'));

  roteiro.sort((a, b) => a[0] - b[0]);
  for (const [t, fn] of roteiro) { avancar(s, t); fn(t); }
  avancar(s, fim);
  return s;
}
