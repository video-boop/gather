'use client'
import { useSyncExternalStore } from 'react'
const subscribe=()=>()=>{}
const browserZone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone
const serverZone=()=> 'UTC'
export function useBrowserTimezone(){ return useSyncExternalStore(subscribe,browserZone,serverZone) }
