-- Retrato da última rodada do robô. O site lê esta linha; só o Worker a atualiza.
CREATE TABLE IF NOT EXISTS wapi_estado_rodada (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  leads INTEGER NOT NULL,
  pos_compra INTEGER NOT NULL,
  palco_teste INTEGER NOT NULL,
  limite_rodada INTEGER NOT NULL,
  rodada_em TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_wapi_mensagens_robo ON wapi_mensagens (enviado_por, criado_em);
CREATE INDEX IF NOT EXISTS idx_wapi_robo_etapa_estado ON wapi_robo_envios (etapa, estado, enviado_em);
