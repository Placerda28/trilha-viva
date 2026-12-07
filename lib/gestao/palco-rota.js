import { NextResponse } from 'next/server'
import { getEnv } from '@/lib/d1'
import { cabecalhosPrivados, soAdmin } from '@/lib/gestao/permissao'
import { mesmaOrigem } from '@/lib/origem'
import { FalhaPalco } from './palco'

export function jsonPalco(dados, status = 200) {
  return NextResponse.json(dados, { status, headers: cabecalhosPrivados })
}

export function rotaPalco(handler) {
  return soAdmin(async (req, admin) => {
    if (req.method === 'POST' && !mesmaOrigem(req)) {
      return jsonPalco({ ok: false, erro: 'Pedido recusado.' }, 403)
    }
    try {
      return await handler(req, admin)
    } catch (erro) {
      if (erro instanceof FalhaPalco) {
        return jsonPalco({ ok: false, erro: erro.message, campo: erro.campo, emailEnviado: erro.emailEnviado }, erro.status)
      }
      return jsonPalco({ ok: false, erro: 'Não consegui acessar o Palco agora. Tente de novo.' }, 502)
    }
  })
}

// O D1 do Palco (`palco-app`), ligado ao Worker do site como PALCO_DB. Só leitura (lib/gestao/palco-dados.js).
export function palcoDB() {
  const db = getEnv().PALCO_DB
  if (!db) throw new FalhaPalco('O banco do Palco está indisponível agora.', 503)
  return db
}

// Ações no Worker do Palco (relatos) pela chave de serviço GESTAO_PALCO_CHAVE, a mesma nos dois Workers.
// Quem já passou pela gestão não confirma senha de novo (decisão de 07/12/2026).
export function apiPalco() {
  const env = getEnv()
  const chave = env.GESTAO_PALCO_CHAVE || process.env.GESTAO_PALCO_CHAVE
  if (!chave) throw new FalhaPalco('A ligação da gestão com o Palco não está configurada.', 503)
  const base = new URL(env.PALCO_API || process.env.PALCO_API ||
    env.NEXT_PUBLIC_PALCO_API || process.env.NEXT_PUBLIC_PALCO_API || 'https://palco.trilha-viva.workers.dev')
  if (base.protocol !== 'https:') throw new FalhaPalco('O endereço do Palco precisa usar HTTPS.', 503)

  return async (caminho, corpo) => {
    const res = await fetch(new URL(caminho, base), {
      method: corpo ? 'POST' : 'GET',
      headers: { Authorization: 'Gestao ' + chave, 'Content-Type': 'application/json' },
      body: corpo ? JSON.stringify(corpo) : undefined,
      cache: 'no-store',
      redirect: 'manual', // no Workers, 'error' dá TypeError (07/12/2026)
    })
    if (res.status === 401 || res.status === 403) throw new FalhaPalco('O Palco recusou a chave da gestão.', 503)
    if (res.status === 404) throw new FalhaPalco('Relato não encontrado no Palco.', 410)
    if (res.status === 400 || res.status === 409) {
      // Validação do Palco (cupom, liberação): a mensagem dele já é para a pessoa ler.
      const d = await res.json().catch(() => null)
      const falha = new FalhaPalco(d?.mensagem || 'O Palco recusou o pedido.', res.status)
      if (String(d?.codigo || '').startsWith('campo_')) falha.campo = d.codigo.slice(6)
      throw falha
    }
    if (!res.ok) throw new FalhaPalco('O Palco não conseguiu atender ao pedido agora.', 502)
    return res.json()
  }
}
