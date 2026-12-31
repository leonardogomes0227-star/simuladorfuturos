# Recupera

Base da plataforma de recuperação de vendas (Instagram + WhatsApp). O nome é provisório.

**O site publicado é só a demonstração:** os dados ficam no `localStorage` e nenhuma mensagem sai. O sistema de verdade (banco, login, WhatsApp, Instagram e IA) está pronto em `../supabase`, desligado até preencher as chaves. O passo a passo está em `../supabase/README.md`.

Projeto independente do Radar de Futuros; só divide o repositório. O `vercel.json` da raiz publica apenas esta pasta. Para voltar a publicar o Radar, remova `outputDirectory` dele.

## Rodar

Na raiz do repositório:

    npm run serve    # abra http://localhost:8080/recupera/
    npm test
    npm run juntar   # depois de mudar js/ ou css/

O site carrega só `js/site.js` e `css/site.css`, gerados a partir dos arquivos abaixo. Não edite esses dois à mão. Menos arquivos abrem mais rápido e evitam que a proteção contra robôs da Vercel barre um deles.

## Arquivos

| Arquivo | Papel | Na próxima fase |
| --- | --- | --- |
| `js/motor.js` | Regras: entrada, cadastro único, retomada, reativação, pausa, venda | fica igual, já roda também no servidor |
| `js/metricas.js` | Números do painel e resumo semanal | fica igual |
| `js/modelo.js` | Formato dos dados e textos padrão | fica igual |
| `js/repositorio.js` | Carregar e salvar neste navegador | só demonstração |
| `js/canais.js` | Regras de janela da Meta; quem envia é o servidor | fica igual |
| `js/atendente.js` | Resposta por palavra-chave ou pelo que a IA entendeu | fica igual |
| `js/segmentos.js` | Produtos, dúvidas e textos por tipo de negócio | ponto de partida de cada cliente |
| `js/exemplo.js` | 60 dias de movimento fictício | só demonstração |
| `js/contato.js` | WhatsApp e equipe que aparecem no site (vazio = não aparece) | fica igual |
| `js/demo.js`, `js/demo-tela.js`, `css/demo.css` | Demonstração: o dia da loja e seja o cliente | só demonstração |
| `js/campanhas.js` | Grupos de clientes, envio e resultado de campanhas | fica igual |
| `js/telas.js` | Telas de Campanhas, Fluxos e Empresas | fica igual |
| `js/capa.js`, `css/capa.css` | Site de apresentação (página inicial) | fica igual |
| `js/desenhos.js` | Ilustração de cada tipo de negócio | trocar por fotos reais |
| `img/previa.jpg` | Imagem que aparece quando o link é enviado no WhatsApp | fica igual |
| `img/` | Fotos das telas do painel usadas no site; refazer quando o painel mudar | fica igual |
| `js/link.js` | Link personalizado (`#para/...`) e cor da marca | trocar por link curto do banco |
| `js/formato.js` | Formatação das telas | fica igual |
| `js/nuvem.js`, `js/nuvem-tela.js` | Loja de verdade: login, dados e conexões | preencher `PROJETO` |
| `js/app.js` | Tela | fica igual |

## Demonstração automática

`#demonstracao` usa a loja que está no painel. Para mandar o link de um tipo de negócio: `#demonstracao/varejo`, `/delivery`, `/clinica` ou `/moveis`. Roda no motor de verdade, em um estado à parte, sem alterar o painel.

## O que é simulado na demonstração

- Áudio: a pessoa digita o que "foi dito", e isso faz o papel da transcrição.
- Foto: o produto é escolhido no formulário, no lugar do reconhecimento por IA.
- Respostas de campanha: 1 em cada 5 responde e metade compra.
- Envio de vendas para a Meta: só muda a situação na tela.
- Empresas: são as lojas fictícias de cada tipo de negócio.

## Regras que o motor segue

- **Relógio:** na demonstração, só anda com a página aberta ou pelos botões "Avançar".
- **Retomada:** 2h, 23h e 72h depois da última resposta da loja. O plano dizia 24h; com 23h a mensagem ainda costuma cair na janela livre da Meta.
- **Janela da Meta:** até 24h da última mensagem do cliente, texto livre. Depois, WhatsApp só com modelo aprovado e nada automático no Instagram.
- **Comentário:** permite uma única mensagem no Direct. Sem resposta, não há retomada.
- **Horário:** envios programados só das 8h às 20h. Se dois passos caírem juntos, sai um só.
- **Pausa:** resposta da equipe silencia a automação por 12h. Se o cliente escrever nesse tempo, ela só volta quando alguém agir.
- **Venda recuperada:** feita até 7 dias depois de o cliente responder a uma mensagem automática.
- **"Parar":** encerra toda mensagem automática para a pessoa.

Fonte: Instrument Sans (licença OFL em `fonts/LICENSE`).
