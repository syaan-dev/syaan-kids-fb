import fs from 'fs'
import path from 'path'

const OUTBOX = path.join(process.cwd(), 'data', 'outgoing_emails.json')
const PUSH_OUTBOX = path.join(process.cwd(), 'data', 'notifications_outbox.json')

export async function sendEmail(to: string, subject: string, text: string) {
  const SENDGRID_KEY = process.env.SENDGRID_API_KEY
  if (SENDGRID_KEY) {
    try {
      const sg = await import('@sendgrid/mail')
      sg.default.setApiKey(SENDGRID_KEY)
      await sg.default.send({ to, from: process.env.EMAIL_FROM || 'no-reply@example.com', subject, text })
      return { ok: true }
    } catch (e: any) {
      // fallback to outbox
      appendOutbox({ to, subject, text, error: String(e) })
      return { ok: false, error: String(e) }
    }
  }
  appendOutbox({ to, subject, text })
  return { ok: true, mocked: true }
}

export function appendOutbox(entry: any) {
  const list = readJson(OUTBOX)
  list.push({ id: `email-${Date.now()}`, ...entry, createdAt: new Date().toISOString() })
  fs.writeFileSync(OUTBOX, JSON.stringify(list, null, 2))
}

export async function sendPushToSubscription(subscription: any, payload: any) {
  const webpushEnv = process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY
  if (!webpushEnv) {
    // store to outbox instead
    const list = readJson(PUSH_OUTBOX)
    list.push({ id: `push-${Date.now()}`, subscription, payload, createdAt: new Date().toISOString() })
    fs.writeFileSync(PUSH_OUTBOX, JSON.stringify(list, null, 2))
    return { ok: true, mocked: true }
  }
  try {
    const webpush = await import('web-push')
    webpush.setVapidDetails('mailto:' + (process.env.EMAIL_FROM || 'no-reply@example.com'), process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!)
    await webpush.sendNotification(subscription, JSON.stringify(payload))
    return { ok: true }
  } catch (e: any) {
    // log to outbox
    const list = readJson(PUSH_OUTBOX)
    list.push({ id: `push-${Date.now()}`, subscription, payload, error: String(e), createdAt: new Date().toISOString() })
    fs.writeFileSync(PUSH_OUTBOX, JSON.stringify(list, null, 2))
    return { ok: false, error: String(e) }
  }
}

function readJson(p: string) {
  try { const raw = fs.readFileSync(p,'utf-8'); return JSON.parse(raw||'[]') } catch { return [] }
}
