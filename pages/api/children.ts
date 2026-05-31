import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import path from 'path'
import { verifyToken } from '../../lib/auth'

const CHILDREN_PATH = path.join(process.cwd(), 'data', 'children.json')

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const cookie = req.headers.cookie
  if (!cookie) return res.status(401).json({ error: 'not authenticated' })
  const m = cookie.match(/token=([^;]+)/)
  const token = m ? m[1] : null
  if (!token) return res.status(401).json({ error: 'not authenticated' })
  const payload = verifyToken(token as string)
  if (!payload) return res.status(401).json({ error: 'invalid token' })

  if (req.method === 'GET') {
    const raw = fs.readFileSync(CHILDREN_PATH, 'utf-8')
    const list = JSON.parse(raw || '[]')
    return res.json({ children: list })
  }

  return res.status(405).end()
}
