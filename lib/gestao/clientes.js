import { fonteCompras, fonteCarrinhos } from './testes.js'

const POR_PAGINA = 25

function resultadoLinhas(resultado) {
  return Array.isArray(resultado?.results) ? resultado.results : []
}

export function paginaValida(valor) {
  const pagina = Number(valor)
  return Number.isSafeInteger(pagina) && pagina >= 1 && pagina <= 10000 ? pagina : 1
}

const FILTROS_CLIENTES = new Set(['todos', 'sem_senha', 'bloqueados'])

export function filtroClientesValido(valor) {
  const filtro = String(valor || 'todos')
  return FILTROS_CLIENTES.has(filtro) ? filtro : 'todos'
}

// tem_senha vem de supabase_id; a coluna senha_hash não é usada (a senha mora na Supabase).
function filtroSituacao(filtro) {
  if (filtro === 'sem_senha') return ' AND c.supabase_id IS NULL'
  if (filtro === 'bloqueados') return ' AND c.bloqueado = 1'
  return ''
}

export function buscaValida(valor) {
  return String(valor || '').slice(0, 80)
}

export function escaparLike(valor) {
  return valor.split('\\').join('\\\\').split('%').join('\\%').split('_').join('\\_')
}

function filtroBusca(q) {
  if (!q) return { sql: '', valores: [] }
  const valor = `%${escaparLike(q.toLowerCase())}%`
  return {
    sql: ` AND (
      LOWER(COALESCE(c.nome, '')) LIKE ? ESCAPE '\\'
      OR LOWER(c.email) LIKE ? ESCAPE '\\'
    )`,
    valores: [valor, valor],
  }
}

// ultimo_acesso só passou a ser gravado em 08/11/2026 (criarSessao); antes disso
// vale a sessão mais recente que ainda estiver na tabela.
export const ULTIMO_ACESSO_SQL = `COALESCE(c.ultimo_acesso,
    (SELECT MAX(s.criado_em) FROM sessoes s WHERE s.cliente_id = c.id)) AS ultimo_acesso`

// Acervo comprado na Loja de VS do Palco entra na lista junto com as compras do
// site. Fica fora dos números de Vendas: a Visão geral já soma esse dinheiro.
export const ORIGEM_PALCO = 'Palco'
const COLUNAS_COMPRA =
  'id, cliente_id, stripe_session_id, criado_em, valor_centavos, forma_pagamento, cupom, status, utm_source, utm_campaign, teste'

// doPalco: lista de lib/acervo-palco.js. O id negativo nunca bate com uma linha de `compras`.
function fonteComPalco(mostrarTestes, doPalco) {
  const base = fonteCompras(mostrarTestes)
  if (!doPalco?.length) return { cte: '', tabela: base, soma: '', valores: [] }
  return {
    cte: `WITH do_palco AS (
      SELECT -CAST(j.value ->> 'pagamento_id' AS INTEGER) AS id, c.id AS cliente_id,
             'mp_' || (j.value ->> 'pagamento_id') AS stripe_session_id, j.value ->> 'criado_em' AS criado_em,
             j.value ->> 'valor_centavos' AS valor_centavos, NULL AS forma_pagamento, NULL AS cupom,
             'pago' AS status, '${ORIGEM_PALCO}' AS utm_source, NULL AS utm_campaign, 0 AS teste
        FROM json_each(?) j
        JOIN clientes c ON LOWER(TRIM(c.email)) = j.value ->> 'email'
       WHERE NOT EXISTS (SELECT 1 FROM ${base} x WHERE x.stripe_session_id = 'mp_' || (j.value ->> 'pagamento_id'))
    ), todas_compras AS (
      SELECT ${COLUNAS_COMPRA} FROM ${base} UNION ALL SELECT ${COLUNAS_COMPRA} FROM do_palco
    )`,
    tabela: 'todas_compras',
    soma: ' + (SELECT COUNT(*) FROM do_palco dp WHERE dp.cliente_id = c.id)',
    valores: [JSON.stringify(doPalco)],
  }
}

const camposCliente = (mostrarTestes, fonte) => `
  c.id,
  c.nome,
  c.email,
  c.criado_em,
  c.bloqueado,
  c.supabase_id,
  ${ULTIMO_ACESSO_SQL},
  (SELECT MAX(d.criado_em) FROM downloads d WHERE d.cliente_id = c.id) AS ultimo_download,
  (SELECT COUNT(*) FROM compras_reais reais WHERE reais.cliente_id = c.id LIMIT 1)${fonte.soma} AS compras,
  (SELECT COUNT(*) FROM downloads d WHERE d.cliente_id = c.id LIMIT 1) AS downloads,
  escolhida.teste AS teste,
  escolhida.id AS compra_id,
  escolhida.stripe_session_id AS compra_origem,
  escolhida.criado_em AS compra_em,
  escolhida.valor_centavos AS compra_valor_centavos,
  escolhida.forma_pagamento AS compra_forma,
  escolhida.cupom AS compra_cupom,
  escolhida.status AS compra_status,
  escolhida.utm_source AS compra_utm_source,
  escolhida.utm_campaign AS compra_utm_campaign,
  (
    SELECT k.telefone
      FROM ${fonteCarrinhos(mostrarTestes)} k
     WHERE k.email = LOWER(TRIM(c.email))
       AND COALESCE(k.telefone, '') <> ''
     ORDER BY k.status = 'pago' DESC, k.criado_em DESC
     LIMIT 1
  ) AS telefone`

function juncaoCompraEscolhida(fonte) {
  return `
    JOIN ${fonte.tabela} p ON p.cliente_id = c.id
    LEFT JOIN ${fonte.tabela} escolhida ON escolhida.id = COALESCE(
      (
        SELECT paga.id
          FROM ${fonte.tabela} paga
         WHERE paga.cliente_id = c.id AND paga.status = 'pago'
         ORDER BY paga.criado_em DESC, paga.id DESC
         LIMIT 1
      ),
      (
        SELECT qualquer.id
          FROM ${fonte.tabela} qualquer
         WHERE qualquer.cliente_id = c.id
         ORDER BY qualquer.criado_em DESC, qualquer.id DESC
         LIMIT 1
      )
    )`
}

function sqlPaginaClientes(filtro, mostrarTestes, fonte) {
  return `${fonte.cte}
    SELECT ${camposCliente(mostrarTestes, fonte)}
      FROM clientes c
      ${juncaoCompraEscolhida(fonte)}
     WHERE 1 = 1 ${filtro}
     GROUP BY c.id
     ORDER BY MAX(p.criado_em) DESC, c.id DESC
     LIMIT ? OFFSET ?`
}

function sqlTotalClientes(filtro, fonte) {
  return `${fonte.cte}
    SELECT COUNT(*) AS total
      FROM clientes c
     WHERE EXISTS (
       SELECT 1 FROM ${fonte.tabela} existente WHERE existente.cliente_id = c.id LIMIT 1
     ) ${filtro}
     LIMIT 1`
}

export async function consultarClientes(db, { q, pagina, filtro: situacao, mostrarTestes = false, doPalco = [] }) {
  const fonte = fonteComPalco(mostrarTestes, doPalco)
  const busca = buscaValida(q)
  const numeroPagina = paginaValida(pagina)
  const filtro = filtroBusca(busca)
  filtro.sql += filtroSituacao(filtroClientesValido(situacao))
  const deslocamento = (numeroPagina - 1) * POR_PAGINA

  // São exatamente duas consultas ao D1: uma para a página e uma para o total.
  const [paginaResultado, totalResultado] = await Promise.all([
    db.prepare(sqlPaginaClientes(filtro.sql, mostrarTestes, fonte))
      .bind(...fonte.valores, ...filtro.valores, POR_PAGINA, deslocamento)
      .all(),
    db.prepare(sqlTotalClientes(filtro.sql, fonte)).bind(...fonte.valores, ...filtro.valores).first(),
  ])

  return {
    pagina: numeroPagina,
    por_pagina: POR_PAGINA,
    total: Number(totalResultado?.total || 0),
    linhas: resultadoLinhas(paginaResultado),
  }
}

export async function consultarClientesCsv(db, q, doPalco = []) {
  const fonte = fonteComPalco(false, doPalco)
  const filtro = filtroBusca(buscaValida(q))
  const resultado = await db
    .prepare(`${fonte.cte}
      SELECT ${camposCliente(false, fonte).replace(
        'escolhida.forma_pagamento AS compra_forma',
        `COALESCE(
          escolhida.forma_pagamento,
          CASE
            WHEN escolhida.stripe_session_id LIKE 'cs_live_%'
              OR escolhida.stripe_session_id LIKE 'cs_test_%'
            THEN 'cartao'
          END
        ) AS compra_forma`
      )}
        FROM clientes c
        ${juncaoCompraEscolhida(fonte)}
       WHERE 1 = 1 ${filtro.sql}
       GROUP BY c.id
       ORDER BY MAX(p.criado_em) DESC, c.id DESC
       LIMIT 5001`)
    .bind(...fonte.valores, ...filtro.valores)
    .all()
  return resultadoLinhas(resultado)
}

export function isoUtc(valor) {
  if (!valor) return null
  const achado = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/.exec(String(valor))
  return achado ? `${achado[1]}T${achado[2]}Z` : null
}

export function clienteDaLinha(linha) {
  return {
    teste: Boolean(Number(linha.teste)),
    id: Number(linha.id),
    nome: linha.nome || null,
    email: linha.email,
    telefone: linha.telefone || null,
    criado_em: isoUtc(linha.criado_em),
    ultimo_acesso: isoUtc(linha.ultimo_acesso),
    ultimo_download: isoUtc(linha.ultimo_download),
    bloqueado: Boolean(Number(linha.bloqueado)),
    tem_senha: Boolean(linha.supabase_id),
    downloads: Number(linha.downloads || 0),
    compras: Number(linha.compras || 0),
    compra: linha.compra_id
      ? {
          id: Number(linha.compra_id),
          em: isoUtc(linha.compra_em),
          valor_centavos: Number(linha.compra_valor_centavos || 0),
          forma: linha.compra_forma || null,
          cupom: linha.compra_cupom || null,
          status: linha.compra_status,
          // Só a aba Período lê estas colunas; nas outras ficam null.
          utm_source: linha.compra_utm_source || null,
          utm_campaign: linha.compra_utm_campaign || null,
          utm_content: linha.compra_utm_content || null,
          meta: linha.compra_meta_status || null,
        }
      : null,
  }
}
