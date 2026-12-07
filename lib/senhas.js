// Guarda e confere senhas usando a Supabase.
//
// Por que não fazer isso aqui dentro: guardar senha com segurança exige
// embaralhá-la de um jeito propositalmente lento (é o que impede alguém que
// roube o banco de descobrir as senhas). Esse trabalho leva de 70 a 200 ms de
// processamento, e o plano gratuito dos Cloudflare Workers dá 10 ms por visita.
// Não cabe. Então a conta de senha vive na Supabase, que faz esse trabalho no
// servidor dela, e o site só recebe "confere" ou "não confere".
//
// A Supabase NÃO controla quem entra no acervo. Ela só responde se a senha
// está certa. A sessão, a compra e a permissão são nossas, no banco D1.

const BASE = process.env.NEXT_PUBLIC_SUPABASE_URL
const PUBLICA = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

function segredo() {
  return process.env.SUPABASE_SECRET_KEY
}

export function senhasConfiguradas() {
  return Boolean(BASE && PUBLICA && segredo())
}

async function chamar(caminho, { metodo = 'POST', corpo, chave, autorizacao } = {}) {
  const res = await fetch(BASE + caminho, {
    method: metodo,
    headers: {
      apikey: chave,
      Authorization: 'Bearer ' + (autorizacao || chave),
      'Content-Type': 'application/json',
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
  })
  let dados = null
  try {
    dados = await res.json()
  } catch {
    dados = null
  }
  return { ok: res.ok, status: res.status, dados }
}

// Cria a conta de senha. Só é chamado depois de a Stripe confirmar o pagamento,
// por isso o e-mail já entra confirmado: quem pagou provou o endereço no
// checkout, e mandar outro e-mail de confirmação só atrapalharia.
export async function criarConta({ email, senha, nome }) {
  const r = await chamar('/auth/v1/admin/users', {
    corpo: {
      email,
      password: senha,
      email_confirm: true,
      user_metadata: nome ? { nome } : undefined,
    },
    chave: segredo(),
  })
  if (r.ok && r.dados?.id) return { ok: true, id: r.dados.id }
  const msg = String(r.dados?.msg || r.dados?.message || '')
  const jaExiste = r.status === 422 || msg.toLowerCase().includes('already')
  return { ok: false, jaExiste, erro: msg || 'Falha ao criar a conta.' }
}

// Devolve { ok: true } se a senha confere. A Supabase é quem faz a conta cara.
export async function conferirSenha({ email, senha }) {
  const sessao = await autenticarSenha({ email, senha })
  return sessao ? { ok: true, id: sessao.id } : { ok: false }
}

export async function autenticarSenha({ email, senha }) {
  const r = await chamar('/auth/v1/token?grant_type=password', {
    corpo: { email, password: senha },
    chave: PUBLICA,
  })
  if (!r.ok || !r.dados?.user?.id) return null
  return { id: r.dados.user.id, token: r.dados.access_token, validade: r.dados.expires_in }
}

// Token da Supabase para quem já entrou no site (sessão nossa, sem senha):
// gera um link mágico pelo admin, sem mandar e-mail, e troca na hora pela
// sessão. Serve para pedir o ticket do Palco sem pedir a senha de novo.
export async function tokenSemSenha(email) {
  const link = await chamar('/auth/v1/admin/generate_link', {
    corpo: { type: 'magiclink', email },
    chave: segredo(),
  })
  const hash = link.dados?.hashed_token || link.dados?.properties?.hashed_token
  if (!link.ok || !hash) return null
  const r = await chamar('/auth/v1/verify', { corpo: { type: 'magiclink', token_hash: hash }, chave: PUBLICA })
  return r.ok && r.dados?.access_token ? r.dados.access_token : null
}

// Procura a conta pelo e-mail.
//
// ATENCAO, e' uma pegadinha cara: a listagem de usuarios da Supabase aceita
// SO "page" e "per_page". Nao existe filtro por e-mail. A primeira versao
// disto mandava "&email=..." e recebia de volta a primeira pagina inteira,
// ignorando o filtro -- com per_page=1 isso devolvia UM usuario qualquer e a
// recuperacao de senha falhava para todo mundo.
//
// Este caminho e' so o plano B. O certo e' guardar o id da Supabase no nosso
// banco na hora de criar a conta (clientes.supabase_id) e nao procurar nada.
export async function acharPorEmail(email) {
  const alvo = String(email || '').toLowerCase()
  for (let pagina = 1; pagina <= 10; pagina += 1) {
    const r = await chamar('/auth/v1/admin/users?page=' + pagina + '&per_page=1000', {
      metodo: 'GET',
      chave: segredo(),
    })
    const lista = r.dados?.users || []
    const achado = lista.find((u) => String(u.email || '').toLowerCase() === alvo)
    if (achado) return { id: achado.id }
    if (lista.length < 1000) return null
  }
  return null
}

export async function trocarSenha({ id, senha }) {
  const r = await chamar('/auth/v1/admin/users/' + id, {
    metodo: 'PUT',
    corpo: { password: senha },
    chave: segredo(),
  })
  return { ok: r.ok }
}

// Troca o e-mail da conta de senha (gestão → Corrigir e-mail). Já entra
// confirmado: quem corrige é o admin, não o cliente.
export async function trocarEmailConta({ id, email }) {
  const r = await chamar('/auth/v1/admin/users/' + id, {
    metodo: 'PUT',
    corpo: { email, email_confirm: true },
    chave: segredo(),
  })
  if (r.ok) return { ok: true }
  const msg = String(r.dados?.msg || r.dados?.message || '').toLowerCase()
  return { ok: false, jaExiste: r.status === 422 || msg.includes('already') }
}

// Uma consulta barata só para manter o projeto acordado. O plano gratuito da
// Supabase pausa projetos que passam 7 dias sem movimento — e projeto pausado
// significa cliente que pagou sem conseguir entrar.
export async function batidaDeVida() {
  if (!BASE || !PUBLICA) return false
  try {
    const res = await fetch(BASE + '/auth/v1/settings', { headers: { apikey: PUBLICA } })
    return res.ok
  } catch {
    return false
  }
}
