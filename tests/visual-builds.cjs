// Use only on an isolated lesson server. Creates a disposable student.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { QA_BASE: base, QA_SCREENSHOTS: out, QA_CHROME: executablePath } = process.env;
if (!base || process.env.QA_DISPOSABLE !== 'yes') throw Error('Use a disposable installation');
(async () => {
  const safari = process.argv.includes('--webkit');
  const browser = await (safari ? webkit : chromium).launch(
    safari ? {} : { executablePath, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] },
  );
  try {
    const page = await browser.newPage({
      baseURL: base,
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(30000);
    await page.goto('/register');
    await page.locator('main input[type=text]').fill('Visual QA');
    await page.locator('main input[type=email]').fill(randomUUID() + '@example.org');
    await page.locator('main input[type=password]').fill(randomUUID());
    await page.locator('main button[type=submit]').click();
    await page.waitForURL('**/catalog');
    await page.locator('a[href^="/drones/"] svg').first().waitFor();
    const models = (await (await page.request.get('/api/v1/drones?size=100')).json()).content;
    const counts = new Map();
    for (const d of models) counts.set(d.categorySlug, 1 + (counts.get(d.categorySlug) || 0));
    assert.equal(counts.size, 8);
    assert.ok([...counts.values()].every((n) => n >= 3));
    const baseDrone = models.find((d) => d.sku === 'DL-INSP-S2');
    const schema = await (
      await page.request.get('/api/v1/drones/' + baseDrone.id + '/customizer-schema')
    ).json();
    assert.ok(schema.compatibleBuildCount > 1000);
    await page.goto('/customizer?droneId=' + baseDrone.id);
    const preview = page.locator('.build-preview');
    await preview.waitFor();
    const canvas = preview.locator('canvas');
    if (!safari) await canvas.waitFor();
    const snap = async (name) => {
      await page.waitForTimeout(500);
      return preview.screenshot(
        out ? { path: out + '/' + (safari ? 'webkit' : 'chrome') + name + '.png' } : {},
      );
    };
    let last = await snap('base');
    for (const sku of ['CMP-FRAME-FOLD', 'CMP-CAM-8K', 'CMP-PROP-TRI', 'CMP-BAT-PLUS', 'CMP-GUARD-PRO']) {
      const c = schema.components.find((x) => x.sku === sku);
      await page
        .locator('select')
        .filter({ has: page.locator('option[value="' + c.id + '"]') })
        .selectOption(c.id);
      const next = await snap(sku);
      assert.ok(!next.equals(last), 'unchanged preview ' + sku);
      last = next;
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (out) await page.screenshot({ path: out + '/editor-' + (safari ? 'webkit' : 'chrome') + '.png' });
    assert.deepEqual(errors, []);
    console.log(
      'PASS catalog, live preview and mobile width',
      safari ? 'WebKit' : 'Chromium',
      (await canvas.count()) ? 'WebGL' : 'SVG',
      schema.compatibleBuildCount,
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
