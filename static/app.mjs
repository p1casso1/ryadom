import {
  bio,
  friends,
  key,
  chapters,
  defaults,
  fresh,
  current,
  index,
  advance,
  preference,
  plan,
  context,
} from './engine.mjs'
const $ = (sel) => document.querySelector(sel)
const paths = {
  chat: 'M21 11a9 9 0 0 1-9 9H4l1-4a9 9 0 1 1 16-5Z',
  news: 'M5 5H2v14q0 2 2 2h15q2 0 2-2V3H6v15q0 3-2 3M10 8h7m-7 4h7m-7 4h4',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5Q16 3 12 6v14',
  tune: 'M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0m5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0',
  pin: 'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  close: 'M6 6l12 12M6 18 18 6',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
  send: 'M3 10 21 3l-7 18-3-8-8-3Zm8 3L21 3',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  heart: 'M12 21 3 12C-2 4 8 0 12 7c4-7 14-3 9 5Z',
  next: 'M9 5l7 7-7 7',
}
const icon = (name, size = 19) =>
  '<svg aria-hidden="true" width="' +
  size +
  '" height="' +
  size +
  '" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="' +
  paths[name] +
  '"/></svg>'
for (const el of document.querySelectorAll('[data-i]'))
  el.insertAdjacentHTML('afterbegin', icon(el.dataset.i))
const esc = (v) =>
  String(v)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const fmt = (at, options) =>
  new Date(at).toLocaleString('ru-RU', {
    timeZone: 'Asia/Tashkent',
    ...options,
  })
const time = (at) => fmt(at, { hour: '2-digit', minute: '2-digit' })
const day = (at) => fmt(at, { day: 'numeric', month: 'long', year: 'numeric' })
const when = (at) => day(at) + ' · ' + time(at)
function clock() {
  $('#clock').innerHTML = icon('clock', 15) + ' Ташкент, ' + time(Date.now())
}
clock()
setInterval(clock, 15000)
let state,
  model = '',
  page = 'chat',
  warning = '',
  busy = false,
  articles = [],
  newsStatus = '',
  loading = false
try {
  state = JSON.parse(localStorage.getItem(key)) || fresh()
} catch {
  state = fresh()
  warning = 'Не удалось прочитать память браузера.'
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state))
  } catch {
    warning = 'Нет доступа к хранилищу. Новые сообщения могут не сохраниться.'
  }
  $('#status').textContent = warning
}
async function request(path, options = {}) {
  const r = await fetch(path, {
    signal: AbortSignal.timeout(path === '/reply' ? 43000 : 10000),
    ...options,
  })
  if (!r.ok) throw Error(path)
  return r.json()
}
request('/config')
  .then((c) => {
    model = c.model
    if (model) $('#mode').textContent = 'Ollama · ' + model
  })
  .catch(() => {})
const dialog = $('dialog')
function show(title, html) {
  $('dialog h2').textContent = title
  $('#detail').innerHTML = html
  if (!dialog.open) dialog.showModal()
}
$('#close').onclick = () => dialog.close()
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close()
}
$('#mode').onclick = () =>
  show(
    'Как работает чат',
    '<p>Лера — вымышленный AI-персонаж. Портрет и кадр двора созданы с помощью AI.</p><p>' +
      (model
        ? 'Для свободных реплик подключена локальная модель ' +
          esc(model) +
          '. При сбое остаются сценарные ответы.'
        : 'Сейчас работают локальные сценарии. Они понимают ограниченный набор фраз. Для свободного разговора подключите Ollama по инструкции в README.') +
      '</p><p>Переписка остаётся в этом браузере. Новости загружаются с Gazeta.uz.</p>',
  )
$('#about').onclick = $('#profile').onclick = () =>
  show(
    'Лера, 25',
    '<p>' +
      bio +
      '</p><h3>Мои друзья</h3><p>' +
      friends +
      '</p><div class="note">Лера и её истории вымышлены. Портрет и снимок двора созданы с помощью AI.</div>',
  )
const eventRow = (e) =>
  '<article><small>' +
  when(e.at) +
  '</small><b>' +
  esc(e.why) +
  ' → ' +
  esc(e.mood) +
  '</b>' +
  (e.chapter != null ? '<p>' + chapters[e.chapter][1] + '</p>' : '') +
  '</article>'
$('#mood').onclick = () =>
  show(
    'Настроение Леры',
    '<p>На настроение влияют события в кофейне и тон беседы. В трудный момент Лера замедляется и слушает, когда рада — охотнее шутит.</p>' +
      state.events.slice().reverse().map(eventRow).join(''),
  )
function settings(note = '') {
  const p = state.prefs
  const options = (k, labels) =>
    '<div class="options">' +
    labels
      .map(
        (label, i) =>
          '<button data-pref="' +
          k +
          '" data-val="' +
          i +
          '" class="' +
          (Number(p[k]) === i ? 'active' : '') +
          '">' +
          label +
          '</button>',
      )
      .join('') +
    '</div>'
  show(
    'Стиль общения',
    '<h3>Инициатива</h3>' +
      options('level', ['Без инициативы', 'Иногда', 'Часто']) +
      '<p>Лера предлагает темы в подходящих ответах — никогда, через раз или часто.</p><h3>Длина ответа</h3>' +
      options('short', ['Обычно', 'Кратко']) +
      '<p>Напиши «покороче» или «без вопросов». Фраза «давай о другом» снижает инициативу на одну ступень. Настройки запоминаются сразу. Характер Леры остаётся прежним.</p><h3>Что изменилось</h3>' +
      (note ? '<p role="status">' + note + '</p>' : '') +
      (p.log
        .map(
          (l) =>
            '<p><small>' +
            when(l.at) +
            '</small>' +
            esc(l.why) +
            ' → ' +
            esc(l.result) +
            '</p>',
        )
        .join('') || '<p>Пока действуют исходные настройки.</p>') +
      '<button class="pill" id="reset">Сбросить адаптацию</button>',
  )
  for (const b of document.querySelectorAll('[data-pref]'))
    b.onclick = () => {
      preference(state, b.dataset.pref, +b.dataset.val, 'Настройки')
      save()
      settings('Сохранено')
      render()
    }
  $('#reset').onclick = () => {
    state.prefs = defaults()
    save()
    settings('Настройки сброшены. История и факты сохранены.')
    render()
  }
}
$('#settings').onclick = () => settings()
function memory() {
  const facts = Object.entries(state.facts)
  $('#memory').innerHTML =
    '<h2>Память</h2><h3>О тебе</h3><div class="note">' +
    (facts
      .map(([k, v]) => '<div><b>' + k + '</b> · ' + esc(v) + '</div>')
      .join('') || 'Напиши «Меня зовут…», «Я люблю…» или «Запомни…».') +
    '</div><h3>Выставка у Дины · ' +
    (index(state) + 1) +
    ' из 4</h3><p>Вымышленная история. После перерыва в 30 минут появится новая глава. Можно ускорить время для проверки.</p>' +
    (index(state) < 3
      ? '<button class="pill" id="advance" ' +
        (busy ? 'disabled' : '') +
        '>Следующая глава ' +
        icon('arrow') +
        '</button>'
      : '<p>История завершена.</p>') +
    '<h3 style="margin-top:22px">События и настроение</h3>' +
    state.events.slice().reverse().map(eventRow).join('')
  if ($('#advance'))
    $('#advance').onclick = () => {
      advance(state, Date.now(), true)
      save()
      go('chat')
    }
}
const source = (a) =>
  /^https:\/\/www\.gazeta\.uz\/ru\//.test(a.url)
    ? '<a href="' +
      esc(a.url) +
      '" target="_blank" rel="noopener noreferrer">Gazeta.uz ↗</a>'
    : ''
function news() {
  $('#news').innerHTML =
    '<h2>Новости Узбекистана</h2><div class="note">' +
    esc(newsStatus) +
    ' <button id="refresh" class="link" ' +
    (loading ? 'disabled' : '') +
    '>' +
    (loading ? 'Загрузка…' : 'Обновить') +
    '</button></div>' +
    articles
      .map(
        (a, i) =>
          '<article><small>' +
          when(a.date) +
          '</small><h3>' +
          esc(a.title) +
          '</h3>' +
          (a.summary ? '<p>' + esc(a.summary) + '…</p>' : '') +
          source(a) +
          '<button class="pill" data-article="' +
          i +
          '" ' +
          (busy ? 'disabled' : '') +
          '>Обсудить ' +
          icon('chat', 16) +
          '</button></article>',
      )
      .join('')
  $('#refresh').onclick = loadNews
  for (const el of document.querySelectorAll('[data-article]'))
    el.onclick = () => {
      go('chat')
      send('Что думаешь об этой новости?', articles[el.dataset.article])
    }
}
async function loadNews() {
  if (loading) return
  loading = true
  newsStatus = 'Проверяю ленту Gazeta.uz.'
  news()
  try {
    articles = await request('/news')
    newsStatus = 'Лента Gazeta.uz · время Ташкента.'
    try {
      localStorage.setItem(key + '.news', JSON.stringify(articles))
    } catch {}
  } catch {
    newsStatus = 'Лента недоступна. Показываю сохранённые статьи.'
    try {
      articles = JSON.parse(localStorage.getItem(key + '.news')) || articles
    } catch {}
    if (!articles.length) {
      try {
        articles = await request('/sample.json')
        newsStatus = 'Нет связи с лентой. Здесь архивные примеры.'
      } catch {
        newsStatus = 'Новости недоступны. Чат продолжает работать.'
      }
    }
  }
  loading = false
  news()
}
function thread() {
  let date = ''
  const html = state.messages
    .map((m) => {
      let head = ''
      if (day(m.at) !== date) {
        date = day(m.at)
        head =
          '<div class="date">' +
          (date === day(Date.now()) ? 'Сегодня' : date) +
          '</div>'
      }
      const link = m.article
        ? '<span class="source">' +
          source(m.article) +
          ' · ' +
          day(m.article.date) +
          '<br>' +
          esc(m.article.title) +
          '</span>'
        : ''
      const pic = m.photo
        ? '<button id="photo"><img src="yard.png" alt="Рыжий кот и велосипед у ворот"></button>'
        : ''
      const label =
        m.chapter != null
          ? '<small>История Леры · глава ' + (m.chapter + 1) + '</small>'
          : ''
      return (
        head +
        '<div class="row ' +
        (m.user ? 'me' : '') +
        '">' +
        (m.user ? '' : '<img class="avatar" alt="Лера" src="lera.png">') +
        '<div class="bubble ' +
        (m.photo ? 'photo' : '') +
        '">' +
        pic +
        '<div class="' +
        (m.photo ? 'caption' : '') +
        '">' +
        label +
        link +
        esc(m.text) +
        '<time>' +
        time(m.at) +
        '</time></div></div></div>'
      )
    })
    .join('')
  const el = $('#thread')
  el.innerHTML = html + (busy ? '<div class="typing">Лера печатает…</div>' : '')
  if ($('#photo'))
    $('#photo').onclick = () =>
      show(
        'Летняя плёнка',
        '<img src="yard.png" alt="Двор"><small>Вымышленная история · изображение создано с AI</small>',
      )
  const chips =
    state.messages.length === 2
      ? ['Мне нравится!', 'Кто такая Дина?', 'Как день?']
      : state.messages.at(-2)?.article
        ? ['Подробнее об этом', 'Кто такая Дина?']
        : ['Что ты помнишь?', 'Как выставка?', 'Новости города']
  $('#chips').innerHTML = busy
    ? ''
    : chips.map((c) => '<button>' + c + '</button>').join('')
  for (const b of document.querySelectorAll('#chips button'))
    b.onclick = () => send(b.textContent)
  $('#send').disabled = busy
  el.scrollTop = state.messages.length === 2 ? 0 : el.scrollHeight
}
function render() {
  const mood = current(state).mood,
    cool = ['Сопереживает', 'В раздумьях'].includes(mood)
  $('#mood').className = cool ? 'cool' : ''
  $('#mood').innerHTML =
    icon(cool ? 'heart' : 'sun', 18) + mood + icon('next', 14)
  if (page === 'memory') memory()
  else if (page === 'news') news()
  else thread()
}
function go(name) {
  page = name
  for (const b of document.querySelectorAll('[data-page]')) {
    b.classList.toggle('active', b.dataset.page === name)
    $('#' + b.dataset.page).hidden = b.dataset.page !== name
  }
  render()
  if (name === 'news' && !articles.length) loadNews()
}
for (const b of document.querySelectorAll('[data-page]'))
  b.onclick = () => go(b.dataset.page)
const input = $('#input')
async function send(text, article = null) {
  if (busy || !text.trim()) return
  busy = true
  warning = ''
  const result = plan(state, text.trim(), article)
  state.pending = result.reply
  save()
  render()
  let reply = result.reply
  await new Promise((resolve) => setTimeout(resolve, 550))
  if (model && result.ai) {
    try {
      const data = await request('/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(context(state)),
      })
      reply = data.reply
      const noQuestions =
        !state.prefs.level ||
        (state.prefs.level === 1 && state.prefs.turn % 2 === 0)
      if (noQuestions && reply.includes('?')) {
        const cleaned = reply
          .split(/(?<=[.!?])\s+/)
          .filter((part) => !part.includes('?'))
          .join(' ')
          .trim()
        reply = cleaned || result.reply
      }
      if (state.prefs.short) reply = reply.split(/(?<=[.!?])\s/)[0]
    } catch {
      warning =
        'Ollama недоступна. Ответ по локальному сценарию, переписка сохранена.'
    }
  }
  state.messages.push({ text: reply, at: Date.now() })
  delete state.pending
  busy = false
  save()
  render()
}
$('form').onsubmit = (e) => {
  e.preventDefault()
  if (busy || !input.value.trim()) return
  send(input.value)
  input.value = ''
  input.style.height = ''
  input.focus()
}
input.oninput = () => {
  input.style.height = 'auto'
  input.style.height = input.scrollHeight + 'px'
}
input.onkeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault()
    $('form').requestSubmit()
  }
}
if (state.pending) {
  state.messages.push({ text: state.pending, at: Date.now() })
  delete state.pending
  warning = 'После перезагрузки восстановлен локальный ответ.'
}
function resume() {
  if (document.hidden || busy) return
  advance(state)
  state.last = Date.now()
  save()
  render()
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    state.last = Date.now()
    save()
  } else resume()
})
resume()
document.fonts.ready.then(() => {
  if (state.messages.length > 2)
    $('#thread').scrollTop = $('#thread').scrollHeight
})
