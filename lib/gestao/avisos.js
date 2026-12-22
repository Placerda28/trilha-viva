import { isoUtc } from './clientes.js'
import { prepararContagemEsperando } from './instagram.js'
import { contarNaoLidasVendas } from './whatsapp-vendas.js'
import { contagemDeAlertas, prepararContagemAlertas } from '../afiliados/gestao-alertas.js'

function linhas(resultado) {
  return Array.isArray(resultado?.results) ? resultado.results : []
}

function contagem(resultado) {
  return Number(linhas(resultado)[0]?.n || 0)
}

// "Precisa de você": só COUNTs e listas curtas, num único db.batch().
// `master` liga a contagem de membros que ainda não trocaram a senha; para
// membro da equipe ela volta null.
export async function consultarAvisos(db, { master = false, agora = new Date() } = {}) {
  const comandos = [
    // Conversas não lidas cuja última mensagem é do cliente e a janela de 24 h da Meta ainda está aberta,
    // mais as marcadas como não lidas na gestão (lida_em vazio).
    db.prepare(`
      SELECT COUNT(DISTINCT m.telefone) AS n
        FROM whatsapp_mensagens m
       WHERE m.direcao = 'entrada' AND (m.lida_em = '' OR m.lida_em IS NULL
         AND m.criado_em > datetime('now', '-24 hours')
         AND NOT EXISTS (
           SELECT 1 FROM whatsapp_mensagens s
            WHERE s.telefone = m.telefone AND s.direcao = 'saida'
              AND (s.criado_em > m.criado_em OR (s.criado_em = m.criado_em AND s.id > m.id))
            LIMIT 1
         ))`),
    db.prepare('SELECT estado, modelo_status FROM whatsapp_estado WHERE id = 1 LIMIT 1'),
    // tem_senha vem de supabase_id (a senha mora na Supabase).
    db.prepare(`
      SELECT COUNT(DISTINCT c.id) AS n
        FROM compras_reais p
        JOIN clientes c ON c.id = p.cliente_id
       WHERE p.status = 'pago' AND c.supabase_id IS NULL
         AND p.criado_em < datetime('now', '-48 hours')`),
    db.prepare(`
      SELECT COUNT(DISTINCT p.cliente_id) AS n
        FROM compras_reais p
       WHERE p.status = 'pago'
         AND p.criado_em >= ? AND p.criado_em < ?
         AND NOT EXISTS (
           SELECT 1 FROM downloads d WHERE d.cliente_id = p.cliente_id LIMIT 1
         )`)
      .bind(new Date(agora.getTime() - 30 * 86400000).toISOString().slice(0, 19).replace('T', ' '),
        new Date(agora.getTime() - 48 * 3600000).toISOString().slice(0, 19).replace('T', ' ')),
    db.prepare(`
      SELECT COUNT(*) AS n
        FROM compras_reais
       WHERE status = 'pago' AND criado_em >= datetime('now', '-30 days')
         AND meta_status IS NOT NULL AND meta_status NOT IN ('ok', 'teste')`),
    db.prepare(`
      SELECT codigo, valido_ate
        FROM cupons
       WHERE ativo = 1 AND valido_ate >= datetime('now') AND valido_ate <= datetime('now', '+7 days')
       ORDER BY valido_ate
       LIMIT 10`),
    // Mesma ocupação que o checkout usa (compras + reservas ativas): é ela que bloqueia a venda.
    db.prepare(`
      SELECT codigo, limite, usos FROM (
        SELECT c.codigo, c.limite_usos AS limite,
               (SELECT COUNT(*) FROM compras p WHERE p.cupom = c.codigo LIMIT 1) +
               (SELECT COUNT(*) FROM cupom_reservas r
                 WHERE r.cupom_id = c.id AND r.expira_em > datetime('now') LIMIT 1) AS usos
          FROM cupons c
         WHERE c.ativo = 1 AND c.valido_ate >= datetime('now')
      )
       WHERE usos * 5 >= limite * 4
       ORDER BY codigo
       LIMIT 10`),
  ]
  if (master) {
    comandos.push(db.prepare(
      'SELECT COUNT(*) AS n FROM equipe WHERE ativo = 1 AND precisa_trocar_senha = 1'
    ))
  }

  const [esperando, estado, semSenha, semDownload, meta, vencendo, esgotando, membros] = await db.batch(comandos)
  // Afiliados em lote próprio: se a 0018/0021 não estiver aplicada, só estes contadores viram 0 e o resto do menu segue.
  let afiliados = [null, null]
  try {
    afiliados = await db.batch([
      db.prepare("SELECT COUNT(*) AS n FROM afiliados_saques WHERE status = 'solicitado'"),
      prepararContagemAlertas(db, agora), // só os 3 alertas mais baratos, numa consulta
    ])
  } catch (erro) {
    console.error('avisos de afiliados indisponíveis', erro?.message)
  }
  const [saques, alertas] = afiliados
  // Rodadas do robô que adiaram trabalho por falta de consultas do plano grátis do D1 (registro 'robo_limite'). 1 consulta.
  let limites = null
  try {
    limites = await db.batch([db.prepare(`
      SELECT COUNT(*) AS n, COUNT(DISTINCT date(criado_em)) AS dias, MAX(criado_em) AS ultima
        FROM registro WHERE acao = 'robo_limite' AND criado_em >= datetime('now', '-7 days')`)])
  } catch (erro) {
    console.error('aviso do limite do robô indisponível', erro?.message)
  }
  // Instagram em consulta própria: sem a tabela da 0027 só este contador vira 0.
  let instagram = null
  try {
    instagram = await prepararContagemEsperando(db).first()
  } catch (erro) {
    console.error('contador do Instagram indisponível', erro?.message)
  }
  // WhatsApp de vendas (W-API) em consulta própria: sem a tabela da 0030 só este contador vira 0.
  let vendas = 0
  try {
    vendas = await contarNaoLidasVendas(db)
  } catch (erro) {
    console.error('contador do WhatsApp de vendas indisponível', erro?.message)
  }
  const lim = linhas(limites?.[0])[0]
  const robo = linhas(estado)[0]
  return {
    whatsapp_esperando: contagem(esperando),
    instagram_esperando: Number(instagram?.n || 0),
    whatsapp_vendas_esperando: vendas,
    robo: {
      estado: robo?.estado || 'aguardando_modelo',
      modelo_status: robo?.modelo_status || null,
    },
    sem_senha_48h: contagem(semSenha),
    sem_download: contagem(semDownload),
    meta_falhou_30d: contagem(meta),
    cupons_vencendo: linhas(vencendo).map((c) => ({ codigo: c.codigo, valido_ate: isoUtc(c.valido_ate) })),
    cupons_esgotando: linhas(esgotando).map((c) => ({
      codigo: c.codigo,
      usos: Number(c.usos || 0),
      limite: Number(c.limite || 0),
    })),
    robo_limite_7d: Number(lim?.n || 0)
      ? { vezes: Number(lim.n), dias: Number(lim.dias || 0), ultima: isoUtc(lim.ultima) }
      : null,
    afiliados_saques_pendentes: saques ? contagem(saques) : 0,
    afiliados_alertas: alertas ? contagemDeAlertas(alertas) : 0,
    membros_sem_trocar: master ? contagem(membros) : null,
  }
}
