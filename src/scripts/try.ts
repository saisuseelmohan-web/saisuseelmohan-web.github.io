/** The small working copies and the message builder. Nothing typed here is stored or sent by this page. */
import { clinicState, indiaNow } from './hours'

const one = <T extends Element = HTMLElement>(q: string, from: ParentNode = document) => from.querySelector<T>(q)

/* ---------- Time in India, and the clinic's hours ---------- */

const shown = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' })

function tick() {
  const now = new Date()
  const clock = `${shown.format(now)} IST`
  document.querySelectorAll('[data-india-time]').forEach((el) => (el.textContent = clock))
  const box = one('[data-hours]')
  if (!box) return
  const at = indiaNow(now)
  const [state, words] = clinicState(at)
  one('.hours__state', box)!.dataset.state = state
  one('[data-hours-text]', box)!.textContent = words
  one('[data-hours-hand]', box)!.style.left = `${(at.minutes / 1440) * 100}%`
}
tick()
setInterval(tick, 20_000)

/* ---------- Two languages ---------- */

const language = one('[data-language]')
const languageButton = language && one<HTMLButtonElement>('[data-switch-language]', language)
languageButton?.addEventListener('click', () => {
  const telugu = languageButton.lang === 'te'
  language!.querySelectorAll<HTMLElement>('[data-page]').forEach((p) => (p.hidden = (p.dataset.page === 'te') !== telugu))
  languageButton.lang = telugu ? 'en' : 'te'
  languageButton.textContent = (telugu ? languageButton.dataset.te : languageButton.dataset.en)!
})

/* ---------- The form that writes the message ---------- */

const callback = one<HTMLFormElement>('[data-callback]')
if (callback) {
  const text = one('[data-callback-text]', callback)!
  const done = one('[data-callback-done]', callback)!
  const write = () => {
    const f = new FormData(callback)
    const lines = ['Name', 'Phone', 'Message'].map((label) => [label, String(f.get(label.toLowerCase()) ?? '').trim()]).filter(([, v]) => v)
    text.textContent = [callback.dataset.start, ...lines.map(([label, v]) => `${label}: ${v}`)].join('\n')
    done.textContent = ''
  }
  callback.addEventListener('input', write)
  callback.addEventListener('submit', (e) => {
    e.preventDefault()
    write()
    done.textContent = done.dataset.text!
  })
}

/* ---------- An example of AI automation: messages go into lists ---------- */

const inbox = one('[data-inbox]')
if (inbox) {
  const button = one('[data-inbox-button]', inbox)!
  const state = one('[data-inbox-state]', inbox)!
  button.addEventListener('click', () => {
    const sorted = inbox.toggleAttribute('data-sorted')
    button.textContent = (sorted ? button.dataset.again : button.dataset.start)!
    state.textContent = (sorted ? state.dataset.done : state.dataset.fresh)!
  })
}

/* ---------- An example for other businesses ---------- */

const example = one('[data-example]')
if (example) {
  const groups = [...example.querySelectorAll<HTMLElement>('[data-example-kind]')]
  const write = () => {
    const kind = one<HTMLInputElement>('[name="example-kind"]:checked', example)!.value
    for (const g of groups) g.hidden = g.dataset.exampleKind !== kind
    const group = groups.find((g) => !g.hidden)!
    const wants = [...group.querySelectorAll<HTMLInputElement>('input:checked')].map((i) => i.value)
    one('[data-example-text]', example)!.textContent = [group.dataset.start!, ...wants.map((w) => `• ${w}`)].join('\n')
    one('[data-example-row]', example)!.textContent = group.dataset.row!
    one('[data-example-list]', example)!.textContent = wants.join(', ') || 'No details yet'
  }
  example.addEventListener('change', write)
  write()
}

/* ---------- Guided breathing: in 4, hold 7, out 8 seconds ---------- */

const breath = one('[data-breath]')
if (breath) {
  const words = JSON.parse(breath.dataset.words!) as string[]
  const word = one('[data-breath-word]', breath)!
  const count = one('[data-breath-count]', breath)!
  const button = one<HTMLButtonElement>('[data-breath-button]', breath)!
  let timer = 0
  let second = 0
  const show = () => {
    const s = second % 19
    const [phase, left] = s < 4 ? [1, 4 - s] : s < 11 ? [2, 11 - s] : [3, 19 - s]
    breath.dataset.phase = String(phase)
    word.textContent = words[phase]
    count.textContent = `${left}s`
    second++
  }
  const stop = () => {
    clearInterval(timer)
    timer = second = 0
    delete breath.dataset.phase
    word.textContent = words[0]
    count.textContent = '4-7-8'
    button.textContent = button.dataset.start!
  }
  button.addEventListener('click', () => {
    if (timer) return stop()
    button.textContent = button.dataset.stop!
    show()
    timer = window.setInterval(show, 1000)
  })
  // It stops by itself when the visitor scrolls away.
  new IntersectionObserver(([e]) => !e.isIntersecting && timer && stop()).observe(breath)
}

/* ---------- Message builder ---------- */

const builder = one<HTMLFormElement>('[data-builder]')
if (builder) {
  builder.hidden = false
  const text = one('[data-builder-text]', builder)!
  const chat = one<HTMLAnchorElement>('[data-builder-whatsapp]', builder)!
  const mail = one<HTMLAnchorElement>('[data-builder-email]', builder)!
  const write = () => {
    const f = new FormData(builder)
    const kind = f.get('kind') as string | null
    const needs = f.getAll('need') as string[]
    const where = String(f.get('where') ?? '').trim()
    const parts = [builder.dataset.start!]
    if (kind) parts.push(`I have a ${kind}${where ? ` in ${where}` : ''}.`)
    else if (where) parts.push(`I am in ${where}.`)
    if (needs.length) parts.push(`I need ${needs.length > 1 ? `${needs.slice(0, -1).join(', ')} and ${needs.at(-1)}` : needs[0]}.`)
    const message = parts.join(' ')
    text.textContent = message
    chat.href = `${builder.dataset.whatsapp}?text=${encodeURIComponent(message)}`
    mail.href = `mailto:${builder.dataset.email}?subject=${encodeURIComponent(builder.dataset.subject!)}&body=${encodeURIComponent(message)}`
  }
  builder.addEventListener('input', write)
  builder.addEventListener('submit', (e) => e.preventDefault())
  write()
}
