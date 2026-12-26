// Run with node --test timer.test.mjs (Node 24).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('index.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function element(){
  const classes = new Set();
  return {
    value: '', children: [], style: { setProperty(){} }, appendChild(){},
    classList: {
      add: name => classes.add(name), remove: name => classes.delete(name),
      contains: name => classes.has(name),
      toggle(name, on){ if (on) classes.add(name); else classes.delete(name); }
    },
    addEventListener(type, handler){ this[type] = handler; }
  };
}

for (const action of ['finishEarlyBtn', 'giveUpBtn', 'startBtn', 'normal expiry']) {
  test(`Timer prompt: ${action} at zero`, t => {
    const clock = t.mock.timers;
    clock.enable({ apis: ['Date', 'setInterval', 'setTimeout'] });
    const ui = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m => [m[1], element()]));
    const storage = new Map();
    runInNewContext(script, {
      Date, setInterval, clearInterval, setTimeout, clearTimeout, Blob,
      window: { matchMedia: () => ({ matches: false }), scrollTo(){} },
      document: { getElementById: id => ui[id], createElement: element },
      localStorage: { getItem: key => storage.get(key), setItem: (k, v) => storage.set(k, v) },
      navigator: { sendBeacon: () => true }, fetch: async () => { throw Error('offline'); }
    });
    ui.taskInput.value = 'Write the report';
    ui.taskInput.input();
    ui.shrinkBtn.click();
    ui.startBtn.click();
    for (let elapsed = 0; elapsed < 60000; elapsed += 250) clock.tick(250);
    assert.equal(ui.tNum.textContent, 0);
    if (action === 'giveUpBtn') ui.giveUpBtn.click(); // arm Stop
    clock.tick(100);
    if (action !== 'normal expiry') ui[action].click();
    clock.tick(320);
    assert.equal(ui.askOverlay.classList.contains('show'), action === 'normal expiry');
    assert.equal(ui.timerOverlay.classList.contains('show'), action === 'startBtn');
    if (action === 'finishEarlyBtn') {
      const saved = JSON.parse(storage.get('onething_v1'));
      assert.equal(saved.total, 1);
      assert.equal(saved.items.length, 1);
    } else assert.equal(storage.size, 0);
  });
}
