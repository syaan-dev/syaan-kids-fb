const fs = require('fs')
const path = require('path')
const bcrypt = require('bcryptjs')

const USERS_PATH = path.join(process.cwd(), 'data', 'users.json')
const CHILD_PATH = path.join(process.cwd(), 'data', 'children.json')

const users = JSON.parse(fs.readFileSync(USERS_PATH, 'utf8') || '[]')
if (!users.find(u => u.id === 'user-guardian1')) {
  const guardian = {
    id: 'user-guardian1',
    name: 'Guardian One',
    email: 'guardian1@example.com',
    role: 'guardian'
  }
  guardian.passwordHash = bcrypt.hashSync(process.env.GUARDIAN_PASSWORD || 'password', 8)
  users.push(guardian)
  fs.writeFileSync(USERS_PATH, JSON.stringify(users, null, 2))
  console.log('guardian added')
} else {
  console.log('guardian exists')
}

const children = JSON.parse(fs.readFileSync(CHILD_PATH, 'utf8') || '[]')
if (children.length > 0) {
  if (!children[0].guardians) children[0].guardians = []
  if (!children[0].guardians.includes('user-guardian1')) {
    children[0].guardians.push('user-guardian1')
    fs.writeFileSync(CHILD_PATH, JSON.stringify(children, null, 2))
    console.log('linked guardian to first child')
  } else {
    console.log('child already linked')
  }
}
