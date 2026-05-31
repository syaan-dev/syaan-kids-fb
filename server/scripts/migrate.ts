import "dotenv/config";
import { getPool } from "../src/db/pool";

async function migrate() {
  const pool = getPool();
  console.log("Running migrations...");

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(36) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      role ENUM('admin','educator','guardian') NOT NULL,
      passwordHash VARCHAR(255) NOT NULL,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS children (
      id VARCHAR(36) PRIMARY KEY,
      firstName VARCHAR(255) NOT NULL,
      lastName VARCHAR(255) DEFAULT '',
      dob DATE,
      allergies TEXT,
      classId VARCHAR(100) DEFAULT '',
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS child_guardians (
      childId VARCHAR(36) NOT NULL,
      userId VARCHAR(36) NOT NULL,
      PRIMARY KEY (childId, userId),
      FOREIGN KEY (childId) REFERENCES children(id) ON DELETE CASCADE,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS attendance (
      id VARCHAR(36) PRIMARY KEY,
      childId VARCHAR(36) NOT NULL,
      date DATE NOT NULL,
      status ENUM('present','absent') NOT NULL,
      markedBy VARCHAR(36) NOT NULL,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_child_date (childId, date),
      FOREIGN KEY (childId) REFERENCES children(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS messages (
      id VARCHAR(36) PRIMARY KEY,
      fromId VARCHAR(36) NOT NULL,
      subject VARCHAR(500) DEFAULT '',
      body TEXT NOT NULL,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (fromId) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS message_recipients (
      messageId VARCHAR(36) NOT NULL,
      userId VARCHAR(36) NOT NULL,
      readAt TIMESTAMP NULL,
      PRIMARY KEY (messageId, userId),
      FOREIGN KEY (messageId) REFERENCES messages(id) ON DELETE CASCADE,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS daily_reports (
      id VARCHAR(36) PRIMARY KEY,
      childId VARCHAR(36) NOT NULL,
      authorId VARCHAR(36) NOT NULL,
      date DATE NOT NULL,
      mood ENUM('happy','neutral','sad') DEFAULT 'neutral',
      notes TEXT,
      photoPath VARCHAR(500),
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (childId) REFERENCES children(id) ON DELETE CASCADE,
      FOREIGN KEY (authorId) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id VARCHAR(36) PRIMARY KEY,
      userId VARCHAR(36) NOT NULL,
      subscription JSON NOT NULL,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS classes (
      id VARCHAR(36) PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      description TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS class_children (
      classId VARCHAR(36) NOT NULL,
      childId VARCHAR(36) NOT NULL,
      PRIMARY KEY (classId, childId),
      FOREIGN KEY (classId) REFERENCES classes(id) ON DELETE CASCADE,
      FOREIGN KEY (childId) REFERENCES children(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS class_educators (
      classId VARCHAR(36) NOT NULL,
      educatorId VARCHAR(36) NOT NULL,
      PRIMARY KEY (classId, educatorId),
      FOREIGN KEY (classId) REFERENCES classes(id) ON DELETE CASCADE,
      FOREIGN KEY (educatorId) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS announcements (
      id VARCHAR(36) PRIMARY KEY,
      authorId VARCHAR(36) NOT NULL,
      title VARCHAR(500) NOT NULL,
      body TEXT NOT NULL,
      audience ENUM('all','guardians','educators') NOT NULL DEFAULT 'all',
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (authorId) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id VARCHAR(36) PRIMARY KEY,
      userId VARCHAR(36) NOT NULL,
      token VARCHAR(64) NOT NULL UNIQUE,
      expiresAt TIMESTAMP NOT NULL,
      usedAt TIMESTAMP NULL,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  // --- Calendar / Events tables ---

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS events (
      id VARCHAR(36) PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      description TEXT,
      startDate DATE NOT NULL,
      endDate DATE,
      allDay BOOLEAN DEFAULT TRUE,
      classId VARCHAR(36) DEFAULT NULL,
      createdBy VARCHAR(36) NOT NULL,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (classId) REFERENCES classes(id) ON DELETE SET NULL,
      FOREIGN KEY (createdBy) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS event_rsvps (
      eventId VARCHAR(36) NOT NULL,
      userId VARCHAR(36) NOT NULL,
      status ENUM('attending','declined','maybe') NOT NULL DEFAULT 'maybe',
      respondedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (eventId, userId),
      FOREIGN KEY (eventId) REFERENCES events(id) ON DELETE CASCADE,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS schedules (
      id VARCHAR(36) PRIMARY KEY,
      classId VARCHAR(36) NOT NULL,
      dayOfWeek TINYINT NOT NULL COMMENT '0=Sunday, 1=Monday, ..., 6=Saturday',
      startTime TIME NOT NULL,
      endTime TIME NOT NULL,
      activity VARCHAR(255) NOT NULL,
      location VARCHAR(255) DEFAULT '',
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (classId) REFERENCES classes(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.execute(`
    CREATE TABLE IF NOT EXISTS holidays (
      id VARCHAR(36) PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      startDate DATE NOT NULL,
      endDate DATE NOT NULL,
      type ENUM('holiday','closure','inset_day') NOT NULL DEFAULT 'holiday',
      createdBy VARCHAR(36) NOT NULL,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (createdBy) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  console.log("✅ Migration complete");

  // ── Schema upgrades (safe for existing DBs) ──────────────────────────────
  // Try each ALTER separately; if column already exists MySQL throws 1060 — ignore it.
  const alterations: [string, string][] = [
    ["users",          "ADD COLUMN phone   VARCHAR(50)  DEFAULT ''"],
    ["users",          "ADD COLUMN address VARCHAR(500) DEFAULT ''"],
    ["child_guardians","ADD COLUMN relationship VARCHAR(50) DEFAULT 'guardian'"],
  ];
  for (const [table, clause] of alterations) {
    try {
      await pool.execute(`ALTER TABLE ${table} ${clause}`);
      console.log(`  ✔ ${table}: ${clause}`);
    } catch (e: any) {
      if (e.errno === 1060) {
        console.log(`  – ${table}: column already exists, skipping`);
      } else {
        throw e;
      }
    }
  }

  await pool.end();
  process.exit(0);
}

migrate().catch((err) => {
  console.error("❌ Migration failed:", err.message);
  process.exit(1);
});
