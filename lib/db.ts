import Database from "better-sqlite3";
import path from "path";

const DB_PATH = path.join(process.cwd(), "data", "app.db");

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    initSchema(db);
  }
  return db;
}

function initSchema(db: Database.Database) {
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
  `);
}
