import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { dayLabel, initials, lastSeenLabel, listLabel, timeLabel } from '../src/lib/format.ts';

const NOW = new Date(2026, 11, 16, 15, 30).getTime(); // Wednesday afternoon, local time
const at = (daysAgo, h, m = 0) => {
  const d = new Date(NOW);
  d.setDate(d.getDate() - daysAgo);
  d.setHours(h, m, 0, 0);
  return d.getTime();
};

describe('chat and delivery time labels', () => {
  beforeEach(() => mock.timers.enable({ apis: ['Date'], now: NOW }));
  afterEach(() => mock.timers.reset());

  it('uses a 12-hour clock', () => {
    assert.equal(timeLabel(at(0, 0, 5)), '12:05 AM');
    assert.equal(timeLabel(at(0, 9, 7)), '9:07 AM');
    assert.equal(timeLabel(at(0, 12, 0)), '12:00 PM');
    assert.equal(timeLabel(at(0, 23, 59)), '11:59 PM');
  });

  it('labels list items by how recent they are', () => {
    assert.equal(listLabel(at(0, 8, 15)), '8:15 AM');
    assert.equal(listLabel(at(1, 22)), 'Yesterday');
    assert.equal(listLabel(at(3, 10)), new Date(at(3, 10)).toLocaleDateString(undefined, { weekday: 'short' }));
    assert.equal(
      listLabel(at(20, 10)),
      new Date(at(20, 10)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    );
  });

  it('labels day headers', () => {
    assert.equal(dayLabel(at(0, 1)), 'Today');
    assert.equal(dayLabel(at(1, 23)), 'Yesterday');
    assert.match(dayLabel(at(5, 12)), /\w/);
  });

  it('describes when someone was last seen', () => {
    assert.equal(lastSeenLabel(undefined), 'offline');
    assert.equal(lastSeenLabel(NOW - 20_000), 'last seen just now');
    assert.equal(lastSeenLabel(NOW - 12 * 60_000), 'last seen 12m ago');
    assert.equal(lastSeenLabel(NOW - 5 * 3_600_000), 'last seen 5h ago');
    assert.equal(lastSeenLabel(at(1, 9)), 'last seen Yesterday');
  });

  it('makes initials with a fallback', () => {
    assert.equal(initials('Maya Chen'), 'MC');
    assert.equal(initials('kerry-ann lewis brown'), 'KL');
    assert.equal(initials('   '), '?');
  });
});

describe('ids', async () => {
  const { uid } = await import('../src/lib/id.ts');
  it('makes unique prefixed ids', () => {
    const ids = new Set(Array.from({ length: 200 }, () => uid('m')));
    assert.equal(ids.size, 200);
    for (const id of ids) assert.match(id, /^m[0-9a-z]+$/);
  });
});
