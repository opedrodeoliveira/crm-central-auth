// Página pública do formulário. O token vem depois do # (não vai para o servidor da página).
// Não há dado de paciente aqui: o banco valida o token e só devolve primeiro nome + perguntas.
(() => {
  const API = 'https://jflgyfvbztoxjydnnuiy.supabase.co/rest/v1/rpc/'
  const CHAVE = 'sb_publishable_wk-mlA1A-4BEULMB1s5Kug_MMBJn4WK'
  const $ = (id) => document.getElementById(id)
  const tela = $('tela')
  let token, form, nome, resp = {}, pos = 0, tentouEnviar = false, enviando = false

  const el = (tag, props = {}, ...filhos) => {
    const n = document.createElement(tag)
    for (const [k, v] of Object.entries(props)) k in n ? (n[k] = v) : n.setAttribute(k, v)
    n.append(...filhos.filter((f) => f != null))
    return n
  }

  async function rpc(fn, corpo) {
    const ctl = new AbortController()
    const t = setTimeout(() => ctl.abort(), 20000)
    try {
      const r = await fetch(API + fn, { method: 'POST', signal: ctl.signal,
        headers: { apikey: CHAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
      const j = await r.json().catch(() => null)
      if (!r.ok) throw Object.assign(new Error(j?.message || 'falha'), { http: r.status, code: j?.code })
      return j
    } finally { clearTimeout(t) }
  }

  // rascunho só nesta aba: some ao fechar ou ao enviar
  const rascunho = {
    k: () => 'ck_' + token.slice(0, 12),
    ler() { try { return JSON.parse(sessionStorage.getItem(this.k())) || {} } catch { return {} } },
    gravar() { try { sessionStorage.setItem(this.k(), JSON.stringify(resp)) } catch {} },
    apagar() { try { sessionStorage.removeItem(this.k()) } catch {} },
  }

  const visivel = (b) => !b.condicao || resp[b.condicao.bloco] === b.condicao.valor
  // foto fica de fora: o link público não recebe arquivo
  const perguntas = () => form.blocos.filter((b) => b.tipo !== 'secao' && b.tipo !== 'arquivo' && visivel(b))
  const vazio = (v) => v == null || v === '' || (Array.isArray(v) && !v.length)
  const LIM = { kg: [25, 350], cm: [100, 230], treinos: [0, 14, true], 'refeições': [0, 30, true] }

  function validar(b) {
    const v = resp[b.chave]
    if (vazio(v)) return b.obrigatorio ? 'Responda para continuar.' : ''
    if (b.tipo !== 'numero') return ''
    if (typeof v !== 'number') return 'Digite só o número, por exemplo 84,5.'
    const [min, max, inteiro] = LIM[b.unidade] || [0, 100000]
    if (v < min || v > max) return `Confira o número: precisa ficar entre ${min} e ${max}.`
    if (inteiro && !Number.isInteger(v)) return 'Use um número inteiro.'
    return ''
  }

  function mensagem(titulo, texto, botao, acao) {
    $('voltar').hidden = true; $('trilho').hidden = true; $('conta').textContent = ''
    const h = el('h1', { tabIndex: -1, textContent: titulo })
    tela.replaceChildren(h, el('p', { className: 'sub', textContent: texto }),
      ...(botao ? [el('div', { className: 'pe' }, el('button', { className: 'ir', type: 'button', textContent: botao, onclick: acao }))] : []))
    h.focus()
  }

  const linkInvalido = () => mensagem('Este link não está mais ativo', 'Ele já foi respondido ou passou do prazo. Se você ainda não respondeu, peça um link novo ao Dr. Pedro no WhatsApp.')
  const concluido = () => { rascunho.apagar(); mensagem('Recebido, obrigado!', 'Suas respostas já chegaram ao Dr. Pedro. Pode fechar esta página.') }

  function abertura() {
    const s = form.blocos.find((b) => b.tipo === 'secao')
    mensagem(nome ? `Olá, ${nome}!` : 'Olá!', s?.descricao || form.descricao || '', 'Começar', () => { pos = 0; pergunta() })
    tela.append(el('p', { className: 'nota', textContent: 'Este link é só seu. As respostas ficam no seu prontuário e só o Dr. Pedro tem acesso. Em caso de urgência, procure um pronto atendimento.' }))
  }

  function pergunta() {
    const ps = perguntas(), b = ps[pos], ultima = pos === ps.length - 1
    $('voltar').hidden = false; $('trilho').hidden = false
    $('conta').textContent = `${pos + 1} de ${ps.length}`
    const pct = Math.round((pos + 1) / ps.length * 100)
    $('barra').style.width = pct + '%'; $('trilho').setAttribute('aria-valuenow', pct)

    const erro = el('p', { className: 'erro', role: 'alert' })
    const h = el('h1', { id: 'perg', tabIndex: -1, textContent: b.pergunta })
    const guardar = (v) => { if (vazio(v)) delete resp[b.chave]; else resp[b.chave] = v; erro.textContent = ''; rascunho.gravar() }
    const seguir = () => {
      const e = validar(b)
      if (e) { erro.textContent = e; return }
      if (ultima && pos === perguntas().length - 1) return enviar(ir, erro)
      pos++; pergunta()
    }
    const ir = el('button', { className: 'ir', type: 'button', onclick: seguir })
    const rotulo = () => { ir.textContent = pos === perguntas().length - 1 ? 'Enviar check-in' : !b.obrigatorio && vazio(resp[b.chave]) ? 'Pular' : 'Continuar' }

    tela.replaceChildren(h, ...(b.descricao ? [el('p', { className: 'sub', textContent: b.descricao })] : []),
      el('div', { className: 'campo' }, campo(b, (v) => { guardar(v); rotulo() }, seguir)), erro, el('div', { className: 'pe' }, ir))
    rotulo()
    scrollTo(0, 0)
    ;(tela.querySelector('input, textarea') || h).focus()
  }

  function campo(b, mudar, seguir) {
    const v = resp[b.chave]
    if (b.tipo === 'escala' || b.tipo === 'unica' || b.tipo === 'simnao' || b.tipo === 'multi') {
      const escala = b.tipo === 'escala', multi = b.tipo === 'multi'
      const ops = escala ? Array.from({ length: (b.escala_max ?? 10) - (b.escala_min ?? 1) + 1 }, (_, i) => i + (b.escala_min ?? 1))
        : b.tipo === 'simnao' ? ['Sim', 'Não'] : b.opcoes || []
      const marcado = (o) => multi ? (resp[b.chave] || []).includes(o) : resp[b.chave] === o
      const cx = el('div', { className: escala ? 'escala' : 'lista', role: multi ? 'group' : 'radiogroup', 'aria-labelledby': 'perg' })
      const pintar = () => [...cx.children].forEach((n, i) => n.setAttribute('aria-checked', marcado(ops[i])))
      ops.forEach((o) => cx.append(el('button', { className: 'op', type: 'button', role: multi ? 'checkbox' : 'radio', textContent: String(o), onclick: () => {
        if (multi) {
          const at = resp[b.chave] || []
          mudar(at.includes(o) ? at.filter((x) => x !== o) : o === 'Nenhum' ? [o] : [...at.filter((x) => x !== 'Nenhum'), o])
        } else mudar(o)
        pintar()
      } })))
      pintar()
      return escala && (b.rotulo_min || b.rotulo_max)
        ? el('div', {}, cx, el('div', { className: 'pontas' }, el('span', { textContent: `${ops[0]} = ${b.rotulo_min || ''}` }), el('span', { textContent: `${ops.at(-1)} = ${b.rotulo_max || ''}` }))) : cx
    }
    if (b.tipo === 'longo') return el('textarea', { value: v ?? '', maxLength: 4000, 'aria-labelledby': 'perg', oninput: (e) => mudar(e.target.value.trim()) })
    const numero = b.tipo === 'numero'
    const i = el('input', { type: b.tipo === 'data' ? 'date' : 'text', value: numero && typeof v === 'number' ? String(v).replace('.', ',') : v ?? '',
      autocomplete: 'off', maxLength: 200, 'aria-labelledby': 'perg',
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); seguir() } },
      oninput: (e) => {
        const t = e.target.value.trim()
        const n = t.replace(',', '.')
        mudar(numero && /^\d+(\.\d*)?$/.test(n) ? Math.round(Number(n) * 10) / 10 : t)
      } })
    if (!numero) return i
    i.inputMode = 'decimal'
    return el('div', { className: 'num' }, i, b.unidade ? el('span', { textContent: b.unidade }) : null)
  }

  async function enviar(botao, erro) {
    if (enviando) return
    // confere tudo: voltar e mudar uma resposta pode abrir outra pergunta
    const ps = perguntas(), falta = ps.findIndex((b) => validar(b))
    if (falta >= 0) { pos = falta; return pergunta() }
    const corpo = Object.fromEntries(ps.filter((b) => !vazio(resp[b.chave])).map((b) => [b.chave, resp[b.chave]]))
    enviando = true; botao.disabled = true; botao.textContent = 'Enviando…'; erro.textContent = ''; $('voltar').hidden = true
    try {
      const r = await rpc('enviar_formulario', { p_token: token, p_respostas: corpo })
      // se a 1ª tentativa gravou mas a resposta se perdeu, a 2ª encontra o link já usado
      if (r?.ok || tentouEnviar) concluido()
      else linkInvalido()
    } catch (e) {
      if (!e.http || e.http >= 500) tentouEnviar = true
      erro.textContent = 'Não consegui enviar agora. Suas respostas continuam aqui: confira a internet e toque de novo.'
      botao.disabled = false; botao.textContent = 'Tentar de novo'; $('voltar').hidden = false
    } finally { enviando = false }
  }

  async function iniciar() {
    token = (location.hash.match(/[0-9a-f]{48}/i) || [''])[0].toLowerCase()
    if (!token) return mensagem('Link incompleto', 'Abra o link exatamente como o Dr. Pedro enviou no WhatsApp.')
    tela.replaceChildren(el('p', { className: 'sub', textContent: 'Carregando…' }))
    try {
      const r = await rpc('formulario_por_token', { p_token: token })
      if (!r?.ok) return linkInvalido()
      form = r.formulario; nome = r.primeiro_nome; resp = rascunho.ler()
      document.title = `${form.nome} · Dr. Pedro Oliveira`
      abertura()
    } catch { mensagem('Não consegui abrir o check-in', 'Confira a internet e tente de novo.', 'Tentar de novo', iniciar) }
  }

  $('voltar').onclick = () => { if (pos > 0) { pos--; pergunta() } else abertura() }
  addEventListener('hashchange', () => location.reload())
  iniciar()
})()
