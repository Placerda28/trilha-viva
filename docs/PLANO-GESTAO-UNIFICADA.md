# Plano — Gestão unificada (Acervo + Palco)

Data: 07/12/2026. Etapa 1: análise do estado atual e plano. Nada foi alterado no código.

## 1. Estado atual

### Onde está
- Gestão: `C:\dev\trilha-viva`, rota `/interno/gestao` (o usuário vê `/gestao`), Next.js + Tailwind + Radix.
  Casca: `components/gestao/Casca.jsx`, menu: `components/gestao/BarraLateral.jsx` (`MENU`).
- Banco do site: D1 `trilha-viva`. Banco do Palco: D1 `palco-app` (`dfb7df9f-…`), Worker `palco`
  (`C:\dev\trilha-viva-palco\worker`). Mesma conta Cloudflare "Trilha Viva".

### Menu de hoje
| Grupo | Itens |
|---|---|
| Visão geral | Painel (só Acervo) |
| Vendas | Pedidos, Clientes, Cupons, Carrinhos |
| Atendimento | WhatsApp, Instagram, **Palco** (só relatos de suporte) |
| Marketing | Campanhas, Leads VS grátis, Afiliados |
| Acervo | Downloads (downloads das VS do acervo) |
| Sistema | Registro, Contatos de teste, Equipe |

### O problema da senha
A aba Palco pede a senha da conta de novo. Motivo: a gestão chama o Worker do Palco com o token
Supabase do administrador (`lib/gestao/palco-rota.js` + `api/interno/gestao/palco/sessao`), e o
Worker só aceita o e-mail fixo `ADMIN_EMAIL` (`worker/src/auth.ts`, `exigirAdmin`). Resultado:
segunda senha, cookie `tv_palco` de 1 hora, e membro da equipe nunca entra.

Defeito extra: `apiPalco` usa `fetch(..., { redirect: 'error' })`. No Workers isso dá TypeError
(mesma causa da compra do Palco cair em 07/12). A aba de relatos provavelmente está quebrada hoje.

### O que o Palco já grava (D1 `palco-app`)
| Tabela | Serve para |
|---|---|
| `usuarios` | contas do Palco |
| `assinaturas_mp` | assinatura Mercado Pago: `modalidade` (mensal/anual), `estado`, `proxima_cobranca`, `valido_ate`, `criado_em` |
| `compras_acervo_mp` | Acervo Vitalício (pagamento único, `preco_centavos`) |
| `acessos` | quem tem acesso e até quando |
| `testes` | teste da conta: `conta3` (3 dias) e `conta7` (7 dias, com pacote VS) |
| `leads` | nome, e-mail, celular, consentimento; origem `palco-teste` ou `palco-teste-sem-conta` (3 dias) |
| `aparelhos`, `uso_audio` | aparelhos ativos e músicas tocadas por dia |
| relatos (B2 + D1) | suporte |

Dados reais hoje: 2 usuários, 9 assinaturas (todas pendentes, 0 ativas), 0 testes, 1 lead, 1 aparelho.

### O que falta para os números pedidos
1. **Cobranças**: o webhook recebe `subscription_authorized_payment`, mas não guarda cada cobrança paga.
   Sem isso não existe receita, lucro, MRR real nem LTV. Precisa de uma tabela `pagamentos_mp`
   (id do pagamento, assinatura, valor, taxa do MP, data, status, estorno).
2. **Cancelamento**: não há `cancelada_em`. Sem a data não dá para medir churn nem tempo médio de assinatura.
3. **Downloads do instalador**: `/baixar/windows` no Worker não conta nada. Precisa contar
   (só a primeira requisição, não os pedaços `Range`) por dia, com origem (site/direto) e versão.
4. **Teste → compra**: dá para cruzar `testes`/`leads` com `assinaturas_mp`/`compras_acervo_mp` por
   `usuario_id`; o lead sem conta precisa cruzar por e-mail.

## 2. Decisões de arquitetura

1. **Sem segunda senha.** A gestão do site lê o D1 `palco-app` direto, com um segundo binding
   (`PALCO_DB`) no `wrangler.jsonc` do site. Quem já passou pela gestão (master ou membro) vê o Palco.
   As ações que mexem no Palco (responder relato, liberar aparelho, dar acesso) vão ao Worker por
   uma chave de serviço (`GESTAO_PALCO_CHAVE`, secret nos dois lados), com o e-mail de quem agiu
   gravado no Registro. Some: rota `palco/sessao`, cookie `tv_palco`, formulário de senha.
2. **Menu por produto**, com seletor no topo: `Tudo · Acervo · Palco`. O Painel e o filtro de período
   valem para os dois.
3. **Visual**: segue o design atual da gestão (Tailwind, `Kpi`, `Grafico`, `Segmentos`, `Estados`).
   Os anexos do Bootstrap 5.3.9 servem de referência de estrutura (exemplos `dashboard` e `sidebars`:
   barra lateral fixa, cabeçalho com período, KPIs em linha, gráfico, tabela). Não entra Bootstrap
   como dependência: brigaria com o Tailwind e duplicaria componentes. Telas desenhadas no Claude Design
   antes de codar.

## 3. Menu novo

| Grupo | Item | Conteúdo |
|---|---|---|
| Visão geral | **Painel** | receita total (Acervo + Palco), KPIs dos dois produtos, alertas |
| Acervo | Pedidos · Clientes · Cupons · Carrinhos · Downloads das VS | como hoje |
| **Palco** | **Visão do Palco** | MRR, assinantes ativos (mensal/anual), vitalícios, receita do período, churn, tempo médio, LTV, ARPU |
| | **Assinantes** | lista: plano, estado, desde, próxima cobrança, total pago, aparelhos, uso; ficha com histórico |
| | **Cobranças** | cada pagamento do MP: valor, taxa, líquido, status, estornos; CSV |
| | **Testes grátis** | funil 3 dias e 7 dias separados: iniciaram → usaram → converteram (%), tempo até comprar |
| | **Leads 3 dias** | todos que fizeram o teste de 3 dias, com ou sem conta (`testes.tipo = conta3` e `leads.origem = palco-teste-sem-conta`): nome, e-mail, WhatsApp, consentimento, status do teste, comprou?; CSV. Compra cruzada por `usuario_id` ou, sem conta, por e-mail |
| | **Leads 7 dias** | `testes.tipo = conta7` (com pacote VS); idem; CSV |
| | **Downloads do app** | instalações baixadas por dia/semana/mês, total, por versão e origem |
| | **Uso** | músicas tocadas por dia, assinantes sem uso (risco de cancelar) |
| | **Suporte** | relatos (o que existe hoje, sem senha) |
| Atendimento | **WhatsApp Suporte** · Instagram | caixa do número de suporte |
| Marketing | **WhatsApp Vendas** | caixa do número do funil de vendas (W-API, sistema feito depois; agora só o item reservado) |
| Marketing | Campanhas · Leads VS grátis · Afiliados | como hoje |
| Sistema | Registro · Contatos de teste · Equipe | como hoje |

Leads de teste: duas abas separadas (3 dias e 7 dias), porque cada grupo é abordado de um jeito. O de 3 dias não precisa de conta, então com e sem conta ficam juntos. Só a lista e a exportação. O envio por W-API fica para depois; a tabela
já guarda o consentimento para isso.

### Fórmulas
- **MRR** = mensais ativos × R$ 19,90 + anuais ativos × R$ 119,90 / 12 (preço da cobrança gravada, não da variável).
- **Receita / lucro do período** = soma de `pagamentos_mp` pagas − estornos − taxa do MP. Só a taxa do MP (decidido em 07/12).
- **Churn mensal** = cancelamentos no mês / ativos no início do mês.
- **Tempo médio** = média de (`cancelada_em` ou hoje) − início, nas assinaturas que pagaram ao menos 1 vez.
- **LTV** = receita total / assinantes que já pagaram. **ARPU** = MRR / ativos.
- **Conversão do teste** = testes (3 ou 7 dias) cujo usuário pagou algo / testes iniciados, por safra.

## 4. Etapas de implementação

| # | Etapa | Repositório | Entrega |
|---|---|---|---|
| 1 | Análise e plano | — | este documento |
| 2 | Dados que faltam | palco | migração `pagamentos_mp`, `cancelada_em`, `downloads_app`; webhook grava cobranças; `/baixar/windows` conta; backfill das cobranças pela API do MP |
| 3 | Acesso sem senha | site + palco | binding `PALCO_DB`, chave de serviço, remover `palco/sessao` e `tv_palco`, corrigir `redirect` |
| 4 | Design | — | telas no Claude Design: Painel, Visão do Palco, Assinantes, Testes, Leads, Downloads |
| 5 | Menu e Painel | site | seletor de produto, grupo Palco, Painel unificado |
| 6 | Telas do Palco | site | Visão, Assinantes, Cobranças, Testes, Leads 3/7, Downloads, Uso, Suporte |
| 7 | Testes e deploy | ambos | testes de rota e de cálculo, build, deploy, conferência com dados reais |

Cada etapa sai em commit próprio. A 2 vem antes de tudo: sem ela os números de receita ficam zerados.

## 5. Decisões (07/12/2026)
1. Lucro = receita − estornos − taxa do Mercado Pago. Sem custos fixos.
2. Receita, lucro, MRR, LTV e Cobranças: só o master. Membro vê assinantes, testes, leads, downloads, uso e suporte, sem valores. A restrição vale na rota (servidor), não só no menu.
3. Leads em duas abas: 3 dias (com e sem conta juntos: nenhum é cliente ainda) e 7 dias.
4. Dois WhatsApp: um de suporte, outro do funil de vendas. As conversas ganham a coluna `canal` (`suporte`/`vendas`) quando o segundo número entrar.

## 6. WhatsApp: suporte e vendas (decidido em 07/12/2026)
- O número atual (API oficial da Meta) é o de **suporte**. Fica em Atendimento como "WhatsApp Suporte".
- O funil de vendas terá outro número, pela **W-API**, ainda não ativado. Tudo fica pronto e desligado,
  para ligar com um único passo quando o Paulo disser "vamos ligar":
  - cliente W-API em `lib/whatsapp-wapi.js` (enviar texto, receber webhook, estado da instância);
  - webhook `app/api/whatsapp-wapi/route.js` (protegido pela chave na URL: a W-API não assina o aviso);
  - tabela própria `wapi_mensagens` (migração 0030), separada de `whatsapp_mensagens` do suporte;
  - tela "WhatsApp Vendas" em Marketing, com o estado "desligado" e o que falta para ligar;
  - interruptor `WAPI_ATIVO` (var do Worker) + secrets `WAPI_INSTANCIA`, `WAPI_TOKEN` e `WAPI_WEBHOOK_CHAVE`. Desligado = nada sai e o webhook responde 404.
- Os robôs de venda (recuperação de carrinho, sequência dos leads VS grátis e, depois, dos leads 3/7 dias do Palco)
  passam para o número de vendas quando ele for ligado. Até lá seguem como estão hoje.

## 7. Como ligar a W-API (quando chegar a hora)
1. Criar a instância na W-API e conectar o celular do número de vendas.
2. `npx.cmd wrangler secret put WAPI_INSTANCIA`, `WAPI_TOKEN` e `WAPI_WEBHOOK_CHAVE` (32+ caracteres aleatórios) no Worker `www`.
3. Apontar o webhook de mensagens da instância para `https://trilhaviva.org/api/whatsapp-wapi?chave=<WAPI_WEBHOOK_CHAVE>`.
4. Trocar `WAPI_ATIVO` para `"1"` e publicar.

Depois de ligar, falta só decidir os textos do funil e passar os robôs (carrinho, leads VS grátis, leads 3/7 dias)
para `enviarTextoWapi` em `lib/whatsapp-wapi.js`. Hoje eles usam modelos aprovados da Meta, que não valem na W-API.

## 8. Publicação (ordem)
1. Palco: `npx.cmd wrangler d1 migrations apply palco-app --remote` (0015), `npx.cmd wrangler secret put GESTAO_PALCO_CHAVE`, `npx.cmd wrangler deploy`.
2. Site: `npx.cmd wrangler d1 migrations apply trilha-viva --remote` (0030), `npx.cmd wrangler secret put GESTAO_PALCO_CHAVE` (a mesma chave), `npm.cmd run deploy`.
