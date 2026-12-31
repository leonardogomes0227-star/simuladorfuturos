// Acesso ao banco com a chave do servidor. Nada daqui chega ao navegador.
const certo = ({ data, error }) => { if (error) throw new Error(`Banco: ${error.message}`); return data; };

export function criarBanco(sb) {
  return {
    async loja(id) { const r = certo(await sb.from('lojas').select('estado, versao').eq('id', id).maybeSingle()); if (!r) throw new Error('Loja não existe mais.'); return r; },
    async lojas() { return certo(await sb.from('lojas').select('id').order('criada_em').limit(1000)).map((l) => l.id); },
    async salvar(loja, versao, estado, evento) { return certo(await sb.rpc('salvar_loja_servidor', { p_loja: loja, p_versao: versao, p_estado: estado, p_evento: evento })); },
    async usuario(token) { if (!token) return null; const { data } = await sb.auth.getUser(token); return data?.user?.id || null; },
    async membro(loja, usuario) { return !!certo(await sb.from('membros').select('loja_id').eq('loja_id', loja).eq('user_id', usuario).maybeSingle()); },

    async conexoes(loja) { return certo(await sb.from('conexoes').select('canal, id_externo, token, extra, renovado_em').eq('loja_id', loja)); },
    async lojaDaConta(canal, conta) { return certo(await sb.from('conexoes').select('loja_id').eq('canal', canal).eq('id_externo', conta).maybeSingle())?.loja_id; },
    /** false = a conta já é de outra loja. */
    async salvarConexao(loja, c) {
      const { error } = await sb.from('conexoes').upsert({ loja_id: loja, renovado_em: new Date().toISOString(), ...c }, { onConflict: 'loja_id,canal' });
      if (error?.code === '23505') return false;
      certo({ error });
      return true;
    },
    async removerConexao(loja, canal) { certo(await sb.from('conexoes').delete().eq('loja_id', loja).eq('canal', canal)); },

    async renovarToken(loja, antiga, token) { certo(await sb.from('conexoes').update({ token, renovado_em: new Date().toISOString() }).eq('loja_id', loja).eq('canal', antiga.canal).eq('token', antiga.token)); },

    async equipe(loja) { return certo(await sb.rpc('equipe', { p_loja: loja })); },
    /** Dá acesso à loja. Se a pessoa não tem conta, manda o convite por e-mail. */
    async convidar(loja, email, site) {
      let id = certo(await sb.rpc('conta_por_email', { p_email: email }));
      const nova = !id;
      if (nova) {
        const { data, error } = await sb.auth.admin.inviteUserByEmail(email, site ? { redirectTo: site } : {});
        if (error) throw new Error(error.code === 'over_email_send_rate_limit' ? 'Muitos convites seguidos. Espere alguns minutos.' : 'Não consegui mandar o convite. Confira o e-mail e tente de novo.');
        id = data.user.id;
      }
      certo(await sb.from('membros').upsert({ loja_id: loja, user_id: id }, { ignoreDuplicates: true }));
      return nova;
    },
    async tirar(loja, pessoa) { return certo(await sb.rpc('tirar_membro', { p_loja: loja, p_pessoa: pessoa })); },

    async guardarEvento(id, loja, corpo) { certo(await sb.from('eventos').upsert({ id, loja_id: loja, corpo }, { onConflict: 'id', ignoreDuplicates: true })); },
    async eventosPendentes(loja) { return certo(await sb.from('eventos').select('id, corpo').eq('loja_id', loja).is('processado_em', null).lt('tentativas', 5).order('ordem').limit(50)); },
    /** true = foi a última tentativa. */
    async errarEvento(id, erro) {
      const { tentativas } = certo(await sb.from('eventos').select('tentativas').eq('id', id).single());
      certo(await sb.from('eventos').update({ tentativas: tentativas + 1, erro }).eq('id', id));
      return tentativas + 1 === 5;
    },

    /** null = reservado agora; senão, a reserva que já existia. */
    async reservarEnvio(loja, mensagem) {
      const { error } = await sb.from('envios').insert({ loja_id: loja, mensagem_id: mensagem });
      if (!error) return null;
      if (error.code !== '23505') certo({ error });
      return certo(await sb.from('envios').select('situacao, erro, em').eq('loja_id', loja).eq('mensagem_id', mensagem).maybeSingle()) || { situacao: 'enviando', em: new Date().toISOString() };
    },
    async fecharEnvio(loja, mensagem, dados) { certo(await sb.from('envios').update(dados).eq('loja_id', loja).eq('mensagem_id', mensagem)); },
    async liberarEnvio(loja, mensagem) { certo(await sb.from('envios').delete().eq('loja_id', loja).eq('mensagem_id', mensagem)); },
    async envioPorIdExterno(id) { return certo(await sb.from('envios').select('mensagem_id').eq('id_externo', id).limit(1).maybeSingle()); },

    /** Avisos já processados têm dados de clientes: não ficam guardados mais que 7 dias. */
    async limpar() { certo(await sb.from('eventos').delete().lt('recebido_em', new Date(Date.now() - 7 * 864e5).toISOString())); },
  };
}
