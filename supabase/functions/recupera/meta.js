// Conversa com a Meta: confere a assinatura, traduz os avisos e envia as mensagens.

const enc = new TextEncoder();
/** Compara o x-hub-signature-256 com os segredos dos aplicativos. */
export async function assinaturaValida(corpo, cabecalho, segredos) {
  const hex = /^sha256=([0-9a-f]{64})$/.exec(cabecalho || '')?.[1];
  if (!hex) return false;
  const assinatura = Uint8Array.from(hex.match(/../g), (x) => parseInt(x, 16));
  for (const s of segredos.filter(Boolean)) {
    const chave = await crypto.subtle.importKey('raw', enc.encode(s), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    if (await crypto.subtle.verify('HMAC', chave, assinatura, enc.encode(corpo))) return true;
  }
  return false;
}

/** Aviso da Meta → lista de { canal, conta, id, ...evento } no formato que o motor entende. */
export function traduzir(corpo) {
  const saida = [];
  for (const entrada of corpo?.entry || []) {
    if (corpo.object === 'whatsapp_business_account') {
      for (const { field, value: v } of entrada.changes || []) {
        if (field === 'messages' && v?.metadata) saida.push(...doWhatsapp(v));
        // Número usado também no aplicativo do celular: o que a equipe manda por lá chega aqui.
        if (field === 'smb_message_echoes' && v?.metadata) saida.push(...(v.message_echoes || []).filter((m) => !SEM_CONVERSA.has(m.type)).map((m) => ({ canal: 'whatsapp', conta: String(v.metadata.phone_number_id), id: m.id, tipo: 'eco', em: Number(m.timestamp) * 1000, telefone: m.to || '', wa: m.to_user_id || '', texto: m.text?.body || '[anexo]' })));
      }
    } else if (corpo.object === 'instagram') saida.push(...doInstagram(entrada));
  }
  return saida;
}

/** Reagir, apagar e editar não são mensagens novas: não respondem nem pausam nada. */
const SEM_CONVERSA = new Set(['reaction', 'revoke', 'edit']);

function doWhatsapp(v) {
  const conta = String(v.metadata.phone_number_id);
  const base = { canal: 'whatsapp', conta };
  const mensagens = (v.messages || []).map((m) => {
    const em = Number(m.timestamp) * 1000;
    if (m.type === 'system') return { ...base, id: m.id, tipo: 'mudou', em, de: m.system?.previous_user_id || '', telefoneAntigo: m.from || '', wa: m.system?.user_id || '', telefone: m.system?.wa_id || '' };
    const pessoa = (v.contacts || []).find((c) => (m.from_user_id && c.user_id === m.from_user_id) || (m.from && c.wa_id === m.from)) || {};
    const e = { ...base, id: m.id, tipo: 'mensagem', em, origem: m.referral ? 'anuncio' : 'whatsapp', telefone: m.from || '', wa: m.from_user_id || '', nome: pessoa.profile?.name || '' };
    if (m.referral) Object.assign(e, { detalhe: m.referral.headline || m.referral.source_id || 'Anúncio', anuncio: m.referral.ctwa_clid || '' });
    if (m.type === 'text') return { ...e, texto: m.text?.body || '' };
    if (m.type === 'button') return { ...e, texto: m.button?.text || '' };
    if (m.type === 'interactive') return { ...e, texto: m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || '' };
    if (m.type === 'image') return { ...e, formato: 'imagem', texto: m.image?.caption || '', midia: { id: m.image?.id } };
    if (m.type === 'audio') return { ...e, formato: 'audio', texto: '' };
    if (SEM_CONVERSA.has(m.type)) return null;
    return { ...e, texto: `[${{ video: 'vídeo', document: 'documento', sticker: 'figurinha', location: 'localização', contacts: 'contato' }[m.type] || 'mensagem não suportada'}]` };
  });
  const falhas = (v.statuses || []).filter((s) => s.status === 'failed').map((s) => ({ ...base, id: `${s.id}:falhou`, tipo: 'falhou', em: Number(s.timestamp) * 1000, idExterno: s.id, codigo: s.errors?.[0]?.code, motivo: s.errors?.[0]?.title || '' }));
  return [...mensagens.filter(Boolean), ...falhas];
}

function doInstagram(entrada) {
  const base = { canal: 'instagram', conta: String(entrada.id) };
  const mudancas = entrada.changes || (entrada.field ? [entrada] : []);
  const comentarios = mudancas.map((c) => ({ ...c, value: { ...c.value, id: c.value?.id || c.value?.comment_id } })).filter((c) => c.field === 'comments' && c.value.id && String(c.value.from?.id) !== base.conta && !c.value.from?.self_ig_scoped_id)
    .map(({ value: v }) => ({ ...base, id: `c:${v.id}`, tipo: 'mensagem', origem: 'comentario', em: Number(entrada.time) * (entrada.time > 1e11 ? 1 : 1000), ig: String(v.from?.id || ''), instagram: v.from?.username || '', texto: v.text || '', comentarioId: v.id, detalhe: '' }));
  const mensagens = (entrada.messaging || []).filter((x) => x.message?.mid && !x.message.is_deleted && !x.message.is_self).map((x) => {
    const m = x.message;
    const em = Number(x.timestamp);
    if (m.is_echo) return m.text ? { ...base, id: m.mid, tipo: 'eco', em, ig: String(x.recipient.id), texto: m.text } : null;
    const anexo = m.attachments?.[0];
    const e = { ...base, id: m.mid, tipo: 'mensagem', em, ig: String(x.sender.id), origem: m.reply_to?.story ? 'story' : m.referral ? 'anuncio' : 'direct', texto: m.text || '' };
    if (m.referral) e.detalhe = m.referral.ads_context_data?.ad_title || m.referral.ad_id || 'Anúncio';
    if (anexo?.type === 'image') return { ...e, formato: 'imagem', midia: { url: anexo.payload?.url } };
    if (anexo?.type === 'audio') return { ...e, formato: 'audio' };
    return { ...e, texto: e.texto || '[anexo]' };
  });
  return [...comentarios, ...mensagens.filter(Boolean)];
}

export class ErroMeta extends Error {
  constructor(status, dados) {
    super(dados?.error?.message || `A Meta respondeu ${status}.`);
    this.codigo = dados?.error?.code;
    this.status = status;
  }
  get semAcesso() { return this.codigo === 190 || this.status === 401; } // token vencido ou revogado
  get passageiro() { return this.status === 429 || this.status >= 500 || [4, 80007, 130429, 131056].includes(this.codigo); }
}

export function criarMeta({ fetch, versao = 'v27.0', hosts = {} }) {
  const host = { whatsapp: hosts.whatsapp || 'https://graph.facebook.com', instagram: hosts.instagram || 'https://graph.instagram.com' };
  async function chamar(conexao, caminho, corpo) {
    const r = await fetch(`${host[conexao.canal]}${caminho.startsWith('/') ? '' : `/${versao}/`}${caminho}`, {
      method: corpo ? 'POST' : 'GET',
      headers: { Authorization: `Bearer ${conexao.token}`, ...(corpo && { 'Content-Type': 'application/json' }) },
      body: corpo && JSON.stringify(corpo),
      signal: AbortSignal.timeout(15e3),
    });
    const dados = await r.json().catch(() => null);
    if (!r.ok || dados?.error) throw new ErroMeta(r.status, dados);
    return dados;
  }
  const waba = (conexao, resto) => `${encodeURIComponent(conexao.extra.waba)}/${resto}`;
  return {
    /** Envia uma mensagem do motor. Devolve o id dela na Meta. */
    async enviar(conexao, msg, cliente, modelo) {
      if (conexao.canal === 'instagram') {
        if (msg.publica) return (await chamar(conexao, `${msg.comentarioId}/replies`, { message: msg.texto })).id;
        const recipient = msg.comentarioId ? { comment_id: msg.comentarioId } : { id: cliente.ig };
        const fora = msg.autor === 'humano' && msg.em - cliente.janela.instagram >= 24 * 3600e3;
        const r = await chamar(conexao, `${conexao.id_externo}/messages`, { recipient, message: { text: msg.texto }, ...(fora && { messaging_type: 'MESSAGE_TAG', tag: 'HUMAN_AGENT' }) });
        return r.message_id;
      }
      const corpo = { messaging_product: 'whatsapp', recipient_type: 'individual', ...(cliente.telefone ? { to: cliente.telefone } : { recipient: cliente.wa }) };
      if (modelo) Object.assign(corpo, { type: 'template', template: { name: modelo.nome, language: { code: 'pt_BR' }, components: modelo.valores.length ? [{ type: 'body', parameters: modelo.valores.map(([parameter_name, text]) => ({ type: 'text', parameter_name, text })) }] : [] } });
      else Object.assign(corpo, { type: 'text', text: { body: msg.texto, preview_url: false } });
      return (await chamar(conexao, `${conexao.id_externo}/messages`, corpo)).messages[0].id;
    },
    async renovar(conexao) { const r = await chamar(conexao, `/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(conexao.token)}`); if (!r.access_token) throw new Error('Renovação sem token.'); return r.access_token; },
    async perfil(conexao, ig) { const r = await chamar(conexao, `${encodeURIComponent(ig)}?fields=name,username`); return { nome: r.name || '', instagram: r.username || '' }; },
    /** Confere se o token realmente abre a conta e liga os avisos dela a este aplicativo. */
    async conferir(conexao) {
      if (conexao.canal === 'instagram') {
        const eu = await chamar(conexao, 'me?fields=user_id,username');
        if (String(eu.user_id) !== conexao.id_externo) throw new Error('Este token é de outra conta do Instagram.');
        await chamar(conexao, `${conexao.id_externo}/subscribed_apps?subscribed_fields=comments,messages`, {});
        return `@${eu.username}`;
      }
      const numeros = await chamar(conexao, waba(conexao, 'phone_numbers?fields=id,display_phone_number&limit=100'));
      const numero = numeros.data?.find((n) => String(n.id) === conexao.id_externo);
      if (!numero) throw new Error('Este número não pertence à conta do WhatsApp informada.');
      await chamar(conexao, waba(conexao, 'subscribed_apps'), {});
      return numero.display_phone_number;
    },
    async baixarFoto(conexao, midia) {
      // O link do Instagram já vem assinado; o do WhatsApp exige o token.
      const url = midia.id ? (await chamar(conexao, encodeURIComponent(midia.id))).url : midia.url;
      const { protocol, hostname } = new URL(url);
      if (protocol !== 'https:' || !/(^|\.)(fbsbx|fbcdn|cdninstagram|facebook|whatsapp)\.(com|net)$/.test(hostname)) throw new Error('Endereço de foto inesperado.');
      const r = await fetch(url, { headers: midia.id ? { Authorization: `Bearer ${conexao.token}` } : {}, signal: AbortSignal.timeout(15e3) });
      if (!r.ok) throw new Error(`Foto indisponível (${r.status}).`);
      const bytes = new Uint8Array(await r.arrayBuffer());
      if (bytes.length > 5e6) throw new Error('Foto grande demais.');
      let bin = '';
      for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
      return { tipo: (r.headers.get('content-type') || 'image/jpeg').split(';')[0], base64: btoa(bin) };
    },
    async modelos(conexao) { return (await chamar(conexao, waba(conexao, 'message_templates?fields=name,status,rejected_reason&limit=200'))).data || []; },
    async pedirModelo(conexao, m) {
      return chamar(conexao, waba(conexao, 'message_templates'), {
        name: m.nome, language: 'pt_BR', category: 'MARKETING', parameter_format: 'named',
        components: [{ type: 'BODY', text: m.corpo, ...(m.campos.length && { example: { body_text_named_params: m.campos.map((c) => ({ param_name: c, example: { nome: 'Ana', produto: 'Vestido midi', empresa: 'Loja Exemplo' }[c] || 'R$ 100,00' })) } }) }],
      });
    },
    /** Devolve ao anúncio a venda que ele gerou. */
    venda: (conexao, conversao, clique) => chamar(conexao, `${encodeURIComponent(conexao.extra.dataset)}/events`, {
      data: [{ event_name: 'Purchase', event_time: Math.floor(conversao.em / 1000), event_id: conversao.id, action_source: 'business_messaging', messaging_channel: 'whatsapp', user_data: { whatsapp_business_account_id: conexao.extra.waba, ctwa_clid: clique }, custom_data: { currency: 'BRL', value: conversao.valor } }],
    }),
  };
}

const CAMPOS = ['nome', 'produto', 'empresa', 'valor'];
/** Texto da loja → modelo de mensagem que a Meta aprova. Mudou o texto, muda o nome e precisa aprovar de novo. */
export async function comoModelo(base, dados) {
  let texto = String(base).trim();
  // Sem nome no cadastro, o modelo é outro: a Meta não aceita campo vazio.
  if (!dados.nome) { texto = texto.replace(/^\{nome\}[,!]?\s*/, '').replace(/,?\s*\{nome\}/g, ''); texto = texto.charAt(0).toUpperCase() + texto.slice(1); }
  if (/^\{\w+\}/.test(texto)) texto = `Oi, ${texto}`; // não pode começar nem terminar com um campo
  if (/\{\w+\}\W?$/.test(texto)) texto += ' Me conta aqui.';
  const campos = CAMPOS.filter((c) => texto.includes(`{${c}}`));
  const corpo = texto.replace(/\{(\w+)\}/g, (t, c) => (CAMPOS.includes(c) ? `{{${c}}}` : t));
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(corpo)));
  const nome = `recupera_${[...h.slice(0, 6)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
  return { nome, corpo, campos, valores: campos.map((c) => [c, String(dados[c] || '-')]) };
}
