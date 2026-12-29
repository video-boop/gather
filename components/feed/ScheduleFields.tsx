'use client'
import {useId} from 'react'
const zones=['UTC','America/Los_Angeles','America/Denver','America/Chicago','America/New_York','America/Phoenix','America/Anchorage','Pacific/Honolulu','America/Toronto','America/Vancouver','America/Sao_Paulo','Europe/London','Europe/Paris','Europe/Berlin','Africa/Johannesburg','Asia/Dubai','Asia/Kolkata','Asia/Singapore','Asia/Tokyo','Australia/Sydney','Pacific/Auckland']
export default function ScheduleFields({ value, zone, disabled, onChange, onZoneChange }: { value: string; zone: string; disabled?: boolean; onChange:(value:string)=>void; onZoneChange:(value:string)=>void }) {
 const id=useId()
 return <div className="schedule-fields"><label>Publish date and time<input type="datetime-local" defaultValue={value} disabled={disabled} onInput={e=>onChange(e.currentTarget.value)} /></label><label>Timezone<input list={id} value={zone} disabled={disabled} onChange={e=>onZoneChange(e.target.value)} placeholder="America/Los_Angeles"/><datalist id={id}>{zones.map(z=><option value={z} key={z}/>)}</datalist></label></div>
}
