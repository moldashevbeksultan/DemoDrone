/* Playwright, disposable installation only. Supply QA_BASE, QA_ADMIN_EMAIL and QA_ADMIN_PASSWORD. */
const {chromium}=require('playwright');
const {randomUUID}=require('node:crypto');
const assert=require('node:assert/strict');
const env=process.env;
if(env.QA_DISPOSABLE!=='yes'||!env.QA_BASE||!env.QA_ADMIN_EMAIL||!env.QA_ADMIN_PASSWORD)
  throw Error('Set QA_DISPOSABLE=yes, QA_BASE and test teacher credentials');

async function run(browser) {
  const page=await browser.newPage({baseURL:env.QA_BASE,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const button=name=>page.getByRole('button',{name,exact:true});
  const width=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.goto('/register');
  await page.locator('input[type=text]').fill('Before Edit');
  await page.locator('input[type=email]').fill(randomUUID()+'@example.org');
  await page.locator('input[type=password]').fill(randomUUID());
  await page.locator('button[type=submit]').tap();
  await page.waitForURL('**/catalog');
  const product=await page.locator('main a[href^="/drones/"]').first().getAttribute('href');
  await page.goto('/profile');
  await page.locator('input[autocomplete=name]').fill('After Edit');
  await page.locator('main select').selectOption('en');
  await page.locator('main button[type=submit], main form button').first().tap();
  await page.getByText('Profile updated.').waitFor();
  assert.equal(await page.locator('.header-user').textContent(),'After Edit');
  await width();
  await page.reload();
  assert.equal(await page.locator('input[autocomplete=name]').inputValue(),'After Edit');
  await page.goto(product);
  await page.getByLabel('Rating').selectOption('4');
  const comment='Smooth flight '+randomUUID().slice(0,8);
  await page.getByLabel('Comment').fill(comment);
  await button('Submit for review').tap();
  await page.getByText('Review saved and awaiting approval.').waitFor();
  await width();

  const teacher=await browser.newPage({baseURL:env.QA_BASE,viewport:{width:390,height:844}});
  await teacher.goto('/login');
  await teacher.locator('input[type=email]').fill(env.QA_ADMIN_EMAIL);
  await teacher.locator('input[type=password]').fill(env.QA_ADMIN_PASSWORD);
  await teacher.locator('button[type=submit]').click();
  await teacher.waitForURL('**/catalog');
  await teacher.goto(product);
  const row=teacher.locator('article').filter({hasText:comment});
  await row.getByRole('button').click();
  await row.getByRole('button',{name:/Hide|Скрыть/}).waitFor();
  await page.reload();
  await page.getByText('Review published.').waitFor();
  await row.getByRole('button').click();
  await row.getByRole('button',{name:/Publish|Опубликовать/}).waitFor();
  await page.reload();
  await page.getByText('Review saved and awaiting approval.').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS profile, session header, RU/EN, review submission, publication and hiding at 390 px');
}
(async()=>{
  const browser=await chromium.launch({executablePath:env.QA_CHROME||undefined});
  try {await run(browser);} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
