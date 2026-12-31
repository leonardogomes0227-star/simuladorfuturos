// Formatação usada pelas telas.
import { HORA, DIA } from './modelo.js';

export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export function duracao(ms) {
  if (ms < HORA) return `${Math.max(1, Math.round(ms / 60e3))} min`;
  if (ms < 2 * DIA) return `${Math.floor(ms / HORA)}h`;
  return `${Math.floor(ms / DIA)} dias`;
}
/** Links viram um botão curto. Recebe texto já escapado. */
export const comLinks = (html) => html.replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u.includes('//wa.me/') ? 'Continuar no WhatsApp' : u}</a>`);
export const TRACOS = {
  campanhas: '<path d="M4 10v4h3l8 5V5L7 10z"/><path d="M18.5 9a4 4 0 0 1 0 6"/>',
  fluxos: '<circle cx="5" cy="12" r="2.2"/><circle cx="18.5" cy="5.5" r="2.2"/><circle cx="18.5" cy="18.5" r="2.2"/><path d="M7.2 12h3.800l5.3-6M11 12l5.3 6"/>',
  empresas: '<path d="M4 20V5h9v15M13 10h7v10M2.5 20h19"/><path d="M7 9h3M7 13h3M16 14h1.5"/>',
  mais: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  foto: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M4 16l4.5-4 4 3.5 3-2.5 4.5 4"/><path d="M15.5 9h.01"/>',
  audio: '<path d="M8 5l11 7-11 7z"/>',
  hoje: '<path d="M4 13a8 8 0 1 1 16 0"/><path d="M12 13l4-4"/><path d="M3 18h18"/>',
  conversas: '<path d="M4 5h16v11H10l-4 4v-4H4z"/><path d="M8 9h8M8 12h5"/>',
  clientes: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6"/><path d="M16 5a3.5 3.5 0 0 1 0 6.500M18 14.500c2 .8 3.2 2.7 3.5 5.5"/>',
  automacoes: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>',
  resultados: '<path d="M4 4v16h16"/><path d="M8 16v-4M12.5 16V8M17 16v-6"/>',
  ajustes: '<path d="M4 9l1.5-5h13L20 9"/><path d="M5 11v9h14v-9"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9z"/><path d="M10 20v-5h4v5"/>',
  instagram: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.6"/><path d="M16.6 7.400h.01"/>',
  whatsapp: '<path d="M4 20l1.2-4A8 8 0 1 1 8 19z"/><path d="M9 9c0 3.5 2.5 6 6 6"/>',
};
export const icone = (id) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${TRACOS[id]}</svg>`;
export const dataHora = (t) => new Date(t).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
export const contagem = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
