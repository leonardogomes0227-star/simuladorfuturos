/* e2f103cf3c gerado por npm run juntar */
// js/modelo.js
var HORA = 36e5;
var DIA = 24 * HORA;
var ORIGENS = {
  comentario: "Comentário no Instagram",
  story: "Resposta a Story",
  direct: "Direct do Instagram",
  whatsapp: "WhatsApp direto",
  anuncio: "Anúncio",
  importado: "Cliente antigo"
};
var INTENCOES = {
  preco: "Pediu preço",
  fechar: "Quer comprar",
  duvida: "Tirou uma dúvida",
  catalogo: "Quer ver opções",
  oi: "Começou a conversa",
  tchau: "Agradeceu",
  pensar: "Vai pensar",
  humano: "Precisa de uma pessoa",
  sair: "Pediu para parar"
};
var semAcento = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
var limpo = (t) => ` ${semAcento(t).replace(/[^a-z0-9]+/g, " ").trim()} `;
function contem(texto, palavras) {
  const alvo = limpo(texto);
  return palavras.some((p) => limpo(p).trim() && alvo.includes(limpo(p)));
}
var deslocamento = (estado, t) => Number.isFinite(estado.empresa.fuso) ? estado.empresa.fuso * HORA : -new Date(t).getTimezoneOffset() * 6e4;
var igualA = (texto, frases) => frases.some((f) => limpo(f) === limpo(texto));
function normalizarTelefone(t) {
  let d = String(t ?? "").replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  if (/^55\d\d[6-9]\d{7}$/.test(d)) d = `${d.slice(0, 4)}9${d.slice(4)}`;
  return d.length >= 12 && d.length <= 15 ? d : "";
}
var normalizarInstagram = (t) => String(t ?? "").trim().replace(/^@/, "").toLowerCase();
var dinheiro = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function preencher(modelo, dados) {
  let t = String(modelo);
  if (!dados.nome) {
    t = t.replace(/^\{nome\}[,!]?\s*/, "").replace(/,?\s*\{nome\}/g, "");
    t = t.charAt(0).toUpperCase() + t.slice(1);
  }
  return t.replace(/\{(\w+)\}/g, (tudo, k) => dados[k] === void 0 ? tudo : dados[k]);
}

// js/atendente.js
var SAIR = ["parar", "pare", "sair", "stop", "não quero mais receber", "não quero receber mensagens", "para de mandar mensagem", "não me mande mais mensagem"];
var HUMANO = ["desconto", "negociar", "mais barato", "faz por", "atendente", "falar com alguém", "falar com uma pessoa", "humano", "vendedor", "troca", "trocar", "defeito", "reclamação", "reclamar", "problema", "cancelar", "devolver", "devolução"];
var FECHAR = ["pix", "fechar", "vou levar", "vou querer", "pode separar", "como pago", "como faço para pagar", "link de pagamento", "quero comprar", "quero agendar", "pode agendar", "quero pedir"];
var CONFIRMA = ["sim", "quero", "eu quero", "quero sim", "sim quero", "pode ser", "ainda quero"];
var PRECO = ["preço", "preços", "valor", "valores", "quanto", "custa", "orçamento"];
var OI = ["oi", "olá", "ola", "bom dia", "boa tarde", "boa noite", "opa"];
var TCHAU = ["obrigado", "obrigada", "valeu", "ok", "ok obrigado", "ok obrigada", "beleza", "muito obrigado", "muito obrigada"];
var pediuParaSair = (texto) => igualA(texto, SAIR);
var acharProduto = (estado, texto) => estado.produtos.find((p) => contem(texto, [p.nome, ...p.palavras]));
var catalogo = (estado) => estado.produtos.map((p) => `• ${p.nome}: ${dinheiro(p.preco)}`).join("\n");
function responder(estado, cliente, { texto, formato = "texto", produtoId, ia }) {
  const chamar = (motivo) => ({ intencao: "humano", humano: motivo, texto: "Vou chamar uma pessoa da equipe para te responder certinho, só um momento." });
  if (formato === "audio" && !texto) return chamar("Mandou um áudio que não deu para entender");
  if (formato === "imagem") {
    const visto = estado.produtos.find((p) => p.id === produtoId);
    if (!visto) return chamar("Mandou uma foto que a automação não reconheceu");
    if (!contem(texto, HUMANO)) return { intencao: "preco", produto: visto, texto: `Achei! É ${visto.nome}, sai por ${dinheiro(visto.preco)}. ${estado.regras.atendimento.oferta}` };
  }
  if (contem(texto, HUMANO) || ia?.intencao === "humano") return chamar("Quer negociar ou resolver um problema");
  const quer = (id) => ia?.intencao ? ia.intencao === id : null;
  const produto = estado.produtos.find((p) => p.id === ia?.produtoId) || acharProduto(estado, texto);
  const interesse = produto || estado.produtos.find((p) => p.id === cliente.produtoId);
  const emNegociacao = ["orcamento", "pagamento"].includes(cliente.etapa);
  if (quer("fechar") ?? (contem(texto, FECHAR) || emNegociacao && igualA(texto, CONFIRMA))) {
    if (interesse && !estado.empresa.pix) return { ...chamar("Quer pagar, mas a chave Pix não está cadastrada"), produto: interesse };
    if (interesse) return { intencao: "fechar", produto: interesse, texto: resumoPedido(estado, interesse.nome, produto ? produto.preco : cliente.valorOrcamento || interesse.preco) };
    if (estado.produtos.length) return { intencao: "catalogo", texto: `Que bom! Qual deles você quer?
${catalogo(estado)}` };
  }
  const resposta = estado.faq[ia?.pergunta] || estado.faq.find((f) => contem(texto, f.palavras));
  if (ia?.intencao ? quer("preco") || quer("catalogo") : contem(texto, PRECO) || produto && !resposta) {
    if (interesse) return { intencao: "preco", produto: interesse, texto: `${interesse.nome} sai por ${dinheiro(interesse.preco)}. ${estado.regras.atendimento.oferta}` };
    if (estado.produtos.length) return { intencao: "catalogo", texto: `Estes são os nossos preços:
${catalogo(estado)}
Qual te interessou?` };
  }
  if (resposta) return { intencao: "duvida", texto: resposta.resposta, produto };
  if (quer("tchau") ?? igualA(texto, TCHAU)) return { intencao: "tchau", texto: "Por nada! Qualquer coisa é só chamar.", encerra: true };
  if (quer("pensar") ?? contem(texto, ["vou pensar", "vou ver", "depois te falo"])) return { intencao: "pensar", texto: "Sem problema! Fico por aqui se precisar." };
  if (quer("oi") ?? contem(texto, OI)) return { intencao: "oi", texto: `Oi! Aqui é da ${estado.empresa.nome}. O que você está procurando?` };
  return chamar("Pergunta que a automação não sabe responder");
}
var resumoPedido = (estado, item, valor) => `${estado.regras.atendimento.resumo}:
${item}: ${dinheiro(valor)}

Chave Pix: ${estado.empresa.pix}
Assim que pagar, manda o comprovante aqui.`;

// js/canais.js
function entregar(estado, mensagem) {
  return { ok: estado.integracoes[mensagem.canal] };
}
function escolherCanal(cliente, agora, { humano = false, preferido = cliente.canal } = {}) {
  const temWhatsapp = !!(cliente.telefone || cliente.wa);
  const idade = (canal) => cliente.janela[canal] ? agora - cliente.janela[canal] : Infinity;
  const livre = (canal) => idade(canal) < DIA && (canal !== "whatsapp" || temWhatsapp);
  const outro = preferido === "whatsapp" ? "instagram" : "whatsapp";
  if (livre(preferido)) return { canal: preferido, modelo: false };
  if (humano && preferido === "instagram" && idade("instagram") < 7 * DIA) return { canal: "instagram", modelo: false };
  if (livre(outro)) return { canal: outro, modelo: false };
  if (temWhatsapp) return { canal: "whatsapp", modelo: true };
  return null;
}

// js/metricas.js
var soma = (vendas) => vendas.reduce((t, v) => t + v.valor, 0);
function metricas(estado, agora, dias) {
  const no = (em) => em > agora - dias * DIA && em <= agora;
  const vendas = estado.vendas.filter((v) => no(v.em));
  const recuperadas = vendas.filter((v) => v.recuperada);
  const escreveu = /* @__PURE__ */ new Map();
  for (const m of estado.mensagens) if (m.autor === "cliente" && no(m.em)) escreveu.set(m.clienteId, Math.max(m.em, escreveu.get(m.clienteId) || 0));
  const respondidos = [...escreveu].filter(([id, em]) => estado.mensagens.some((m) => m.clienteId === id && m.autor !== "cliente" && m.status === "enviada" && m.em >= em)).length;
  return {
    novos: estado.clientes.filter((c) => no(c.criadoEm) && c.origem.tipo !== "importado").length,
    voltaram: new Set(estado.retornos.filter((r) => no(r.em)).map((r) => r.clienteId)).size,
    vendas: vendas.length,
    faturamento: soma(vendas),
    vendasRecuperadas: recuperadas.length,
    recuperado: soma(recuperadas),
    porFollowup: soma(recuperadas.filter((v) => v.recuperada === "followup")),
    porReativacao: soma(recuperadas.filter((v) => v.recuperada === "reativacao")),
    porCampanha: soma(recuperadas.filter((v) => v.recuperada === "campanha")),
    taxaResposta: escreveu.size ? respondidos / escreveu.size : null
  };
}
function textoResumo(estado, agora) {
  const m = metricas(estado, agora, 7);
  return [
    `Resumo da semana: ${estado.empresa.nome}`,
    "",
    `Novos contatos: ${m.novos}`,
    `Clientes que voltaram a responder: ${m.voltaram}`,
    `Vendas fechadas: ${m.vendas} (${dinheiro(m.faturamento)})`,
    `Vendas recuperadas: ${m.vendasRecuperadas} (${dinheiro(m.recuperado)})`,
    `Taxa de resposta: ${m.taxaResposta === null ? "sem mensagens" : `${Math.round(m.taxaResposta * 100)}%`}`
  ].join("\n");
}

// js/motor.js
var JANELA_RECUPERACAO = 7 * DIA;
var novoId = (estado, prefixo) => `${prefixo}${++estado.seq}`;
var LETRAS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function novoCodigo(estado) {
  let codigo;
  do
    codigo = [...crypto.getRandomValues(new Uint8Array(6))].map((n) => LETRAS[n % LETRAS.length]).join("");
  while (estado.clientes.some((c) => c.codigo === codigo));
  return codigo;
}
var acharCliente = (estado, id) => estado.clientes.find((c) => c.id === id);
var mensagensDe = (estado, id) => estado.mensagens.filter((m) => m.clienteId === id).sort((a, b) => a.em - b.em);
function avisar(estado, nivel, texto, agora, clienteId = null) {
  estado.avisos.push({ id: novoId(estado, "a"), nivel, texto, em: agora, clienteId, lido: nivel === "info" });
}
function rastrear(estado, execucao) {
  estado.execucoes.push({ id: novoId(estado, "e"), ok: true, ...execucao });
  if (estado.execucoes.length > 200) estado.execucoes.shift();
}
function criarCliente(estado, dados, agora) {
  const c = {
    id: novoId(estado, "c"),
    codigo: novoCodigo(estado),
    nome: "",
    instagram: "",
    telefone: "",
    ig: "",
    wa: "",
    // identificadores da Meta; desde 2026 o WhatsApp pode não informar o número
    origem: { tipo: "whatsapp", detalhe: "" },
    canal: "whatsapp",
    etapa: "novo",
    produtoId: null,
    valorOrcamento: 0,
    criadoEm: agora,
    ultimaInteracaoEm: agora,
    janela: { instagram: 0, whatsapp: 0 },
    silencioDesde: null,
    passoFollowup: 0,
    semPermissao: false,
    ultimaCompraEm: null,
    passoReativacao: 0,
    ultimoToque: null,
    recuperacao: null,
    pausado: false,
    pausadoAte: null,
    precisaHumano: "",
    saiu: false,
    ...dados
  };
  estado.clientes.push(c);
  return c;
}
function unir(estado, a, b, agora) {
  if (a === b) return a;
  const [fica, sai] = a.criadoEm <= b.criadoEm ? [a, b] : [b, a];
  const recente = a.ultimaInteracaoEm >= b.ultimaInteracaoEm ? a : b;
  const juntos = {
    nome: fica.nome || sai.nome,
    instagram: fica.instagram || sai.instagram,
    telefone: fica.telefone || sai.telefone,
    ig: fica.ig || sai.ig,
    wa: fica.wa || sai.wa,
    anuncio: recente.anuncio || fica.anuncio || sai.anuncio,
    janela: { instagram: Math.max(a.janela.instagram, b.janela.instagram), whatsapp: Math.max(a.janela.whatsapp, b.janela.whatsapp) },
    ultimaCompraEm: Math.max(a.ultimaCompraEm || 0, b.ultimaCompraEm || 0) || null,
    passoReativacao: Math.max(a.passoReativacao, b.passoReativacao),
    produtoId: recente.produtoId || fica.produtoId || sai.produtoId,
    valorOrcamento: recente.valorOrcamento || fica.valorOrcamento || sai.valorOrcamento,
    recuperacao: a.recuperacao || b.recuperacao,
    ultimoToque: a.ultimoToque || b.ultimoToque,
    pausado: a.pausado || b.pausado,
    pausadoAte: a.pausado && b.pausado ? recente.pausadoAte : a.pausadoAte || b.pausadoAte,
    precisaHumano: a.precisaHumano || b.precisaHumano,
    saiu: a.saiu || b.saiu
  };
  for (const k of ["etapa", "canal", "silencioDesde", "passoFollowup", "semPermissao", "ultimaInteracaoEm"]) juntos[k] = recente[k];
  Object.assign(fica, juntos);
  for (const lista of ["mensagens", "vendas", "retornos", "conversoes", "avisos", "execucoes"]) {
    for (const item of estado[lista]) if (item.clienteId === sai.id) item.clienteId = fica.id;
  }
  estado.clientes = estado.clientes.filter((c) => c !== sai);
  avisar(estado, "info", `Dois cadastros de ${rotulo(fica)} viraram um só.`, agora, fica.id);
  return fica;
}
var rotulo = (c) => c.nome || (c.instagram ? `@${c.instagram}` : c.telefone) || "Sem nome";
function identificar(estado, e, agora) {
  const telefone = normalizarTelefone(e.telefone);
  const instagram = normalizarInstagram(e.instagram);
  const codigo = e.canal === "whatsapp" && /c[oó]d\.?\s*([A-Z0-9]{6})\b/i.exec(e.texto || "")?.[1].toUpperCase();
  const achados = [
    e.ig && estado.clientes.find((c) => c.ig === e.ig),
    e.wa && estado.clientes.find((c) => c.wa === e.wa),
    instagram && estado.clientes.find((c) => c.instagram === instagram),
    telefone && estado.clientes.find((c) => c.telefone === telefone),
    // O código só liga a um cadastro que ainda não tem telefone.
    codigo && estado.clientes.find((c) => c.codigo === codigo && (!c.telefone || c.telefone === telefone))
  ].filter(Boolean);
  let cliente = achados[0];
  for (const outro of achados.slice(1)) cliente = unir(estado, cliente, outro, agora);
  if (!cliente) cliente = criarCliente(estado, { origem: { tipo: e.origem, detalhe: e.detalhe || "" }, canal: e.canal }, agora);
  cliente.nome ||= String(e.nome || "").trim();
  cliente.instagram ||= instagram;
  cliente.telefone ||= telefone;
  if (e.ig) cliente.ig = e.ig;
  if (e.wa) cliente.wa = e.wa;
  if (e.anuncio) cliente.anuncio = e.anuncio;
  return cliente;
}
var dadosTexto = (estado, c) => {
  const numero = normalizarTelefone(estado.empresa.telefone);
  return {
    nome: c.nome.split(" ")[0],
    empresa: estado.empresa.nome,
    produto: estado.produtos.find((p) => p.id === c.produtoId)?.nome || "o que você viu",
    valor: dinheiro(c.valorOrcamento),
    link: `https://wa.me/${numero}?text=${encodeURIComponent(`Oi! Vim do Instagram (cód. ${c.codigo})`)}`
  };
};
function registrar(estado, c, m) {
  const msg = { id: novoId(estado, "m"), clienteId: c.id, formato: "texto", modelo: false, publica: false, status: "recebida", ...m };
  for (const k of Object.keys(msg)) if (msg[k] === void 0) delete msg[k];
  estado.mensagens.push(msg);
  c.ultimaInteracaoEm = m.em;
  return msg;
}
function enviar(estado, c, m) {
  const msg = registrar(estado, c, { autor: "automacao", ...m });
  msg.status = entregar(estado, msg).ok ? "enviada" : "falhou";
  if (estado.nuvem && msg.status === "enviada") msg.pendente = true;
  if (msg.status === "falhou") avisar(estado, "erro", `Mensagem para ${rotulo(c)} não saiu: ${m.canal === "whatsapp" ? "WhatsApp" : "Instagram"} fora do ar. Ela vai sozinha quando a conexão voltar.`, m.em, c.id);
  return msg;
}
function receber(estado, evento, agora) {
  const e = { formato: "texto", texto: "", origem: "whatsapp", ...evento };
  e.canal = e.canal || (["comentario", "story", "direct"].includes(e.origem) ? "instagram" : "whatsapp");
  if (!normalizarInstagram(e.instagram) && !normalizarTelefone(e.telefone) && !e.ig && !e.wa) return { erro: "Informe o @ do Instagram ou um telefone com DDD." };
  if (e.canal === "whatsapp" && !normalizarTelefone(e.telefone) && !e.wa) return { erro: "Para chegar pelo WhatsApp, informe um telefone com DDD." };
  if (e.canal === "instagram" && !normalizarInstagram(e.instagram) && !e.ig) return { erro: "Para chegar pelo Instagram, informe o @ da pessoa." };
  if (!estado.nuvem && !estado.integracoes[e.canal]) return { erro: `O ${e.canal === "whatsapp" ? "WhatsApp" : "Instagram"} está desconectado. Reconecte em Ajustes.` };
  avancar(estado, agora);
  const antes = { clientes: estado.clientes.length, mensagens: estado.mensagens.length };
  const r = e.origem === "comentario" ? receberComentario(estado, e, agora) : receberMensagem(estado, e, agora);
  if (r.cliente) rastrearEntrada(estado, e, r.cliente, antes, agora);
  return r;
}
function rastrearEntrada(estado, e, c, antes, agora) {
  const novas = estado.mensagens.slice(antes.mensagens);
  const respostas = novas.filter((m) => m.autor === "automacao");
  const { intencao } = novas[0];
  const n = estado.clientes.length - antes.clientes;
  const passos = [
    { no: e.origem, texto: `${ORIGENS[e.origem]}${e.detalhe ? `: ${e.detalhe}` : ""}` },
    { no: "cadastro", texto: n > 0 ? "Criou o cadastro" : n < 0 ? "Juntou dois cadastros da mesma pessoa" : "Reconheceu a pessoa" }
  ];
  if (e.formato !== "texto") passos.push({ no: "midia", texto: e.formato === "audio" ? "Transcreveu o áudio" : "Analisou a foto" });
  if (intencao) passos.push({ no: "atendimento", texto: `Entendeu: ${INTENCOES[intencao].toLowerCase()}` });
  if (respostas.length) passos.push({ no: intencao === "fechar" ? "pix" : "atendimento", texto: intencao === "fechar" ? "Mandou o resumo e o Pix" : e.origem === "comentario" ? "Respondeu no comentário e no Direct" : "Respondeu na hora" });
  if (c.precisaHumano) passos.push({ no: "pausa", texto: `Chamou uma pessoa: ${c.precisaHumano.toLowerCase()}` });
  else if (c.silencioDesde === agora) {
    const a = proximaAcao(estado, c);
    if (a?.tipo === "followup" && escolherCanal(c, a.quando)) passos.push({ no: "retomada", texto: `Programou a retomada para daqui a ${Math.max(1, Math.round((a.quando - agora) / HORA))}h, se não responder` });
  }
  rastrear(estado, { clienteId: c.id, gatilho: rotulo(c), em: agora, ok: respostas.every((m) => m.status !== "falhou"), passos });
}
function receberComentario(estado, e, agora) {
  const { comentario, ponte } = estado.regras;
  if (!comentario.ativo || !contem(e.texto, comentario.palavras)) {
    return { ignorado: "Comentário sem palavra-chave: nada foi enviado e nenhum cadastro foi criado." };
  }
  const c = identificar(estado, e, agora);
  registrar(estado, c, { autor: "cliente", canal: "instagram", texto: e.texto, em: agora, publica: true, contexto: e.detalhe });
  if (c.saiu || c.pausado) return { cliente: c };
  const produto = acharProduto(estado, `${e.texto} ${e.detalhe || ""}`);
  if (produto) c.produtoId = produto.id;
  c.canal = "instagram";
  enviar(estado, c, { canal: "instagram", texto: comentario.publica, em: agora, publica: true, comentarioId: e.comentarioId });
  let texto = preencher(comentario.direct, dadosTexto(estado, c));
  if (podePonte(estado, c)) texto += `

${preencher(ponte.texto, dadosTexto(estado, c))}`;
  enviar(estado, c, { canal: "instagram", texto, em: agora, comentarioId: e.comentarioId });
  if (c.etapa === "esfriou") c.etapa = "novo";
  comecarSilencio(c, agora);
  return { cliente: c };
}
var podePonte = (estado, c) => estado.regras.ponte.ativo && !c.telefone && !c.wa && !!normalizarTelefone(estado.empresa.telefone);
function comecarSilencio(c, agora) {
  c.silencioDesde = agora;
  c.passoFollowup = 0;
  c.semPermissao = false;
}
function receberMensagem(estado, e, agora) {
  const c = identificar(estado, e, agora);
  const primeiraNoDirect = e.canal === "instagram" && !c.janela.instagram;
  const entrada = registrar(estado, c, { autor: "cliente", canal: e.canal, texto: e.texto, formato: e.formato, foto: e.produtoId || "", em: agora, contexto: e.origem === "story" ? e.detalhe || "Story" : "" });
  c.canal = e.canal;
  c.janela[e.canal] = agora;
  const toque = c.ultimoToque;
  Object.assign(c, { silencioDesde: null, passoFollowup: 0, semPermissao: false, ultimoToque: null });
  if (c.saiu) {
    c.precisaHumano = "Tinha pedido para não receber mensagens e escreveu de novo";
    return { cliente: c };
  }
  if (e.formato === "texto" && pediuParaSair(e.texto)) {
    c.saiu = true;
    entrada.intencao = "sair";
    enviar(estado, c, { canal: e.canal, texto: "Tudo bem, não vou mais te mandar mensagens. Se precisar, é só chamar.", em: agora });
    return { cliente: c };
  }
  if (toque) {
    c.recuperacao = { tipo: toque.tipo, em: agora, campanhaId: toque.campanhaId || null };
    estado.retornos.push({ clienteId: c.id, tipo: toque.tipo, em: agora, campanhaId: toque.campanhaId || null });
  }
  if (c.etapa === "novo" || c.etapa === "esfriou") c.etapa = "conversando";
  if (c.pausado || !estado.regras.atendimento.ativo) {
    c.precisaHumano = "Está esperando a sua resposta";
    c.pausadoAte = null;
    return { cliente: c };
  }
  const contexto = e.detalhe && acharProduto(estado, e.detalhe);
  if (contexto && !c.produtoId) c.produtoId = contexto.id;
  const r = responder(estado, c, e);
  entrada.intencao = r.intencao;
  if (r.produto) c.produtoId = r.produto.id;
  if (r.intencao === "preco") Object.assign(c, { etapa: "orcamento", valorOrcamento: r.produto.preco });
  if (r.intencao === "fechar") {
    if (acharProduto(estado, e.texto) || !c.valorOrcamento) c.valorOrcamento = r.produto.preco;
    c.etapa = "pagamento";
  }
  if (r.humano) Object.assign(c, { pausado: true, pausadoAte: null, precisaHumano: r.humano });
  let texto = r.texto;
  if (primeiraNoDirect && !r.humano && podePonte(estado, c)) texto += `

${preencher(estado.regras.ponte.texto, dadosTexto(estado, c))}`;
  enviar(estado, c, { canal: e.canal, texto, em: agora });
  if (!r.humano && !r.encerra) comecarSilencio(c, agora);
  return { cliente: c };
}
function responderManual(estado, id, texto, agora) {
  const c = acharCliente(estado, id);
  if (!texto.trim()) return { erro: "Escreva a mensagem antes de enviar." };
  const via = escolherCanal(c, agora, { humano: true });
  if (!via) return { erro: "O Instagram não deixa mandar outra mensagem até a pessoa responder, e não há telefone no cadastro." };
  if (estado.nuvem && via.modelo) return { erro: "Passou de 24h da última mensagem da pessoa. A Meta só aceita um texto já aprovado: use Campanhas." };
  enviar(estado, c, { autor: "humano", texto: texto.trim(), em: agora, ...via });
  pausar(estado, id, agora, estado.regras.pausaHoras);
  c.precisaHumano = "";
  comecarSilencio(c, agora);
  return { cliente: c };
}
var acharPorContato = (estado, { ig, wa, telefone }) => {
  const tel = normalizarTelefone(telefone);
  return estado.clientes.find((c) => ig && c.ig === ig || wa && c.wa === wa || tel && c.telefone === tel);
};
function respostaDeFora(estado, { canal, texto, ...contato }, agora) {
  const c = acharPorContato(estado, contato);
  if (!c) return { ignorado: "Conversa que não passou pelo sistema." };
  registrar(estado, c, { autor: "humano", canal, texto, em: agora, status: "enviada" });
  pausar(estado, c.id, agora, estado.regras.pausaHoras);
  c.precisaHumano = "";
  comecarSilencio(c, agora);
  return { cliente: c };
}
function pausar(estado, id, agora, horas = null) {
  Object.assign(acharCliente(estado, id), { pausado: true, pausadoAte: horas ? agora + horas * HORA : null });
}
function retomar(estado, id, agora) {
  const c = acharCliente(estado, id);
  Object.assign(c, { pausado: false, pausadoAte: null, precisaHumano: "", saiu: false });
  if (c.silencioDesde) c.silencioDesde = agora;
}
function enviarCobranca(estado, id, valor, agora) {
  const c = acharCliente(estado, id);
  if (!(valor > 0)) return { erro: "Informe um valor maior que zero." };
  if (!estado.empresa.pix) return { erro: "Cadastre a chave Pix em Ajustes antes de cobrar." };
  const item = estado.produtos.find((p) => p.id === c.produtoId)?.nome || "Pedido";
  const r = responderManual(estado, id, resumoPedido(estado, item, valor), agora);
  if (!r.erro) Object.assign(c, { etapa: "pagamento", valorOrcamento: valor });
  return r;
}
function registrarVenda(estado, id, valor, agora) {
  const c = acharCliente(estado, id);
  if (!(valor > 0)) return { erro: "Informe um valor maior que zero." };
  const recuperada = c.recuperacao && agora - c.recuperacao.em <= JANELA_RECUPERACAO ? c.recuperacao.tipo : null;
  const venda = { id: novoId(estado, "v"), clienteId: id, valor, em: agora, recuperada, campanhaId: recuperada ? c.recuperacao.campanhaId : null, produtoId: c.produtoId };
  estado.vendas.push(venda);
  if (!["whatsapp", "importado"].includes(c.origem.tipo)) {
    estado.conversoes.push({ id: novoId(estado, "x"), clienteId: id, vendaId: venda.id, evento: "Purchase", valor, em: agora, status: "na fila" });
  }
  Object.assign(c, {
    etapa: "comprou",
    ultimaCompraEm: agora,
    passoReativacao: 0,
    valorOrcamento: 0,
    silencioDesde: null,
    passoFollowup: 0,
    recuperacao: null,
    ultimoToque: null,
    pausado: false,
    pausadoAte: null,
    precisaHumano: ""
  });
  const passos = [{ no: "venda", texto: `Venda de ${dinheiro(valor)}${recuperada ? ", recuperada pela automação" : ""}` }];
  if (estado.conversoes.at(-1)?.vendaId === venda.id) passos.push({ no: "conversao", texto: `Ligou a venda a ${c.origem.detalhe || ORIGENS[c.origem.tipo]}` });
  rastrear(estado, { clienteId: id, gatilho: rotulo(c), em: agora, passos });
  const via = !c.saiu && escolherCanal(c, agora);
  if (via && !via.modelo) enviar(estado, c, { texto: "Pagamento confirmado! Obrigado pela confiança. 💚", em: agora, ...via });
  return { cliente: c, venda };
}
function adicionarAntigo(estado, { nome, telefone, compraEm, valor }, agora) {
  const tel = normalizarTelefone(telefone);
  if (!tel) return { erro: "Informe um telefone com DDD." };
  if (estado.clientes.some((c2) => c2.telefone === tel)) return { erro: "Já existe um cliente com esse telefone." };
  if (!compraEm || compraEm > agora) return { erro: "Informe a data da última compra, no passado." };
  const c = criarCliente(estado, {
    nome: String(nome || "").trim(),
    telefone: tel,
    origem: { tipo: "importado", detalhe: "" },
    etapa: "comprou",
    ultimaCompraEm: compraEm,
    criadoEm: compraEm,
    ultimaInteracaoEm: compraEm
  }, agora);
  if (valor > 0) estado.vendas.push({ id: novoId(estado, "v"), clienteId: c.id, valor, em: compraEm, recuperada: null, produtoId: null });
  return { cliente: c };
}
function editarCliente(estado, id, dados, agora) {
  const c = acharCliente(estado, id);
  const telefone = normalizarTelefone(dados.telefone);
  const instagram = normalizarInstagram(dados.instagram);
  if (dados.telefone?.trim() && !telefone) return { erro: "Telefone inválido. Use DDD + número." };
  if (!telefone && !instagram) return { erro: "Deixe pelo menos o @ ou o telefone." };
  const outros = estado.clientes.filter((o) => o !== c && (telefone && o.telefone === telefone || instagram && o.instagram === instagram));
  if (outros.length && !dados.confirmarUniao) return { duplicado: outros[0] };
  Object.assign(c, { nome: dados.nome.trim(), telefone, instagram });
  let final = c;
  for (const o of outros) final = unir(estado, final, o, agora);
  return { cliente: final };
}
function excluirCliente(estado, id) {
  for (const lista of ["mensagens", "vendas", "retornos", "conversoes", "avisos", "execucoes"]) estado[lista] = estado[lista].filter((i) => i.clienteId !== id);
  estado.clientes = estado.clientes.filter((c) => c.id !== id);
}
function mudarIntegracao(estado, canal, ligada, agora) {
  estado.integracoes[canal] = ligada;
  const nome = canal === "whatsapp" ? "WhatsApp" : "Instagram";
  rastrear(estado, { clienteId: null, gatilho: nome, em: agora, ok: ligada, passos: [{ no: "aviso", texto: ligada ? "Conexão voltou, reenviando o que ficou parado" : "Conexão caiu, aviso enviado ao responsável" }] });
  if (!ligada) return avisar(estado, "erro", `${nome} desconectou.`, agora);
  let n = 0;
  for (const m of estado.mensagens) {
    if (m.canal !== canal || m.status !== "falhou") continue;
    const c = acharCliente(estado, m.clienteId);
    const velha = m.autor === "automacao" && (c.saiu || c.pausado || c.janela[canal] > m.em);
    m.status = velha ? "cancelada" : "enviada";
    if (!velha) {
      m.em = agora;
      n++;
      if (estado.nuvem) m.pendente = true;
    }
  }
  avisar(estado, "info", n ? `${nome} voltou. ${n} ${n === 1 ? "mensagem parada foi enviada" : "mensagens paradas foram enviadas"}.` : `${nome} conectado.`, agora);
}
function dentroDoHorario(estado, quando) {
  const { inicio, fim } = estado.regras.horario;
  const fuso = deslocamento(estado, quando);
  const d = new Date(quando + fuso);
  if (d.getUTCHours() >= inicio && d.getUTCHours() < fim) return quando;
  if (d.getUTCHours() >= fim) d.setUTCDate(d.getUTCDate() + 1);
  d.setUTCHours(inicio, 0, 0, 0);
  return d.getTime() - fuso;
}
function proximaAcao(estado, c) {
  if (c.saiu) return null;
  if (c.pausado) return c.pausadoAte ? { tipo: "retomar", quando: Math.max(c.pausadoAte, estado.processadoAte) } : null;
  const { followup, reativacao } = estado.regras;
  const passo = (tipo, regra, atual, base, unidade) => {
    if (!regra.ativo || atual >= regra.passos.length) return null;
    const hora = (i2) => dentroDoHorario(estado, Math.max(base + unidade(regra.passos[i2]), estado.processadoAte));
    let i = atual;
    while (i + 1 < regra.passos.length && hora(i + 1) <= hora(i)) i++;
    return { tipo, passo: i, quando: hora(i) };
  };
  if (c.etapa === "comprou") return passo("reativacao", reativacao, c.passoReativacao, c.ultimaCompraEm, (p) => p.dias * DIA);
  if (!c.silencioDesde || c.etapa === "esfriou") return null;
  const envio = passo("followup", followup, c.passoFollowup, c.silencioDesde, (p) => p.horas * HORA);
  if (envio) return envio;
  const ultimo = followup.passos.at(-1)?.horas || 0;
  return { tipo: "encerrar", quando: Math.max(c.silencioDesde + ultimo * HORA + DIA, estado.processadoAte) };
}
function executar(estado, c, acao) {
  const agora = acao.quando;
  if (acao.tipo === "retomar") return Object.assign(c, { pausado: false, pausadoAte: null });
  if (acao.tipo === "encerrar") return Object.assign(c, { etapa: "esfriou", silencioDesde: null });
  const regra = estado.regras[acao.tipo];
  const campo = acao.tipo === "followup" ? "passoFollowup" : "passoReativacao";
  if (acao.tipo === "reativacao" && c.ultimoToque && agora - c.ultimoToque.em < 7 * DIA) {
    c[campo] = acao.passo + 1;
    return void 0;
  }
  const via = escolherCanal(c, agora);
  if (!via) {
    c.semPermissao = true;
    c[campo] = regra.passos.length;
    return avisar(estado, "info", `Não dá para chamar ${rotulo(c)} de novo: falta responder no Direct ou ter telefone.`, agora, c.id);
  }
  const msg = enviar(estado, c, { texto: preencher(regra.passos[acao.passo].texto, dadosTexto(estado, c)), em: agora, motivo: acao.tipo, base: via.modelo ? regra.passos[acao.passo].texto : void 0, ...via });
  c[campo] = acao.passo + 1;
  c.ultimoToque = { tipo: acao.tipo, em: agora };
  const retomada = acao.tipo === "followup";
  return rastrear(estado, { clienteId: c.id, gatilho: rotulo(c), em: agora, ok: msg.status === "enviada", passos: [
    { no: "cadastro", texto: retomada ? "Percebeu que a pessoa parou de responder" : "Percebeu que a pessoa não compra há um tempo" },
    { no: retomada ? "retomada" : "reativacao", texto: `${msg.status === "enviada" ? "Enviou" : "Tentou enviar"} a ${acao.passo + 1}ª mensagem pelo ${via.canal === "whatsapp" ? "WhatsApp" : "Instagram"}` }
  ] });
}
function proximoResumo(estado) {
  const fuso = deslocamento(estado, estado.ultimoResumoEm);
  const d = new Date(estado.ultimoResumoEm + fuso);
  d.setUTCHours(9, 0, 0, 0);
  while (d.getUTCDay() !== 1 || d.getTime() - fuso <= estado.ultimoResumoEm) d.setUTCDate(d.getUTCDate() + 1);
  return d.getTime() - fuso;
}
function avancar(estado, ate) {
  if (estado.nuvem) estado.processadoAte = Math.max(estado.processadoAte, ate);
  for (; ; ) {
    let alvo = { quando: proximoResumo(estado), resumo: true };
    for (const c of estado.clientes) {
      const a = proximaAcao(estado, c);
      if (a && a.quando < alvo.quando) alvo = { ...a, c };
    }
    if (alvo.quando > ate) break;
    estado.processadoAte = Math.max(estado.processadoAte, alvo.quando);
    if (alvo.resumo) {
      estado.resumos.push({ em: alvo.quando, texto: textoResumo(estado, alvo.quando) });
      estado.ultimoResumoEm = alvo.quando;
    } else executar(estado, alvo.c, alvo);
  }
  estado.processadoAte = Math.max(estado.processadoAte, ate);
  estado.agora = Math.max(estado.agora, ate);
}
export {
  acharCliente,
  acharPorContato,
  adicionarAntigo,
  avancar,
  avisar,
  dadosTexto,
  dentroDoHorario,
  editarCliente,
  enviar,
  enviarCobranca,
  excluirCliente,
  mensagensDe,
  mudarIntegracao,
  normalizarTelefone,
  pausar,
  pediuParaSair,
  proximaAcao,
  rastrear,
  receber,
  registrarVenda,
  responderManual,
  respostaDeFora,
  retomar,
  rotulo,
  unir
};
