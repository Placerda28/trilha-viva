import { createHash } from 'node:crypto'

export const LIMITE_RESPOSTA = 8000

export class FalhaPalco extends Error {
  constructor(message, status, emailEnviado = false) {
    super(message)
    this.status = status
    this.emailEnviado = emailEnviado
  }
}

export function caminhoRelato(id) {
  const valor = Number.isSafeInteger(id) ? String(id) : id
  if (typeof valor !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(valor)) {
    throw new FalhaPalco('Relato inválido.', 400)
  }
  return '/v1/admin/relatos/' + valor
}

export async function responderRelato({ id, texto, chamar, enviarEmail }) {
  const resposta = typeof texto === 'string' ? texto.trim() : ''
  if (!resposta || resposta.length > LIMITE_RESPOSTA) {
    throw new FalhaPalco('Escreva uma resposta de 1 a 8.000 caracteres.', 400)
  }

  const caminho = caminhoRelato(id)
  const relato = await chamar(caminho)
  if (relato.status !== 'novo') throw new FalhaPalco('Este relato já foi respondido.', 409)
  if (!relato.email?.trim()) throw new FalhaPalco('Este relato não tem e-mail para resposta.', 422)

  const chave = createHash('sha256').update(caminho).digest('hex')
  const enviado = await enviarEmail({ para: relato.email, resumo: relato.resumo, resposta, chave })
  if (!enviado) throw new FalhaPalco('Não consegui confirmar o envio do e-mail. Tente de novo com o mesmo texto.', 502)

  try {
    return await chamar(caminho + '/resposta', { resposta })
  } catch {
    throw new FalhaPalco('O e-mail foi enviado, mas o Palco não confirmou o registro. Confira o relato e tente novamente com o mesmo texto.', 502, true)
  }
}
