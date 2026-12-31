// Saída de mensagens. Hoje só simula: nada sai de verdade.
// Para ligar as APIs, troque `entregar` (ex.: chamada ao n8n) mantendo o retorno.
import { DIA } from './modelo.js';

export function entregar(estado, mensagem) {
  return { ok: estado.integracoes[mensagem.canal] };
}

/**
 * Regras da Meta sobre quem pode ser chamado:
 * - até 24h depois da última mensagem do cliente, texto livre;
 * - depois disso, WhatsApp só com modelo aprovado e Instagram não permite automação
 *   (uma pessoa ainda pode responder até 7 dias);
 * - comentário não abre essa janela: permite uma única mensagem no Direct.
 */
export function escolherCanal(cliente, agora, { humano = false, preferido = cliente.canal } = {}) {
  const idade = (canal) => (cliente.janela[canal] ? agora - cliente.janela[canal] : Infinity);
  const livre = (canal) => idade(canal) < DIA && (canal !== 'whatsapp' || cliente.telefone);
  const outro = preferido === 'whatsapp' ? 'instagram' : 'whatsapp';
  if (livre(preferido)) return { canal: preferido, modelo: false };
  if (humano && preferido === 'instagram' && idade('instagram') < 7 * DIA) return { canal: 'instagram', modelo: false };
  if (livre(outro)) return { canal: outro, modelo: false };
  if (cliente.telefone) return { canal: 'whatsapp', modelo: true };
  return null;
}
