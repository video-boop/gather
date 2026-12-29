/** Convert wall-clock input in an explicit IANA timezone, rejecting DST gaps/overlaps. */
export function scheduleInstant(local: string, zone: string): string {
 if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) throw new Error('Choose a valid date and time.')
 const anchor = Date.parse(`${local}:00Z`)
 if (!Number.isFinite(anchor) || new Date(anchor).toISOString().slice(0,16)!==local) throw new Error('Choose a valid date and time.')
 const format = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23' })
 function wall(ms: number) {
  const p = Object.fromEntries(format.formatToParts(ms).map(p => [p.type,p.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`
 }
 const candidates = new Set<number>()
 for (const offset of [-86400000,0,86400000]) {
  const probe=anchor+offset
  const difference=Date.parse(wall(probe)+'Z')-probe
  const candidate=anchor-difference
  if (wall(candidate).slice(0,16)===local) candidates.add(candidate)
 }
 if (candidates.size!==1) throw new Error('This time is skipped or repeated by daylight saving. Choose another time.')
 return new Date([...candidates][0]).toISOString()
}
export function localSchedule(instant: string, zone: string): string {
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(instant)).map(p=>[p.type,p.value]))
 return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}
export function dailySchedule(start: string, time: string, zone: string, count: number): string[] {
 if (count<1 || count>60) throw new Error('Use between 1 and 60 posts per batch.')
 return Array.from({length:count},(_,i)=>{
  const day=new Date(`${start}T12:00:00Z`)
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0,10)!==start) throw new Error('Choose a valid start date.')
  day.setUTCDate(day.getUTCDate()+i)
  return scheduleInstant(`${day.toISOString().slice(0,10)}T${time}`,zone)
 })
}
