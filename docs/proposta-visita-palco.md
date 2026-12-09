# Proposta de atribuição da visita do Palco

O site já coloca um ID aleatório de 96 bits em `v` no endereço `/baixar/windows?o=site&v=<id>`. A aba reutiliza o mesmo ID enquanto estiver aberta. O ID serve para atribuição, sem conceder acesso ou autenticar a pessoa. Esta proposta descreve o trabalho futuro no Worker e no instalador do Palco.

## Como os dados chegam ao Worker

1. Em `GET /baixar/windows`, valide `v` como 24 caracteres hexadecimais minúsculos e `o=site`. Registre a chegada do download sob esse ID. Se o ID faltar ou for inválido, sirva o instalador normalmente.
2. Feito no site (aprovado em 09/12/2026): o clique que abre o instalador envia `v` ao endpoint do próprio site (`/api/palco/evento`). Esse endpoint lê `tv_origem` com `lerCookieOrigem`, `_fbp` e `_fbc` com `lerCookiesMeta`, e captura o IP e o agente do navegador. O site encaminha os dados via POST HTTPS para `/api/visita`, com `Authorization: Bearer PALCO_VISITA_TOKEN`, em segundo plano, para o Worker do Palco. Os cookies do site ficam no domínio do site. A URL carrega somente o ID de visita e a indicação `o=site`.
3. O Worker mantém os dados no seu D1. O GET e o POST podem chegar em qualquer ordem. Faça upserts por ID que preservem os dados já recebidos, gravem a chegada do download quando houver e evitem estender a expiração em repetições. O site pode encaminhar sem guardar uma cópia em D1. Restrinja o POST ao serviço autorizado, valide os campos, limite tamanhos e evite registrar IP, cookies, agente e corpo em logs.

## Tabela proposta para o D1 do Palco

```sql
CREATE TABLE visitas_instalador (
  id TEXT PRIMARY KEY NOT NULL
    CHECK (length(id) = 24 AND id NOT GLOB '*[^0-9a-f]*'),
  fbp TEXT,
  fbc TEXT,
  ip TEXT,
  navegador TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_content TEXT,
  criado_em INTEGER NOT NULL,
  download_em INTEGER,
  expira_em INTEGER NOT NULL
);

CREATE INDEX visitas_instalador_expira ON visitas_instalador (expira_em);
```

Use segundos Unix em UTC. Guarde a última origem normalizada de `tv_origem`. Proposta de retenção de 7 dias a partir do primeiro registro. A consulta exige `expira_em > agora` e uma rotina diária apaga os registros vencidos. Restrinja o acesso aos dados ao serviço de atribuição e revise o aviso de privacidade quando a associação entrar em operação.

## Prompt 2 e o StartTrial

- O instalador precisa carregar o ID até o app. Uma opção a validar é sugerir `Palco-Setup-<id>.exe` no `Content-Disposition`, deixar o instalador ler e validar o próprio nome e repassar o código para o primeiro início do app. Teste com os navegadores, a assinatura do executável e o instalador Windows usados pelo Palco. Se o arquivo for renomeado, o ID faltar ou estiver vencido, o teste grátis continua.
- Na primeira ativação confirmada do teste grátis, o backend do Palco consulta o registro válido com `download_em` preenchido e usa `fbp`, `fbc`, IP e navegador para atribuir o `StartTrial` à visita. Use um `event_id` estável derivado do ID interno da ativação para manter o mesmo evento nas tentativas. O ID de visita serve apenas para a consulta. Use as UTMs para atribuição interna.
- Sem vínculo válido, o backend segue com o `StartTrial` usando os dados disponíveis no próprio fluxo. Nunca infira o vínculo pelo IP. Confirme no Gerenciador de Eventos o tipo de fonte compatível com o evento gerado pelo app antes de publicar.
