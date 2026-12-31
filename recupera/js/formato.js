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
