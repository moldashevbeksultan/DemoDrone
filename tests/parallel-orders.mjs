// Disposable database only. Two shoppers compete for the remaining stock, then a small classroom orders.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const base = process.env.QA_BASE;
if (!base || process.env.QA_DISPOSABLE !== 'yes') throw Error('Requires disposable database');
const group = randomUUID().slice(0, 8);
async function call(path, token, body, allowed = [200, 201], key) {
  const res = await fetch(base + '/api/v1' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: body && JSON.stringify(body),
  });
  const raw = await res.text();
  const data = raw ? JSON.parse(raw) : {};
  assert.ok(allowed.includes(res.status), path + ' ' + res.status + ' ' + data.message);
  return { data, status: res.status };
}
const register = async (i) =>
  (
    await call('/auth/register', null, {
      email: group + i + '@example.test',
      fullName: 'Group ' + group + ' ' + i,
      password: randomUUID(),
    })
  ).data.accessToken;
const teacher = (
  await call('/auth/login', null, {
    email: process.env.DRONELAB_ADMIN_EMAIL,
    password: process.env.DRONELAB_ADMIN_PASSWORD,
  })
).data.accessToken;
const list = async () => (await call('/admin/inventory', teacher)).data.content;
const d = (await list()).find((x) => x.sku === 'DL-CINE-X1');
if (d.stock === 0) {
  await call('/admin/inventory/DRONE/' + d.id + '/replenish', teacher, {amount: 12, expectedStock: 0});
  d.stock = (await list()).find(x => x.id === d.id).stock;
}
assert.ok(d.stock > 0 && d.stock <= 99);
const people = await Promise.all([register('one'), register('two')]);
await Promise.all(people.map((t) => call('/cart/items', t, { droneId: d.id, quantity: d.stock })));
const result = await Promise.all(people.map((t) => call('/orders', t, {}, [201, 409], randomUUID())));
assert.deepEqual(result.map((x) => x.status).sort(), [201, 409]);
const loser = people[result.findIndex((x) => x.status === 409)];
assert.equal((await call('/cart', loser)).data.items[0].quantity, d.stock);
assert.equal((await call('/orders', loser)).data.length, 0);
assert.equal((await list()).find((x) => x.id === d.id).stock, 0);
const path = '/admin/inventory/DRONE/' + d.id + '/replenish';
await call(path, loser, { amount: 1, expectedStock: 0 }, [403]);
await call(path, teacher, { amount: d.stock + 12, expectedStock: 0 });
await call(path, teacher, { amount: 1, expectedStock: 0 }, [409]);
const students = [];
for (let i = 0; i < 12; i += 3) students.push(...(await Promise.all([0, 1, 2].map((n) => register(i + n)))));
await Promise.all(students.map((t) => call('/cart/items', t, { droneId: d.id })));
const begin = Date.now();
const ids = await Promise.all(
  students.map(async (t) => (await call('/orders', t, {}, [201], randomUUID())).data.id),
);
const ms = Date.now() - begin;
assert.equal(new Set(ids).size, 12);
assert.equal((await list()).find((x) => x.id === d.id).stock, d.stock);
await Promise.all(
  students.map(async (t, i) => {
    const h = (await call('/orders', t)).data;
    assert.equal(h.length, 1);
    assert.equal(h[0].id, ids[i]);
  }),
);
console.log({ group, competition: result.map((r) => r.status), parallelOrders: ids.length, elapsedMs: ms });

