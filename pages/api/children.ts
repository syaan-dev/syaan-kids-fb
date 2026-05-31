import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import path from 'path'
import { verifyToken } from '../../lib/auth'

const CHILDREN_PATH = path.join(process.cwd(), 'data', 'children.json')

function readChildren() {
  const raw = fs.readFileSync(CHILDREN_PATH, 'utf-8')
  return JSON.parse(raw || '[]')
}

function writeChildren(list: any[]) {
  fs.writeFileSync(CHILDREN_PATH, JSON.stringify(list, null, 2))
}

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const cookie = req.headers.cookie
  if (!cookie) return res.status(401).json({ error: 'not authenticated' })
  const m = cookie.match(/token=([^;]+)/)
  const token = m ? m[1] : null
  if (!token) return res.status(401).json({ error: 'not authenticated' })
  const payload: any = verifyToken(token as string)
  if (!payload) return res.status(401).json({ error: 'invalid token' })

  // GET: list children
  if (req.method === 'GET') {
    const list = readChildren()
    return res.json({ children: list })
  }

  // POST: create child (educator or admin)
  if (req.method === 'POST') {
    if (!['admin','educator'].includes(payload.role)) return res.status(403).json({ error: 'forbidden' })
    const body = req.body
    if (!body || !body.firstName) return res.status(400).json({ error: 'firstName required' })
    const list = readChildren()
    const newChild = { id: `child-${Date.now()}`, ...body }
    list.push(newChild)
    writeChildren(list)
    return res.status(201).json({ child: newChild })
  }

  // PUT and DELETE could be added later
  return res.status(405).end()
}
