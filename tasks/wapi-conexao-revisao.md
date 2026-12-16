# Revisão de segurança: conexão W-API

## Resumo

Risco: médio. Revisão do diff local da branch `wapi-conexao`, sem chamadas externas. Nenhuma falha de autorização nova encontrada. A migração 0034 precisa entrar antes do site e do robô.

## Superfície revisada

- Webhook do Mercado Pago chama `enviarAcessoLiberado` após confirmar a compra e reservar o envio. Histórico: a reserva existe desde `bc0b61f5`; o envio Meta vem de `6c404867`; W-API veio em `d2946a84`.
- A fila só recebe telefone válido, nome e token já criado pelo webhook. Confere o hash do token em `tokens` e copia a validade real. Não grava o hash nem a compra na fila.
- O robô confere pausa geral e descadastro `compra` antes de reservar o pendente. A reserva precede a chamada externa. Resposta incerta mantém a reserva; resposta definitiva de erro libera para nova tentativa.
- `enviarTextoWapi` tem seis chamadas no código do site e do robô. Site e gestão conservam a consulta própria; os dois fluxos do cron recebem o estado único da rodada.
- O número pessoal do alerta vem só do secret `WAPI_ALERTA_PARA`. A migração e os arquivos de configuração não trazem o número.

## Casos de falha examinados

- Webhook repetido: `pendente` conta como acesso reservado. Assim, a repetição não cria outro token e outra linha de fila quando o e-mail falha.
- Resposta `connected` ausente ou consulta com erro: não confirma desconexão. Só `false` em duas rodadas grava `desconectado_desde`.
- Meta aceita envio e a gravação do recibo falha: o pendente já está reservado e não sai outra vez.
- Link vencido: vira `vencido` e o token é apagado da fila. Pausa e descadastro impedem envio.

## Provas e limites

`node --test` cobre duas rodadas, consulta com erro, espera dos fluxos, fila, reconexão sem duplicar, Meta após 24 h e avisos únicos. `npm run build` passou. A suíte completa tem seis falhas preexistentes; nenhuma foi acrescentada. Não houve teste contra D1, Meta ou W-API reais.
