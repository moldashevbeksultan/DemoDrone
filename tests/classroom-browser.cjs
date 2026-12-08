// Set NODE_PATH to an installation of playwright with WebKit and QA_CHROME to Chrome.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { mkdirSync } = require('node:fs');
const {
  QA_BASE: base,
  QA_SCREENSHOTS: out,
  DRONELAB_ADMIN_EMAIL: teacher,
  DRONELAB_ADMIN_PASSWORD: secret,
} = process.env;
if (!base || process.env.QA_DISPOSABLE !== 'yes' || !teacher || !secret)
  throw Error('Use a disposable QA server and set teacher credentials');
if (out) mkdirSync(out, { recursive: true });
const tag = randomUUID().slice(0, 8),
  errors = [];
async function shot(p, name) {
  if (out) await p.screenshot({ path: out + '/' + name + '.png', fullPage: true });
}
async function page(browser, mobile, width) {
  const context = await browser.newContext({
    baseURL: base,
    isMobile: mobile,
    hasTouch: mobile,
    viewport: { width, height: mobile ? 844 : 900 },
    locale: 'ru-RU',
  });
  await context.route('**/*', (r) =>
    /^https?:/.test(r.request().url()) &&
    !r
      .request()
      .url()
      .startsWith(base + '/')
      ? r.abort()
      : r.continue(),
  );
  const p = await context.newPage();
  p.on('pageerror', (e) => errors.push(p.url()+' '+e.message));
  p.on('requestfailed', r=>{if(r.resourceType()==='script') console.warn('Script request failed',r.url(),r.failure()?.errorText)});
  p.setDefaultTimeout(18000);
  return p;
}
async function fits(p) {
  const [w, v] = await p.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  assert.ok(w <= v + 1, p.url() + ' overflow ' + w + '/' + v);
}
async function fillLogin(p, email, pw) {
  await p.locator('main input[type=email]').fill(email);
  await p.locator('main input[type=password]').fill(pw);
  await p.locator('main button[type=submit]').click();
}
async function student(p, ai) {
  const name = 'Class ' + tag + (ai ? ' B' : ' A');
  await p.goto('/register');
  await p.locator('main input[type=text]').fill(name);
  await fillLogin(p, name.replaceAll(' ', '') + '@example.test', randomUUID());
  await p.waitForURL('**/catalog');
  await p.locator('main a[href^="/drones/"]').first().waitFor();
  await p.goto(ai ? '/ai-generator' : '/customizer');
  if (ai) {
    await p.locator('textarea').fill('Киносъёмка для урока');
    await p.getByRole('button', { name: /Подобрать и сохранить/ }).click();
  } else {
    await p.getByLabel('Камера', { exact: false }).first().selectOption({ index: 1 });
    await p.getByLabel('Название сборки').fill('Manual ' + tag);
    await p.getByRole('button', { name: 'Сохранить сборку', exact: true }).click();
    await p.waitForURL(/configId=/);
    await p.reload();
    await p.getByLabel('Название сборки').waitFor();
    assert.equal(await p.getByLabel('Название сборки').inputValue(), 'Manual ' + tag);
  }
  const add = p.getByRole('button', { name: 'В корзину', exact: true });
  await add.waitFor();
  await fits(p);
  await shot(p, ai ? 'webkit-assistant' : 'chrome-builder');
  await add.click();
  await p.waitForURL('**/cart');
  if (!ai) {
    await p.getByRole('button', { name: 'Увеличить' }).click();
    await p.locator('output:text-is("2")').waitFor();
  }
  await p.getByRole('link', { name: 'Оформить заказ' }).click();
  await p.locator('main textarea').fill('Учебная работа ' + tag);
  await p.getByRole('button', { name: 'Подтвердить заказ' }).waitFor();
  await fits(p);
  return async () => {
    await p.getByRole('button', { name: 'Подтвердить заказ' }).click();
    await p.waitForURL('**/orders');
    const id = (await p.locator('main summary').innerText()).match(/DL-[a-f0-9]+/)[0];
    await fits(p);
    await shot(p, ai ? 'webkit-order' : 'chrome-order');
    return id;
  };
}
(async () => {
  const chrome = await chromium.launch({
    executablePath: process.env.QA_CHROME,
    args: ['--enable-unsafe-swiftshader', '--no-proxy-server'],
  });
  let safari;
  try {
    safari = await webkit.launch();
    const a = await page(chrome, true, 360),
      b = await page(safari, true, 390),
      admin = await page(chrome, false, 1366);
    const submit = await Promise.all([student(a, false), student(b, true)]);
    const ids = await Promise.all(submit.map((send) => send()));
    assert.notEqual(...ids);
    await admin.goto('/login');
    await fillLogin(admin, teacher, secret);
    await admin.waitForURL('**/catalog');
    await admin.locator('main a[href^="/drones/"]').first().waitFor();
    await admin.goto('/join');
    await admin.locator('main img').waitFor();
    assert.equal(await admin.locator('main a').getAttribute('href'), base + '/register');
    await admin.goto('/admin');
    await admin.locator('input[type=search]').fill(tag);
    await admin.getByRole('button', { name: 'Найти', exact: true }).click();
    await admin.locator('.teach-row').filter({ hasText: ids[0] }).waitFor();
    assert.equal(await admin.locator('.teach-row').count(), 2);
    await shot(admin, 'teacher-orders');
    for (const id of ids) {
      await admin.locator('.teach-row').filter({ hasText: id }).click();
      await admin.getByText('Учебная работа ' + tag, { exact: false }).waitFor();
      await admin.locator('main select').selectOption('CONFIRMED');
      await Promise.all([
        admin.waitForResponse((r) => r.url().includes('/status') && r.ok()),
        admin.getByRole('button', { name: 'Сохранить статус' }).click(),
      ]);
      await admin.reload();
      await admin.locator('main select').waitFor();
      assert.equal(await admin.locator('main select').inputValue(), 'CONFIRMED');
      await shot(admin, 'teacher-detail');
      await admin.goBack();
    }
    for (const p of [a, b]) {
      await p.reload();
      assert.match(await p.locator('main summary').innerText(), /Подтверждён/);
    }
    await admin.goto('/admin?section=students');
    await admin.locator('input[type=search]').fill(tag);
    await admin.getByRole('button',{name:'Найти',exact:true}).click();
    await admin.locator('.teach-row').filter({hasText:tag+' A'}).click();
    await admin.getByText(/Сохранённые полёты/).waitFor();
    await shot(admin,'teacher-student');
    await admin.goto('/admin?section=inventory');
    await admin.locator('input[type=search]').fill('DL-CINE-X1');
    await admin.getByRole('button',{name:'Найти',exact:true}).click();
    const row=admin.locator('.teach-stock').filter({hasText:'DL-CINE-X1'});
    await row.getByRole('button',{name:'Пополнить'}).click();
    await row.locator('input[type=number]').fill('2');
    await Promise.all([admin.waitForResponse(r=>r.url().includes('/replenish')&&r.ok()),row.getByRole('button',{name:/Подтвердить/}).click()]);
    await admin.getByText(/Пополнение записано в журнал/).waitFor();
    await row.waitFor();
    await shot(admin,'teacher-inventory');
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ tag, ids, chromium: chrome.version(), webkit: safari.version() }));
  } finally {
    await safari?.close();
    await chrome.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});


