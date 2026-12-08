import test from 'node:test';
import assert from 'node:assert/strict';
import { FlightControls, gatePosition, ThumbSticks } from '../../arena-engine/src/course.ts';

test('dual sticks capture independently, clamp diagonal motion and spring back', () => {
  const sticks=new ThumbSticks();
  sticks.press('left',1);
  sticks.press('right',2);
  sticks.move(1,-1,-1);
  sticks.move(2,0.05,-2);
  assert.ok(sticks.value().yaw > 0.7 && sticks.value().ascend > 0.7);
  assert.equal(sticks.value().throttle,1);
  assert.equal(sticks.value().strafe,0);
  sticks.release(1);
  assert.equal(sticks.value().yaw,0);
  assert.equal(sticks.value().ascend,0);
  assert.equal(sticks.value().throttle,1);
  sticks.press('right',3);
  sticks.move(3,1,0);
  assert.equal(sticks.value().strafe,0);
  sticks.move(2,1,0);
  assert.equal(sticks.value().strafe,1);
  sticks.move(2,0.02,0.04);
  assert.equal(sticks.value().strafe,0);
  sticks.toggleBoost();
  assert.equal(sticks.value().boost,true);
  sticks.reset();
  assert.deepEqual(sticks.value(),{yaw:0,ascend:0,throttle:0,strafe:0,boost:false});
});

test('multiple fingers, cancellation and loss of focus release their axes', () => {
  const controls = new FlightControls();
  controls.press(1,'forward');
  controls.press(2,'left');
  controls.press(3,'boost');
  assert.deepEqual(controls.value(), {throttle:1,yaw:1,ascend:0,boost:true});
  controls.release(2);
  assert.equal(controls.value().yaw,0);
  assert.equal(controls.value().throttle,1);
  controls.reset();
  assert.deepEqual(controls.value(), {throttle:0,yaw:0,ascend:0,boost:false});
});

test('first course can be completed with one held button and differs from canyon', () => {
  for (let i=1;i<=8;i++) {
    assert.deepEqual(gatePosition('training-field',i),[0,3,-22*i]);
    assert.notDeepEqual(gatePosition('neon-canyon',i),gatePosition('training-field',i));
  }
});
