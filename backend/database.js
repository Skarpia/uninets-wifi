const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

class Database {
  constructor() {
    this.db = new sqlite3.Database('./uninets.db');
    this.init();
  }

  init() {
    // Create tables
    this.db.serialize(() => {
      // Users table
      this.db.run(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT UNIQUE NOT NULL,
          password TEXT NOT NULL,
          full_name TEXT NOT NULL,
          phone TEXT,
          role TEXT DEFAULT 'client',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Subscriptions table
      this.db.run(`
        CREATE TABLE IF NOT EXISTS subscriptions (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          plan_id INTEGER NOT NULL,
          plan_name TEXT NOT NULL,
          plan_speed TEXT NOT NULL,
          plan_price TEXT NOT NULL,
          status TEXT DEFAULT 'active',
          start_date DATETIME DEFAULT CURRENT_TIMESTAMP,
          expiry_date DATETIME,
          FOREIGN KEY (user_id) REFERENCES users (id)
        )
      `);

      // Payments table
      this.db.run(`
        CREATE TABLE IF NOT EXISTS payments (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          subscription_id TEXT NOT NULL,
          amount REAL NOT NULL,
          method TEXT DEFAULT 'mpesa',
          transaction_id TEXT,
          phone_number TEXT,
          account_number TEXT,
          status TEXT DEFAULT 'pending_verification',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users (id),
          FOREIGN KEY (subscription_id) REFERENCES subscriptions (id)
        )
      `);

      // Usage tracking table
      this.db.run(`
        CREATE TABLE IF NOT EXISTS usage (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          subscription_id TEXT NOT NULL,
          data_used REAL DEFAULT 0,
          date DATE NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users (id),
          FOREIGN KEY (subscription_id) REFERENCES subscriptions (id)
        )
      `);

      // Support tickets table
      this.db.run(`
        CREATE TABLE IF NOT EXISTS tickets (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          subject TEXT NOT NULL,
          description TEXT NOT NULL,
          status TEXT DEFAULT 'open',
          priority TEXT DEFAULT 'medium',
          assigned_technician TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users (id)
        )
      `);

      // Notifications table
      this.db.run(`
        CREATE TABLE IF NOT EXISTS notifications (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          title TEXT NOT NULL,
          message TEXT NOT NULL,
          type TEXT NOT NULL,
          read_status INTEGER DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users (id)
        )
      `);

      // Maintenance alerts table
      this.db.run(`
        CREATE TABLE IF NOT EXISTS maintenance (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          description TEXT NOT NULL,
          status TEXT DEFAULT 'scheduled',
          start_time DATETIME NOT NULL,
          end_time DATETIME NOT NULL,
          affected_areas TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Add reminder_sent_at to subscriptions if it doesn't exist yet
      // (safe to run every startup - errors on existing column are ignored)
      this.db.run(
        `ALTER TABLE subscriptions ADD COLUMN reminder_sent_at DATETIME`,
        () => {} // ignore "duplicate column" error if it already exists
      );

      // Create admin user if not exists
      this.createAdminUser();
    });
  }

  async createAdminUser() {
    const adminEmail = 'admin@uninets.com';
    const adminPassword = await bcrypt.hash('admin123', 10);
    
    this.db.get('SELECT id FROM users WHERE email = ?', [adminEmail], (err, row) => {
      if (!row) {
        const adminId = uuidv4();
        this.db.run(
          'INSERT INTO users (id, email, password, full_name, role) VALUES (?, ?, ?, ?, ?)',
          [adminId, adminEmail, adminPassword, 'System Administrator', 'admin']
        );
      }
    });
  }

  // User methods
  createUser(userData, callback) {
    const { email, password, fullName, phone } = userData;
    const userId = uuidv4();
    
    bcrypt.hash(password, 10, (err, hashedPassword) => {
      if (err) return callback(err);
      
      this.db.run(
        'INSERT INTO users (id, email, password, full_name, phone) VALUES (?, ?, ?, ?, ?)',
        [userId, email, hashedPassword, fullName, phone],
        function(err) {
          callback(err, { id: userId, email, fullName, phone });
        }
      );
    });
  }

  getUserByEmail(email, callback) {
    this.db.get('SELECT * FROM users WHERE email = ?', [email], callback);
  }

  getUserById(id, callback) {
    this.db.get('SELECT * FROM users WHERE id = ?', [id], callback);
  }

  // Subscription methods
  createSubscription(subscriptionData, callback) {
    const { userId, planId, planName, planSpeed, planPrice, expiryDate } = subscriptionData;
    const subscriptionId = uuidv4();

    this.db.run(
      'INSERT INTO subscriptions (id, user_id, plan_id, plan_name, plan_speed, plan_price, expiry_date) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [subscriptionId, userId, planId, planName, planSpeed, planPrice, expiryDate],
      function (err) {
        // sqlite3's run() callback only receives (err) - it never gives back
        // the inserted row, so we build the subscription object ourselves
        // using the id we already generated above.
        if (err) return callback(err);
        callback(null, {
          id: subscriptionId,
          userId,
          planId,
          planName,
          planSpeed,
          planPrice,
          expiryDate,
          status: 'active'
        });
      }
    );
  }

  getUserSubscription(userId, callback) {
    this.db.get(
      'SELECT * FROM subscriptions WHERE user_id = ? AND status = "active" ORDER BY created_at DESC LIMIT 1',
      [userId],
      callback
    );
  }

  // Payment methods
  createPayment(paymentData, callback) {
    const { userId, subscriptionId, amount, transactionId, phoneNumber, accountNumber, status } = paymentData;
    const paymentId = uuidv4();
    
    this.db.run(
      'INSERT INTO payments (id, user_id, subscription_id, amount, transaction_id, phone_number, account_number, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [paymentId, userId, subscriptionId, amount, transactionId, phoneNumber || null, accountNumber || null, status || 'pending_verification', new Date().toISOString()],
      callback
    );
  }

  updatePaymentStatus(transactionId, status, callback) {
    this.db.run(
      'UPDATE payments SET status = ?, updated_at = ? WHERE transaction_id = ?',
      [status, new Date().toISOString(), transactionId],
      callback
    );
  }

  getPaymentsByUserId(userId, callback) {
    this.db.all(
      'SELECT * FROM payments WHERE user_id = ? ORDER BY created_at DESC',
      [userId],
      callback
    );
  }

  getAllPayments(callback) {
    this.db.all(`
      SELECT p.*, u.full_name, u.email 
      FROM payments p
      LEFT JOIN users u ON p.user_id = u.id
      ORDER BY p.created_at DESC
    `, callback);
  }

  // Usage methods
  recordUsage(userId, subscriptionId, dataUsed, callback) {
    const usageId = uuidv4();
    const today = new Date().toISOString().split('T')[0];
    
    this.db.run(
      'INSERT OR REPLACE INTO usage (id, user_id, subscription_id, data_used, date) VALUES (?, ?, ?, ?, ?)',
      [usageId, userId, subscriptionId, dataUsed, today],
      callback
    );
  }

  getUserUsage(userId, subscriptionId, callback) {
    this.db.all(
      'SELECT * FROM usage WHERE user_id = ? AND subscription_id = ? ORDER BY date DESC LIMIT 30',
      [userId, subscriptionId],
      callback
    );
  }

  // Ticket methods
  createTicket(ticketData, callback) {
    const { userId, subject, description, priority } = ticketData;
    const ticketId = uuidv4();
    
    this.db.run(
      'INSERT INTO tickets (id, user_id, subject, description, priority) VALUES (?, ?, ?, ?, ?)',
      [ticketId, userId, subject, description, priority],
      callback
    );
  }

  getUserTickets(userId, callback) {
    this.db.all(
      'SELECT * FROM tickets WHERE user_id = ? ORDER BY created_at DESC',
      [userId],
      callback
    );
  }

  // Notification methods
  createNotification(notificationData, callback) {
    const { userId, title, message, type } = notificationData;
    const notificationId = uuidv4();
    
    this.db.run(
      'INSERT INTO notifications (id, user_id, title, message, type) VALUES (?, ?, ?, ?, ?)',
      [notificationId, userId, title, message, type],
      callback
    );
  }

  getUserNotifications(userId, callback) {
    this.db.all(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC',
      [userId],
      callback
    );
  }

  // Admin / records methods
  getAllAccounts(callback) {
    // One row per client, with their active subscription (if any) and
    // total data used to date. Used by the admin dashboard.
    this.db.all(
      `SELECT
         u.id AS user_id,
         u.email,
         u.full_name,
         u.phone,
         u.created_at AS registered_at,
         s.id AS subscription_id,
         s.plan_name,
         s.plan_speed,
         s.plan_price,
         s.status AS subscription_status,
         s.expiry_date,
         (SELECT COALESCE(SUM(data_used), 0) FROM usage WHERE user_id = u.id) AS total_data_used
       FROM users u
       LEFT JOIN subscriptions s
         ON s.user_id = u.id AND s.status = 'active'
       WHERE u.role = 'client'
       ORDER BY u.created_at DESC`,
      callback
    );
  }

  getSubscriptionsExpiringSoon(withinDays, callback) {
    // Active subscriptions expiring within `withinDays` days that we
    // haven't already sent a renewal reminder for.
    this.db.all(
      `SELECT s.*, u.email, u.full_name
       FROM subscriptions s
       JOIN users u ON u.id = s.user_id
       WHERE s.status = 'active'
         AND date(s.expiry_date) <= date('now', '+' || ? || ' days')
         AND s.reminder_sent_at IS NULL`,
      [withinDays],
      callback
    );
  }

  markRenewalReminderSent(subscriptionId, callback) {
    this.db.run(
      'UPDATE subscriptions SET reminder_sent_at = ? WHERE id = ?',
      [new Date().toISOString(), subscriptionId],
      callback
    );
  }

  // Maintenance methods
  createMaintenance(maintenanceData, callback) {
    const { title, description, startTime, endTime, affectedAreas } = maintenanceData;
    const maintenanceId = uuidv4();
    
    this.db.run(
      'INSERT INTO maintenance (id, title, description, start_time, end_time, affected_areas) VALUES (?, ?, ?, ?, ?, ?)',
      [maintenanceId, title, description, startTime, endTime, affectedAreas],
      callback
    );
  }

  getActiveMaintenance(callback) {
    this.db.all(
      'SELECT * FROM maintenance WHERE status != "completed" ORDER BY start_time ASC',
      callback
    );
  }
}

module.exports = new Database();