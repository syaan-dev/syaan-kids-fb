import { useState } from 'react'

export default function NotificationsPage(){
  const [status, setStatus] = useState('')

  async function subscribe(){
    if (!('serviceWorker' in navigator)) return setStatus('Service worker not supported')
    try {
      const reg = await navigator.serviceWorker.register('/sw.js')
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_KEY || '') })
      const res = await fetch('/api/notifications/subscribe', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ subscription: sub }) })
      if (!res.ok) throw new Error('subscribe failed')
      setStatus('subscribed')
    } catch (e:any) {
      setStatus('error: ' + e.message)
    }
  }

  async function sendTest(){
    const res = await fetch('/api/notifications/send', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ title: 'Test', body: 'This is a test notification', toRole: 'guardian' }) })
    const j = await res.json()
    if (!res.ok) setStatus('send failed')
    else setStatus('sent: ' + JSON.stringify(j.results || j))
  }

  return (
    <main style={{padding:'2rem'}}>
      <h1>Notifications</h1>
      <p>Status: {status}</p>
      <button onClick={subscribe}>Subscribe to push</button>
      <button onClick={sendTest} style={{marginLeft: '1rem'}}>Send test to guardians</button>
    </main>
  )
}

function urlBase64ToUint8Array(base64String: string) {
  if (!base64String) return new Uint8Array()
  const padding = '='.repeat((4 - base64String.length % 4) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}
