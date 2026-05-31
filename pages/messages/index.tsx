import { useEffect, useState } from 'react'

export default function MessagesPage(){
  const [messages, setMessages] = useState<any[]>([])
  const [toEmail, setToEmail] = useState('guardian1@example.com')
  const [subject, setSubject] = useState('')
  const [text, setText] = useState('')
  const [error, setError] = useState('')

  useEffect(()=>{
    fetch('/api/messages').then(r=>r.json()).then(j=>{
      if (j.messages) setMessages(j.messages)
    })
  },[])

  async function send(e:any){
    e.preventDefault()
    const res = await fetch('/api/messages', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ toEmail, subject, text }) })
    const j = await res.json()
    if (!res.ok) return setError(j.error || 'send failed')
    setMessages(prev=>[...prev, j.message])
    setText('')
    setSubject('')
  }

  async function markRead(id:string){
    await fetch('/api/messages', { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ id, action: 'mark_read' }) })
    setMessages(prev=> prev.map(m=> m.id===id ? {...m, readBy: [...(m.readBy||[]), 'me']} : m))
  }

  return (
    <main style={{padding:'2rem'}}>
      <h1>Messages</h1>
      {error && <p style={{color:'red'}}>{error}</p>}
      <section style={{marginBottom:'1rem'}}>
        <h2>Compose</h2>
        <form onSubmit={send}>
          <div><label>To (comma-separated emails)</label><input value={toEmail} onChange={e=>setToEmail(e.target.value)} style={{width:'100%'}}/></div>
          <div><label>Subject</label><input value={subject} onChange={e=>setSubject(e.target.value)} style={{width:'100%'}}/></div>
          <div><label>Message</label><textarea value={text} onChange={e=>setText(e.target.value)} style={{width:'100%'}}/></div>
          <button type="submit">Send</button>
        </form>
      </section>
      <section>
        <h2>Inbox / Sent</h2>
        <ul>
          {messages.map(m=> (
            <li key={m.id} style={{marginBottom:'1rem'}}>
              <div><strong>{m.subject || '(no subject)'}</strong></div>
              <div>From: {m.fromUser?.name || m.from}</div>
              <div>To: {m.toUsers?.map((u:any)=>u.email).join(', ')}</div>
              <div>{m.text}</div>
              <div>Read by: {(m.readBy||[]).length}</div>
              <button onClick={()=>markRead(m.id)}>Mark read</button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
