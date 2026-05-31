import jwt from 'jsonwebtoken'
import { NextApiRequest } from 'next'

const SECRET = process.env.JWT_SECRET || 'dev-secret'

export function signToken(payload: object) {
  return jwt.sign(payload, SECRET, { expiresIn: '7d' })
}

export function verifyToken(token: string) {
  try {
    return jwt.verify(token, SECRET)
  } catch (e) {
    return null
  }
}

export function getTokenFromReq(req: NextApiRequest) {
  const cookie = req.headers.cookie
  if (!cookie) return null
  const m = cookie.match(/token=([^;]+)/)
  return m ? m[1] : null
}
