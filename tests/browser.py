"""Run against a running local server. Generates screenshots with synthetic facts."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

output = Path('screenshots')
output.mkdir(exist_ok=True)
url = 'http://127.0.0.1:8000'
errors = []


def snap(name):
    page.evaluate("document.fonts.ready")
    page.screenshot(path=str(output / (name + '.png')))


def message(text):
    page.fill('#input', text)
    page.press('#input', 'Enter')
    expect(page.locator('.typing')).to_be_visible()
    expect(page.locator('#send')).to_be_enabled(timeout=6000)
    return page.locator('.bubble').last.inner_text()


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    page = browser.new_page(viewport={'width': 1400, 'height': 900})
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    page.wait_for_selector('#photo')
    snap('01-chat')
    for width, height in [(320, 600), (390, 844)]:
        page.set_viewport_size({'width': width, 'height': height})
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
        expect(page.locator('#input')).to_be_in_viewport()
    snap('02-phone')
    page.click('#profile')
    expect(page.locator('#detail')).to_contain_text('Самарканде')
    page.click('#close')
    assert 'Дина' in message('Кто такая Дина?')
    message('Меня зовут Саша, люблю шахматы')
    page.reload()
    assert 'шахматы' in message('Что ты помнишь?')
    message('Меня уволили, мне грустно')
    expect(page.locator('#mood')).to_contain_text('Сопереживает')
    snap('03-empathy')
    page.set_viewport_size({'width': 1400, 'height': 900})
    page.click('[data-page=memory]')
    page.click('#advance')
    expect(page.locator('.bubble').last).to_contain_text('велосипед')
    page.click('[data-page=memory]')
    snap('04-memory')
    page.click('[data-page=chat]')
    message('Пиши покороче')
    message('Без вопросов')
    page.reload()
    assert '?' not in message('Привет')
    page.click('#settings')
    expect(page.locator('#detail')).to_contain_text('Просьба в чате')
    snap('05-style')
    page.click('#reset')
    page.click('#close')
    assert 'Саша' in message('Что ты помнишь?')
    page.click('[data-page=news]')
    page.wait_for_selector('[data-article]', timeout=16000)
    print(page.locator('#news .note').inner_text())
    snap('06-news')
    festival = page.locator('article').filter(has_text='фестивал')
    if festival.count():
        festival.first.locator('button').click()
    else:
        page.locator('[data-article]').first.click()
    expect(page.locator('#send')).to_be_enabled()
    assert page.locator('.source a').last.get_attribute('href').startswith('https://www.gazeta.uz/ru/')
    snap('07-discussion')
    page.route('**/news', lambda r: r.abort())
    page.click('[data-page=news]')
    page.click('#refresh')
    expect(page.locator('#news')).to_contain_text('сохранённые статьи')
    page.evaluate("localStorage.removeItem('ryadom.v1.news')")
    page.route('**/config', lambda r: r.fulfill(json={'model': 'test'}))
    page.route('**/reply', lambda r: r.fulfill(status=503, body='{}'))
    page.reload()
    page.click('[data-page=news]')
    expect(page.locator('#news')).to_contain_text('архивные примеры')
    page.click('[data-page=chat]')
    message('Привет')
    expect(page.locator('#status')).to_contain_text('недоступна')
    assert 'Саша' in message('Что ты помнишь?')
    page.fill('#input', 'Как дела?')
    page.press('#input', 'Enter')
    page.reload()
    expect(page.locator('#status')).to_contain_text('восстановлен')
    expect(page.locator('#thread')).to_contain_text('Как дела?')
    if os.getenv('OLLAMA_MODEL'):
        page.route('**/config', lambda r: r.continue_())
        page.route('**/reply', lambda r: r.continue_())
        page.reload()
        message('Пиши покороче')
        message('Без вопросов')
        model_reply = message('Что тебе больше всего нравится в вечернем Ташкенте?')
        assert model_reply.strip()
        assert '?' not in model_reply
        assert len([x for x in model_reply.split('.') if x.strip()]) <= 2
    assert not errors, errors
    print('Browser checks passed')
    browser.close()
