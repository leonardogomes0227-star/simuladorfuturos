// Toca o roteiro da demonstração: um passo por vez, com pausa e pulo de cena.
import { criarRoteiro } from './demo.js';
import { SEGMENTOS } from './segmentos.js';
import { desenho } from './desenhos.js';
import { audio } from './telas.js';
import { esc, comLinks, hora, duracao } from './formato.js';

const NOME_TELA = { post: 'Instagram, comentários', direct: 'Instagram, Direct', whatsapp: 'WhatsApp', dono: 'WhatsApp do dono' };
let r = null;
let idAtual = '';
let atual = 0;
let tempo = 0;
let tocando = false;
let sair = () => {};
const caixa = () => document.querySelector('#demo');

export function abrirDemo(id, propria, aoSair) {
  idAtual = id;
  r = criarRoteiro(id, propria);
  sair = aoSair;
  atual = 0;
  const el = caixa();
  el.innerHTML = `
    <header><strong>${esc(r.empresa)}</strong><span class="fict">Simulação com dados fictícios</span>
      <label><span class="oculto">Tipo de negócio</span><select id="demo-segmento">${Object.entries(SEGMENTOS).map(([k, s]) => `<option value="${k}" ${k === id ? 'selected' : ''}>${s.rotulo}</option>`).join('')}</select></label>
      <button class="bt" data-demo="sair">Fechar</button></header>
    <div class="palco"><div class="fala" aria-live="polite"><h1 tabindex="-1"></h1><p></p><div class="fim"><button class="bt forte" data-demo="painel">Ver o painel</button><button class="bt" data-demo="repetir">Ver de novo</button></div></div>
      <div class="fone"><div class="fone-topo"><span class="avatar" aria-hidden="true"></span><div><b></b><small></small></div><time class="num"></time></div><div class="fone-fio"></div></div></div>
    <footer><button class="bt" data-demo="tocar"></button><div class="cenas">${r.cenas.map((c, i) => `<button data-demo="cena" data-i="${i}" aria-label="Cena ${i + 1}: ${esc(c.titulo)}"><i></i></button>`).join('')}</div></footer>`;
  el.hidden = false;
  document.body.classList.add('em-demo');
  tocar();
  el.querySelector('h1').focus({ preventScroll: true });
}
export function fecharDemo() {
  clearTimeout(tempo);
  tocando = false;
  r = null;
  caixa().hidden = true;
  caixa().innerHTML = '';
  document.body.classList.remove('em-demo');
}

function tocar() { tocando = true; mostrar(); }
function pausar() { tocando = false; clearTimeout(tempo); botao(); }
function botao() { caixa().querySelector('[data-demo=tocar]').textContent = r.passos[atual].fim ? 'Repetir' : tocando ? 'Pausar' : 'Continuar'; }
function irCena(i) {
  const alvo = Math.max(0, Math.min(r.cenas.length - 1, i));
  if (r.passos[atual].fim) tocando = true; // depois do fim, escolher uma cena volta a tocar
  atual = r.passos.findIndex((p) => p.cena === alvo);
  mostrar();
}

function mostrar() {
  clearTimeout(tempo);
  const el = caixa();
  const p = r.passos[atual];
  const c = r.cenas[p.cena];
  el.dataset.tom = p.tom;
  el.dataset.tela = p.tela;
  el.classList.toggle('acabou', !!p.fim);
  const h = el.querySelector('h1');
  if (h.textContent !== c.titulo) { h.textContent = c.titulo; h.nextElementSibling.textContent = c.texto; h.parentElement.classList.remove('entra'); void h.offsetWidth; h.parentElement.classList.add('entra'); }
  el.querySelector('.fone-topo .avatar').textContent = p.tela === 'post' ? r.empresa[0].toUpperCase() : p.tela === 'dono' ? 'R' : 'DR';
  el.querySelector('.fone-topo b').textContent = p.tela === 'post' ? r.empresa : p.tela === 'dono' ? 'Recupera' : r.pessoa.nome;
  el.querySelector('.fone-topo small').textContent = NOME_TELA[p.tela];
  el.querySelector('.fone-topo time').textContent = hora(p.relogio);
  const antes = r.passos[atual - 1];
  const nova = antes && antes.mensagens.length < p.mensagens.length;
  el.querySelector('.fone-fio').innerHTML = `${p.tela === 'post' ? `<div class="reels">${desenho(idAtual)}<b>${esc(r.produto)}</b><span>Reels</span></div>` : ''}
    ${p.mensagens.map((m, i) => `<div class="msg ${m.autor} ${nova && i === p.mensagens.length - 1 ? 'nova' : ''}">${p.tela === 'post' ? `<b>${m.autor === 'cliente' ? esc(r.pessoa.instagram) : esc(r.empresa)}</b>` : ''}${m.formato === 'audio' ? audio(m.texto) : `<p>${comLinks(esc(m.texto))}</p>`}${m.motivo ? '<footer>Retomada automática</footer>' : ''}</div>`).join('')}
    ${p.digitando ? '<div class="digitando" aria-hidden="true"><i></i><i></i><i></i></div>' : ''}
    ${p.silencio ? `<p class="calado num">Sem resposta há ${duracao(p.silencio)}</p>` : ''}`;
  const fio = el.querySelector('.fone-fio');
  fio.scrollTop = fio.scrollHeight;
  el.querySelectorAll('.cenas button').forEach((b, i) => {
    b.classList.toggle('feita', i < p.cena || !!p.fim);
    b.toggleAttribute('aria-current', i === p.cena);
    const daCena = r.passos.filter((x) => x.cena === i);
    if (i === p.cena) b.firstElementChild.style.width = p.fim ? '100%' : `${((daCena.indexOf(p) + 1) / daCena.length) * 100}%`;
    else b.firstElementChild.style.width = '';
  });
  if (p.fim) tocando = false;
  if (tocando) tempo = setTimeout(() => { atual++; mostrar(); }, p.dura);
  botao();
}

const ACOES = {
  sair: () => sair(false),
  painel: () => sair(true),
  repetir() { atual = 0; tocar(); },
  tocar: () => (r.passos[atual].fim ? ACOES.repetir() : tocando ? pausar() : tocar()),
  cena: (b) => irCena(Number(b.dataset.i)),
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-demo]'); if (b && r) ACOES[b.dataset.demo](b); });
document.addEventListener('keydown', (e) => {
  if (!r || e.target.matches('select')) return;
  if (e.key === 'Escape') ACOES.sair();
  else if (e.key === 'ArrowRight') irCena(r.passos[atual].cena + 1);
  else if (e.key === 'ArrowLeft') irCena(r.passos[atual].cena - 1);
  else if (e.key === ' ' && !e.target.closest('button, a')) { e.preventDefault(); ACOES.tocar(); }
});
