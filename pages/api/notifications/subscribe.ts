import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import path from 'path'
import { verifyToken } from '../../../lib/auth'

const SUBS_PATH = path.join(process.cwd(), 'data', 'push_subs.json')

function readSubs(){ try { return JSON.parse(fs.readFileSync(SUBS_PATH,'utf-8')||'[]') } catch { return [] } }
function writeSubs(s:any[]){ fs.writeFileSync(SUBS_PATH, JSON.stringify(s,null,2)) }

export default function handler(req: NextApiRequest, res: NextApiResponse){
  const cookie = req.headers.cookie
  if (!cookie) return res.status(401).json({ error: 'not authenticated' })
  const m = cookie.match(/token=([^;]+)/)
  const token = m ? m[1] : null
  if (!token) return res.status(401).json({ error: 'not authenticated' })
  const payload:any = verifyToken(token as string)
  if (!payload) return res.status(401).json({ error: 'invalid token' })

  if (req.method === 'POST'){
    const { subscription } = req.body || {}
    if (!subscription) return res.status(400).json({ error: 'subscription required' })
    const subs = readSubs()
    subs.push({ id: `sub-${Date.now()}`, userId: payload.id, subscription })
    writeSubs(subs)
    return res.status(201).json({ ok: true })
  }

  if (req.method === 'DELETE'){
    const { endpoint } = req.body || {}
    let subs = readSubs()
    subs = subs.filter((s:any)=> s.subscription?.endpoint !== endpoint && s.userId !== payload.id)
    writeSubs(subs)
    return res.json({ ok: true })
  }

  return res.status(405).end()
}
