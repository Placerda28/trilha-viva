// Liberação gratuita do Palco e cupons do Palco (gestão → Palco). Quem grava é o
// Worker do Palco (/api/admin/liberar, /api/admin/revogar, /v1/admin/cupons);
// aqui ficam a validação de entrada e as leituras do D1 do Palco e do site.

const EMAIL_RE = /^[^@\s]{1,64}@[^@\s]{1,255}$/
const DATA_RE = /^\d{4}-\d{2}-\d{2}$/

export const normalizarEmail = (v) => String(v || '').trim().toLowerCase()

export function validarLiberacao(corpo) {
  const email = normalizarEmail(corpo?.email)
  if (!EMAIL_RE.test(email)) return { ok: false, campo: 'email', erro: 'Informe o e-mail do cliente.' }
  const plano = corpo?.plano === 'acervo' || corpo?.plano === 'proprias' ? corpo.plano : null
  if (!plano) return { ok: false, campo: 'plano', erro: 'Escolha o tipo de acesso.' }
  const vazio = corpo?.dias === '' || corpo?.dias === null || corpo?.dias === undefined
  const dias = vazio ? null : Number(corpo.dias)
  if (!vazio && (!Number.isSafeInteger(dias) || dias < 1 || dias > 3650)) {
    return { ok: false, campo: 'dias', erro: 'Dias: de 1 a 3.650, ou vazio para acesso sem fim.' }
  }
  return { ok: true, dados: { email, plano, dias } }
}

// O Worker do Palco valida de novo; aqui só barra o óbvio e converte R$ em centavos.
export function montarCupom(corpo) {
  const tipo = corpo?.tipo === 'valor' ? 'valor' : 'percentual'
  const bruto = String(corpo?.valor ?? '').replace(',', '.')
  const valor = tipo === 'valor' ? Math.round(Number(bruto) * 100) : Number(bruto)
  const cobrancas = corpo?.cobrancas === '' || corpo?.cobrancas == null ? null : Number(corpo.cobrancas)
  if (!DATA_RE.test(String(corpo?.valido_ate || ''))) return { ok: false, campo: 'valido_ate', erro: 'Escolha a data de validade.' }
  return {
    ok: true,
    dados: {
      codigo: String(corpo?.codigo || '').trim().toUpperCase(),
      tipo,
      valor: Number.isFinite(valor) ? valor : 0,
      planos: Array.isArray(corpo?.planos) ? corpo.planos.filter((p) => p === 'mensal' || p === 'anual') : [],
      cobrancas,
      valido_ate: corpo.valido_ate,
      limite_usos: Number(corpo?.limite_usos),
    },
  }
}

// "Cliente cadastrado": tem conta no Palco ou no site.
export async function emailCadastrado(palcoDb, siteDb, email) {
  const [palco, site] = await Promise.all([
    palcoDb.prepare("SELECT 1 FROM usuarios WHERE email = ? AND supabase_id NOT LIKE 'pendente:%' LIMIT 1").bind(email).first(),
    siteDb.prepare('SELECT 1 FROM clientes WHERE lower(email) = ? LIMIT 1').bind(email).first(),
  ])
  return Boolean(palco || site)
}

// Sugestões enquanto digita: até 8 e-mails dos dois bancos que contêm o termo.
export async function buscarEmails(palcoDb, siteDb, termo) {
  const t = normalizarEmail(termo).slice(0, 80)
  if (t.length < 3) return []
  const padrao = '%' + t.replace(/[\\%_]/g, (c) => '\\' + c) + '%'
  const [palco, site] = await Promise.all([
    palcoDb.prepare("SELECT email FROM usuarios WHERE email LIKE ? ESCAPE '\\' AND supabase_id NOT LIKE 'pendente:%' LIMIT 8").bind(padrao).all(),
    siteDb.prepare("SELECT lower(email) AS email FROM clientes WHERE lower(email) LIKE ? ESCAPE '\\' LIMIT 8").bind(padrao).all(),
  ])
  return [...new Set([...(palco.results || []), ...(site.results || [])].map((l) => l.email))].slice(0, 8)
}

export async function listarLiberacoes(palcoDb, agora = Math.floor(Date.now() / 1000)) {
  const { results } = await palcoDb.prepare(`
    SELECT u.email, a.plano, a.valido_ate, a.criado_em,
           CASE WHEN a.valido_ate IS NULL OR a.valido_ate > ?1 THEN 1 ELSE 0 END AS ativa,
           CASE WHEN u.supabase_id LIKE 'pendente:%' THEN 1 ELSE 0 END AS sem_login
      FROM acessos a JOIN usuarios u ON u.id = a.usuario_id
     WHERE a.origem = 'lista'
     ORDER BY ativa DESC, a.criado_em DESC
     LIMIT 200`).bind(agora).all()
  return results || []
}
