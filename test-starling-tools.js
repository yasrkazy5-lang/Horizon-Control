'use strict';
const assert = require('assert');
const { run } = require('./starling-tools');

async function main() {
  const calls = [];
  const control = { request: async (command) => { calls.push(command); return { ok: true, command }; } };

  await run(control, 'blocks', { x1: 0, y1: 1, z1: 2, x2: 2, y2: 3, z2: 4 });
  assert.strictEqual(calls.pop(), 'blocks 0 1 2 2 3 4');

  await run(control, 'find-block', { block: 'diamond_ore', radius: 24 });
  assert.strictEqual(calls.pop(), 'find-block diamond_ore 24');

  await run(control, 'click-slot', { slot: 5, right: true, shift: true });
  assert.strictEqual(calls.pop(), 'click-slot 5 right shift');

  await run(control, 'xp', { levels: 30 });
  assert.strictEqual(calls.pop(), 'xp 30');

  await run(control, 'enchant-item', {
    item: 'diamond_sword',
    enchants: [{ id: 'sharpness', level: 5 }, { id: 'unbreaking', level: 3 }]
  });
  assert.deepStrictEqual(calls.splice(-3), [
    'select diamond_sword',
    'enchant sharpness 5',
    'enchant unbreaking 3'
  ]);

  await assert.rejects(() => run(control, 'blocks', {
    x1: 0, y1: 0, z1: 0, x2: 100, y2: 100, z2: 100
  }), /10000/);
  await assert.rejects(() => run(control, 'find-block', { block: '../bad' }), /معرّف غير صالح/);
  await assert.rejects(() => run(control, 'xp', { levels: 100001 }), /خارج النطاق/);
  await assert.rejects(() => run(control, 'not-a-tool', {}), /غير مدعوم/);

  process.stdout.write('starling-tools tests passed\n');
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
