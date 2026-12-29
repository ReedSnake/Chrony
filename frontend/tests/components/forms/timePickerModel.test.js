import { test } from 'vitest';
import assert from 'node:assert/strict';
import { timeParts, timeKey, formatPickerTime, setPickerHour, setPickerMinute, setPickerPeriod } from '@/components/forms/timePickerModel.js';

test('24-hour picker preserves hour and exact minutes', () => {
  assert.deepEqual(timeParts('23:59'), { hour: 23, minute: 59 });
  assert.equal(setPickerHour('23:59', 0), '00:59');
  assert.equal(setPickerMinute('23:01', 7), '23:07');
  assert.equal(timeKey(1, 2), '01:02');
  assert.equal(formatPickerTime('23:59'), '23:59');
});

test('12-hour picker preserves period, including midnight and noon', () => {
  assert.equal(formatPickerTime('00:04', '12h'), '12:04 AM');
  assert.equal(formatPickerTime('12:04', '12h'), '12:04 PM');
  assert.equal(setPickerHour('23:59', 12, '12h'), '12:59');
  assert.equal(setPickerHour('04:59', 12, '12h'), '00:59');
  assert.equal(setPickerPeriod('00:59', true), '12:59');
  assert.equal(setPickerPeriod('12:59', false), '00:59');
});

test('missing or invalid clock values safely default to midnight', () => {
  assert.deepEqual(timeParts(''), { hour: 0, minute: 0 });
  assert.deepEqual(timeParts('24:60'), { hour: 0, minute: 0 });
});
