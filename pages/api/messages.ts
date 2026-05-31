import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import path from 'path'
import { verifyToken } from '../../lib/auth'

const MESSAGES_PATH = path.join(process.cwd(), 'data', 'messages.json')
const USERS_PATH = path.join(process.cwd(), 'data', 'users.json')

function readMessages() {
  const raw = fs.readFileSync(MESSAGES_PATH, 'utf-8')
  return JSON.parse(raw || '[]')
}
function writeMessages(list: any[]) {
  fs.writeFileSync(MESSAGES_PATH, JSON.stringify(list, null, 2))
}
function readUsers() {
  const raw = fs.readFileSync(USERS_PATH, 'utf-8')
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

  const users = readUsers()

  if (req.method === 'GET') {
    const all = readMessages()
    // return messages where user is sender or recipient
    const mine = all.filter((m:any) => m.from === payload.id || (m.to || []).includes(payload.id))
    // enrich with user info
    const enrich = mine.map((m:any) => ({
      ...m,
      fromUser: users.find(u=>u.id===m.from) || null,
      toUsers: (m.to||[]).map((id:string)=> users.find(u=>u.id===id) || { id })
    }))
    return res.json({ messages: enrich })
  }

  if (req.method === 'POST') {
    const body = req.body || {}
    const { toEmail, subject, text } = body
    if (!toEmail || !text) return res.status(400).json({ error: 'toEmail and text required' })
    const recipients = toEmail.split(',').map((s:string)=> s.trim()).filter(Boolean)
    const toIds: string[] = []
    recipients.forEach((email:string) => {
      const u = users.find((x:any)=> x.email === email)
      if (u) toIds.push(u.id)
    })
    if (toIds.length === 0) return res.status(404).json({ error: 'recipient not found' })
    const list = readMessages()
    const msg = {
      id: `msg-${Date.now()}`,
      from: payload.id,
      to: toIds,
      subject: subject || '',
      text,
      createdAt: new Date().toISOString(),
      readBy: []
    }
    list.push(msg)
    writeMessages(list)
    return res.status(201).json({ message: msg })
  }

  if (req.method === 'PATCH') {
    const body = req.body || {}
    const { id, action } = body
    if (!id || !action) return res.status(400).json({ error: 'id and action required' })
    const list = readMessages()
    const idx = list.findIndex((m:any)=> m.id === id)
    if (idx === -1) return res.status(404).json({ error: 'message not found' })
    const msg = list[idx]
    if (action === 'mark_read') {
      if (!(msg.to || []).includes(payload.id)) return res.status(403).json({ error: 'forbidden' })
      if (!msg.readBy) msg.readBy = []
      if (!msg.readBy.includes(payload.id)) msg.readBy.push(payload.id)
      list[idx] = msg
      writeMessages(list)
      return res.json({ message: msg })
    }
    return res.status(400).json({ error: 'unknown action' })
  }

  return res.status(405).end()
}
