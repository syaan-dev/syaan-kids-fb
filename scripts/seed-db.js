const Database = require('better-sqlite3')
const bcrypt = require('bcryptjs')
const path = require('path')

const DB_PATH = path.join(process.cwd(), 'data', 'app.db')
const db = new Database(DB_PATH)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin','educator','guardian')),
    passwordHash TEXT NOT NULL,
    createdAt TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS children (
    id TEXT PRIMARY KEY,
    firstName TEXT NOT NULL,
    lastName TEXT NOT NULL DEFAULT '',
    dob TEXT,
    allergies TEXT DEFAULT '',
    classId TEXT DEFAULT '',
    createdAt TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS child_guardians (
    childId TEXT NOT NULL REFERENCES children(id),
    userId TEXT NOT NULL REFERENCES users(id),
    PRIMARY KEY (childId, userId)
  );

  CREATE TABLE IF NOT EXISTS attendance (
    id TEXT PRIMARY KEY,
    childId TEXT NOT NULL REFERENCES children(id),
    date TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('present','absent')),
    actorId TEXT NOT NULL,
    timestamp TEXT DEFAULT (datetime('now')),
    UNIQUE(childId, date)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    fromId TEXT NOT NULL REFERENCES users(id),
    subject TEXT DEFAULT '',
    body TEXT NOT NULL,
    createdAt TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS message_recipients (
    messageId TEXT NOT NULL REFERENCES messages(id),
    userId TEXT NOT NULL REFERENCES users(id),
    readAt TEXT,
    PRIMARY KEY (messageId, userId)
  );
`)

// Seed users
const adminPw = bcrypt.hashSync('password', 8)
const guardianPw = bcrypt.hashSync('password', 8)
const educatorPw = bcrypt.hashSync('password', 8)

const upsert = db.prepare(`INSERT OR IGNORE INTO users (id, name, email, role, passwordHash) VALUES (?, ?, ?, ?, ?)`)
upsert.run('user-admin', 'Admin User', 'admin@example.com', 'admin', adminPw)
upsert.run('user-educator1', 'Educator One', 'educator1@example.com', 'educator', educatorPw)
upsert.run('user-guardian1', 'Guardian One', 'guardian1@example.com', 'guardian', guardianPw)

// Seed children
const childInsert = db.prepare(`INSERT OR IGNORE INTO children (id, firstName, lastName, dob, allergies, classId) VALUES (?, ?, ?, ?, ?, ?)`)
childInsert.run('child-1', 'Alice', 'Anderson', '2021-04-12', 'None', 'class-a')
childInsert.run('child-2', 'Bob', 'Brown', '2020-09-05', 'Peanuts', 'class-a')
childInsert.run('child-3', 'Charlie', 'Clark', '2022-01-20', '', 'class-b')

// Link guardians
const linkGuardian = db.prepare(`INSERT OR IGNORE INTO child_guardians (childId, userId) VALUES (?, ?)`)
linkGuardian.run('child-1', 'user-guardian1')
linkGuardian.run('child-2', 'user-guardian1')

console.log('Database seeded successfully!')
console.log('Users: admin@example.com, educator1@example.com, guardian1@example.com (all password: "password")')
db.close()
