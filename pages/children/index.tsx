import { useEffect, useState } from 'react'

export default function ChildrenPage() {
  const [children, setChildren] = useState<any[]>([])
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [dob, setDob] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/api/children').then(r => r.json()).then(j => {
      if (j.error) setError(j.error)
      else setChildren(j.children || [])
    })
  }, [])

  async function add(e: any) {
    e.preventDefault()
    const res = await fetch('/api/children', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ firstName, lastName, dob }) })
    const j = await res.json()
    if (!res.ok) return setError(j.error || 'create failed')
    setChildren(prev => [...prev, j.child])
    setFirstName(''); setLastName(''); setDob('')
  }

  return (
    <main style={{padding:'2rem'}}>
      <h1>Children</h1>
      {error && <p style={{color:'red'}}>{error}</p>}
      <form onSubmit={add} style={{marginBottom: '1rem'}}>
        <input placeholder="First name" value={firstName} onChange={e=>setFirstName(e.target.value)} />
        <input placeholder="Last name" value={lastName} onChange={e=>setLastName(e.target.value)} />
        <input placeholder="YYYY-MM-DD" value={dob} onChange={e=>setDob(e.target.value)} />
        <button type="submit">Add child</button>
      </form>
      <ul>
        {children.map(c=> (<li key={c.id}>{c.firstName} {c.lastName} — {c.dob}</li>))}
      </ul>
    </main>
  )
}
