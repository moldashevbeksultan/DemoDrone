import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const base = process.env.DRONE_TEST_URL;
test('private flights, per-track results and public aliases', { skip: !base && 'Set DRONE_TEST_URL to a disposable lesson server URL' }, async () => {
  async function request(path, token, body, expected = 200) {
    const response = await fetch(base + '/api/v1' + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
      body: JSON.stringify(body)
    });
    const data = await response.json();
    assert.equal(response.status, expected, JSON.stringify(data));
    return data;
  }
  const register = () => request('/auth/register', null, {
    email: randomUUID() + '@example.org', password: randomUUID(), fullName: 'Private Student', platform: 'WEB'
  }, 201);
  const [a,b] = await Promise.all([register(),register()]);
  const run = {trackSlug:'training-field', gameMode:'FLIGHT_TEST', score:1000, lapTimeMs:12000, checkpointsPassed:4, clientPlatform:'WEB'};
  const saved = await request('/arena/sessions', a.accessToken, run, 201);
  assert.match(saved.pilotName, /^Pilot-[a-f0-9]{12}$/);
  await request('/arena/sessions', a.accessToken, {...run, configurationId:randomUUID()},404);
  await request('/arena/sessions', a.accessToken, {...run, clientPlatform:a.user.email},400);
  await request('/arena/sessions', b.accessToken, {...run,trackSlug:'neon-canyon'},201);
  const history = '/arena/sessions?trackSlug=training-field';
  assert.equal((await request(history,a.accessToken)).length,1);
  assert.deepEqual(await request(history,b.accessToken),[]);
  const board = slug => request('/arena/tracks/'+slug+'/leaderboard?gameMode=FLIGHT_TEST');
  const rows = await board('training-field');
  assert.ok(rows.some(row=>row.pilotName===saved.pilotName));
  assert.ok(!(await board('neon-canyon')).some(row=>row.pilotName===saved.pilotName));
  assert.doesNotMatch(JSON.stringify(rows),/@|Private Student|userId|configurationId/);
});
