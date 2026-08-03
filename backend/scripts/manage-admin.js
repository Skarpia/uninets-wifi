// Run from the backend/ folder to create a new admin account, or change
// the password of an existing one. This is deliberately a command-line
// script and NOT a web route — admin accounts should only ever be created
// by someone with direct access to the server, never through a public form.
//
// Usage:
//   node scripts/manage-admin.js <email> <password> ["Full Name"]
//
// Examples:
//   node scripts/manage-admin.js admin@uninets.com "MyNewStrongPassword123!"
//   node scripts/manage-admin.js jane@uninets.com "AnotherStrongPass!22" "Jane Doe"
//
// If the email already exists, this UPDATES that user's password and sets
// their role to admin. If it doesn't exist, it CREATES a new admin user.

const sqlite3 = require("sqlite3").verbose();
const bcrypt = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");

const [, , email, password, fullName] = process.argv;

if (!email || !password) {
  console.log('Usage: node scripts/manage-admin.js <email> <password> ["Full Name"]');
  process.exit(1);
}

if (password.length < 10) {
  console.error("Please use a password of at least 10 characters.");
  process.exit(1);
}

const db = new sqlite3.Database("./uninets.db");

bcrypt.hash(password, 10, (err, hashedPassword) => {
  if (err) {
    console.error("Failed to hash password:", err.message);
    process.exit(1);
  }

  db.get("SELECT id FROM users WHERE email = ?", [email], (err, row) => {
    if (err) {
      console.error("Database error:", err.message);
      process.exit(1);
    }

    if (row) {
      db.run(
        'UPDATE users SET password = ?, role = "admin", full_name = COALESCE(?, full_name) WHERE id = ?',
        [hashedPassword, fullName || null, row.id],
        (err) => {
          if (err) {
            console.error("Failed to update user:", err.message);
            process.exit(1);
          }
          console.log(`Updated existing user "${email}" — role set to admin, password changed.`);
          db.close();
        }
      );
    } else {
      const id = uuidv4();
      db.run(
        'INSERT INTO users (id, email, password, full_name, role) VALUES (?, ?, ?, ?, "admin")',
        [id, email, hashedPassword, fullName || "Administrator"],
        (err) => {
          if (err) {
            console.error("Failed to create user:", err.message);
            process.exit(1);
          }
          console.log(`Created new admin account: "${email}".`);
          db.close();
        }
      );
    }
  });
});
