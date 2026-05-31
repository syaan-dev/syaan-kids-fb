import type { NextApiRequest, NextApiResponse } from 'next'
import fs from 'fs'
import path from 'path'
import bcrypt from 'bcryptjs'
import { signToken } from '../../../lib/auth'

const USERS_PATH = path.join(process.cwd(), 'data', 'users.json')

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).end()
  const { email, password } = req.body || {}
  if (!email || !password) return res.status(400).json({ error: 'email and password required' })

  const raw = fs.readFileSync(USERS_PATH, 'utf-8')
  const users = JSON.parse(raw || '[]')
  const user = users.find((u: any) => u.email === email)
  if (!user) return res.status(401).json({ error: 'invalid credentials' })

  const ok = bcrypt.compareSync(password, user.passwordHash || '')
  if (!ok) return res.status(401).json({ error: 'invalid credentials' })

  const token = signToken({ id: user.id, role: user.role, email: user.email })
  res.setHeader('Set-Cookie', `token=${token}; HttpOnly; Path=/; Max-Age=${7*24*60*60}`)
  const safe = { id: user.id, name: user.name, email: user.email, role: user.role }
  res.json({ user: safe })
}
