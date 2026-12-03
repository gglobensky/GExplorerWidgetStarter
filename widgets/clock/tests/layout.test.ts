import test from 'node:test'
import assert from 'node:assert/strict'
import { clockLayout, CLOCK_SIZES } from '../layout.ts'
import { resolveCalendarSelection } from '../calendarSelection.ts'

// 0.15.0: GEM Shell computes the size class from CLOCK_SIZES (its widgets/gemContext.ts sizeClassOf): the same rule here
const sizeOf = (w: number, h: number) => (w < CLOCK_SIZES.s.below.width || h < CLOCK_SIZES.s.below.height ? 's'
  : w >= CLOCK_SIZES.l.from.width && h >= CLOCK_SIZES.l.from.height ? 'l' : 'm')
const at = (w: number, h: number) => clockLayout(w, h, sizeOf(w, h))

test('responsive clock policy keeps every size decision at explicit boundaries', () => {
  assert.equal(sizeOf(169, 300), 's')
  assert.equal(sizeOf(170, 109), 's')
  assert.equal(sizeOf(170, 110), 'm')
  assert.equal(sizeOf(420, 270), 'l')
  assert.equal(at(420, 270).size, 'l')

  assert.equal(at(149, 200).pages.calendar, false)
  assert.equal(at(150, 72).pages.calendar, true)
  assert.equal(at(249, 200).pages.timers, false)
  assert.equal(at(250, 125).pages.timers, true)
  assert.equal(at(380, 175).compactStyledTimer, true)
  assert.equal(at(460, 330).richTimeTools, true)
  assert.equal(at(500, 379).timersPerPage, 2)
  assert.equal(at(500, 380).timersPerPage, 4)
  assert.equal(at(500, 540).timersPerPage, 6)
})

test('calendar selection prefers the newest data provider and avoids duplicate panel providers', () => {
  const data = [
    { key: 'work-1', widgetType: 'calendar.work' },
    { key: 'family-1', widgetType: 'calendar.family' },
  ]
  const panels = [
    { key: 'work-panel', widgetType: 'calendar.work' },
    { key: 'paper-panel', widgetType: 'calendar.paper' },
  ]
  assert.deepEqual(resolveCalendarSelection('latest', data, panels), { kind: 'data', key: 'family-1' })
  assert.deepEqual(resolveCalendarSelection('local', data, panels), { kind: 'local' })
  assert.deepEqual(resolveCalendarSelection('data:work-1', data, panels), { kind: 'data', key: 'work-1' })
  assert.deepEqual(resolveCalendarSelection('panel:paper-panel', data, panels), { kind: 'panel', key: 'paper-panel' })
  assert.deepEqual(resolveCalendarSelection('missing', data, panels), { kind: 'local' })
})

test('latest falls back to the newest unmatched legacy panel when no data provider exists', () => {
  const panels = [{ key: 'one', widgetType: 'calendar.one' }, { key: 'two', widgetType: 'calendar.two' }]
  assert.deepEqual(resolveCalendarSelection('latest', [], panels), { kind: 'panel', key: 'two' })
})
