import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
const sb = createClient('https://jflgyfvbztoxjydnnuiy.supabase.co', 'sb_publishable_wk-mlA1A-4BEULMB1s5Kug_MMBJn4WK')
const $ = (id) => document.getElementById(id)
const mostrar = (id) => { for (const s of ['carregando', 'login', 'consentir', 'semPedido']) $(s).classList.toggle('hidden', s !== id) }
const params = new URLSearchParams(location.search)
const authId = params.get('authorization_id')
async function iniciar() {
const { data: { session } } = await sb.auth.getSession()
if (!session) return mostrar('login')
const email = session.user.email
if (!authId) { $('quem2').textContent = email; return mostrar('semPedido') }
const { data, error } = await sb.auth.oauth.getAuthorizationDetails(authId)
if (error) { mostrar('consentir'); $('msgConsent').innerHTML = `<div class="erro">${error.message}</div>`; return }
if (!('authorization_id' in data) && data.redirect_url) return location.replace(data.redirect_url)
$('cliente').textContent = data.client?.name || data.client?.client_name || 'Um aplicativo'
$('quem').textContent = email
const esc = (data.scope || '').split(' ').filter(Boolean)
$('escopos').innerHTML = (esc.length ? esc : ['acesso à sua conta']).map((s) => `<li>${s}</li>`).join('')
mostrar('consentir')
}
$('enviar').onclick = async () => {
const email = $('email').value.trim()
if (!email) return
$('enviar').disabled = true
const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.href, shouldCreateUser: true } })
$('msgLogin').innerHTML = error ? `<div class="erro">${error.message}</div>` : '<div class="ok">Pronto. Abra o link no seu e-mail neste mesmo navegador.</div>'
$('enviar').disabled = false
}
$('aprovar').onclick = async () => {
$('aprovar').disabled = true
const { data, error } = await sb.auth.oauth.approveAuthorization(authId)
if (error) { $('msgConsent').innerHTML = `<div class="erro">${error.message}</div>`; $('aprovar').disabled = false; return }
location.replace(data.redirect_url)
}
$('negar').onclick = async () => {
const { data, error } = await sb.auth.oauth.denyAuthorization(authId)
if (error) { $('msgConsent').innerHTML = `<div class="erro">${error.message}</div>`; return }
location.replace(data.redirect_url)
}
$('sair').onclick = async () => { await sb.auth.signOut(); location.reload() }
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN') iniciar() })
iniciar()
