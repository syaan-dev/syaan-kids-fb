import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'

export default function Dashboard() {
  const [children, setChildren] = useState<any[]>([])
  const router = useRouter()

  useEffect(() => {
    fetch('/api/children').then(r => r.json()).then(j => {
      if (j.error) return router.push('/login')
      setChildren(j.children || [])
    })
  }, [])

  return (
    <main style={{padding: '2rem'}}>
      <h1>Dashboard</h1>
      <p>Children</p>
      <ul>
        {children.map(c => (
          <li key={c.id}>{c.firstName} {c.lastName} — DOB: {c.dob}</li>
        ))}
      </ul>
    </main>
  )
}
