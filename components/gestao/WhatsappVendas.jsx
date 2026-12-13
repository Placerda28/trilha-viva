'use client'

import { useEffect, useState } from 'react'
import { CabecalhoPagina } from './Casca'
import { Aviso, Esqueleto, Vazio } from './Estados'
import { useGestao } from './useGestao'
import Conversas from './WhatsappConversasPainel'
import { numero } from './formato'

const API = '/api/gestao/whatsapp-vendas'

export default function WhatsappVendas() {
  const [tentativa, setTentativa] = useState(0)
  const { dados, erro } = useGestao(API, tentativa)
  const recarregar = () => setTentativa((n) => n + 1)

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') recarregar()
    }, 30000)
    return () => clearInterval(id)
  }, [])

  async function marcarLida(telefone) {
    const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ telefone, acao: 'marcar_lida' }) }).catch(() => null)
    if (res?.ok) recarregar()
  }

  const estado = dados?.estado
  return (
    <section>
      <CabecalhoPagina titulo="WhatsApp Vendas" texto="Conversas do número do funil de vendas (W-API)." />
      {erro && !dados ? <Aviso erro={erro} onTentar={recarregar} /> : !dados ? <Esqueleto /> : (
        <>
          {erro && <Aviso erro={erro} onTentar={recarregar} />}
          <p className="mt-5 text-[13px] text-ink-muted" role="status">
            {!estado.pronto ? 'WhatsApp de vendas desligado ou sem configuração.' : estado.conexao?.conectado
              ? 'Conectado' + (estado.conexao.telefone ? ' · ' + estado.conexao.telefone : '')
              : 'Ligado, mas o celular não está conectado na W-API.'}
          </p>
          <p className="figs mt-3 text-[13px] text-ink-muted">
            {numero(dados.totais.conversas)} conversas · {numero(dados.totais.nao_lidas)} mensagens não lidas · {numero(dados.totais.enviadas)} enviadas
          </p>
          {dados.conversas.length ? <Conversas conversas={dados.conversas} configurado={estado.pronto}
            fonte="vendas" onEnviado={recarregar} onAbrir={marcarLida} />
            : <Vazio titulo="Nenhuma conversa ainda" />}
        </>
      )}
    </section>
  )
}
