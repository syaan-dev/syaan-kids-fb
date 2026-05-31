import "dotenv/config";
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { getPool } from "../src/db/pool";

async function seed() {
  const pool = getPool();
  const hash = await bcrypt.hash("password", 12);

  // Seed users
  const users = [
    {
      id: randomUUID(),
      name: "Admin User",
      email: "admin@example.com",
      role: "admin",
    },
    {
      id: randomUUID(),
      name: "Educator One",
      email: "educator1@example.com",
      role: "educator",
    },
    {
      id: randomUUID(),
      name: "Guardian One",
      email: "guardian1@example.com",
      role: "guardian",
    },
  ];

  for (const u of users) {
    await pool.execute(
      "INSERT IGNORE INTO users (id, name, email, role, passwordHash) VALUES (?, ?, ?, ?, ?)",
      [u.id, u.name, u.email, u.role, hash],
    );
  }

  // Seed children
  const children = [
    {
      id: randomUUID(),
      firstName: "Alice",
      lastName: "Anderson",
      dob: "2021-03-15",
      allergies: "Peanuts",
    },
    {
      id: randomUUID(),
      firstName: "Bob",
      lastName: "Brown",
      dob: "2020-07-22",
      allergies: "",
    },
    {
      id: randomUUID(),
      firstName: "Charlie",
      lastName: "Clark",
      dob: "2021-11-10",
      allergies: "Dairy",
    },
  ];

  for (const c of children) {
    await pool.execute(
      "INSERT IGNORE INTO children (id, firstName, lastName, dob, allergies) VALUES (?, ?, ?, ?, ?)",
      [c.id, c.firstName, c.lastName, c.dob, c.allergies],
    );
  }

  // Link guardian to first two children (fetch actual IDs from DB in case INSERT IGNORE skipped)
  const [gRows] = (await pool.execute("SELECT id FROM users WHERE email = ?", [
    "guardian1@example.com",
  ])) as any[];
  const guardianId = (gRows as any[])[0]?.id;
  const [c1Rows] = (await pool.execute(
    "SELECT id FROM children WHERE firstName = ? AND lastName = ?",
    ["Alice", "Anderson"],
  )) as any[];
  const [c2Rows] = (await pool.execute(
    "SELECT id FROM children WHERE firstName = ? AND lastName = ?",
    ["Bob", "Brown"],
  )) as any[];

  if (guardianId && (c1Rows as any[])[0]) {
    await pool.execute(
      "INSERT IGNORE INTO child_guardians (childId, userId) VALUES (?, ?)",
      [(c1Rows as any[])[0].id, guardianId],
    );
  }
  if (guardianId && (c2Rows as any[])[0]) {
    await pool.execute(
      "INSERT IGNORE INTO child_guardians (childId, userId) VALUES (?, ?)",
      [(c2Rows as any[])[0].id, guardianId],
    );
  }

  // Seed a demo class
  const classId = randomUUID();
  await pool.execute(
    "INSERT IGNORE INTO classes (id, name, description) VALUES (?, ?, ?)",
    [classId, "Sunshine Class", "Morning group for 3-4 year olds"],
  );

  // Assign all children to the demo class
  const [allChildren] = (await pool.execute(
    "SELECT id FROM children",
  )) as any[];
  for (const child of allChildren as any[]) {
    await pool.execute(
      "INSERT IGNORE INTO class_children (classId, childId) VALUES (?, ?)",
      [classId, child.id],
    );
    await pool.execute(
      "UPDATE children SET classId = ? WHERE id = ? AND classId = ''",
      [classId, child.id],
    );
  }

  // Assign educator to the demo class
  const [eduRows] = (await pool.execute(
    "SELECT id FROM users WHERE email = ?",
    ["educator1@example.com"],
  )) as any[];
  const educatorId = (eduRows as any[])[0]?.id;
  if (educatorId) {
    await pool.execute(
      "INSERT IGNORE INTO class_educators (classId, educatorId) VALUES (?, ?)",
      [classId, educatorId],
    );
  }

  // Seed a demo announcement
  const [adminRows] = (await pool.execute(
    "SELECT id FROM users WHERE email = ?",
    ["admin@example.com"],
  )) as any[];
  const adminId = (adminRows as any[])[0]?.id;
  if (adminId) {
    await pool.execute(
      `INSERT IGNORE INTO announcements (id, authorId, title, body, audience)
       VALUES (?, ?, ?, ?, ?)`,
      [
        randomUUID(),
        adminId,
        "Welcome to Syaan Kids!",
        "We are excited to have you here. Please check daily reports and messages regularly.",
        "all",
      ],
    );
  }

  console.log("✅ Seed complete");
  console.log('Demo accounts (password: "password"):');
  console.log(
    "  admin@example.com  |  educator1@example.com  |  guardian1@example.com",
  );
  await pool.end();
  process.exit(0);
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err.message);
  process.exit(1);
});
