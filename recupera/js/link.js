// Link personalizado: os dados da loja vão no próprio endereço, sem banco.
import { segmento, SEGMENTOS } from './segmentos.js';

export function montarLink({ nome, segmento: s, produto, preco, cor }) {
  const bytes = new TextEncoder().encode(JSON.stringify([nome, s, produto, preco, cor]));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** Devolve null se o link estiver estragado. Nada do que vem dele é confiável: tudo é conferido. */
export function lerLink(codigo) {
  try {
    const bin = atob(codigo.replace(/-/g, '+').replace(/_/g, '/'));
    const [nome, s, produto, preco, cor] = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    if (typeof nome !== 'string' || !nome.trim() || !Object.hasOwn(SEGMENTOS, s)) return null;
    const base = segmento(s).produtos[0];
    const temProduto = typeof produto === 'string' && produto.trim() && preco > 0 && preco < 1e7;
    return {
      segmento: s, nome: nome.trim().slice(0, 60), cor: corValida(cor),
      produto: temProduto ? { id: 'p1', nome: produto.trim().slice(0, 60), preco: Number(preco), palavras: [] } : { ...base },
    };
  } catch { return null; }
}
export const corValida = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : '');

/** Escurece a cor até o texto branco ficar legível sobre ela (contraste 4,5). */
export function corLegivel(hex) {
  let rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const luz = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  const contraste = () => 1.05 / (0.2126 * luz(rgb[0]) + 0.7152 * luz(rgb[1]) + 0.0722 * luz(rgb[2]) + 0.05);
  while (contraste() < 4.6) rgb = rgb.map((v) => Math.floor(v * 0.94));
  return `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
