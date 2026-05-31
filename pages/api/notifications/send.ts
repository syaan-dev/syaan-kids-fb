import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import path from 'path'
import { verifyToken } from '../../../lib/auth'
import { sendEmail, sendPushToSubscription } from '../../../lib/notifications'

const USERS_PATH = path.join(process.cwd(), 'data', 'users.json')
const SUBS_PATH = path.join(process.cwd(), 'data', 'push_subs.json')

function readUsers(){ try{ return JSON.parse(fs.readFileSync(USERS_PATH,'utf-8')||'[]') } catch { return [] } }
function readSubs(){ try{ return JSON.parse(fs.readFileSync(SUBS_PATH,'utf-8')||'[]') } catch { return [] } }

export default async function handler(req: NextApiRequest, res: NextApiResponse){
  const cookie = req.headers.cookie
  if (!cookie) return res.status(401).json({ error: 'not authenticated' })
  const m = cookie.match(/token=([^;]+)/)
  const token = m ? m[1] : null
  if (!token) return res.status(401).json({ error: 'not authenticated' })
  const payload:any = verifyToken(token as string)
  if (!payload) return res.status(401).json({ error: 'invalid token' })

  if (req.method !== 'POST') return res.status(405).end()
  const { title, body, toEmails, toRole } = req.body || {}
  if (!title || !body) return res.status(400).json({ error: 'title and body required' })
  const users = readUsers()
  let targets:any[] = []
  if (toEmails) {
    const emails = toEmails.split(',').map((s:string)=> s.trim())
    targets = users.filter((u:any)=> emails.includes(u.email))
  } else if (toRole) {
    targets = users.filter((u:any)=> u.role === toRole)
  } else {
    // broadcast
    targets = users
  }

  const subs = readSubs()
  const results: any[] = []
  for (const t of targets) {
    try {
      // email
      if (t.email) await sendEmail(t.email, title, body)
      // push subscriptions for user
      const userSubs = subs.filter((s:any)=> s.userId === t.id)
      for (const s of userSubs) {
        await sendPushToSubscription(s.subscription, { title, body })
      }
      results.push({ userId: t.id, ok: true })
    } catch (e:any) {
      results.push({ userId: t.id, ok: false, error: String(e) })
    }
  }

  res.json({ results })
}
