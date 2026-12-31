// Loja fictícia com 60 dias de movimento. A história passa pelo motor de verdade, então os números sempre fecham.
import { novoEstado, HORA, DIA } from './modelo.js';
import { receber, responderManual, registrarVenda, adicionarAntigo, avancar } from './motor.js';

export function criarExemplo(hoje = Date.now()) {
  const d = new Date(hoje);
  d.setHours(15, 30, 0, 0);
  const fim = d.getTime();
  const s = novoEstado(fim - 60 * DIA);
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

  movimento(s, fim, em, diz);
  roteiro.sort((a, b) => a[0] - b[0]);
  for (const [t, fn] of roteiro) { avancar(s, t); fn(t); }
  avancar(s, fim);
  return s;
}

const NOMES = 'Alice Moura,André Pinto,Beatriz Rocha,Caio Freitas,Camila Torres,Cecília Ramos,Daniel Castro,Débora Lopes,Eduardo Melo,Fernanda Cruz,Flávia Nogueira,Gustavo Barros,Heitor Cunha,Isabela Vieira,Ivan Peixoto,Jéssica Farias,João Pedro Leal,Karina Duarte,Larissa Moreira,Leandro Brito,Letícia Azevedo,Luana Cardoso,Marcelo Tavares,Mariana Pires,Mateus Correia,Natália Borges,Nicolas Amaral,Olívia Santana,Otávio Rezende,Patrícia Guimarães,Paula Monteiro,Pedro Valente,Priscila Antunes,Rafael Queiroz,Raquel Fontes,Renata Siqueira,Ricardo Bastos,Rodrigo Pacheco,Sabrina Leite,Samuel Franco,Sofia Meireles,Tatiane Couto,Thiago Macedo,Valéria Campos,Vanessa Dutra,Vinícius Prado,Vitória Salles,Wagner Assis,Yasmin Teles,Aline Bueno,Breno Coelho,Cláudia Sena,Diana Portela,Enzo Magalhães,Gisele Arantes,Hugo Paiva,Íris Fonseca,Joana Medeiros,Kelly Andrade,Lívia Sampaio'.split(',');

/** Movimento dos dias anteriores. Sorteio fixo: a loja é sempre a mesma. */
function movimento(s, fim, em, diz) {
  let semente = 20260;
  const sorteio = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
  const escolher = (l) => l[Math.floor(sorteio() * l.length)];
  const achar = (tel) => s.clientes.find((c) => c.telefone === `55${tel}`);
  const vender = (tel) => (t) => { const c = achar(tel); registrarVenda(s, c.id, c.valorOrcamento, t); };
  const perguntas = { p1: 'Quanto é o vestido midi?', p2: 'Qual o valor do tênis?', p3: 'Quanto custa a bolsa?', p4: 'Qual o preço da jaqueta?' };
  const fontes = [['anuncio', 'Anúncio Tênis casual'], ['anuncio', 'Anúncio Jaqueta jeans'], ['whatsapp', ''], ['whatsapp', '']];

  NOMES.forEach((nome, i) => {
    const tel = `1190000${String(1000 + i)}`;
    const p = { nome, telefone: tel };
    // horas antes das 15h30: entre 6 e -3 cai das 9h30 às 18h30
    const dia = 5 + Math.floor(sorteio() * 53);
    const hora = 6 - sorteio() * 9;
    const tipo = sorteio();
    if (i % 6 === 5) { // cliente antigo; metade volta depois da reativação
      const compra = 40 + Math.floor(sorteio() * 40);
      em(59, 0, () => adicionarAntigo(s, { nome, telefone: tel, compraEm: fim - (59 + compra) * DIA, valor: escolher(s.produtos).preco }, fim - 59 * DIA));
      if (tipo < 0.5) {
        const volta = 6 + Math.floor(sorteio() * 40);
        const aviso = 59 + compra - 90; // dia em que cai a mensagem de 90 dias
        const quando = Math.min(volta, Math.max(5, aviso - 1));
        em(quando, 4, diz(p, 'whatsapp', perguntas[escolher(s.produtos).id]));
        em(quando, 3.8, diz(p, 'whatsapp', 'Vou levar'));
        em(quando, 3.3, vender(tel));
      }
      return;
    }
    const doInstagram = sorteio() < 0.45;
    const [origem, detalhe] = escolher(fontes);
    const produto = escolher(s.produtos);
    if (doInstagram) {
      const insta = semEspaco(nome);
      const post = `Reels ${produto.nome}`;
      em(dia, hora + 0.3, diz({ nome, instagram: insta }, 'comentario', 'Qual o preço?', post));
      if (tipo > 0.8) return; // comentou e nunca respondeu
      em(dia, hora + 0.1, (t) => diz(p, 'whatsapp', `Oi! Vim do Instagram (cód. ${s.clientes.find((c) => c.instagram === insta).codigo})`)(t));
    }
    em(dia, hora, diz(p, doInstagram ? 'whatsapp' : origem, perguntas[produto.id], doInstagram ? '' : detalhe));
    if (tipo < 0.2) {
      em(dia, hora - 0.2, diz(p, 'whatsapp', 'Vou levar'));
      em(dia, hora - 0.6, vender(tel));
    } else if (tipo < 0.52) { // sumiu, recebeu a retomada e voltou no dia seguinte
      em(dia - 1, 5, diz(p, 'whatsapp', 'Oi, ainda quero'));
      em(dia - 1, 4.4, vender(tel));
    }
  });
}
const semEspaco = (n) => `${n.normalize('NFD').replace(/[^a-zA-Z ]/g, '').toLowerCase().replace(/ /g, '.')}.exemplo`;
