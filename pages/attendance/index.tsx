import { useEffect, useState } from 'react'

export default function AttendancePage(){
  const [children, setChildren] = useState<any[]>([])
  const [attendance, setAttendance] = useState<any[]>([])
  const [error, setError] = useState('')
  const today = new Date().toISOString().slice(0,10)

  useEffect(()=>{
    fetch('/api/children').then(r=>r.json()).then(j=>{
      if (j.error) setError(j.error)
      else setChildren(j.children || [])
    })
    fetch(`/api/attendance?date=${today}`).then(r=>r.json()).then(j=>{
      if (j.error) setError(j.error)
      else setAttendance(j.attendance || [])
    })
  }, [])

  async function exportCSV(){
    try{
      const res = await fetch(`/api/attendance_export?date=${today}`)
      if (!res.ok) return setError('Export failed')
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `attendance-${today}.csv`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    }catch(e){
      setError('Export failed')
    }
  }

  async function mark(childId: string, status: string){
    const res = await fetch('/api/attendance', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ childId, status }) })
    const j = await res.json()
    if (!res.ok) return setError(j.error || 'failed')
    setAttendance(prev => {
      const filtered = prev.filter(a=> a.childId !== childId)
      return [...filtered, j.attendance]
    })
  }

  function getStatus(childId: string){
    const r = attendance.find(a=> a.childId === childId)
    return r ? r.status : 'unknown'
  }

  return (
    <main style={{padding:'2rem'}}>
      <div style={{display:'flex', alignItems:'center', gap:'1rem'}}>
        <h1>Attendance — {today}</h1>
        <button onClick={() => exportCSV()} style={{marginLeft:'0.5rem'}}>Export CSV</button>
      </div>
      {error && <p style={{color:'red'}}>{error}</p>}
      <ul>
        {children.map(c=> (
          <li key={c.id} style={{marginBottom:'0.5rem'}}>
            {c.firstName} {c.lastName} — {c.dob} — Status: <strong>{getStatus(c.id)}</strong>
            <div style={{display:'inline-block', marginLeft:'1rem'}}>
              <button onClick={()=>mark(c.id,'present')}>Present</button>
              <button onClick={()=>mark(c.id,'absent')} style={{marginLeft:'0.5rem'}}>Absent</button>
            </div>
          </li>
        ))}
      </ul>
    </main>
  )
}
