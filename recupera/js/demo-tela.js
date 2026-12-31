// Tela da demonstração: "O dia da loja" (toca sozinha) e "Seja o cliente" (quem assiste conversa).
import { criarDia, criarConversa } from './demo.js';
import { SEGMENTOS } from './segmentos.js';
import { audio } from './telas.js';
import { dinheiro } from './modelo.js';
import { esc, comLinks, hora, icone, contagem } from './formato.js';
import { linkContato } from './contato.js';

const caixa = () => document.querySelector('#demo');
const achar = (s) => caixa().querySelector(s);
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let d = null; // { id, propria, sair, parte, dia, atual, tocando, conversa, ocupado }
let tempo = 0;

export function abrirDemo(id, propria, aoSair, parte = 'dia') {
  clearTimeout(tempo);
  d = { id, propria, sair: aoSair, parte, atual: 0, tocando: true };
  const el = caixa();
  el.innerHTML = `<header><div class="d-partes"><button data-demo="dia">O dia da loja</button><button data-demo="cliente">Seja o cliente</button></div>
      <label><span class="oculto">Tipo de negócio</span><select id="demo-segmento">${Object.entries(SEGMENTOS).map(([k, s]) => `<option value="${k}" ${k === id ? 'selected' : ''}>${s.rotulo}</option>`).join('')}</select></label>
      <button class="d-fechar" data-demo="sair">Fechar</button></header><div id="d-corpo"></div>`;
  el.hidden = false;
  document.body.classList.add('em-demo');
  irParte(parte);
}
export function fecharDemo() {
  clearTimeout(tempo);
  d = null;
  caixa().hidden = true;
  caixa().innerHTML = '';
  document.body.classList.remove('em-demo');
}
function irParte(parte) {
  clearTimeout(tempo);
  Object.assign(d, { parte, atual: 0, tocando: true, ocupado: false });
  caixa().dataset.parte = parte;
  caixa().querySelectorAll('.d-partes button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.demo === parte));
  if (parte === 'dia') montarDia(); else montarNome();
  achar('h1')?.focus({ preventScroll: true });
}

// ---------- 1. O dia da loja ----------
function montarDia() {
  d.dia = criarDia(d.id, d.propria);
  const lado = (l, nome) => `<section class="d-lado ${l}"><div class="d-placar"><h2>${nome}</h2><strong class="num" id="v-${l}">R$ 0,00</strong><span>vendidos hoje</span></div><ul id="g-${l}"></ul></section>`;
  achar('#d-corpo').className = 'd-dia';
  achar('#d-corpo').innerHTML = `<div class="d-arena">${lado('sem', 'A loja hoje')}${lado('com', 'Com o Recupera')}<time class="d-relogio num" id="d-hora">09:00</time></div>
    <footer class="d-rodape"><div aria-live="polite"><h1 tabindex="-1"></h1><p>Dia inventado para ilustrar, com as mesmas 8 pessoas nos dois lados.</p></div>
      <div class="d-botoes"><button class="s-bt vazado" data-demo="tocar">Pausar</button><button class="s-bt vazado" data-demo="pular">Ver o resultado</button><button class="s-bt vazado" data-demo="dia">Ver de novo</button><button class="s-bt cheio" data-demo="cliente">Agora seja você o cliente</button></div><i id="d-barra"></i></footer>`;
  quadro();
}
const relogio = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
function contar(alvo, de, ate, forma) {
  if (calmo() || de === ate) { alvo.textContent = forma(ate); return; }
  const t0 = performance.now();
  const anda = (t) => {
    const k = Math.min(1, (t - t0) / 650);
    alvo.textContent = forma(de + (ate - de) * (1 - (1 - k) ** 3));
    if (k < 1 && alvo.isConnected) requestAnimationFrame(anda);
  };
  requestAnimationFrame(anda);
}
function quadro() {
  clearTimeout(tempo);
  const { dia } = d;
  const q = dia.quadros[d.atual];
  const antes = dia.quadros[d.atual - 1];
  const fim = d.atual === dia.quadros.length - 1;
  contar(achar('#d-hora'), antes?.minuto ?? 540, q.minuto, (m) => relogio(Math.round(m)));
  for (const l of ['sem', 'com']) {
    const v = achar(`#v-${l}`);
    contar(v, antes?.lados[l].vendido || 0, q.lados[l].vendido, dinheiro);
    achar(`#g-${l}`).innerHTML = dia.pessoas.map((p, i) => {
      const x = q.lados[l].pessoas[i];
      if (!x) return '<li class="vaga" aria-hidden="true"></li>';
      return `<li class="${x.estado} ${x.novo ? 'novo' : ''}"><b>${icone(p.canal)}${p.nome}</b><q>${p.pergunta}</q><span>${x.texto}</span>${['comprou', 'voltou'].includes(x.estado) ? `<em class="num">+ ${dinheiro(p.valor)}</em>` : ''}</li>`;
    }).join('');
  }
  const corpo = achar('#d-corpo');
  corpo.classList.toggle('fim', fim);
  const h1 = achar('h1');
  h1.textContent = fim ? `Mesmas 8 pessoas. ${dinheiro(dia.total.com - dia.total.sem)} a mais.` : q.fala;
  h1.nextElementSibling.textContent = fim ? 'Uma voltou depois de sumir e outra comprou à noite. É um dia inventado: na sua loja, o teste de 15 dias mostra o número de verdade.' : 'Dia inventado para ilustrar, com as mesmas 8 pessoas nos dois lados.';
  achar('#d-barra').style.width = `${((d.atual + 1) / dia.quadros.length) * 100}%`;
  achar('[data-demo=tocar]').textContent = d.tocando ? 'Pausar' : 'Continuar';
  if (d.tocando && !fim) tempo = setTimeout(() => { d.atual++; quadro(); }, 1300 + q.fala.length * 26);
}

// ---------- 2. Seja o cliente ----------
function montarNome() {
  const loja = criarConversa(d.id, d.propria);
  achar('#d-corpo').className = 'd-nome';
  achar('#d-corpo').innerHTML = `<form data-demo-form="nome"><h1 tabindex="-1">Agora o cliente é você.</h1><p>Você viu um post de ${esc(loja.produto.nome)} no Instagram de ${esc(loja.empresa)} e vai perguntar o preço. Depois, tente sumir.</p>
    <label>Seu primeiro nome<input name="nome" maxlength="24" autocomplete="given-name" placeholder="Dani"></label><button class="s-bt grande cheio">Começar a conversa</button><small>Nada é enviado nem guardado.</small></form>`;
}
function montarConversa(nome) {
  d.conversa = criarConversa(d.id, d.propria, nome);
  achar('#d-corpo').className = 'd-vez';
  achar('#d-corpo').innerHTML = `<div class="tel zap"><div class="tel-topo">${icone('whatsapp')}<span><b>${esc(d.conversa.empresa)}</b><small>WhatsApp</small></span><time class="num"></time></div><div class="tel-fio" id="d-fio" role="log" aria-live="polite" tabindex="0" aria-label="Conversa"></div>
      <div class="d-chips"></div><form data-demo-form="falar"><input name="texto" maxlength="300" autocomplete="off" aria-label="Escreva como cliente" placeholder="Escreva como cliente"><button aria-label="Enviar">Enviar</button></form></div>
    <div class="d-bast"><h1 tabindex="-1"></h1><p class="d-dica"></p><div class="d-cartoes"></div></div>`;
  conversa();
}
function balao(m) {
  const pe = m.motivo ? 'Enviada sozinha, sem ninguém pedir' : m.autor === 'humano' ? 'Pessoa da equipe' : hora(m.em);
  return `<div class="b ${{ cliente: 'nos', automacao: 'cliente', humano: 'gente-loja' }[m.autor]} ${m.motivo ? 'volta' : ''}">${m.formato === 'audio' ? audio(m.texto) : comLinks(esc(m.texto)).replace(/\n/g, '<br>')}<small>${pe}</small></div>`;
}
/** Título e dica conforme o ponto da conversa. */
function momento(v) {
  const n = v.mensagens.length;
  if (v.venda) return v.venda.recuperada
    ? [`${v.nome}, você acabou de ser recuperado.`.replace('recuperado', 'uma venda recuperada'), `${dinheiro(v.venda.valor)} que iam se perder. Ninguém da loja precisou lembrar de você.`]
    : ['Venda fechada na primeira conversa.', 'Recomece e tente sumir depois de ver o preço. É aí que ele mostra o valor.'];
  if (!n) return ['Pergunte o que quiser.', 'Escreva do seu jeito ou use uma das sugestões embaixo da conversa.'];
  if (v.ficha.saiu) return ['Pediu para parar? Ele para.', 'Você não recebe mais nenhuma mensagem automática.'];
  if (v.ficha.precisaHumano) return ['Aqui entra uma pessoa.', 'Ele não inventa resposta: chama a equipe e fica quieto.'];
  if (v.parou) return ['Ele também sabe a hora de parar.', 'Depois das mensagens combinadas, ele encerra com educação e não insiste.'];
  if (v.mensagens.at(-1).motivo) return ['Você sumiu. Ele não esqueceu.', 'Na maioria das lojas, essa conversa teria acabado aqui. Responda como você responderia.'];
  if (v.entendeu === 'Quer comprar') return ['Você decidiu, e o Pix já está aí.', 'Sem esperar alguém ficar livre para mandar a chave.'];
  if (v.ficha.valor) return ['Respondido na hora. Agora suma.', 'Faça o que quase todo cliente faz: veja o preço e não responda.'];
  return ['Ele entendeu e respondeu.', 'Agora pergunte o preço de alguma coisa.'];
}
function conversa(extra = {}) {
  const v = { ...d.conversa.ver(), ...extra };
  const [titulo, dica] = momento(v);
  const mudou = achar('h1').textContent !== titulo;
  achar('h1').textContent = titulo;
  achar('.d-dica').textContent = dica;
  if (mudou) { const b = achar('.d-bast'); b.classList.remove('entra'); void b.offsetWidth; b.classList.add('entra'); }
  achar('.tel-topo time').textContent = hora(v.agora);
  const fio = achar('#d-fio');
  fio.innerHTML = v.mensagens.map(balao).join('') + (v.venda ? `<div class="vendido"><small>${v.venda.recuperada ? 'Venda recuperada' : 'Venda'}</small>${dinheiro(v.venda.valor)}</div>` : '');
  achar('.d-chips').innerHTML = v.venda ? '' : d.conversa.sugestoes().map(([a, t]) => `<button data-demo="fala" data-tipo="${a}" class="${a === 'sumir' ? 'sumir' : ''}">${esc(t)}</button>`).join('');
  achar('.tel form').hidden = !!v.venda;
  const contato = linkContato();
  achar('.d-cartoes').innerHTML = v.venda
    ? `<article class="d-dono"><h2>O que o dono recebeu</h2><p><b>${v.venda.recuperada ? 'Venda recuperada' : 'Venda nova'}: ${dinheiro(v.venda.valor)}</b><br>${esc(v.nome)}, ${esc(v.ficha.interesse)}${v.sumicos ? `<br>Voltou depois de ${contagem(v.sumicos, 'lembrete', 'lembretes')}` : ''}</p></article>
       <div class="d-botoes">${contato ? `<a class="s-bt grande cheio" href="${contato}" target="_blank" rel="noopener">Quero isso na minha empresa</a>` : ''}<button class="s-bt grande ${contato ? 'vazado' : 'cheio'}" data-demo="painel">Ver o painel do dono</button><button class="s-bt grande vazado" data-demo="cliente">Tentar de novo</button></div>`
    : !v.mensagens.length ? '<article class="d-vazio"><h2>Bastidores</h2><p>Assim que você escrever, aparece aqui o que o sistema entendeu, o que anotou e o que vai fazer.</p></article>'
      : `<article><h2>Entendeu</h2><p class="d-grande">${v.entendeu}</p></article>
       <article><h2>Anotou</h2><p class="d-grande">${esc(v.ficha.interesse)}</p>${v.ficha.valor ? `<p>${dinheiro(v.ficha.valor)} em jogo</p>` : ''}</article>
       <article class="largo"><h2>Acabou de fazer</h2><ol>${v.passos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol></article>
       <article class="largo prox"><h2>Se você sumir</h2><p class="d-grande">${v.ficha.saiu ? 'Não manda nada' : v.ficha.precisaHumano ? 'Espera a equipe responder' : v.proxima?.horas ? `Te chama de novo em ${v.proxima.horas}h` : 'Não insiste mais'}</p></article>`;
  fio.scrollTop = fio.scrollHeight; // por último: os cartões mudam a altura da conversa
}
async function agir(tipo, texto) {
  if (d.ocupado) return;
  const c = d.conversa;
  const minha = d;
  const vivo = () => d === minha && d.conversa === c && achar('#d-fio');
  d.ocupado = true;
  const pausa = (ms) => new Promise((r) => setTimeout(r, calmo() ? 0 : ms));
  let extra = {};
  if (tipo === 'sumir') {
    const antes = c.ver().agora;
    const r = c.sumir();
    extra = { parou: r.parou };
    achar('.d-chips').innerHTML = '';
    const fio = achar('#d-fio');
    fio.insertAdjacentHTML('beforeend', '<p class="mudo num"></p>');
    fio.scrollTop = fio.scrollHeight;
    caixa().classList.add('sumiu');
    const passos = 8;
    for (let i = 1; i <= passos && vivo(); i++) {
      const horas = Math.max(1, Math.round((r.horas * i) / passos));
      achar('.mudo').textContent = `Você sumiu há ${horas}h`;
      achar('.tel-topo time').textContent = hora(antes + (r.horas * 36e5 * i) / passos);
      await pausa(190);
    }
    await pausa(350);
    caixa().classList.remove('sumiu');
  } else {
    const r = tipo === 'pagar' ? c.pagar() : tipo === 'equipe' ? c.equipe() : c.falar(tipo === 'audio' ? `Oi, queria saber quanto custa ${c.produto.nome}` : texto, tipo === 'audio' ? 'audio' : 'texto');
    if (r.erro) { d.ocupado = false; return; }
    const todas = c.ver().mensagens;
    const fio = achar('#d-fio');
    if (tipo !== 'equipe') {
      fio.innerHTML = todas.slice(0, todas.findLastIndex((m) => m.autor === 'cliente') + 1).map(balao).join('');
      if (todas.at(-1).autor !== 'cliente') fio.insertAdjacentHTML('beforeend', '<div class="b cliente d-digita" aria-hidden="true"><i></i><i></i><i></i></div>');
      fio.scrollTop = fio.scrollHeight;
      await pausa(750);
    }
  }
  if (!vivo()) return;
  d.ocupado = false;
  conversa(extra);
}

const ACOES = {
  sair: () => d.sair(false),
  painel: () => d.sair(true),
  dia: () => irParte('dia'),
  cliente: () => irParte('cliente'),
  tocar() { d.tocando = !d.tocando; if (d.tocando) quadro(); else { clearTimeout(tempo); achar('[data-demo=tocar]').textContent = 'Continuar'; } },
  pular() { d.atual = d.dia.quadros.length - 1; quadro(); },
  fala: (b) => agir(b.dataset.tipo, b.textContent),
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-demo]'); if (b && d) ACOES[b.dataset.demo](b); });
document.addEventListener('submit', (e) => {
  const tipo = e.target.dataset.demoForm;
  if (!tipo || !d) return;
  e.preventDefault();
  const campo = e.target.elements[0];
  if (tipo === 'nome') { montarConversa(campo.value); if (!matchMedia('(pointer: coarse)').matches) achar('.tel input').focus(); return; }
  const texto = campo.value;
  if (d.ocupado || !texto.trim()) return;
  campo.value = '';
  agir('falar', texto);
});
document.addEventListener('keydown', (e) => {
  if (!d || e.target.matches('select, input')) return;
  if (e.key === 'Escape') ACOES.sair();
  else if (e.key === ' ' && d.parte === 'dia' && !e.target.closest('button, a')) { e.preventDefault(); ACOES.tocar(); }
});
