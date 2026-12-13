-- Descadastro por telefone e reserva única dos envios automáticos da W-API.
-- sequencia: compra, palco_pos_compra, palco_teste, leads ou todas (SAIR sem mensagem do robô antes).
CREATE TABLE IF NOT EXISTS wapi_descadastros (
  telefone TEXT NOT NULL,
  sequencia TEXT NOT NULL,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (telefone, sequencia)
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
