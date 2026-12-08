/* Run with Playwright on a disposable lesson DB. Chrome emulation only. */
const { chromium } = require('playwright');
const { randomUUID } = require('node:crypto');
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const base = process.env.QA_BASE;
if (!base || process.env.QA_DISPOSABLE !== 'yes') throw Error('Set QA_BASE and QA_DISPOSABLE=yes');
const output = process.env.QA_SCREENSHOTS;
if (output) mkdirSync(output,{recursive:true});

async function run(browser) {
  const context = await browser.newContext({baseURL:base,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const external = [], exceptions = [], scripts = [];
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (/^https?:$/.test(url.protocol) && url.origin !== new URL(base).origin) {
      external.push(url.origin);
      return route.abort();
    }
    return route.continue();
  });
  const page = await context.newPage();
  page.on('pageerror',e=>exceptions.push(e.message));
  page.on('response',r=>{if (r.request().resourceType()==='script') scripts.push(r.url());});
  page.on('console',m=>{if(m.type()==='error') console.warn('browser',m.text().slice(0,180));});
  const button = name => page.getByRole('button',{name,exact:true});
  const shot = name => output && page.screenshot({path:output+'/'+name+'.png'});
  async function width(name) {
    const [doc,view] = await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
    assert.equal(doc,view,name+' overflow '+doc+'/'+view);
    console.log('width',name,doc);
  }
  await page.goto('/catalog');
  await page.locator('main a[href^="/drones/"]').first().waitFor();
  assert.ok(!scripts.some(s=>/three|DroneScene3D|ArenaPage|CustomizerPage/i.test(s)));
  await width('catalog');
  assert.equal(await page.locator('#navigation').count(),0);
  await button('Меню').tap();
  await page.locator('#navigation a[href="/"]').tap();
  await page.locator('main h1').waitFor();
  assert.equal(await page.locator('#navigation').count(),0);
  await width('home');
  await button('Switch to English').tap();
  await page.locator('html[lang=en]').waitFor();
  await shot('home-390');
  await page.setViewportSize({width:1280,height:850});
  await page.locator('#navigation').waitFor();
  await width('desktop');
  await shot('home-desktop');
  await page.setViewportSize({width:390,height:844});
  await page.goto('/register');
  await page.locator('input[type=text]').fill('Touch Pilot');
  await page.locator('input[type=email]').fill(randomUUID()+'@example.org');
  await page.locator('input[type=password]').fill(randomUUID());
  await page.locator('button[type=submit]').tap();
  await page.waitForURL('**/catalog');
  const sorted = page.waitForResponse(r=>r.url().includes('sort=priceDesc'));
  await page.locator('main select').selectOption('priceDesc');
  const prices = (await (await sorted).json()).content.map(d=>d.basePrice);
  assert.deepEqual(prices,[...prices].sort((a,b)=>b-a));
  await page.goto('/arena');
  await button('Start flight').tap();
  await page.locator('.flight-view canvas').waitFor();
  await width('arena');
  await shot('arena-390');
  const cdp = await context.newCDPSession(page);
  const touch = (type, touchPoints=[]) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  async function point(side,id) {
    const box=await page.locator('[data-stick='+side+']').boundingBox();
    const viewport=page.viewportSize();
    assert.ok(box && box.width>=100 && box.y>=0 && box.y+box.height<=viewport.height);
    return {id,x:box.x+box.width/2,y:box.y+box.height*.14};
  }
  const left=await point('left',1), right=await point('right',2);
  await touch('touchStart',[left,right]);
  await page.waitForFunction(()=>[...document.querySelectorAll('.stick-cap')].every(cap=>parseFloat(cap.style.top)<20));
  await touch('touchEnd');
  await page.waitForFunction(()=>[...document.querySelectorAll('.stick-cap')].every(cap=>parseFloat(cap.style.top)===50));
  await page.setViewportSize({width:844,height:390});
  await point('left',1);
  await point('right',2);
  await shot('arena-landscape');
  await page.locator('.flight-actions [aria-pressed]').tap();
  assert.equal(await page.locator('.flight-actions [aria-pressed]').getAttribute('aria-pressed'),'true');
  await button('Stop').tap();
  await page.setViewportSize({width:390,height:844});
  await button('Start flight').tap();
  await page.locator('.flight-view canvas').waitFor();
  await touch('touchStart',[await point('right',1)]);
  try {
    await page.getByText(/Flight saved. Your alias/).waitFor({timeout:60000});
  } finally {
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  await page.locator('.flight-row').first().waitFor();
  console.log('touch flight saved under alias');
  const desktop=await browser.newPage({baseURL:base,viewport:{width:1280,height:850}});
  await desktop.goto('/arena');
  await desktop.getByRole('button',{name:'Начать полёт'}).click();
  await desktop.locator('.flight-pad').waitFor();
  await desktop.keyboard.down('w');
  await desktop.getByText(/Кольца [1-4]\/4/).waitFor({timeout:45000});
  await desktop.keyboard.up('w');
  await desktop.close();
  console.log('desktop keyboard passed first gate');
  await page.addInitScript(()=>{
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type,...args) {
      return type.includes('webgl') ? null : original.call(this,type,...args);
    };
  });
  await page.goto('/arena');
  await button('Start flight').tap();
  await page.getByText(/3D arena is unavailable/).waitFor();
  const drones = await (await context.request.get('/api/v1/drones?customizable=true')).json();
  const drone = drones.content.find(d=>d.stockQty>0);
  await page.goto('/customizer?droneId='+drone.id);
  await page.getByText(/3D unavailable/).waitFor();
  await width('customizer');
  await shot('customizer-no-webgl');
  await page.getByLabel('Build name').fill('Touch fallback '+randomUUID().slice(0,8));
  await button('Save build').tap();
  await page.getByText('Saved in my builds').waitFor();
  await button('Add to cart').tap();
  await page.waitForURL('**/cart');
  await width('cart');
  console.log('no WebGL: saved build and added to cart');
  assert.deepEqual(external,[]);
  assert.deepEqual(exceptions,[]);
  console.log('PASS Chrome emulation with external origins blocked');
}

(async()=>{
  const browser = await chromium.launch({executablePath:process.env.QA_CHROME || undefined,headless:true,
    args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
  try { await run(browser); } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
