import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import path from 'path'
import { verifyToken } from '../../lib/auth'

const ATT_PATH = path.join(process.cwd(), 'data', 'attendance.json')
const CHILD_PATH = path.join(process.cwd(), 'data', 'children.json')

function readAttendance() {
  const raw = fs.readFileSync(ATT_PATH, 'utf-8')
  return JSON.parse(raw || '[]')
}
function readChildren() {
  const raw = fs.readFileSync(CHILD_PATH, 'utf-8')
  return JSON.parse(raw || '[]')
}

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const cookie = req.headers.cookie
  if (!cookie) return res.status(401).json({ error: 'not authenticated' })
  const m = cookie.match(/token=([^;]+)/)
  const token = m ? m[1] : null
  if (!token) return res.status(401).json({ error: 'not authenticated' })
  const payload: any = verifyToken(token as string)
  if (!payload) return res.status(401).json({ error: 'invalid token' })
  if (req.method !== 'GET') return res.status(405).end()

  const date = (req.query.date as string) || new Date().toISOString().slice(0,10)
  const attendance = readAttendance().filter((a:any)=> a.date === date)
  const children = readChildren()

  // Build CSV header
  const header = ['childId','firstName','lastName','date','status','actorId','timestamp']
  const rows: string[] = [header.join(',')]

  const attMap: Record<string, any> = {}
  attendance.forEach((a:any)=> { attMap[a.childId] = a })

  children.forEach((c:any) => {
    const a = attMap[c.id]
    const status = a ? a.status : ''
    const actorId = a ? a.actorId : ''
    const timestamp = a ? a.timestamp : ''
    const row = [c.id, c.firstName || '', c.lastName || '', date, status, actorId, timestamp]
      .map(v => '"' + String(v).replace(/"/g,'""') + '"')
      .join(',')
    rows.push(row)
  })

  attendance.forEach((a:any) => {
    const exists = children.find((c:any)=> c.id === a.childId)
    if (!exists) {
      const row = [a.childId,'','',a.date,a.status,a.actorId,a.timestamp]
        .map(v => '"' + String(v).replace(/"/g,'""') + '"')
        .join(',')
      rows.push(row)
    }
  })

  const csv = rows.join('\n')
  res.setHeader('Content-Type', 'text/csv')
  res.setHeader('Content-Disposition', `attachment; filename="attendance-${date}.csv"`)
  res.status(200).send(csv)
}
