export const URL_INSTALADOR = 'https://palco.trilha-viva.workers.dev/baixar/windows?o=site'

export function linkInstaladorPalco(visita) {
  return /^[0-9a-f]{24}$/.test(visita ?? '') ? `${URL_INSTALADOR}&v=${visita}` : URL_INSTALADOR
}

export function eventoMetaPalco(acao, caminho) {
  if (caminho !== '/palco' && caminho !== '/palco/baixar') return null
  if (acao === 'visita' && caminho === '/palco') {
    return { nome: 'ViewContent', dados: { content_name: 'Palco', content_category: 'palco' } }
  }
  if (acao === 'download') {
    return { nome: 'Lead', dados: { content_name: 'Palco - download' } }
  }
  return null
}

