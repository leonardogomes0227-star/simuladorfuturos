// O site de apresentação: o que é, como funciona, o que faz, para quem, quanto vale e como começa.
import { ligada } from './nuvem.js';
import { dinheiro } from './modelo.js';
import { esc, icone } from './formato.js';
import { SEGMENTOS, segmento } from './segmentos.js';
import { desenho, marca } from './desenhos.js';
import { CONTATO, linkContato } from './contato.js';
import { audio } from './telas.js';

const PUBLICO = {
  varejo: ['Pedem o preço no comentário e somem.', 'O comentário vira conversa na hora, e quem parou de responder recebe um lembrete.'],
  delivery: ['Pedem uma vez e esquecem de voltar.', 'Quem está há 15 dias sem pedir recebe um convite para repetir.'],
  clinica: ['Pedem orçamento e não agendam.', 'O orçamento parado é retomado, e o próximo atendimento é lembrado.'],
  moveis: ['Chegam pelo anúncio e esfriam na espera.', 'A resposta sai na hora, e a negociação passa para o vendedor.'],
};
const TELAS = [
  ['hoje', 'Hoje', 'Quem parou de responder, há quanto tempo, e quanto dinheiro já voltou.'],
  ['conversas', 'Conversas', 'Instagram e WhatsApp juntos. A sua equipe entra quando quiser.'],
  ['campanhas', 'Campanhas', 'Chame de volta, de uma vez, quem pediu preço ou não compra há semanas.'],
  ['resultados', 'Resultados', 'De onde veio cada venda e quanto cada anúncio devolveu.'],
  ['fluxos', 'Fluxos', 'O caminho de cada atendimento, para quem cuida da parte técnica.'],
];
const DUVIDAS = [
  ['O que eu preciso fazer?', 'Quase nada. O sistema é entregue pronto, com os seus produtos, preços e jeito de falar. Você continua atendendo como sempre.'],
  ['Vou perder o controle das conversas?', 'Não. Quando alguém da equipe responde, a automação para na hora. Você também pode pausar qualquer conversa com um botão.'],
  ['E se a pessoa não quiser receber mensagem?', 'Basta ela responder "parar". O sistema confirma e nunca mais manda nada automático para ela.'],
  ['Ele manda mensagem de madrugada?', 'Quem escreve recebe resposta a qualquer hora. Já os lembretes só saem em horário comercial.'],
  ['Isto já está funcionando de verdade?', 'Este site é uma demonstração. As regras rodam de verdade no seu navegador, mas as conversas são fictícias, o áudio e a foto são simulados, e nenhuma mensagem é enviada.'],
];
const balao = (quem, corpo, pe = '') => `<div class="b ${quem}">${corpo}${pe ? `<small>${pe}</small>` : ''}</div>`;

/** Passos da história: [título, texto, cor, tela, mensagens novas]. */
function historia(p, s, id) {
  const preco = dinheiro(p.preco);
  const horas = s.followup?.[0].horas || 2;
  const volta = (s.followup?.[0].texto || 'Oi, {nome}! Ficou alguma dúvida sobre {produto}?').replace('{nome}', 'Dani').replace('{produto}', p.nome);
  const post = `<div class="post">${desenho(id)}<b>${esc(p.nome)}</b></div>`;
  return [
    ['Alguém pergunta o preço', 'Pode ser num comentário, num Story, no Direct ou no WhatsApp.', 'coral', 'insta', post + balao('cliente', '<b>dani.exemplo</b> Qual o preço?')],
    ['A resposta sai na hora', 'Mesmo com a loja cheia. Mesmo às 23h.', 'verde', 'insta', post + balao('cliente', '<b>dani.exemplo</b> Qual o preço?') + balao('nos', 'Te chamei no Direct!')],
    ['A conversa vai para o WhatsApp', 'O sistema sabe que é a mesma pessoa e o que ela queria.', 'verde', 'zap', balao('cliente', 'Oi! Vim do Instagram. Quanto custa?', '14:02') + balao('nos', `${esc(p.nome)} sai por ${preco}. ${esc(s.atendimento.oferta)}`, '14:02')],
    ['A pessoa some', 'Acontece todo dia. Normalmente, a história termina aqui.', 'coral', 'zap', balao('cliente', 'Oi! Vim do Instagram. Quanto custa?', '14:02') + balao('nos', `${esc(p.nome)} sai por ${preco}. ${esc(s.atendimento.oferta)}`, '14:02') + `<p class="mudo">Sem resposta há ${horas === 1 ? '1 hora' : `${horas} horas`}</p>`],
    ['O Recupera chama de volta', 'Com educação, no momento certo e falando do que ela pediu.', 'verde', 'zap', balao('nos', `${esc(p.nome)} sai por ${preco}. ${esc(s.atendimento.oferta)}`, '14:02') + balao('nos', esc(volta), `${14 + horas}:02, lembrete automático`)],
    ['E a venda acontece', 'O resumo e o Pix vão na mesma conversa.', 'verde', 'zap', balao('nos', esc(volta), `${14 + horas}:02, lembrete automático`) + balao('cliente', 'Quero sim!', `${14 + horas}:08`) + balao('nos', `${esc(s.atendimento.resumo)}: ${esc(p.nome)}, ${preco}. Segue a chave Pix.`, `${14 + horas}:08`) + `<div class="vendido"><small>Venda recuperada</small>${preco}</div>`],
  ];
}
const fone = (tela, corpo, empresa) => `<div class="tel ${tela}"><div class="tel-topo">${icone(tela === 'insta' ? 'instagram' : 'whatsapp')}<span><b>${esc(empresa)}</b><small>${tela === 'insta' ? 'Instagram' : 'WhatsApp'}</small></span></div><div class="tel-fio">${corpo}</div></div>`;

let passos = [];
let empresaAtual = '';
let olheiro = null;

export function telaCapa(propria, id) {
  const s = segmento(id);
  const p = propria?.produto || s.produtos[0];
  const preco = dinheiro(p.preco);
  empresaAtual = propria?.nome || s.empresa.nome;
  passos = historia(p, s, id);
  const demo = `#demonstracao${propria ? '' : `/${id}`}`;
  const cliente = `#demonstracao/${propria ? '' : id}/cliente`;
  const contato = linkContato();
  const falar = (classe) => (contato ? `<a class="s-bt ${classe}" href="${contato}" target="_blank" rel="noopener">Falar no WhatsApp</a>` : '');
  const valor0 = Math.min(5000, Math.max(20, Math.round(p.preco / 10) * 10));
  const controle = (nome, texto, min, max, passo, valor) => `<label><span>${texto}</span><output for="c-${nome}"></output><input type="range" id="c-${nome}" min="${min}" max="${max}" step="${passo}" value="${valor}"></label>`;
  return `
  <header class="s-topo"><a href="#inicio" class="s-marca">${marca}Recupera</a>
    <nav aria-label="Seções"><button data-ir="como">Como funciona</button><button data-ir="faz">O que faz</button><button data-ir="quem">Para quem</button><button data-ir="painel">O painel</button><button data-ir="conta">Quanto vale</button></nav>
    ${falar('vazado s-topo-zap')}<a class="s-bt" href="${demo}">Ver funcionando</a></header>

  <section class="s-abre"><div class="s-abre-texto">${propria ? `<p class="s-para">Preparado para <b>${esc(propria.nome)}</b></p>` : ''}
      <h1>Traga de volta quem pediu preço e sumiu.</h1>
      <p>O Recupera responde na hora, lembra de quem parou de falar e chama a pessoa de volta para comprar. No Instagram e no WhatsApp da sua empresa.</p>
      <div class="s-acoes"><a class="s-bt grande" href="${demo}">Ver funcionando</a><a class="s-bt grande vazado" href="${cliente}">Testar como cliente</a></div></div>
    <div class="s-baloes" aria-hidden="true">${balao('cliente um', 'Oi! Quanto custa?', '14:02, sem resposta')}${balao('cliente dois', 'Vocês entregam?', '15:20, sem resposta')}${balao('cliente tres', 'Tem alguém aí?', '17:45, sem resposta')}${balao('nos quatro', 'Oi! Ainda quer? Já deixo separado.', 'Recupera')}</div></section>

  <section class="s-problema"><div><h2>De cada 100 pessoas que chamam, 10 compram. <em>As outras 90 somem.</em></h2><p>Não é falta de interesse. É a resposta que demorou, a mensagem que ficou para depois e ninguém que voltou a falar com elas.</p><p class="s-nota">Exemplo para ilustrar. Mais abaixo você faz a conta da sua empresa.</p></div>
    <div class="s-gente" role="img" aria-label="100 pessoas: 10 compraram e 90 sumiram">${Array.from({ length: 100 }, (_, i) => `<i ${i < 10 ? 'class="sim"' : ''}></i>`).join('')}</div></section>

  <section class="s-como" id="s-como" data-cor="coral"><div class="s-como-dentro"><div class="s-passos"><h2>Como funciona</h2>${passos.map(([t, d, cor, tela, corpo], i) => `<article data-passo="${i}" data-cor="${cor}"><span class="s-num">${i + 1}</span><h3>${t}</h3><p>${d}</p><div class="s-mini">${fone(tela, corpo, empresaAtual)}</div></article>`).join('')}</div><div class="s-fixo" aria-hidden="true"><div id="s-fone"></div></div></div></section>

  <section class="s-faz" id="s-faz"><h2>Tudo que ele faz por você</h2><div class="s-grade">
    <article class="g4 cor-verde"><div><h3>Atende a qualquer hora</h3><p>Preço, horário, endereço, entrega. A dúvida comum é respondida em segundos.</p></div><div class="v">${balao('cliente', 'Oi, vocês entregam?', '23:48')}${balao('nos', 'Entregamos sim! Qual é o seu bairro?', '23:48')}</div></article>
    <article class="g2 cor-tinta"><div><h3>Entende áudio</h3></div><div class="v">${balao('cliente', audio('Então, queria saber quanto custa'))}</div></article>
    <article class="g2 cor-coral"><div><h3>Reconhece o produto na foto</h3></div><div class="v foto-v">${desenho(id)}${balao('nos', `É ${esc(p.nome)}, ${preco}.`)}</div></article>
    <article class="g4 cor-clara"><div><h3>Sabe que é a mesma pessoa</h3><p>Começou no Instagram, terminou no WhatsApp? O histórico é um só.</p></div><div class="v une"><span>${icone('instagram')}@ana.exemplo</span><span>${icone('whatsapp')}(11) 90000-0001</span><b>Ana Ribeiro<small>1 cadastro, 2 canais</small></b></div></article>
    <article class="g3 cor-clara"><div><h3>Sai de cena quando você chega</h3><p>A sua equipe respondeu? A automação para na hora.</p></div><div class="v">${balao('cliente', 'Consegue um desconto?')}${balao('gente', 'Oi, aqui é a Bia! Consigo sim.', 'Sua equipe, automação pausada')}</div></article>
    <article class="g3 cor-verde"><div><h3>Chama quem não compra há um tempo</h3><p>Depois de 30, 60 e 90 dias, sem você precisar lembrar.</p></div><div class="v dias"><span>30 dias</span><span>60 dias</span><span>90 dias</span></div></article>
    <article class="g2 cor-clara"><div><h3>Mostra qual anúncio vendeu</h3></div><div class="v barras-v"><span style="--w:100%">Anúncio 1<b>4 vendas</b></span><span style="--w:74%">Reels<b>3 vendas</b></span><span style="--w:26%">Story<b>1 venda</b></span></div></article>
    <article class="g2 cor-coral"><div><h3>Avisa se algo sair do ar</h3></div><div class="v">${balao('cliente', '<b>WhatsApp desconectou</b><br>2 mensagens vão sair quando ele voltar.')}</div></article>
    <article class="g2 cor-tinta"><div><h3>Presta contas toda segunda</h3></div><div class="v">${balao('nos', '<b>Resumo da semana</b><br>8 contatos novos<br>3 clientes voltaram<br>2 vendas recuperadas')}</div></article>
  </div><p class="s-nota">Números e conversas de exemplo.</p></section>

  <section class="s-quem" id="s-quem"><h2>Feito para quem vende conversando</h2><div class="s-negocios">${Object.entries(SEGMENTOS).map(([k, x]) => `<a href="#demonstracao/${k}" class="n-${k}">${desenho(k)}<h3>${x.rotulo}</h3><p class="dor">${PUBLICO[k][0]}</p><p>${PUBLICO[k][1]}</p><span>Ver um exemplo</span></a>`).join('')}</div></section>

  <section class="s-painel" id="s-painel"><h2>Você acompanha tudo em um painel simples</h2><div class="s-abas" role="tablist" aria-label="Telas do painel">${TELAS.map(([k, n], i) => `<button role="tab" id="aba-${k}" aria-controls="s-tela" aria-selected="${!i}" data-tela="${k}">${n}</button>`).join('')}</div>
    <div id="s-tela" role="tabpanel" aria-labelledby="aba-hoje"><p id="s-legenda">${TELAS[0][2]}</p><a href="#hoje" id="s-foto" aria-label="Abrir esta tela no painel"><img src="img/hoje.webp" width="1280" height="800" alt="Tela Hoje do painel" loading="lazy"></a></div>
    <a class="s-bt grande" href="#hoje" id="s-abrir">Abrir o painel de exemplo</a></section>

  <section class="s-conta" id="s-conta"><div><h2>Quanto está ficando para trás na sua empresa?</h2><div class="s-controles">${controle('pessoas', 'Pessoas que chamam por mês', 20, 2000, 10, 300)}${controle('compram', 'De cada 100, quantas compram', 1, 60, 1, 10)}${controle('valor', 'Valor médio de uma compra', 20, 5000, 10, valor0)}</div></div>
    <div class="s-total" aria-live="polite"><p id="c-somem"></p><strong id="c-total"></strong><p id="c-explica"></p></div></section>

  <section class="s-comeca"><h2>Como a gente começa</h2><ol><li><h3>A gente monta</h3><p>Seus produtos, preços, perguntas mais comuns e o seu jeito de falar. Você recebe pronto.</p></li><li><h3>Você testa por 15 dias</h3><p>No seu próprio Instagram e WhatsApp, acompanhando quantas pessoas voltaram.</p></li><li><h3>Funcionou? Continua</h3><p>Uma mensalidade, com ajustes e acompanhamento todo mês.</p></li></ol></section>

  ${CONTATO.equipe.length ? `<section class="s-equipe"><h2>Quem está por trás</h2><ul>${CONTATO.equipe.map((x) => `<li><h3>${esc(x.nome)}</h3><b>${esc(x.papel)}</b><p>${esc(x.frase)}</p></li>`).join('')}</ul></section>` : ''}
  <section class="s-duvidas"><h2>Perguntas que todo mundo faz</h2><div>${DUVIDAS.map(([q, r], i) => `<details ${i ? '' : 'open'}><summary>${q}</summary><p>${r}</p></details>`).join('')}</div></section>

  <section class="s-fim"><div class="s-fim-balao">${balao('cliente', 'Quero sim!', 'Uma venda que ia se perder')}</div><h2>Veja uma venda voltar, do começo ao fim.</h2><div class="s-acoes">${falar('grande')}<a class="s-bt grande ${contato ? 'vazado' : ''}" href="${demo}">Ver o dia da loja</a><a class="s-bt grande vazado" href="${cliente}">Testar como cliente</a></div><p>Demonstração com empresas, conversas e números fictícios. Nenhuma mensagem é enviada.${ligada() ? ' <a href="#entrar">Já é cliente? Entrar</a>' : ''}</p></section>`;
}

/** Liga o que se mexe na página. Chamar depois de colocar o HTML na tela. */
export function ligarCapa() {
  calcular();
  const alvo = document.querySelector('#s-fone');
  const secao = document.querySelector('#s-como');
  const mostrar = (i) => {
    const [, , cor, tela, corpo] = passos[i];
    secao.dataset.cor = cor;
    alvo.innerHTML = fone(tela, corpo, empresaAtual);
    document.querySelectorAll('.s-passos article').forEach((a, n) => a.classList.toggle('ativo', n === i));
  };
  mostrar(0);
  olheiro?.disconnect();
  olheiro = new IntersectionObserver((itens) => {
    for (const x of itens) if (x.isIntersecting) mostrar(Number(x.target.dataset.passo));
  }, { rootMargin: '-45% 0px -45% 0px' });
  document.querySelectorAll('.s-passos article').forEach((a) => olheiro.observe(a));
}

function calcular() {
  const v = (n) => Number(document.querySelector(`#c-${n}`).value);
  const [pessoas, compram, valor] = ['pessoas', 'compram', 'valor'].map(v);
  const somem = Math.round(pessoas * (1 - compram / 100));
  const voltam = Math.round(somem * 0.05);
  const inteiro = (n) => dinheiro(n).replace(/,00$/, '');
  for (const [k, t] of Object.entries({ pessoas, compram, valor: inteiro(valor) })) document.querySelector(`output[for=c-${k}]`).textContent = t;
  document.querySelector('#c-somem').textContent = `${somem} pessoas somem por mês. Se 5 de cada 100 voltassem, seriam`;
  document.querySelector('#c-total').textContent = `${inteiro(voltam * valor)} por mês`;
  document.querySelector('#c-explica').textContent = `${voltam} ${voltam === 1 ? 'venda' : 'vendas'} de ${inteiro(valor)}. É uma conta com os seus números, não uma promessa.`;
}

document.addEventListener('input', (e) => { if (e.target.matches('#capa input[type=range]')) calcular(); });
document.addEventListener('click', (e) => {
  const ir = e.target.closest('[data-ir]');
  if (ir) document.querySelector(`#s-${ir.dataset.ir}`).scrollIntoView();
  const aba = e.target.closest('.s-abas [data-tela]');
  if (aba) abrirAba(aba);
});
document.addEventListener('keydown', (e) => {
  if (!e.target.matches('.s-abas button') || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  const abas = [...document.querySelectorAll('.s-abas button')];
  const nova = abas[(abas.indexOf(e.target) + (e.key === 'ArrowRight' ? 1 : -1) + abas.length) % abas.length];
  nova.focus();
  abrirAba(nova);
});
function abrirAba(aba) {
  const [k, nome, texto] = TELAS.find(([x]) => x === aba.dataset.tela);
  document.querySelectorAll('.s-abas button').forEach((b) => b.setAttribute('aria-selected', b === aba));
  document.querySelector('#s-tela').setAttribute('aria-labelledby', aba.id);
  document.querySelector('#s-legenda').textContent = texto;
  const img = document.querySelector('#s-foto img');
  img.src = `img/${k}.webp`;
  img.alt = `Tela ${nome} do painel`;
  document.querySelector('#s-foto').href = document.querySelector('#s-abrir').href = `#${k}`;
}
