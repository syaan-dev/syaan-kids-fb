import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import path from 'path'
import { verifyToken } from '../../../lib/auth'

const CHILD_PATH = path.join(process.cwd(), 'data', 'children.json')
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
  if (payload.role !== 'guardian') return res.status(403).json({ error: 'forbidden' })

  const children = readChildren().filter((c: any) => (c.guardians || []).includes(payload.id))
  res.json({ children })
}
