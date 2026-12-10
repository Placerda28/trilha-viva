// Situação do Palco de quem está na área do cliente, lida do D1 do Palco
// (binding PALCO_DB, só leitura, o mesmo que a gestão usa). O site não guarda
// isso: o Palco tem as próprias contas, ligadas pelo e-mail.
// "Ativo" = teste em andamento, assinatura ainda válida, ou conta da equipe.
export async function palcoAtivo(db, email, agora = Math.floor(Date.now() / 1000)) {
  if (!db || !email) return null
  const linha = await db
    .prepare(
      `SELECT EXISTS (
         SELECT 1 FROM usuarios u
          WHERE lower(u.email) = lower(?1)
            AND (u.papel IN ('admin', 'testador')
              OR EXISTS (SELECT 1 FROM testes t WHERE t.usuario_id = u.id AND t.fim > ?2)
              OR EXISTS (SELECT 1 FROM assinaturas_mp a WHERE a.usuario_id = u.id
                           AND a.estado <> 'pendente' AND a.valido_ate > ?2))
       ) AS ativo`
    )
    .bind(email, agora)
    .first()
  return Boolean(linha?.ativo)
}
