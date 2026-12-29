'use client'

import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}
const clientSnapshot = () => true
const serverSnapshot = () => false

export default function LocalEventTime({ value }: { value: string }) {
  const inBrowser = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot)
  const date = new Date(value)
  return <time dateTime={value}>{date.toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit',
    timeZoneName: 'short', ...(inBrowser ? {} : { timeZone: 'UTC' }),
  })}</time>
}
