const API_PALCO = (process.env.PALCO_API || process.env.NEXT_PUBLIC_PALCO_API || 'https://palco.trilha-viva.workers.dev').replace(/\/+$/, '')

// Liga o código da visita (parâmetro v do instalador) aos dados da Meta no
// Worker do Palco, para o StartTrial (docs/proposta-visita-palco.md).
// Sem o segredo PALCO_VISITA_TOKEN não envia. Falha nunca chega ao visitante.
export async function encaminharVisitaPalco({ visita, fbp, fbc, ip, ua, origem }, fetchImpl = fetch) {
  const token = process.env.PALCO_VISITA_TOKEN
  if (!token || !/^[0-9a-f]{24}$/.test(visita ?? '')) return false
  const o = origem || {}
  try {
    const r = await fetchImpl(API_PALCO + '/api/visita', {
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
    })
    return r.ok
  } catch {
    return false
  }
}
