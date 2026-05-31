import { useEffect, useState } from 'react'

export default function GuardianPage() {
  const [children, setChildren] = useState<any[]>([])
  const [attendanceMap, setAttendanceMap] = useState<Record<string, any>>({})
  const today = new Date().toISOString().slice(0, 10)

  useEffect(() => {
    fetch('/api/guardian/children').then(r => r.json()).then(j => {
      setChildren(j.children || [])
    })
    fetch(`/api/attendance?date=${today}`).then(r => r.json()).then(j => {
      const map: Record<string, any> = {}
      (j.attendance || []).forEach((a: any) => { map[a.childId] = a })
      setAttendanceMap(map)
    })
  }, [])

  return (
    <main style={{padding: '2rem'}}>
      <h1>Guardian Dashboard</h1>
      <p>Your children:</p>
      <ul>
        {children.map(c => (
          <li key={c.id} style={{marginBottom:'0.5rem'}}>
            <strong>{c.firstName} {c.lastName}</strong> — DOB: {c.dob}
            <div>Today's attendance: <strong>{attendanceMap[c.id]?.status || 'unknown'}</strong></div>
            <div>Allergies: {c.allergies || '—'}</div>
          </li>
        ))}
      </ul>
    </main>
  )
}
