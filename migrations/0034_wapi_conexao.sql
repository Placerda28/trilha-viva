ALTER TABLE wapi_estado_rodada ADD COLUMN desconectado_desde TEXT;
ALTER TABLE wapi_estado_rodada ADD COLUMN primeira_falha_em TEXT;
ALTER TABLE wapi_estado_rodada ADD COLUMN falhas_consecutivas INTEGER NOT NULL DEFAULT 0;
ALTER TABLE wapi_estado_rodada ADD COLUMN aviso_desconexao_em TEXT;
ALTER TABLE wapi_estado_rodada ADD COLUMN aviso_meta_em TEXT;
ALTER TABLE wapi_estado_rodada ADD COLUMN aviso_reconexao_em TEXT;
ALTER TABLE wapi_estado_rodada ADD COLUMN aviso_desconexao_whatsapp_em TEXT;
ALTER TABLE wapi_estado_rodada ADD COLUMN aviso_meta_whatsapp_em TEXT;
ALTER TABLE wapi_estado_rodada ADD COLUMN aviso_reconexao_whatsapp_em TEXT;

CREATE TABLE wapi_acessos_pendentes (
  id INTEGER PRIMARY KEY,
  telefone TEXT NOT NULL,
  nome TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  expira_em TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'pendente',
  enviado_em TEXT,
  canal TEXT
);
CREATE INDEX idx_wapi_acessos_fila ON wapi_acessos_pendentes (estado, criado_em);
