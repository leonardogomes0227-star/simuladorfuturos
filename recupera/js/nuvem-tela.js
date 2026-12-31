// Telas da loja de verdade: entrar, escolher a loja e conectar os canais.
import { esc } from './formato.js';

const cartao = (corpo) => `<div class="entrada form"><a class="marca" href="#inicio">${document.querySelector('.topo .marca').innerHTML}</a>${corpo}</div>`;
const campoSenha = (dica) => `<label>Senha<input type="password" name="senha" required minlength="8" autocomplete="${dica}"></label>`;

export function telaEntrar({ ligada, vencido, novaSenha }) {
  if (!ligada) return cartao('<h1>Entrada de clientes</h1><p>Esta área abre quando o banco de dados for ligado. Por enquanto, veja o painel com uma loja fictícia.</p><a class="bt forte" href="#hoje">Ver o painel de exemplo</a>');
  if (novaSenha) return cartao(`<h1>Crie sua senha</h1><p class="suave">Você vai usar esta senha para entrar no painel.</p><form class="form" data-nuvem="senha">${campoSenha('new-password')}<p class="erro-form" role="alert"></p><button class="bt forte">Salvar e entrar</button></form>`);
  return cartao(`<h1>Entrar</h1>${vencido ? '<p class="aviso">Esse link já foi usado ou venceu. Peça um novo abaixo.</p>' : ''}
    <form class="form" data-nuvem="entrar"><label>E-mail<input type="email" name="email" required autocomplete="username"></label>${campoSenha('current-password')}<p class="erro-form" role="alert"></p><button class="bt forte">Entrar</button></form>
    <button class="link" data-acao="esqueci">Esqueci minha senha</button><a class="link" href="#inicio">Voltar ao site</a>`);
}

export const telaPrimeiraLoja = () => cartao('<h1>Cadastre sua loja</h1><p class="suave">Depois você inclui os produtos e conecta o WhatsApp e o Instagram em Ajustes.</p><form class="form" data-nuvem="criar"><label>Nome da loja<input name="nome" required maxlength="80"></label><p class="erro-form" role="alert"></p><button class="bt forte">Criar loja</button></form><button class="link" data-acao="sair">Sair da conta</button>');

const CAMPOS = {
  whatsapp: [['id', 'ID do número de telefone'], ['waba', 'ID da conta do WhatsApp Business'], ['conjunto', 'ID do conjunto de dados (opcional, para anúncios)']],
  instagram: [['id', 'ID da conta do Instagram']],
};
const NOMES = { whatsapp: 'WhatsApp', instagram: 'Instagram' };
export const formConectar = (canal) => `<p class="suave">Copie estes dados do seu aplicativo no Meta for Developers. O token fica guardado só no servidor e não volta a aparecer aqui.</p><input type="hidden" name="canal" value="${canal}">${CAMPOS[canal].map(([k, n]) => `<label>${n}<input name="${k}" inputmode="numeric" ${k === 'conjunto' ? '' : 'required'}></label>`).join('')}<label>Token de acesso permanente<input type="password" name="token" required autocomplete="off"></label>`;

export function painelConexoes(conexoes, integracoes, erro) {
  const linha = (canal) => {
    const c = conexoes?.find((x) => x.canal === canal);
    const situacao = !conexoes ? 'Verificando…' : !c ? 'Não conectado' : integracoes[canal] ? `Conectado${c.nome ? `: ${esc(c.nome)}` : ''}` : 'Parou de funcionar. Conecte de novo com um token novo.';
    return `<li><div><b>${NOMES[canal]}</b><br><span class="${c && !integracoes[canal] ? 'aviso' : 'suave'} pequeno">${situacao}</span></div><div class="linha-botoes">${conexoes ? `<button type="button" class="bt ${c && integracoes[canal] ? '' : 'forte'}" data-acao="conectar" data-canal="${canal}">${c ? 'Trocar dados' : 'Conectar'}</button>${c ? `<button type="button" class="bt perigo" data-acao="desconectar" data-canal="${canal}">Desligar</button>` : ''}` : ''}</div></li>`;
  };
  return `<section class="painel" id="conexoes"><h2>Conexões</h2>${erro ? `<p class="aviso">${esc(erro)}</p>` : ''}<ul class="lista">${linha('whatsapp')}${linha('instagram')}</ul>
    ${conexoes?.some((c) => c.canal === 'whatsapp') ? '<p class="suave">Depois de 24h sem resposta, o WhatsApp só aceita textos aprovados pela Meta. Peça a aprovação sempre que mudar os textos em Regras.</p><button type="button" class="bt" data-acao="modelos">Pedir aprovação dos textos</button>' : ''}</section>`;
}

export const painelEquipe = (equipe) => `<section class="painel" id="equipe"><h2>Quem acessa esta loja</h2>${equipe ? `<ul class="lista">${equipe.map((p) => `<li><span>${esc(p.email)}${p.voce ? ' <span class="suave">(você)</span>' : ''}</span>${equipe.length > 1 ? `<button type="button" class="bt perigo" data-acao="tirar-pessoa" data-pessoa="${esc(p.id)}" data-email="${esc(p.email)}">Tirar acesso</button>` : ''}</li>`).join('')}</ul>` : '<p class="suave">Verificando…</p>'}<div><button type="button" class="bt" data-acao="convidar">Convidar pessoa</button></div></section>`;

const SITUACOES = { APPROVED: 'Aprovado', PENDING: 'Em análise', REJECTED: 'Recusado: mude o texto', PAUSED: 'Pausado pela Meta', DISABLED: 'Desativado pela Meta' };
export const listaModelos = (modelos) => `<p class="suave">A Meta costuma responder em até 24 horas.</p><ul class="lista">${modelos.map((m) => `<li><span>${esc(m.texto)}</span><span class="selo ${m.situacao === 'APPROVED' ? 'verde' : m.situacao === 'REJECTED' ? 'erro' : ''}">${SITUACOES[m.situacao] || esc(m.situacao)}</span></li>`).join('')}</ul>`;
