// Página de abertura: a conta do vácuo, o antes e depois, o que o sistema faz e para quem.
import { dinheiro } from './modelo.js';
import { esc } from './formato.js';
import { SEGMENTOS, segmento } from './segmentos.js';

const GARGALOS = {
  varejo: ['Pedem preço no comentário e somem sem comprar.', 'O comentário vira conversa na hora, e quem parou recebe um lembrete.'],
  delivery: ['Compram uma vez e esquecem de pedir de novo.', 'Quem está há 15 dias sem pedir recebe um convite para voltar.'],
  clinica: ['Pedem orçamento e não voltam para agendar.', 'O orçamento parado é retomado e o próximo atendimento é lembrado.'],
  moveis: ['O contato do anúncio esfria porque a resposta demora.', 'A resposta sai na hora, e a negociação passa para o vendedor.'],
};
const FAZ = [
  ['Responde na hora', 'Comentário, Story, Direct e WhatsApp, a qualquer hora. Entende áudio e reconhece produto em foto.', 'conversas'],
  ['Lembra de cada pessoa', 'Um cadastro só, mesmo que ela comece no Instagram e termine no WhatsApp.', 'clientes'],
  ['Vai atrás de quem sumiu', 'Retoma o orçamento parado e chama quem não compra há semanas. Se a sua equipe entra na conversa, ele se cala.', 'campanhas'],
  ['Mostra qual anúncio vendeu', 'Liga cada venda ao post ou anúncio que trouxe a pessoa.', 'resultados'],
  ['Avisa quando algo falha', 'Canal caiu, o responsável fica sabendo. E o dono recebe o resumo toda segunda.', 'fluxos'],
];

export function telaCapa(propria, id) {
  const s = segmento(id);
  const p = propria?.produto || s.produtos[0];
  const preco = dinheiro(p.preco);
  const controle = (nome, texto, min, max, passo, valor) => `<label><span>${texto}</span><output class="num" for="c-${nome}"></output><input type="range" id="c-${nome}" min="${min}" max="${max}" step="${passo}" value="${valor}"></label>`;
  const preco0 = Math.min(5000, Math.max(20, Math.round(p.preco / 10) * 10));
  return `
  <header class="capa-topo"><strong>Recupera</strong><nav aria-label="Abertura"><a href="#hoje">Abrir painel</a><a class="bt claro" href="#demonstracao${propria ? '' : `/${id}`}">Ver funcionando</a></nav></header>
  <section class="vacuo"><div class="vacuo-texto">${propria ? `<p class="para">Preparado para <b>${esc(propria.nome)}</b></p>` : ''}<h1>De cada 100 pessoas que chamam, quantas somem sem comprar?</h1>
      <div class="controles">${controle('pessoas', 'Pessoas que chamam por mês', 20, 2000, 10, 300)}${controle('compram', 'De cada 100, quantas compram', 1, 60, 1, 10)}${controle('valor', 'Valor médio de uma compra', 20, 5000, 10, preco0)}${controle('voltam', 'De cada 100 que somem, se voltassem', 1, 30, 1, 5)}</div></div>
    <div class="vacuo-conta"><div class="pontos" id="pontos" role="img"></div><div class="conta-texto" aria-live="polite"><p id="c-somem"></p><p class="total num" id="c-total"></p><p id="c-explica"></p></div></div></section>
  <section class="versus"><h2>A mesma conversa, dois finais</h2><div class="lados">
    <article class="lado sem"><h3>Hoje</h3><div class="msg cliente"><p>Oi! Quanto custa ${esc(p.nome)}?</p><footer>14:02</footer></div><div class="msg humano"><p>Oi, boa tarde! ${preco}</p><footer>18:40, quando deu tempo</footer></div><p class="corte">3 dias depois, ninguém voltou a falar com essa pessoa.</p></article>
    <article class="lado com"><h3>Com o Recupera</h3><div class="msg cliente"><p>Oi! Quanto custa ${esc(p.nome)}?</p><footer>14:02</footer></div><div class="msg automacao"><p>${esc(p.nome)} sai por ${preco}. ${esc(s.atendimento.oferta)}</p><footer>14:02, na hora</footer></div><div class="msg automacao"><p>${esc((s.followup?.[0].texto || 'Oi! Ficou alguma dúvida sobre {produto}?').replace(', {nome}', '').replace('{produto}', p.nome))}</p><footer>${s.followup?.[0].horas === 1 ? '15:02' : '16:02'}, retomada automática</footer></div><div class="msg cliente"><p>Quero sim</p><footer>16:08</footer></div><p class="ganho">Venda de ${preco}</p></article></div></section>
  <section class="faz"><h2>O que ele faz enquanto você trabalha</h2><ul>${FAZ.map(([t, d, r]) => `<li><h3>${t}</h3><p>${d}</p><a href="#${r}">Ver no painel</a></li>`).join('')}</ul></section>
  <section class="quem"><h2>Qual é o seu negócio?</h2><ul>${Object.entries(SEGMENTOS).map(([k, x]) => `<li><h3>${x.rotulo}</h3><p>${GARGALOS[k][0]}</p><p>${GARGALOS[k][1]}</p><a class="bt" href="#demonstracao/${k}">Assistir</a></li>`).join('')}</ul></section>
  <section class="fecho"><h2>Veja uma venda voltar em menos de um minuto.</h2><a class="bt claro" href="#demonstracao${propria ? '' : `/${id}`}">Ver funcionando</a></section>
  <footer class="capa-pe">Ambiente de demonstração. Conversas, empresas e números são fictícios, e nenhuma mensagem é enviada.</footer>`;
}

export function calcular() {
  const v = (n) => Number(document.querySelector(`#c-${n}`).value);
  const [pessoas, compram, valor, voltam] = ['pessoas', 'compram', 'valor', 'voltam'].map(v);
  const somem = Math.round(pessoas * (1 - compram / 100));
  const extras = Math.round(somem * voltam / 100);
  const inteiro = (n) => dinheiro(n).replace(/,00$/, '');
  const saida = { pessoas: String(pessoas), compram: String(compram), valor: inteiro(valor), voltam: String(voltam) };
  for (const [k, t] of Object.entries(saida)) document.querySelector(`output[for=c-${k}]`).textContent = t;
  document.querySelector('#c-somem').textContent = `${somem} pessoas somem por mês. Se ${extras === 1 ? '1 voltasse' : `${extras} voltassem`}:`;
  document.querySelector('#c-total').textContent = `${inteiro(extras * valor)} a mais`;
  document.querySelector('#c-explica').textContent = `${extras} x ${inteiro(valor)} por mês. É uma conta com os seus números, não uma promessa.`;
  const volta = Math.round((100 - compram) * voltam / 100);
  const pontos = document.querySelector('#pontos');
  pontos.setAttribute('aria-label', `De 100 pessoas, ${compram} compram, ${volta} voltariam e ${100 - compram - volta} somem.`);
  pontos.innerHTML = Array.from({ length: 100 }, (_, i) => `<i class="${i < compram ? 'compra' : i < compram + volta ? 'volta' : ''}"></i>`).join('');
}
