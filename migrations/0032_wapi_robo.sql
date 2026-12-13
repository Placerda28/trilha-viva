-- Descadastro por telefone e reserva única dos envios automáticos da W-API.
CREATE TABLE IF NOT EXISTS wapi_descadastros (
  telefone TEXT PRIMARY KEY,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS wapi_robo_envios (
  origem TEXT NOT NULL,
  origem_id TEXT NOT NULL,
  etapa TEXT NOT NULL,
  telefone TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('reservado', 'enviado', 'incerto')),
  reservado_em TEXT NOT NULL DEFAULT (datetime('now')),
  enviado_em TEXT,
  wapi_msg_id TEXT,
  PRIMARY KEY (origem, origem_id, etapa)
);
CREATE INDEX IF NOT EXISTS idx_wapi_robo_envios_dia ON wapi_robo_envios (reservado_em);
