// Run only against a disposable local DB. Creates synthetic users and consumes test inventory.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const base = process.env.QA_BASE;
if (!base || process.env.QA_DISPOSABLE !== 'yes')
  throw Error('Set QA_BASE and QA_DISPOSABLE=yes on an isolated test installation');
const run = randomUUID().slice(0, 8);
async function api(path, token, body, status = 200, method = body ? 'POST' : 'GET', key) {
  const response = await fetch(base + '/api/v1' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json().catch(() => null);
  assert.ok(
    [status].flat().includes(response.status),
    method + ' ' + path + ' expected ' + status + ' got ' + response.status + ' ' + result?.message,
  );
  return result;
}
const student = async (n) =>
  (
    await api(
      '/auth/register',
      null,
      {
        email: run + n + '@example.test',
        fullName: 'Lesson ' + run + n,
        password: randomUUID(),
        platform: 'WEB',
      },
      201,
    )
  ).accessToken;
const [a, b] = await Promise.all([student('A'), student('B')]);
const drones = (await api('/drones?size=100')).content;
const d = drones.find((x) => x.name.includes('CineVision'));
assert.equal((await api('/drones/' + d.slug)).id, d.id);
const schema = await api('/drones/' + d.id + '/customizer-schema');
const c = schema.components.find((x) => x.slot === 'CAMERA_GIMBAL') ?? schema.components[0];
const body = {
  baseDroneId: d.id,
  title: 'Manual ' + run,
  colorScheme: { hull: schema.colors[0].code, led: '#00f0ff' },
  selectedComponents: [{ slotKey: c.slot, componentId: c.id }],
};
const manual = await api('/configurations', a, body, 201);
assert.equal((await api('/configurations/' + manual.id, a)).title, body.title);
await api('/configurations/' + manual.id, b, null, [403, 404]);
for (const path of ['/cart/items', '/favorites'])
  await api(path, b, { configurationId: manual.id }, [403, 404]);
const ai = await api('/ai/generate', b, { prompt: 'Учебный дрон для киносъёмки', budgetLimit: 5000 });
assert.ok(ai.selectedComponents.length > 0);
assert.equal((await api('/configurations/' + ai.configurationId, b)).baseDroneId, ai.baseDroneId);
await api('/cart/items', a, { configurationId: manual.id }, 201);
assert.equal((await api('/cart', b)).items.length, 0);
await api('/cart/items', b, { configurationId: ai.configurationId }, 201);
const item = (await api('/cart', a)).items[0];
await api('/cart/items/' + item.id, a, { quantity: 2 }, [200, 204], 'PATCH');
assert.equal((await api('/cart', a)).totalAmount, 2 * manual.calculatedPrice);
await api('/orders', a, { expectedTotal: 0 }, 409, 'POST', randomUUID());
assert.equal((await api('/cart', a)).items.length, 1);
const key = randomUUID();
const order = (t) => api('/orders', t, { paymentMethod: 'DEMO' }, [200, 201], 'POST', key);
const [one, two, retry] = await Promise.all([order(a), order(b), order(a)]);
assert.equal(one.id, retry.id);
assert.notEqual(one.id, two.id);
assert.equal(one.totalAmount, 2 * manual.calculatedPrice);
for (const [t, o] of [
  [a, one],
  [b, two],
]) {
  assert.equal((await api('/cart', t)).items.length, 0);
  const history = await api('/orders', t);
  assert.equal(history.length, 1);
  assert.equal(history[0].id, o.id);
  assert.ok(history[0].items[0].snapshot.selectedComponents.length);
}
await api('/admin/orders', a, null, 403);
const admin = (
  await api('/auth/login', null, {
    email: process.env.DRONELAB_ADMIN_EMAIL,
    password: process.env.DRONELAB_ADMIN_PASSWORD,
  })
).accessToken;
for (const o of [one, two]) {
  const detail = await api('/admin/orders/' + o.id, admin);
  assert.equal(detail.totalAmount, o.totalAmount);
  assert.ok(detail.items[0].snapshot.selectedComponents[0].name);
  await api(
    '/admin/orders/' + o.id + '/status',
    admin,
    { status: 'CONFIRMED', expectedStatus: 'PENDING' },
    [200, 204],
    'PATCH',
  );
  assert.equal((await api('/admin/orders/' + o.id, admin)).status, 'CONFIRMED');
}
assert.equal((await api('/admin/students?q=' + run, admin)).totalElements, 2);
assert.equal((await api('/orders', a))[0].status, 'CONFIRMED');
console.log(
  JSON.stringify({
    run,
    orders: [one.orderNumber, two.orderNumber],
    totals: [one.totalAmount, two.totalAmount],
  }),
);
