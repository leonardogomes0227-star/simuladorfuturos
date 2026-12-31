# Ligar o Recupera de verdade

O código está pronto e testado com o Postgres, o login e a API do Supabase rodando em uma máquina de teste, e com uma Meta e uma IA de mentira. Falta criar as contas e preencher as chaves.

## 1. Banco e login (Supabase)

1. Crie um projeto **novo e só para o Recupera**, na região São Paulo.
2. Aplique `migrations/20261231000000_recupera.sql` (ou `npx supabase link` e `npx supabase db push`).
3. Em Authentication, **desligue o cadastro aberto**: as contas entram só por convite.
4. Em Authentication, URL Configuration, coloque o endereço do site em Site URL e em Redirect URLs.
5. Configure um serviço de e-mail próprio (SMTP). O e-mail padrão do Supabase serve só para teste.

## 2. Servidor

    npx supabase functions deploy recupera
    npx supabase secrets set META_VERIFICACAO=... SEGREDO_RELOGIO=... META_APP_SECRET=... INSTAGRAM_APP_SECRET=... ANTHROPIC_API_KEY=...

| Segredo | O que é |
| --- | --- |
| `META_VERIFICACAO`, `SEGREDO_RELOGIO` | textos longos e aleatórios, inventados por você |
| `META_APP_SECRET`, `INSTAGRAM_APP_SECRET` | chave secreta do aplicativo na Meta e do Instagram |
| `ANTHROPIC_API_KEY` | opcional. Sem ela, o atendimento usa as palavras-chave |
| `MODELO_IA` | opcional. Padrão `claude-opus-5-6`; `claude-haiku-5-5` custa cerca de 40 vezes menos por mensagem |

Depois rode `relogio.sql` no SQL Editor, trocando os dois valores. É ele que faz as retomadas saírem, de minuto em minuto.

## 3. Site

Preencha `PROJETO` em `recupera/js/nuvem.js` com o endereço do projeto e a chave **pública** (publishable), rode `npm run juntar` e publique. Nunca coloque ali a chave secreta. A entrada fica em `#entrar`.

## 4. Meta

1. Crie um aplicativo do tipo Empresa em developers.facebook.com, com WhatsApp e Instagram.
2. Webhook dos dois: `https://SEU-PROJETO.supabase.co/functions/v1/recupera/meta`, com o `META_VERIFICACAO`. Assine `messages` no WhatsApp; `messages` e `comments` no Instagram.
3. Para atender lojas de outras pessoas, a Meta exige verificar a empresa e aprovar as permissões: `whatsapp_business_messaging`, `whatsapp_business_management`, `instagram_business_basic`, `instagram_business_manage_messages` e `instagram_business_manage_comments`. Para devolver vendas aos anúncios, também `whatsapp_business_manage_events`.
4. No painel, em Ajustes, conecte cada canal e peça a aprovação dos textos.

Comece com um número de teste. Um número usado no aplicativo comum do WhatsApp precisa ser migrado antes.

## Como funciona

- Cada loja é um registro em `lojas`, com o mesmo estado que o motor usa no navegador. Quem salva informa a versão que leu; se alguém salvou antes, a mudança é refeita sobre o estado novo.
- `eventos` guarda o aviso da Meta antes de responder e garante que ele conte uma vez só. Os avisos são apagados depois de 7 dias.
- `envios` reserva cada mensagem antes de mandar. Se a conexão cair no meio, o sistema avisa em vez de arriscar mandar duas vezes.
- Tokens ficam em `conexoes`, que o navegador não consegue ler.
- A IA só diz o que a pessoa quis. Preço, Pix e respostas saem do cadastro da loja.

## Limites de hoje

- Áudio vai para uma pessoa responder: falta contratar uma transcrição.
- Quem respondeu pelo aplicativo do WhatsApp no celular não aparece aqui; pelo do Instagram, sim.
- O token do Instagram vence em cerca de 60 dias. O painel avisa quando parar; renove em Ajustes.
- O estado inteiro da loja é salvo a cada mudança. Serve bem para um piloto; com dezenas de milhares de mensagens por loja, separe `mensagens` em uma tabela.
- Não há cobrança de mensalidade nem tela para convidar colegas: o convite é feito no painel do Supabase e o acesso, em `membros`.

## Testes

`npm test` cobre motor e servidor. Para o conjunto completo, com Docker: `bash supabase/testes/subir.sh`, `source /tmp/recupera-teste/chaves.sh` e, em `supabase/testes`, `node e2e.mjs` e `node tela.cjs`.
