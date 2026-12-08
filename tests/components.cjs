const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { mkdirSync } = require('node:fs');
const { QA_BASE: base, QA_SCREENSHOTS: out, QA_CHROME: executablePath } = process.env;
if (!base || process.env.QA_DISPOSABLE !== 'yes')
  throw Error('Use a disposable QA_BASE with QA_DISPOSABLE=yes');
if (out) mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ executablePath, headless: true, args: ['--disable-webgl'] });
  try {
    for (const width of [360, 1280]) {
      const page = await browser.newPage({
        baseURL: base,
        viewport: { width, height: 850 },
        isMobile: width < 500,
        hasTouch: width < 500,
      });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.setDefaultTimeout(15000);
      const fits = async () =>
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.goto('/register');
      await page.locator('main input[type=text]').fill('Parts test');
      await page.locator('main input[type=email]').fill(randomUUID() + '@example.org');
      await page.locator('main input[type=password]').fill(randomUUID());
      await page.locator('main button[type=submit]').click();
      await page.waitForURL('**/catalog');
      const en = width > 500;
      await page.evaluate((en) => localStorage.setItem('dronelab_locale', en ? 'en' : 'ru'), en);
      await page.goto('/components');
      await page.getByRole('heading', { name: en ? 'Components' : 'Компоненты', exact: true }).waitFor();
      const part = page.locator('main article').filter({ hasText: 'CMP-CAM-4K' });
      await part.waitFor();
      await fits();
      if (out) await page.screenshot({ path: out + '/components-' + width + '.png' });
      await page.locator('main input[type=search]').fill('CMP-CAM-4K');
      assert.equal(await page.locator('main article').count(), 1);
      const link = part.locator('a');
      const id = new URL(await link.getAttribute('href'), base).searchParams.get('componentId');
      await link.click();
      await page.waitForURL(/\/customizer\?/);
      const camera = page.locator('.build-options').getByRole('combobox', { name: en ? /^Camera/ : /^Камера/ });
      assert.equal(await camera.inputValue(), id);
      await fits();
      await page.getByRole('button', { name: en ? 'Reset build' : 'Сбросить сборку' }).click();
      assert.equal(await camera.inputValue(), '');
      await camera.selectOption(id);
      await page
        .getByRole('button', { name: en ? 'Save build' : 'Сохранить сборку', exact: true })
        .click();
      const arena = page.locator('main a[href^="/arena?configId="]');
      await arena.waitFor();
      assert.equal(
        new URL(await arena.getAttribute('href'), base).searchParams.get('configId'),
        new URL(page.url()).searchParams.get('configId'),
      );
      assert.equal(await camera.inputValue(), id);
      await fits();
      assert.deepEqual(errors, []);
      console.log('PASS components, reset, restore, arena link', width);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
