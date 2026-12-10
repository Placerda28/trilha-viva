# Em andamento e esperando o Paulo

Só o que ainda está aberto. O detalhe de cada frente fica em `tasks/arquivo/`, e o resumo do que já foi feito, no `HISTORICO.md` do Drive. Atualizado em 19/10/2026.

Os itens marcados "conferir" vieram de frentes antigas e podem já ter sido resolvidos por trabalho posterior. Confirme antes de agir e apague o que já estiver feito.

## Aviso do Palco na área do cliente (10/12/2026, branch `aviso-palco`)
Design em `docs/design-aviso-palco/`. Componente `components/conta/AvisoPalco.jsx`, só em `/minha-conta` (início).
Decisões do Paulo: situação do Palco lida do D1 do Palco (`/api/conta/palco`, só leitura); "não mostrar por 30 dias" só no navegador (localStorage `tv_aviso_palco`).
Mudança de plano: o botão "Mandar o link" manda `{ conta: true }` para `/api/palco/link`; o e-mail vem da sessão e o login substitui o Turnstile (limites por hora continuam). Testes em `tests/checkout/palco-link.test.mjs`.
- [x] Etapa 1 (local, prévia `/dev-acervo?pagina=inicio`): com pacote mostra "7 dias"; `estado=sem-pacote` mostra "3 dias"; `estado=palco-ativo` não mostra; Esc, X e clique fora fecham e gravam a data; recarregar não mostra; data de 31 dias atrás mostra de novo. Consulta do D1 rodada no banco real (só leitura): 6 contas contam como "tem Palco", e-mail fictício dá 0.
- [x] Etapa 2 (local): no Windows, "Baixar o Palco" manda DownloadPalco pelo navegador e pelo servidor com o mesmo event_id, fecha e grava a data. No celular, sem login, "Mandar o link" mostra "Entre na sua conta de novo para receber o link." (401).
- [x] Etapa 3 (local): contraste de todos os textos acima de 9:1; alvos de 44 px ou mais; Tab fica dentro da janela; foco começa no X; rolagem da página travada. P1 corrigido: em tela baixa (1366×680) a janela rola e a imagem fica em 40% da altura.
- [ ] Publicar (só com OK do Paulo) e testar com conta real: e-mail do link chega em paulohenrique_ls@hotmail.com; Lead (palco_link_pc) e DownloadPalco no Testar eventos, uma vez cada; print do Paulo.
- [ ] Testes que já falhavam antes deste trabalho (4): saque de afiliado, resumo do Palco na gestão (2), roteiro do Instagram.

## /palco para a campanha + eventos novos (10/12/2026)

Branch `palco-campanha` (worktree `C:\dev\tv-palco-campanha`, saiu de `origin/main` 0d8c033). Design em `docs/design-palco/`.

- [x] Etapa 0: arquivos mapeados e critique da /palco atual (22/40; P0 = botão de baixar no celular).
- [x] Paulo decidiu (10/12): download vira DownloadPalco; tabela no D1; prints recortados do Palco real em alta resolução (Etapa 3).
- [x] Etapa 1 (local): formulário no topo, no fim e na barra fixa; Windows vê "Baixar e testar grátis". POST /api/palco/link no D1 (migrations/0031), 3/e-mail/h e 10/IP/h, e-mail `enviarLinkPalco`. 10 testes em tests/checkout/palco-link.test.mjs. Provado no D1 local: 3 linhas gravadas, 4º pedido = 429.
- [x] Etapa 1 (real, 10/12): 0031 aplicada no D1 remoto (tabela nova). Prévia df3ddbc9 sem promover (produção seguiu na ba818b15); Paulo liberou trilha-viva.workers.dev no widget do Turnstile. Pedido real pelo celular do Paulo: linha 82b7d01b… gravada (UTM teste/claude, ip_hash, fbp), e-mail enviado em 1 s e recebido. O 4º pedido recusado foi provado no D1 local e nos testes (não repetido na prévia).
- [x] Etapa 2 (código): download = DownloadPalco personalizado (fbq trackCustom + CAPI, mesma event_id), content_name palco_pagina / palco_instalador; /palco/baixar?pid= marca baixou_em e manda DownloadPalco palco_link_email só na 1ª abertura (servidor responde novo). Lead só no "Me mande o link". Provado local: novo:true e depois novo:false, baixou_em gravado. Testes 13/13; suíte 884/888 (as 4 falhas já existem no main).
- [x] Etapa 2 (prova, 10/12): no Testar eventos (TEST98638, só na prévia) chegaram o ViewContent (Servidor, desduplicado com o navegador) e o DownloadPalco (Servidor). A Meta tinha bloqueado o DownloadPalco ("Ação necessária": evento personalizado novo precisa de confirmação). Paulo confirmou em Status do evento, e o DownloadPalco das 16:55 (58cbcdcb…) apareceu. A CAPI respondeu ok em todos os envios (diagnóstico temporário só na prévia c6870112; já removido do código).
- [ ] Conferir: /palco/baixar aberto no celular (o link do e-mail pode ser aberto no celular) ainda mostra só o botão.
- [ ] Etapa 2: Lead e DownloadPalco (navegador + CAPI, mesma event_id).
- [x] Etapa 3 (local, 10/12): topo com texto novo e vídeo #video (youtube-nocookie só no clique), faixa de confiança, dores (#daw #clique #partes #tom #importar #acervo), #preco com requisitos ("Android e iOS: em breve."), FAQ "E se cair a internet no culto?". Prints reais do Palco (A Alegria do Senhor, 1600x1000) em assets/ (palco-clique, palco-partes). Conferido em 390 e 1440: 8 âncoras, sem rolagem lateral, console limpo. Lint ok, testes Palco 16/16.
- [x] Paulo decidiu (10/12): corrigir font-read no site todo (tailwind.config.js: nome entre aspas). Antes a regra era inválida e todo texto font-read saía em Archivo; blog (.prose-tv), ui.jsx e afiliados passam a sair em Source Serif.
- [ ] Desvios a relatar: no celular o vídeo fica abaixo do formulário (design: acima); o fundo do vídeo no celular é preto (design: branco); o print "partes" mostra compasso 2/4 (Paulo confirmou que está certo em 10/12).
- [x] Etapa 4 (10/12): imagens com srcset (variantes 800/960 em assets/); Turnstile com error-callback (o formulário avisa em vez de repetir "Só um instante"). Prévia adebf170 (sem promover, TEST98638 só nela): Lighthouse celular, rodadas alternadas na mesma máquina, prévia 88/80/87 contra produção atual 62/79/63; acessibilidade 100 em todas. 360 px sem rolagem lateral; 15/15 alvos com 44 px ou mais; foco visível em todos (Tab real); reduced-motion presente; console limpo no build local. Suíte 884/888 (as 4 falhas já existem no main).
- [x] Revisão do Codex (10/12, só leitura), conferida: corrigido (1) o pid sai do endereço antes do Pixel carregar, provado local (PageView sem pid, utm mantido); (2) event_id do Lead muda se o e-mail muda. Mantidos de propósito: baixou_em marcado ao abrir o link (é o que o prompt pede; leitor de e-mail sem JavaScript não marca); CAPI que falha depois da marcação não é reenviada (o Pixel do navegador ainda vai); tentativas que falham contam no limite (proteção contra abuso).
- [ ] Nota: o Pixel da Meta é o maior peso de terceiros (cerca de 540 ms de bloqueio). Não mexi: carregar mais tarde perderia PageView de quem sai rápido do anúncio.
- [ ] Nota: as rodadas de Lighthouse dispararam PageView/ViewContent do Pixel a partir de localhost e da prévia (ruído de teste).
- [x] Etapa 5 (10/12): PR #13 publicado (versão 347ad52c) e PR #14 com os prints do Paulo (versão 07f518d5). Produção conferida: âncoras, imagens, FAQ, /api/palco/evento 204, /api/palco/link recusa pedido vazio (400). Erro: `keep_vars: true` levou META_TEST_EVENT_CODE da prévia para a produção; Paulo apagou a variável no painel às 21:29 UTC. Regra: nunca subir prévia com `--var` neste Worker; se precisar, apagar a variável no painel antes do próximo deploy.

## Checkout do Palco no site (24/11/2026)

- [ ] Paulo: confirmar o endereço público do Worker. Se for diferente de `https://palco.trilha-viva.workers.dev`, ajustar `NEXT_PUBLIC_PALCO_API` nas variáveis de build da Cloudflare.
- [ ] Paulo: conferir com o programa e o Worker se os links abrem com ticket, se o Worker aceita chamadas do site (incluindo a verificação CORS do POST) e se o Mercado Pago retorna para `/palco/assinar/obrigado`.
- [ ] Paulo: antes de publicar, confirmar que a configuração do site desativa os logs de invocação e que as exportações de logs da conta não guardam a query das rotas de compra. No Worker do Palco, preservar o sigilo do corpo do POST.
- [ ] Paulo: validar em ambiente de teste mensal, anual e acervo, incluindo ticket expirado, Pix pendente, recusa, aprovação e liberação no Palco. Autorizar a publicação após essa validação.

## Depois do redesenho (registrado em 20/11/2026, a pedido do Paulo)

O redesenho está no ar desde 20/11/2026 (PR #3, `444ed06`).
- [ ] **Quando o Palco entrar no ar, trocar as páginas pelas telas "Palco lançado" do pacote do redesenho.**
  - A chave é `PALCO_LANCADO` / `PALCO_DATA_LANCAMENTO` em `lib/palco.js`. Ela já tira o selo "Em breve" do cabeçalho, do menu da conta e do ConvitePalco, e mostra a seção "Assinatura do Palco" dos termos.
  - Falta construir as telas do Palco lançado, seguindo o desenho:
    - `/palco` vendendo a assinatura;
    - `/palco/baixar`, `/palco/ativar` e `/palco/ajuda`;
    - "Assinatura" e "Computadores" em `/minha-conta`;
    - mensalidades em Pedidos.
  - Depende do backend de assinatura do Palco.
  - Referência: telas `Palco.dc.html`, `PalcoPaginas.dc.html`, `Ativar.dc.html`, `ConvitePalco.dc.html` e `Rodada 3 - Minha conta.dc.html` em `C:\dev\tv-redesenho-handoff\telas\`, e a cópia do pacote "Review Site" em `01 - DEV (ARQUIVOS DO SITE)` no Drive.
  - Antes de publicar, a seção dos termos precisa de revisão jurídica.
- [ ] **Fazer só depois de terminar as etapas em andamento:** baixar as capas de todas as VS do site e colocá-las nas prévias e listas, no lugar das iniciais.
  - Lugares: catálogo, ficha da música, Minhas VS, artistas e coleções.
  - Hoje só a home tem capa (`public/capas/<slug>.webp`, 112 px). Seguir o mesmo formato: um webp por slug, pequeno, com `<img>` simples, porque o Worker tem só 10 ms de CPU.
  - Antes de começar, decidir com o Paulo de onde vêm as capas (Spotify, YouTube ou pasta do Drive) e combinar o uso das capas das gravadoras.

## Instagram IA — Fase 1 (início 10/11/2026, branch `instagram-ia-fase1`, pasta `C:\dev\tv-instagram`)

Especificação: `tasks/instagram-ia-fase1.md`. Código pronto só no PC; nada publicado.
- [x] Paulo respondeu (10/11): perfil @trilhavivamultitracks, Página "Trilhaviva" no portfólio, mesmo app do WhatsApp; IDs no `wrangler.jsonc` do site e do robô.
- [x] Roteiro revisado (BLACK10, equipe Trilha Viva, MainStage, 7 dias só se perguntarem); frase do Instagram na `/privacidade`.
- [x] Modelo escolhido pelo Paulo: `@cf/qwen/qwen3-30b-a3b-fp8` (relatório em `tasks/instagram-ia-relatorio-modelos.md`). Teto 50/dia até medir o gasto real.
- [ ] **Paulo, passo 7 de `tasks/instagram-passo-a-passo-paulo.md`:** dar ao usuário do sistema acesso à Página e ao Instagram, gerar o token da Página e conferir no Depurador. O token só entra por `npx wrangler secret put IG_TOKEN` quando o Claude pedir.
- [ ] **Publicar (só com OK):** migração 0027 no D1 → segredos `IG_TOKEN` (robô e site) e `IG_VERIFY_TOKEN` (robô) → `wrangler deploy` do robô → webhook na Meta → merge em `main` → teste real com a conta testadora (seção 13 da especificação) → ligar a IA.

## Programa de afiliados (início 04/11/2026, branch `afiliados`, pasta `C:\dev\tv-afiliados`)

Mapa do código, decisões e fases: `tasks/afiliados.md`.
- [x] Fase 1: mapa e plano.
- [x] Fases 2 a 4: banco, cadastro/código/?ref=, checkout e webhook (commits 937a92d a 65039d9). **Migração 0018 aplicada no D1 de produção em 04/11** (bookmark de restauração `00001991-00000004-00005119-44413156251e052479798d370eb9eb58`). O robô ganhou o bloqueio de lembrete para reembolsados: publicar o robô junto com o site.
- [x] Fases 5 a 11 prontas só no PC (05/11, commits 51dc716 a 61b08f1): painel do afiliado, fechamento no robô, saques na Gestão, Gestão > Afiliados completa, página /afiliados, estorno de ponta a ponta e auditoria. 623 testes, build ok.
- [ ] **Fase 12 e publicação: esperando o Paulo.** Decisões, ordem de publicação (migrações 0019-0021, chave B2, site, robô) e testes dele em `tasks/afiliados-publicar.md`.
- Decidido: pedido de reembolso (refunded, charged_back, in_mediation) tira o acesso; volta se a mediação terminar a favor (Fase 4).
- Decidido: comprovante no B2 com chave nova só em `afiliados-comprovantes/` (Paulo cria na Fase 7); e-mail de pago leva o comprovante em anexo.

## Próxima sessão: comece por aqui (deixado em 22/10/2026)

**Plano de SEO:** as fases A a G estão no ar (detalhe nas seções abaixo). Último commit do dia: `977cfc5`; robô `a8e5e93a`. O Paulo rodou de novo o Teste de pesquisa aprimorada e está tudo certo.
- **Próximo trabalho:** artigo 2 do blog, "Como usar VS na igreja: guia para quem está começando" (1 por semana, rascunho em `tasks/blog/` para o Paulo aprovar). O renderizador já aceita `[link](/x)`, `**negrito**`, `h3`, `ol` e `faq` (com FAQPage). Cada artigo novo fica num arquivo em `lib/posts/` e entra no topo de `posts` em `lib/posts.js`. Ao publicar, atualizar a data de `/blog` no `app/sitemap.js`.
- **Conferir em 24/10:** o lead 1 (Paulo) recebeu o e-mail 2 da VS grátis (`etapa_email = 2` no D1).
- **Conferir em 01/11:** a faixa de Natal aparece na home; em 26/12, some.
- **Adiado pelo Paulo:** prévias de áudio e BPM e tom que faltam (veja "Adiado pelo Paulo").
- **Paulo:** descadastro pelo link do e-mail; no Search Console, pedir indexação das páginas novas (`/vs-gratis`, `/bpm`, `/colecoes/*`, o artigo de Natal e as 5 músicas da Fase C).
- **Medir 4 e 8 semanas depois** das publicações (tabela "Como vamos medir" do plano).
- A chave B2 só de leitura (`levantamento-local`) continua no `.env.local` deste PC. Se não for mais usar o levantamento, dá para apagar a chave no Backblaze.

## Deixado em 21/10/2026

O roteiro de 19/10 foi concluído em 20 e 21/10 (detalhe no `HISTORICO.md` do Drive). No ar: site `df79b202`, robô `7b99c0c1`, Palco `1e310dd8`.

**Testes do Paulo (pediu para fazer outra hora).** Ao voltar, pergunte quais ele já fez e confira o que der no banco:
1. **Gestão do site:** abrir as abas Cupons, Recuperação e WhatsApp e ver se algo ficou estranho. Elas mudaram por dentro em 21/10, com a divisão dos arquivos grandes; o comportamento deveria ser o mesmo.
2. **Equipe:** remover um membro e conferir que ele perde o acesso à gestão.
3. **SAIR do WhatsApp:** tocar em "Não quero receber" num lembrete. Depois eu confiro a tabela `descadastros` e o carrinho.
4. **Palco ao vivo:** partes no lugar certo, pulo natural, guia anunciando o destino e fader de rampa, inclusive durante o crossfade.
5. **Acesso da compra:** na próxima venda real, o acesso deve chegar uma vez só (`compras.acesso_enviado_em` preenchido).

**Frentes grandes, cada uma em sessão própria:**
- **Next 16 no site.** O Next 15 saiu do suporte em 21/10; o build só passa por causa da opção `--dangerouslyUseUnsupportedNextVersion` no painel da Cloudflare. Planejar antes de fazer.
- **Palco:** dividir `app/src/audio/motores.ts`, que exige plano e prova de áudio; consertar o teste instável do potenciômetro (ver `tasks/todo.md` do Palco).

## Plano de SEO (`tasks/plano-seo.md`), iniciado em 21/10/2026

Branch `seo-fase-a`. Uma fase de cada vez, com prova e OK do Paulo antes de seguir.

### Fase A: correções rápidas (no ar em 21/10, versão `ef4df588`, commit `0cad938`)
- [x] **1.1 Drive:** o passo 1 do "Do download ao domingo" (`lib/tools.js`, usado na home e na `/como-usar`) dizia que o acervo abre no Google Drive. Trocado pelo texto do plano. Antes, a busca por "Drive" achava esse texto visível ao cliente e mais 5 comentários de código. Depois, só os 5 comentários (`app/api/acesso`, `lib/arquivos.js`, `lib/artists.js`, `lib/catalog.js`, `lib/safe.js`).
- [x] **1.2 www e http:** feito pelo Paulo no painel da Cloudflare em 21/10 (Always Use HTTPS e a regra "www para raiz", 301 com query string). Prova por `curl`: `https://www…/musicas/unico-fernandinho` responde 301 para `https://trilhaviva.org/musicas/unico-fernandinho`; `http://trilhaviva.org/` responde 301 para `https://trilhaviva.org/`; `https://www…/musicas?cat=Adoração` responde 301 e mantém o `?cat=`; `http://www…` chega com 1 salto só. Fluxos conferidos sem criar dados: `/`, `/assinar` e `/entrar` respondem 200, e `/acervo` manda para o login (307); checkout vazio volta 400 "Informe seu nome."; login vazio volta 400; o webhook recusa pedido sem assinatura (400). Link do Zorcha (Drive): 200 e abre o ZIP da Morada. Falta o Paulo conferir no painel do Mercado Pago que a URL do webhook é `https://trilhaviva.org/...` (o código não manda `notification_url`).
- **Decisão nova do Paulo (21/10), muda o item 5 do plano:** o Zorcha continua mandando o link do Drive no Instagram, sem mudança. No site, `/vs-gratis` é só uma página com a VS grátis. Ao clicar em baixar, ela pede nome, e-mail e número (WhatsApp) e, informados, libera o download na hora, na própria tela. Isso substitui o "download só pelo e-mail" do 5.1/5.2, e o WhatsApp deixa de ser opcional. Aplicar na Fase D.
- [x] **1.3 Redirecionamentos:** `data/redirects.json` com 197 slugs antigos, tirados do histórico do git do catálogo: 55 vão para a música, 104 para o artista e 38 para `/musicas`. A regra de correspondência fica em `scripts/achar-redirects.mjs`, e a revisão linha a linha em `tasks/redirects-revisao.csv`. Prova local (`next start`): os 10 endereços do Google respondem 301 para uma página 200; slug desconhecido continua dando 404.
- [x] **1.4 Sitemap:** `lastmod` real (`data/lastmod.json`, tirado do histórico), artista = maior data das músicas, páginas fixas com data constante, sem `changefreq`/`priority`. São 1.938 endereços (1.563 músicas, 362 artistas, 9 páginas, 4 posts), sem divisão porque fica abaixo de 2.000. As 1.563 músicas reúnem 1.819 arquivos, porque as versões de tom/ao vivo ficam na mesma página. Os 1.613/1.822 do plano são o catálogo de 22/09, antes de juntar duplicatas. Prova local: `checar-sitemap` deu 1.938 respostas 200, 0 de 3xx e 0 de 4xx.
- [x] **1.5 Metadados sociais:** o `twitter` do layout perdeu título e descrição, e o Next passa a copiar os do `og` de cada página. `/blog`, `/faq`, `/artistas`, `/termos` e `/privacidade` ganharam `openGraph` próprio. Antes, herdavam o `og:url` da home. Conferido em home, música, artista, blog, artigo e FAQ.
- **Regra para o futuro:** sempre que um slug mudar, a linha entra no `data/redirects.json` (rodar `scripts/achar-redirects.mjs` depois de gerar o catálogo). Isso está anotado no `leia-me.txt` do gerador e no `docs/architecture.md`.
- **Publicação:** o build automático da Cloudflare NÃO disparou nos pushes de `6b9a573`, `f4891fa` e `81fb680`: eles não aparecem no painel nem como Failed, então o aviso do GitHub não chegou. Ele só voltou com um commit vazio (`0cad938`, "chore: dispara build da Fase A"): Ready em 2m57s, versão `ef4df588`, no ar às 13:46. Se um push não gerar build, o primeiro recurso é um commit vazio, e a publicação manual fica como reserva.
- **Provas em produção (21/10, depois do deploy):** os 10 endereços do Google respondem 301 para uma página 200. Pelo `www` chegam em 2 saltos, com 200 no fim. Slug desconhecido dá 404. Os 3 `curl` do 1.2 continuam certos. A home não tem mais "Google Drive", e o passo novo aparece na home e na `/como-usar`. `og:url` e `twitter:title` estão certos em home, música, artista, blog, artigo e FAQ. O sitemap não tem `changefreq`/`priority`, e `checar-sitemap https://trilhaviva.org` deu 1.938 respostas 200, 0 de 3xx e 0 de 4xx/5xx. Fluxos: `/`, `/assinar` e `/entrar` respondem 200; `/acervo` manda para o login (307); checkout, login e webhook respondem como antes (400 para pedido vazio ou sem assinatura). O link do Zorcha responde 200.
- [x] **Paulo (21/10):** o webhook do Mercado Pago está em `https://trilhaviva.org/api/mercadopago/...`, e as entregas de hoje deram 200. Sitemap reenviado no Search Console e "Validar correção" iniciada em 404 e em canônica alternativa. Conferir a evolução no Search Console daqui a 4 e 8 semanas (tabela "Como vamos medir" do plano).
- [x] **Revisão do `tasks/redirects-revisao.csv` (Paulo, 21/10):** 9 destinos corrigidos à mão, que iam para `/musicas` ou para o artista: os 5 de Thamiris → Thamires Garcia, `sou-casa-kleberson-kollins` → Klebson Kollins, `o-grande-eu-sou-nazareno` → `...-central-music`, `vitorioso-gabi-sampaio` → `vitorioso-es-gabi-sampaio` e `santo-espirito-nivea-soares-jesus-culture` → `santo-espirito-jesus-culture`. O resto fica como está, inclusive `caminho-fernandinho` → `caminho-no-deserto-fernandinho`. **Regra do Paulo:** não redirecionar para a versão de outro artista com o mesmo título; nesse caso, o destino certo é a página do artista. Rodar `achar-redirects.mjs` de novo mantém as linhas corrigidas à mão. No ar com o commit `4b52eec` (build automático disparou desta vez). Prova em produção: os 9 respondem 301 para uma página 200.

### Fase B: levantamento de BPM, tom, duração e canais (branch `seo-fase-b`, PARE E MOSTRE)
- Scripts em `scripts/levantamento/` (README lá). Leem os arquivos do B2 por pedaços (Range), com uma chave só de leitura no `.env.local` (`B2_KEY_ID`/`B2_APP_KEY`, criada pelo Paulo em 21/10). O cache fica em `%TEMP%\tv-levantamento` e permite retomar. Rodada completa em 21/10, em blocos na frente da conversa, porque o Claude Code parava o processo em segundo plano por falta de memória. Foram cerca de 5 GB.
- Saída: `data/levantamento.json` (por música, uma entrada por arquivo), `tasks/levantamento-musicas.csv` e `tasks/levantamento-nao-reconhecidos.csv`.
- Resultado das 1.563 músicas: **BPM 985 (63,0%)**, tom 793 (50,7%), canais 1.485 (95,0%), duração 1.031 (66,0%). O BPM vem do nome em 881 arquivos, do clique em 194 e de clique+nome em 36. O tom vem só do nome: o tom pelo áudio ficou fora desta rodada.
- A meta do plano (90% com BPM) não foi atingida, e a causa está nos dados: dos 1.819 arquivos, 421 são RAR compactados, que não dão para ler pelo clique sem baixar inteiros. Além disso, em 208 músicas o clique fica entre dobro e metade (ex.: 70 ou 140) e o BPM fica vazio de propósito. Nenhum dado foi inventado.
- Faixas não reconhecidas: 2.615 de 23.155 (11,3%), a maioria `Loop`, `FX` e mixes completos. Banjo, Mandolin, Baritone, Hammond, Mellotron, Bajo (baixo em espanhol) e outros esperam a decisão do Paulo.
- [x] **Paulo (21/10):** a amostra de 20 músicas sorteadas está certa.
- [x] **Paulo (21/10):** o MultiTracks sozinho vale como fonte.
- [x] **Paulo (21/10), canais:** cada instrumento ganha a própria categoria, sem ser juntado a outro: Órgão (Hammond), Sintetizador (synth, SYNT), Mellotron, Banjo, Bandolim (Mandolin), Dulcimer e Lap Steel. Loop vira "Loops" e FX vira "Efeitos". Bajo (espanhol) = Baixo. Mixes completos (Master, VS, BASE) continuam fora. Faixas não reconhecidas agora são 1.505 de 23.155 (6,5%), quase todas com nome de gravador ou ambíguas (Baritone, Guilde, `other`).
- **Ordem combinada com o Paulo (21/10):** 1) Fase C sem a prévia de áudio (2.2, 2.4, 2.5 e 2.6); 2) página de Natal (Fase E, prazo 31/10); 3) página VS Grátis (Fase D, com a regra nova: o formulário libera o download na hora); 4) prévia de áudio (2.3, que exige chave de escrita do B2 e pasta pública, com OK do Paulo).
### Fase D: VS Grátis (site no ar em 22/10; falta o teste humano e o robô)
- **Publicação (22/10):** migração 0017 aplicada no D1 remoto (com o OK do Paulo; só cria `leads`, `leads_tentativas` e 5 índices). Site publicado com o commit `29a400b`, junto da Fase F, da `/bpm`, do artigo de Natal, das 5 coleções e das imagens de compartilhamento. **Problema e correção:** a chave pública do Turnstile não entrou no código do navegador porque tinha sido criada como segredo de Runtime. O Paulo criou a variável em Settings → Build, e o build do commit vazio `1681a81` saiu com a chave (`sitekey "0x4AAA…"` no chunk de `/vs-gratis`). O segredo duplicado na seção Runtime pode ficar. Regra: variável `NEXT_PUBLIC_*` vai em **Build**, não em Runtime.
- **Prova em produção:** o widget do Turnstile carrega (respostas 200 de challenges.cloudflare.com). Num navegador automático, ele pede "Confirme que é humano" e não libera, o que é o esperado: o teste de cadastro precisa ser feito por uma pessoa. O texto do erro foi ajustado para dizer isso.
- [x] **Cadastro real do Paulo (22/10, 14:14):** formulário com Turnstile ok e download ok. No D1, o lead 1 tem `downloads = 1`, `envios = 1` e `etapa_email = 1` (o e-mail 1 saiu do site), com o próximo e-mail agendado para 24/10, sem origem (entrada direta).
- [x] **Robô publicado (22/10):** versão `a8e5e93a`, cron `*/10`, `MODO=ativo`, com `RESEND_API_KEY` e `LEMBRETE_SEGREDO`. Os e-mails 2 a 4 saem dele. Em 24/10, conferir se o lead 1 recebeu "Conseguiu rodar a VS?" (`etapa_email = 2`).
- [ ] **Paulo (quando quiser):** clicar em "Cancelar e-mails da VS grátis" no e-mail recebido, para provar o descadastro (aceite 6 do plano). Depois disso, o lead 1 não recebe mais nada.

### Fase D: detalhes da construção
- **Decisões do Paulo (21/10):** Turnstile como anti-robô; os 4 e-mails do 5.4; tabela `leads` no D1 com aba Leads na gestão; download liberado na tela; WhatsApp obrigatório; o link do Zorcha (Drive) não muda.
- **Pronto e provado no `npm run dev`, com banco local:** o formulário não envia sem consentimento, nem na tela nem no servidor. Enviado, o link aparece na tela; os downloads 1 a 3 vão ao B2 (o ZIP certo da Morada, 116 MB) e o 4º volta com `?link=esgotado`. Token inválido leva a `?link=vencido`. O lead foi gravado com a UTM (origem, meio e campanha), e o download manda `Referrer-Policy: no-referrer` (exceção no `next.config.mjs`). Duas falhas do Codex foram corrigidas com teste: o recadastro apagava a origem e devolvia quem já comprou para a sequência de oferta. A ficha da música grátis mostrava 219 BPM: o MultiTracks conta colcheias em 12/8. O BPM da pesquisa agora só entra de 50 a 200, e essa música e "Moisés" ficaram sem BPM.
- **E-mails (Codex, 22/10, revisados pelo Claude):** o e-mail 1 sai do site no cadastro, com o link (`lib/emails-lead.js` e `enviarEmailLead` em `lib/email.js`); se o envio falhar, o robô manda uma versão sem link. Os e-mails 2 a 4 saem do robô (`workers/recuperacao-carrinho/leads.js`, no cron de 10 min, até 20 por rodada, com reserva atômica). Ele para em quem comprou (compra real por `clientes.email`) e em quem se descadastrou. Fora do `MODO=ativo`, só manda para o endereço de teste. Todos levam descadastro de 1 clique e nenhum leva cópia oculta. O 4º leva a `/vs-gratis` para um link novo.
- **Ordem para publicar:** (1) o Paulo cria o Turnstile (a chave pública vai nas variáveis de build e no `.env.local`; a secreta com `npx wrangler secret put TURNSTILE_SECRET_KEY`); (2) o Paulo aplica `migrations/0017_leads.sql` no D1 remoto; (3) merge e push do site; (4) `cd workers/recuperacao-carrinho && npx wrangler deploy` (robô). Depois: cadastro real com o e-mail do Paulo, conferir a chegada do e-mail em menos de 1 min, baixar, descadastrar e o link do Zorcha.

### Fase F: dados estruturados (na branch `seo-fase-d`, junto da D)
- O Product da home e da `/assinar` vem de um lugar só (`lib/produto-ld.js`), com `sku`, `brand`, `image`, `priceValidUntil` 2027-12-31 e `hasMerchantReturnPolicy` (7 dias, BR, devolução grátis). Sem aggregateRating e review, como o plano manda. ItemList na página de cada artista. BlogPosting com `image` e `dateModified` de `updated`.
- **Teste de pesquisa aprimorada (Paulo, 22/10):** home, `/assinar` e `/artistas/fernandinho` válidos. A música saía INVÁLIDA em "Listagens do comerciante": o Product do `isPartOf` não tinha image, description, brand nem política de devolução. Corrigido: o `isPartOf` usa `produtoAninhado` de `lib/produto-ld.js`, o mesmo objeto da home, sem o `@context`. O BlogPosting passou a ter data em ISO com fuso (`dataIsoPost`, `T08:00:00-03:00`) e `url` no `author`, em todos os artigos. [x] Paulo rodou o teste de novo depois do deploy (22/10): tudo certo.
- **Achado fora do plano (Paulo decide):** só a home tem `og:image`; música, assinar e blog saem sem imagem ao compartilhar.

### Adiado pelo Paulo (22/10)
- **Prévia de áudio (2.3)** e **BPM e tom que faltam** (RAR pelo clique, tom pelo áudio): ficam para depois. Fatos para quando voltar: o acervo tem 657 GB (544 em ZIP, 113 em RAR) e o disco tem 9 GB livres. O ZIP com WAV guardado sem compressão pode ser lido só no trecho de 30 s (cerca de 50 MB por música); o RAR precisa ser baixado inteiro e exige 7-Zip; o tom pelo áudio exige librosa. Para as prévias, a proposta é um balde B2 novo e público só para elas (`trilha-viva-previas`), já que o B2 não abre só uma pasta. Há um rascunho incompleto do script na branch `seo-fase-c2` (commit "wip"). Piloto escolhido: Galileu, Ó Noite Santa e Aqui Vou Eu.

### Fase G (em andamento)
- **`/bpm` velocidade (22/10):** no ar, saiu com nota 59 no celular (Lighthouse), carregada em 6,3 s e com TBT de 1,8 s: o React hidratava as 1.175 linhas. A tabela passou a ir como HTML pronto (`escapeHtml` em todo texto), com o estilo das células no CSS e o filtro só agindo quando a pessoa filtra (commit `6ef022e`). Em produção: nota 93 a 95, LCP de 2,5 a 2,6 s (critério do plano: menos de 3 s), TBT de 120 a 150 ms. Os links "Ver VS" são as páginas de música, todas 200 no `checar-sitemap`.
- **`/bpm` (4.2):** tabela com as 1.175 músicas com BPM, com busca e filtro de andamento no navegador (a tabela inteira vai no HTML). O título diz "1.100+", e não "1.500+", que seria mais do que existe. Link no rodapé, em "Aprender", e no sitemap.
- [ ] **Paulo: coleções (4.3, PARE E MOSTRE):** listas em `tasks/colecoes-candidatas.md`, com 12 sugestões de tirar e uma lista proposta de "artistas atuais" para o culto de jovens.
- Blog (4.4): artigos 1 por semana, cada um com o OK do Paulo; o primeiro (Natal) até 05/11.

### Fase E: página de Natal (no ar em 21/10, commit `558646c`, dentro do prazo de 31/10)
- **Provas em produção:** `/colecoes/natal` e `/colecoes` respondem 200, com o título certo e 17 músicas linkadas. O link está no rodapé e na Ó Noite Santa. O sitemap deu 1.940 respostas 200. Home, assinar, entrar, checkout, login e o link do Zorcha funcionam como antes.
- [ ] **Paulo:** no Search Console, pedir indexação de `https://trilhaviva.org/colecoes/natal` e rodar o Teste de pesquisa aprimorada nela. Em 01/11, conferir se a faixa aparece na home.
- **Lista e setlist aprovados pelo Paulo (21/10):** as 15 músicas do plano, mais Maria, Você Sabia (Carlos Alberto Magalhães) e Noel (Hillsong), que são claramente de Natal. "Maria e o Anjo" e "Coração de Maria" ficaram de fora por dúvida. O setlist tem 8 músicas, de Vem Que Está Chegando o Natal a Glória e Aleluia. Como o acervo não tem coleção infantil (só Crianças Diante do Trono, com uma música que não é de Natal), a resposta do FAQ "Tem música de Natal infantil?" diz isso e sugere as mais conhecidas, com o tom ajustado.
- **Modelo de coleção reaproveitável:** o conteúdo fica em `data/colecoes.json`, que o Paulo pode editar. Páginas `app/colecoes/[slug]/page.js` e `/colecoes`. Cada coleção tem H1, abertura, lista com ficha e link, setlist com barras de BPM, dicas, bloco do pacote e FAQ. JSON-LD: CollectionPage com ItemList, FAQPage e BreadcrumbList. A prévia de áudio entra quando existir (item 2.3).
- **Links:** faixa na home de 01/11 a 25/12 (`components/FaixaSazonal.jsx`, que confere a data no navegador, no dia de Brasília); rodapé "Multitracks de Natal"; "Ver todas as VS de Natal" na página de cada música da coleção; sitemap com `/colecoes` e `/colecoes/natal`.
- **Provas locais:** a faixa da home não aparece em 31/10, aparece em 01/11 e em 25/12 e some em 26/12 (relógio do navegador simulado com Playwright, e também em `tests/seo/colecoes.test.mjs`). Os JSON-LD são válidos. Não há rolagem para o lado no celular. O link aparece na Ó Noite Santa e não aparece na Galileu. Falta publicar e rodar o Teste de pesquisa aprimorada.

### Fase C, parte 1 (sem a prévia de áudio): no ar em 21/10 (commit `1468e33`, build automático)
- **Provas em produção:** as 5 páginas respondem 200, com a ficha e a duração certas; a âncora `#mudar-tom-e-bpm` existe; o sitemap deu 1.938 respostas 200. Checkout, login e webhook respondem como antes, e o link do Zorcha responde 200. Lighthouse no celular depois da mudança: nota 97 (antes 98), LCP de 2,0 a 2,1 s (antes 1,8 a 2,0), TBT de 120 a 140 ms (antes 100 a 110), CLS 0,001. A piora é pequena, dentro da variação, e fica anotada.
- [ ] **Paulo:** no Search Console, pedir indexação das 5 URLs (Inspeção de URL) e rodar o Teste de pesquisa aprimorada (search.google.com/test/rich-results) nelas.
- **Ficha (`lib/ficha.js`, gerado):** 1.499 músicas com algum dado; BPM 1.177, tom 1.047, duração 1.017, canais 1.342. Os canais só aparecem quando ≥ 80% das faixas do arquivo foram reconhecidas. A duração vem só do arquivo, nunca do MultiTracks.
- **Página de música (2.2, 2.4, 2.5):** a trilha de navegação passou a incluir o artista. O H1 vem com link para o artista. A linha da ficha mostra só os campos com dado, com o aviso "podem ser alterados no seu programa", que leva para `/como-usar#mudar-tom-e-bpm`. O botão de compra subiu. Entram ainda o H2 "BPM e tom de X" (ou "Sobre a multitrack de X") com 2 parágrafos, a lista real de canais, as frases de uso escolhidas pelas regras do item 8 (3 variações por frase, escolhidas pelo slug) e as relacionadas, que priorizam o mesmo artista com BPM ±8. Título e descrição seguem o 2.4, e o `MusicRecording` ganhou `duration`. "Ouça a prévia" só entra quando a prévia existir. A frase sobre o momento do culto só aparece em Adoração, Celebração e Ministração, porque "Congregacional" é o valor padrão do catálogo.
- **`/como-usar#mudar-tom-e-bpm` (2.6):** a seção nova fica em `components/MudarTomBpm.jsx`. Os passos foram conferidos na documentação oficial em 21/10: guia do REAPER v7.81, manual do Ableton Live 12 (o controle é "Pitch") e ajuda do Prime. No Prime, só o passo do tom está documentado; o andamento ficou como orientação geral.
- **Sitemap:** as músicas passam a ter `lastmod` = 21/10 (`MODELO_DA_MUSICA` em `app/sitemap.js`), porque a página mudou para todas.
- **Provas locais (`next start`):** as 5 páginas do plano (Galileu 116 BPM C#; Nada Além do Sangue 77 BPM; Dono da Minha Afeição 74 BPM C; Único 73 BPM Bb; Nunca Foi Sobre Nós 124 BPM C) saíram com título, descrição, ficha, duração ISO e artista na trilha certos. Duas vizinhas do mesmo artista (Galileu e Único) mostram parágrafos diferentes. A VS MP3 e a música sem dado aparecem certas. A âncora foi testada no clique, no celular (Pixel 7) e no computador. Lighthouse da página no ar, antes da mudança: nota 98 no celular, LCP de 1,8 a 2,0 s, CLS 0. Falta medir depois de publicar e rodar o Teste de pesquisa aprimorada do Google.

- **Fase B concluída** na branch `seo-fase-b` (não publicada: são dados e scripts, que a página só usa na Fase C).
- **Decisão do Paulo (21/10), muda a regra "só dado do arquivo" do plano:** o BPM e o tom que faltam vêm de pesquisa na internet. Só entra o dado que o arquivo não traz (o do arquivo sempre vence) e só quando 2 fontes independentes concordam (BPM ±2, mesmo tom); senão, fica vazio. Na página, aparece igual ("Tom original", com o aviso de que pode ser alterado na DAW). Internamente fica marcado `fonte = pesquisa`, com as URLs, em `data/pesquisa-bpm-tom.json`.
- **Resultado da pesquisa (21/10):** a busca geral na internet rendeu pouco. Em cerca de 245 músicas, ficaram 1 BPM e 4 tons, e o limite de 200 buscas por sessão do Claude Code acabou. A pedido do Paulo, a fonte passou a ser o **MultiTracks.com** (`scripts/levantamento/multitracks.mjs`): o sitemap de músicas é casado com o catálogo por artista e título normalizados, e a página da música dá Key, BPM, compasso e duração. O `robots.txt` permite, e o script faz 1 pedido a cada 1,5 s. Das 883 músicas com algo faltando, 315 casaram; 193 ganharam BPM e 253 ganharam tom. Álbuns que discordam deixam o campo vazio. Conferência com 30 músicas que já tinham dado do arquivo (`tasks/multitracks-conferencia.csv`): tom 13 de 13 (F# = Gb), BPM 10 de 13 exatos, 2 pela metade (meio tempo) e 1 por pouco (130 contra 135). O MultiTracks sozinho vale como fonte, e o Paulo pode vetar.
- **Cobertura agora:** BPM em 1.178 músicas (75,4%) e tom em 1.046 (66,9%).

## Segurança: revisão de base de 19/10 (relatório privado em `~/tv-backups/seguranca/2026-10-19-baseline.md`)
- [x] 3 achados médios consertados com teste e publicados (19/10).
- [x] 5 achados baixos tratados em 20/10: B-1 aceito pelo Paulo; B-2 checkout/carrinho usam `cf-connecting-ip` (falta freio de cupom no D1 ou regra de rate limit da Cloudflare); B-3 carrinho pago não revela dados; B-4 aceito (reenvio é idempotente, prazo arriscaria reenvios legítimos); B-5 `/api/baixar` recusa `Sec-Fetch-Site` de outro site. Revisão do Codex: nenhum problema real.
- [x] Stripe desativada (Paulo, 20/10): sem filtro a aplicar.

## Ferramentas (19/10)
- [x] Exclusão do Defender feita (20/10); conferir se o build caiu de ~50 min. Antes: exclusão do Defender para `C:\dev` (administrador). O `~/tv-build` foi removido em 19/10.
- [x] Robô `whatsapp-acesso-meta` publicado em 19/10 (versão 6358fe4b, commit 064ec7a): recusa de token/acesso pela Meta não encerra o WhatsApp do carrinho; 1 e-mail de aviso por dia. A coluna da migração `0015` já existia em produção (aplicada em 08/10 com o número antigo); backup em `~/tv-backups/d1-antes-0015.sql`.
- [x] E-mail de aviso com chave de idempotência do dia (20/10).

## Conferido em 20/10 (resolvido pelo uso real, sai da lista)
- `acesso_liberado` ligado e provado na compra de teste 91.
- Cartão e Pix provados por vendas reais: 19 no cartão e 22 no Pix até 20/10, chegando à Meta (`meta_status=ok`).
- Recuperação por e-mail rodando: 24 lembretes da 1ª etapa e 14 da 2ª.
- WhatsApp em sequência ativo desde 04/10, com os 3 modelos aprovados e as 3 etapas saindo.
- Número real e ligação sem deploy em uso (`whatsapp_estado=ativo`).
- Coluna WhatsApp em Clientes no ar (`components/gestao/ClientesTabela.jsx`).
- Acesso do Rafael reenviado em 03/10 (registro `acesso_reenviado`).
- `CUPOM_TESTE` não existe mais no `www`.

## Ainda aberto
- [ ] **URGENTE: build automático quebrado desde 21/10.** O OpenNext recusa Next 15 (2 anos do lançamento, 21/10/2024). Todo push na `main` falha no Workers Builds. Publicado à mão em 21/10 (www `40ce34ce`) com `npx opennextjs-cloudflare build --dangerouslyUseUnsupportedNextVersion && npx opennextjs-cloudflare deploy`. Paulo pôs a opção no comando de build do painel em 21/10. Falta o definitivo: subir para Next 16 (o 15 deixa de receber consertos de segurança).
- [x] Compra 10 (`mp_179645402809`, Kaylan) marcada como teste em 20/10 (Paulo confirmou).
- [ ] Prova da Equipe: removido perde o acesso (Paulo vai testar em 20/10). Membro novo e troca de senha já ocorreram (Kaylan, 24/09).
- [ ] SAIR do WhatsApp nunca foi usado em produção (`descadastros` vazio). Paulo deu OK em 20/10: falta ele tocar em "Não quero receber" num lembrete e eu conferir.
- [x] Verificação da empresa na Meta: feita (Paulo, 20/10).
- [x] CPU conferida em 20/10 (7 dias, API GraphQL): www 48.289 pedidos, 0 erros, p50 8 ms, p99 311 ms, nenhum `exceededCpu`; robô 1.055 rodadas, 0 erros, máx. 30 ms.
- [x] Entrega do acesso idempotente no ar em 21/10 (commits `4f7a363`, `bc0b61f`, `dc5b917`; migração 0016 aplicada antes, backup em `~/tv-backups/d1-compras-antes-0016.sql`). Prova: próxima compra real recebe o acesso uma vez.
- Reembolso: ADIADO por decisão do Paulo (24/09).
- Futuro: o Direct do Instagram e o Messenger não chegam à gestão (são outros canais).
- Detalhes antigos: `arquivo/2026-10-02-whatsapp-pela-api-oficial-da-meta.md`, `arquivo/2026-09-24-menu-de-gestao-plano-e-andamento.md`, `arquivo/2026-10-12-*.md`.

## Se as vendas caírem
- Tornar o WhatsApp opcional no checkout. A decisão de 03/10 foi manter obrigatório por enquanto.
