import { getEnv } from './d1.js'

// Liga o código da visita (parâmetro v do instalador) aos dados da Meta no
// Worker do Palco, para o StartTrial (docs/proposta-visita-palco.md).
// Sem o segredo PALCO_VISITA_TOKEN não envia. Falha nunca chega ao visitante.
export async function encaminharVisitaPalco({ visita, fbp, fbc, ip, ua, origem }, fetchImpl = fetch) {
  if (!/^[0-9a-f]{24}$/.test(visita ?? '')) return false
  // Como a gestão (lib/gestao/palco-rota.js): o segredo vem do env do Worker; process.env nem sempre o traz.
  const env = getEnv()
  const token = (env.PALCO_VISITA_TOKEN || process.env.PALCO_VISITA_TOKEN || '').trim()
  if (!token) {
    console.error('visita do Palco: PALCO_VISITA_TOKEN ausente')
    return false
  }
  const api = (env.PALCO_API || process.env.PALCO_API || env.NEXT_PUBLIC_PALCO_API || process.env.NEXT_PUBLIC_PALCO_API ||
    'https://palco.trilha-viva.workers.dev').replace(/\/+$/, '')
  const o = origem || {}
  try {
    const r = await fetchImpl(api + '/api/visita', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: visita,
        fbp: fbp || null,
        fbc: fbc || null,
        ip: ip || null,
        ua: ua ? String(ua).slice(0, 512) : null,
        utm_source: o.source || null,
        utm_medium: o.medium || null,
        utm_campaign: o.campaign || null,
        utm_content: o.content || null,
      }),
      redirect: 'manual', // no Workers, 'error' dá TypeError (07/12/2026)
    })
    if (!r.ok) console.error('visita do Palco: Worker respondeu ' + r.status)
    return r.ok
  } catch (e) {
    console.error('visita do Palco: falha de rede ' + (e?.name || 'erro'))
    return false
  }
}
