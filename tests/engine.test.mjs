import test from 'node:test'
import assert from 'node:assert/strict'
import {
  fresh,
  plan,
  advance,
  context,
  index,
  preference,
  current,
  defaults,
} from '../static/engine.mjs'
test('facts survive reload, correction and style reset', () => {
  let s = fresh()
  plan(s, 'Меня зовут Саша, живу в Казани, люблю шахматы')
  assert.deepEqual(s.facts, {
    Имя: 'Саша',
    Город: 'Казани',
    Интерес: 'шахматы',
  })
  plan(s, 'Я живу в Ташкенте')
  plan(s, 'Пиши покороче')
  s = JSON.parse(JSON.stringify(s))
  assert.equal(s.prefs.short, true)
  assert.match(plan(s, 'Что ты помнишь?').reply, /Ташкенте/)
  s.prefs = defaults()
  assert.equal(s.facts.Имя, 'Саша')
  assert.ok(s.messages.length > 2)
})
test('stories advance once per return, never past the end', () => {
  const s = fresh(0)
  assert.equal(advance(s, 1799999), false)
  assert.equal(advance(s, 1800000), true)
  assert.equal(index(s), 1)
  assert.equal(advance(s, 1800001), false)
  assert.equal(current(s).mood, 'В раздумьях')
  assert.equal(context(s).state.events.length, 2)
  for (let i = 0; i < 8; i++) advance(s, 1900000, true)
  assert.equal(index(s), 3)
  assert.equal(s.events.length, 4)
})
test('empathy, disagreement and mood', () => {
  const s = fresh()
  assert.match(plan(s, 'Мне грустно').reply, /непросто/)
  assert.equal(current(s).mood, 'Сопереживает')
  assert.match(plan(s, 'Как ты?').reply, /всё ещё здесь/)
  assert.match(plan(s, 'Мне не нравится снимок').reply, /оставила/)
  assert.equal(current(s).mood, 'В раздумьях')
  plan(s, 'Спасибо')
  assert.equal(current(s).mood, 'Радуется')
})
test('initiative is bounded, feedback recorded, no unsolicited story in quiet mode', () => {
  const s = fresh()
  preference(s, 'level', 9, 'тест')
  assert.equal(s.prefs.level, 2)
  assert.match(plan(s, 'Привет').reply, /\?/)
  plan(s, 'Без вопросов')
  assert.doesNotMatch(plan(s, 'Привет').reply, /\?/)
  const n = s.messages.length
  advance(s, Date.now(), true)
  assert.equal(s.messages.length, n + 1)
  advance(s, s.last + 1800000)
  assert.equal(s.messages.length, n + 1)
  assert.equal(s.prefs.log[0].why, 'Просьба в чате')
  assert.equal(context(s).state.events.length, 3)
})
test('article is kept separate from fictional events', () => {
  const s = fresh(),
    a = { title: 'Фестиваль', summary: 'Афиша' }
  assert.match(plan(s, 'Что думаешь?', a).reply, /портрет/)
  assert.equal(context(s).state.article, a)
  assert.equal(index(s), 0)
})
test('refusing a topic lowers initiative but preserves identity', () => {
  const s = fresh()
  const bio = context(s).state.bio
  plan(s, 'Давай о другом')
  plan(s, 'Не хочу об этом')
  assert.equal(s.prefs.level, 0)
  assert.equal(context(s).state.bio, bio)
})
test('follow-up uses the preceding article and is not a style request', () => {
  const s = fresh()
  plan(s, 'Что думаешь?', {
    title: 'Фестиваль',
    summary: 'В городе звучит музыка',
  })
  s.messages.push({ text: 'Мнение' })
  assert.match(plan(s, 'Подробнее об этом').reply, /музыка/)
  assert.equal(s.prefs.log.length, 0)
})

test('negation does not record false interest or trigger empathy', () => {
  const s = fresh()
  plan(s, 'Я не люблю шахматы')
  assert.equal(s.facts.Интерес, undefined)
  plan(s, 'Мне не грустно')
  assert.notEqual(current(s).mood, 'Сопереживает')
})
test('extended fact phrasings and topic follow-up work', () => {
  const s = fresh()
  plan(s, 'Зови меня Саша, мне 30, я программист, я из Самарканда')
  assert.equal(s.facts.Имя, 'Саша')
  assert.equal(s.facts.Возраст, '30')
  assert.equal(s.facts.Работа, 'программист')
  assert.equal(s.facts.Город, 'Самарканда')
  const s2 = fresh()
  plan(s2, 'Я Саша')
  assert.equal(s2.facts.Имя, 'Саша')
  const r1 = plan(s2, 'Кто такая Дина?')
  s2.messages.push({ text: r1.reply })
  const r2 = plan(s2, 'А она?')
  assert.match(r2.reply, /Дина/)
  s2.messages.push({ text: r2.reply })
  assert.match(plan(s2, 'Почему?').reply, /Дина/)
})
test('story coherence holds across all 4 chapters and reload', () => {
  let s = fresh(0)
  for (let i = 0; i < 4; i++) advance(s, 10000000 + i * 2000000, true)
  assert.equal(index(s), 3)
  s = JSON.parse(JSON.stringify(s))
  assert.equal(advance(s, Date.now(), true), false)
  assert.equal(index(s), 3)
  assert.match(plan(s, 'Как выставка?').reply, /повесили снимок/)
})
