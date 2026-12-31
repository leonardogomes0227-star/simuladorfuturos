// Onde os dados ficam. Hoje: localStorage deste navegador.
// Para o Supabase, reescreva só este arquivo (carregar/salvar/apagar).
import { novoEstado } from './modelo.js';

const CHAVE = 'recupera:v1';

/** Confere o formato e completa campos que faltarem. */
export function validar(dados) {
  if (!dados || typeof dados !== 'object' || dados.versao !== 1 || !Number.isFinite(dados.agora)) throw new Error('Arquivo não é um backup do Recupera.');
  const base = novoEstado(dados.agora);
  for (const [k, v] of Object.entries(base)) {
    if (Array.isArray(v) && dados[k] !== undefined && !Array.isArray(dados[k])) throw new Error(`Backup com a lista "${k}" inválida.`);
  }
  const regras = { ...base.regras, ...dados.regras };
  regras.atendimento = { ...base.regras.atendimento, ...regras.atendimento };
  return { ...base, ...dados, regras, empresa: { ...base.empresa, ...dados.empresa }, integracoes: { ...base.integracoes, ...dados.integracoes } };
}
export function carregar() {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return null;
    const dados = JSON.parse(bruto);
    // Exemplo salvo pela primeira versão: começa de novo com o atual.
    if (dados.exemplo === undefined && dados.empresa?.nome === 'Loja Exemplo') return null;
    return validar(dados);
  } catch (e) {
    console.error('Dados salvos ilegíveis', e);
    return null;
  }
}
export function salvar(estado) {
  try { localStorage.setItem(CHAVE, JSON.stringify(estado)); return true; } catch { return false; }
}
