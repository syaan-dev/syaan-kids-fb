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

function writeAttendance(list: any[]) {
  fs.writeFileSync(ATT_PATH, JSON.stringify(list, null, 2))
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

  // GET: ?date=YYYY-MM-DD (default today)
  if (req.method === 'GET') {
    const qdate = (req.query.date as string) || new Date().toISOString().slice(0,10)
    const list = readAttendance()
    const forDate = list.filter((a:any)=> a.date === qdate)
    return res.json({ attendance: forDate })
  }

  // POST: mark attendance { childId, status: 'present'|'absent' }
  if (req.method === 'POST') {
    if (!['admin','educator'].includes(payload.role)) return res.status(403).json({ error: 'forbidden' })
    const body = req.body || {}
    const { childId, status } = body
    if (!childId || !status) return res.status(400).json({ error: 'childId and status required' })
    const children = readChildren()
    const child = children.find((c:any)=> c.id === childId)
    if (!child) return res.status(404).json({ error: 'child not found' })

    const date = (body.date as string) || new Date().toISOString().slice(0,10)
    const list = readAttendance()
    // replace existing record for child+date
    const existingIndex = list.findIndex((a:any)=> a.childId === childId && a.date === date)
    const record = { id: `att-${Date.now()}`, childId, status, actorId: payload.id, date, timestamp: new Date().toISOString() }
    if (existingIndex >= 0) list[existingIndex] = record
    else list.push(record)
    writeAttendance(list)
    return res.status(201).json({ attendance: record })
  }

  return res.status(405).end()
}
