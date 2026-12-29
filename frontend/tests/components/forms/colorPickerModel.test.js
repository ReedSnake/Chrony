import { test } from 'vitest';
import assert from 'node:assert/strict';
import { normalizeHex, hexToHsv, hsvToHex } from '@/components/forms/colorPickerModel.js';

test('color picker round trips the Chrony palette and primary colors', () => {
  for (const hex of ['#F5BC5A', '#303030', '#8EB1D7', '#65A982', '#D68B85', '#A69BC8', '#FF0000', '#00FF00', '#0000FF', '#000000', '#FFFFFF']) {
    assert.equal(hsvToHex(hexToHsv(hex)), hex);
  }
});

test('HEX values are normalized and malformed values rejected', () => {
  assert.equal(normalizeHex('a1b2c3'), '#A1B2C3');
  assert.equal(normalizeHex('#2b4d6f'), '#2B4D6F');
  assert.equal(normalizeHex('#123'), null);
  assert.equal(normalizeHex('#12xy99'), null);
});

test('HSV respects hue boundaries and saturation/value ranges', () => {
  assert.equal(hsvToHex({h:360,s:1,v:1}), '#FF0000');
  assert.equal(hsvToHex({h:120,s:1,v:1}), '#00FF00');
  assert.equal(hsvToHex({h:240,s:1,v:1}), '#0000FF');
  assert.equal(hsvToHex({h:90,s:0,v:1}), '#FFFFFF');
  assert.equal(hsvToHex({h:90,s:2,v:-1}), '#000000');
});
