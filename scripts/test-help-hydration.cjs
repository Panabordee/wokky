const assert = require('node:assert/strict');
const React = require('react');
const { renderToString } = require('react-dom/server');
const { FloatingDuckHelp } = require('../src/components/help-button.tsx');
const render = () => renderToString(React.createElement(FloatingDuckHelp, { onOpen() {} }));
assert.equal(render(), '');
let storageReads = 0;
global.window = {};
for (const storedValue of [null, '1']) {
  global.localStorage = { getItem() { storageReads++; return storedValue; } };
  assert.equal(render(), '', 'Initial markup must match SSR even when browser storage exists');
}
assert.equal(storageReads, 0, 'Initial hydration must use the server snapshot');
delete global.window;
delete global.localStorage;
console.log('HELP_INITIAL_HYDRATION_SNAPSHOT_PASSED');
