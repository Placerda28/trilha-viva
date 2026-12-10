export const URL_INSTALADOR = 'https://palco.trilha-viva.workers.dev/baixar/windows?o=site'

export function linkInstaladorPalco(visita) {
  return /^[0-9a-f]{24}$/.test(visita ?? '') ? `${URL_INSTALADOR}&v=${visita}` : URL_INSTALADOR
}

// Lead do "Me mande o link" (navegador e CAPI, mesma event_id).
export const EVENTO_LEAD_LINK = { content_name: 'palco_link_pc', content_category: 'palco' }

// O Palco só instala no Windows de computador. `dadosUa` é o
// navigator.userAgentData (Chrome/Edge); sem ele, vale o userAgent. iPad com
// iPadOS se diz "Macintosh", e Mac não instala, então cai certo no formulário.
export function podeInstalarPalco(userAgent = '', dadosUa = null) {
  if (dadosUa && typeof dadosUa.platform === 'string' && dadosUa.platform) {
    return dadosUa.platform === 'Windows' && !dadosUa.mobile
  }
  return /Windows NT/i.test(userAgent) && !/Mobile|Phone|Android/i.test(userAgent)
}

// 'windows' (baixa), 'celular' (celular ou tablet) ou 'outro' (Mac, Linux).
// toques = navigator.maxTouchPoints: o iPad se diz Macintosh, mas tem toque.
export function aparelhoPalco(userAgent = '', dadosUa = null, toques = 0) {
  if (podeInstalarPalco(userAgent, dadosUa)) return 'windows'
  if (dadosUa?.mobile || /Mobi|Android|iPhone|iPad|iPod/i.test(userAgent)) return 'celular'
  if (/Macintosh/i.test(userAgent) && toques > 1) return 'celular'
  return 'outro'
}

export function eventoMetaPalco(acao, caminho) {
  if (caminho !== '/palco' && caminho !== '/palco/baixar') return null
  if (acao === 'visita' && caminho === '/palco') {
    return { nome: 'ViewContent', dados: { content_name: 'Palco', content_category: 'palco' } }
  }
  // DownloadPalco é evento personalizado (fbq trackCustom); o Lead fica só para o "Me mande o link".
  if (acao === 'download') {
    const origem = caminho === '/palco' ? 'palco_pagina' : 'palco_instalador'
    return { nome: 'DownloadPalco', personalizado: true, dados: { content_name: origem, content_category: 'palco' } }
  }
  if (acao === 'link' && caminho === '/palco/baixar') {
    return { nome: 'DownloadPalco', personalizado: true, dados: { content_name: 'palco_link_email', content_category: 'palco' } }
  }
  return null
}

