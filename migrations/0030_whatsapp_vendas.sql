-- WhatsApp de vendas (W-API). Número separado do de suporte (API da Meta, whatsapp_mensagens).
-- Tabela própria para não misturar as duas caixas nem mexer nas consultas do suporte.
-- Plano: docs/PLANO-GESTAO-UNIFICADA.md §6 e §7. Fica vazia enquanto WAPI_ATIVO = "0".
CREATE TABLE IF NOT EXISTS wapi_mensagens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  wapi_msg_id TEXT UNIQUE,                     -- messageId da W-API (o mesmo aviso não grava duas vezes)
  telefone TEXT NOT NULL,                      -- DDD + número, sem 55
  nome_perfil TEXT,
  direcao TEXT NOT NULL CHECK (direcao IN ('entrada', 'saida')),
  tipo TEXT NOT NULL DEFAULT 'text',           -- text, image, audio... (mídia ainda não é baixada)
  texto TEXT NOT NULL,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  enviado_por TEXT,                            -- e-mail de quem respondeu pela gestão, ou 'robo:<nome>'
  lida_em TEXT                                 -- quando a gestão abriu a conversa (entradas)
);
CREATE INDEX IF NOT EXISTS idx_wapi_mensagens_telefone ON wapi_mensagens (telefone, criado_em);
CREATE INDEX IF NOT EXISTS idx_wapi_mensagens_criado ON wapi_mensagens (criado_em);
