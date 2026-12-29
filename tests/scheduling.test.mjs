import test from 'node:test'
import assert from 'node:assert/strict'
import {scheduleInstant,dailySchedule,localSchedule} from '../lib/scheduling.ts'
test('scheduled wall time converts using explicit timezone and round trips',()=>{
 assert.equal(scheduleInstant('2026-10-01T09:00','America/Los_Angeles'),'2026-10-01T16:00:00.000Z')
 assert.equal(localSchedule('2026-10-01T16:00:00.000Z','America/Los_Angeles'),'2026-10-01T09:00')
 assert.equal(scheduleInstant('2026-10-01T09:00','Asia/Kolkata'),'2026-10-01T03:30:00.000Z')
})
test('invalid dates and daylight-saving gaps or ambiguous times are rejected',()=>{
 for(const value of ['2026-02-30T09:00','2026-03-08T02:30','2026-11-01T01:30','bad']) assert.throws(()=>scheduleInstant(value,'America/Los_Angeles'))
})
test('daily batches keep local posting time across daylight saving',()=>{
 const dates=dailySchedule('2026-10-31','09:00','America/Los_Angeles',30)
 assert.equal(dates.length,30)
 assert.equal(dates[0],'2026-10-31T16:00:00.000Z')
 assert.equal(dates[1],'2026-11-01T17:00:00.000Z')
 assert.ok(dates.every(d=>localSchedule(d,'America/Los_Angeles').endsWith('T09:00')))
 for(const n of [0,61])assert.throws(()=>dailySchedule('2026-10-01','09:00','UTC',n))
})
