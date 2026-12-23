// O acervo de VS tem duas portas de compra: o checkout do site (tabela `compras`)
// e a Loja de VS do Palco (`compras_acervo_mp`, no D1 do Palco, ligado como
// PALCO_DB). O Palco já lia as compras do site; aqui o site lê as do Palco, só
// leitura. Sem isso, quem comprava pelo app não baixava nada no site (23/12/2026).
// Sem `@/`: o teste roda no Node puro.

const limpar = (email) => String(email || '').trim().toLowerCase()

// Compras do acervo pagas no Palco e sem estorno. Com `email`, só as da pessoa.
// Palco fora do ar devolve lista vazia: não pode derrubar o site.
export async function comprasAcervoPalco(palco, email) {
  if (!palco) return []
  try {
    const { results } = await palco
      .prepare(
        `SELECT c.pagamento_id, lower(trim(u.email)) AS email,
                COALESCE(p.valor_centavos, c.preco_centavos) AS valor_centavos,
                datetime(p.pago_em, 'unixepoch') AS criado_em
           FROM compras_acervo_mp c
           JOIN usuarios u ON u.id = c.usuario_id
           LEFT JOIN pagamentos_mp p ON p.pagamento_id = c.pagamento_id
          WHERE c.pagamento_id IS NOT NULL
            AND NOT EXISTS (SELECT 1 FROM estornos_acervo_mp e WHERE e.pagamento_id = c.pagamento_id)
            AND (?1 = '' OR lower(trim(u.email)) = ?1)
          ORDER BY p.pago_em DESC
          LIMIT 5000`
      )
      .bind(limpar(email))
      .all()
    return results.map((l) => ({ ...l }))
  } catch (err) {
    console.error('acervo do palco', err?.message)
    return []
  }
}

// Quem entra no acervo: compra paga no site, equipe liberada ou compra paga no Palco.
export async function temAcessoAcervo(db, palco, clienteId) {
  if (!db) return false
  const r = await db
    .prepare(
      `SELECT 1 AS permitido
         FROM compras
        WHERE cliente_id = ? AND status = 'pago'
        UNION ALL
       SELECT 1 AS permitido
         FROM clientes c
         JOIN equipe e ON e.email = lower(trim(c.email))
        WHERE c.id = ?
          AND c.bloqueado = 0
          AND e.ativo = 1
          AND e.libera_acervo = 1
        LIMIT 1`
    )
    .bind(clienteId, clienteId)
    .first()
  if (r) return true
  const cliente = await db.prepare('SELECT email FROM clientes WHERE id = ? AND bloqueado = 0').bind(clienteId).first()
  if (!limpar(cliente?.email)) return false
  return (await comprasAcervoPalco(palco, cliente.email)).length > 0
}
