const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { AVATAR_PRESETS, V2_AVATARS } = require('../src/lib/avatar-presets.ts');
const { isSavedAvatar, randomDefaultAvatar } = require('../src/lib/default-avatar.ts');
assert.equal(V2_AVATARS.length, 22);
assert.equal(new Set(AVATAR_PRESETS.map(preset => preset.id)).size, AVATAR_PRESETS.length);
for (const preset of AVATAR_PRESETS) {
  assert.ok(preset.src.startsWith('/brand/'));
  assert.ok(fs.existsSync(path.join(__dirname, '../public', preset.src)));
  assert.equal(isSavedAvatar('preset:' + preset.id), true);
}
assert.equal(isSavedAvatar('preset:unknown'), false);
assert.equal(isSavedAvatar('https://outside.example/avatar.png'), false);
assert.equal(isSavedAvatar('avatars/my-avatar.png'), true);
assert.equal(isSavedAvatar(null), false);
const randomAvatar = randomDefaultAvatar();
assert.ok(V2_AVATARS.some(preset => 'preset:' + preset.id === randomAvatar));
console.log('ALL_22_V2_ASSETS_AND_RANDOM_DEFAULT_ALLOWLIST_PASSED');
