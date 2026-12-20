-- Par lid → telefone do WhatsApp de vendas. As mensagens recebidas trazem os dois; as enviadas pelo
-- celular trazem só o lid. Sem ele, o que o Paulo manda pelo aplicativo não aparecia na gestão.
CREATE TABLE IF NOT EXISTS wapi_lids (
  lid TEXT PRIMARY KEY,
  telefone TEXT NOT NULL,
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
