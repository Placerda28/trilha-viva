'use client'

import { useState } from 'react'
import styles from './compra.module.css'

const campo = 'w-full border border-[#c9c9c7] bg-white px-3 py-2.5 text-base outline-none focus:border-ink'

// Conta para assinar pelo site: entra com a conta (a mesma do programa) ou
// pede o link de criar senha. Quando entra, devolve o ticket do checkout.
export default function ContaAssinatura({ onTicket, expirou = false }) {
  const [modo, setModo] = useState('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const [enviado, setEnviado] = useState('')

  async function enviar(evento) {
    evento.preventDefault()
    if (enviando) return
    setErro('')
    setEnviando(true)
    try {
      const rota = modo === 'entrar' ? '/api/palco/entrar' : '/api/palco/cadastro'
      const resposta = await fetch(rota, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(modo === 'entrar' ? { email, senha } : { email }),
      })
      const dados = await resposta.json().catch(() => ({}))
      if (!resposta.ok || !dados.ok) throw new Error(dados.erro || 'Não consegui concluir agora. Tente de novo.')
      if (modo === 'entrar') onTicket(dados.ticket, dados.email)
      else setEnviado(dados.mensagem)
    } catch (e) {
      setErro(e.message || 'Falha de conexão. Confira sua internet e tente de novo.')
    } finally {
      setEnviando(false)
    }
  }

  const trocar = (novo) => () => { setModo(novo); setErro(''); setEnviado('') }

  return (
    <section className="grid gap-3 border-t border-[#e3e3e1] pt-5" aria-labelledby="conta-assinatura">
      <h2 id="conta-assinatura" className="text-[17px] font-semibold">Sua conta</h2>
      {expirou && <p role="alert" className={styles.erro}>Este link expirou ou já foi usado. Entre de novo.</p>}
      <div className="grid grid-cols-2 gap-2" role="tablist">
        {[['entrar', 'Já tenho conta'], ['criar', 'Criar conta']].map(([id, rotulo]) => (
          <button key={id} type="button" role="tab" aria-selected={modo === id} onClick={trocar(id)}
            className={`min-h-11 border px-3 text-sm font-semibold ${modo === id ? 'border-ink bg-[#f4f4f3]' : 'border-[#c9c9c7] text-[#4d4d4d]'}`}>
            {rotulo}
          </button>
        ))}
      </div>
      {enviado ? (
        <p role="status" className={styles.aviso}>{enviado}</p>
      ) : (
        <form onSubmit={enviar} className="grid gap-3">
          <label className="grid gap-1 text-sm font-medium">
            E-mail
            <input type="email" required autoComplete="email" value={email}
              onChange={(e) => setEmail(e.target.value)} className={campo} />
          </label>
          {modo === 'entrar' && (
            <label className="grid gap-1 text-sm font-medium">
              Senha
              <input type="password" required autoComplete="current-password" value={senha}
                onChange={(e) => setSenha(e.target.value)} className={campo} />
            </label>
          )}
          <button type="submit" disabled={enviando} aria-busy={enviando}
            className="min-h-11 border border-ink bg-ink px-4 font-semibold text-white disabled:opacity-60">
            {enviando ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : 'Enviar link para criar a senha'}
          </button>
          {modo === 'entrar'
            ? <a href="/recuperar" className="text-sm text-[#4d4d4d] underline">Esqueci a senha</a>
            : <p className="text-sm text-[#4d4d4d]">É a mesma conta que você usa para entrar no Palco.</p>}
          {erro && <p role="alert" className={styles.erro}>{erro}</p>}
        </form>
      )}
    </section>
  )
}
