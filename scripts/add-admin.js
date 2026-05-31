const fs = require('fs')
const path = require('path')
const bcrypt = require('bcryptjs')

const USERS_PATH = path.join(process.cwd(), 'data', 'users.json')
const users = JSON.parse(fs.readFileSync(USERS_PATH, 'utf8') || '[]')
const admin = {
  id: 'user-admin',
  name: 'Admin User',
  email: 'admin@example.com',
  role: 'admin'
}
const password = process.env.ADMIN_PASSWORD || 'password'
admin.passwordHash = bcrypt.hashSync(password, 8)
users.push(admin)
fs.writeFileSync(USERS_PATH, JSON.stringify(users, null, 2))
console.log('admin created:', admin.email)
