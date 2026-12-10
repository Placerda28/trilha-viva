-- Pedidos de "Me mande o link para o computador" da vitrine /palco (campanha
-- de 10/12/2026). Quem está no celular deixa o e-mail e recebe o link do
-- download; o link volta com ?pid=<id> e marca baixou_em. fbp e fbc ficam
-- guardados para o StartTrial do programa casar com quem veio do anúncio.
-- ip_hash (SHA-256 do IP, nunca o IP) só serve ao limite de 10 pedidos por IP
-- por hora. Só o servidor lê e escreve (D1 não tem acesso direto do navegador).
-- Datas em UTC.
CREATE TABLE IF NOT EXISTS palco_link_pedidos (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  fbp TEXT,
  fbc TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_content TEXT,
  user_agent TEXT,
  ip_hash TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  email_enviado_em TEXT,
  baixou_em TEXT
);
CREATE INDEX IF NOT EXISTS idx_palco_link_email ON palco_link_pedidos(email, criado_em);
CREATE INDEX IF NOT EXISTS idx_palco_link_ip ON palco_link_pedidos(ip_hash, criado_em);
CREATE INDEX IF NOT EXISTS idx_palco_link_criado ON palco_link_pedidos(criado_em);
