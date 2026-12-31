// Preencha para o site mostrar os botões de contato e a parte "Quem está por trás".
export const CONTATO = {
  whatsapp: '67996388108', // DDD + número, só dígitos
  equipe: [], // { nome: '', papel: '', frase: '' }
};
export const linkContato = (texto = 'Oi! Vi a demonstração do Recupera e quero saber mais.') =>
  (CONTATO.whatsapp ? `https://wa.me/55${CONTATO.whatsapp}?text=${encodeURIComponent(texto)}` : '');
