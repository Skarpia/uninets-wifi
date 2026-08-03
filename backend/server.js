const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const nodemailer = require("nodemailer");
const cron = require("node-cron");
require("dotenv").config();
const database = require("./database");
const mpesaService = require("./mpesa");

const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  console.error(
    "[server.js] JWT_SECRET is not set in .env. Refusing to start with an " +
    "insecure default — set JWT_SECRET to a long random string (e.g. " +
    "`openssl rand -hex 32`) in your .env file."
  );
  process.exit(1);
}

// Email transporter (Gmail SMTP) - used by /api/contact to forward
// contact-form submissions to CONTACT_RECEIVER_EMAIL. Credentials come
// from .env; see .env.example for the keys you need to set.
let mailTransporter = null;
if (process.env.EMAIL_USER && process.env.EMAIL_APP_PASSWORD) {
  mailTransporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_APP_PASSWORD
    }
  });
} else {
  console.warn(
    "[server.js] EMAIL_USER / EMAIL_APP_PASSWORD not set in .env. " +
    "Contact form submissions will be logged but not emailed."
  );
}

app.use(cors({ origin: "*" }));
app.use(express.json());
app.use(morgan("dev"));

// Root route - lets you (and Render's health check) confirm the API is up
// by hitting the base URL directly.
app.get("/", (req, res) => {
  res.json({
    status: "success",
    message: "UniNets WiFi Backend is running",
    timestamp: new Date()
  });
});

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: "Access token required" });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: "Invalid or expired token" });
    }
    req.user = user;
    next();
  });
};

// Middleware to restrict a route to admin accounts only.
// Must run after authenticateToken, which populates req.user.
const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  next();
};

const plans = [
  {
    id: 1,
    name: "Basic Package",
    speed: "5 Mbps",
    price: "KSH 1,000",
    duration: "monthly",
    features: ["Basic browsing", "Social media", "Email", "Up to 3 devices"],
  },
  {
    id: 2,
    name: "Standard Package", 
    speed: "10 Mbps",
    price: "KSH 1,500",
    duration: "monthly",
    features: ["HD streaming", "Video calls", "Online gaming", "Up to 5 devices"],
  },
  {
    id: 3,
    name: "Premium Package",
    speed: "15 Mbps", 
    price: "KSH 2,000",
    duration: "monthly",
    features: ["4K streaming", "Multiple devices", "Fast downloads", "Up to 8 devices"],
  },
  {
    id: 4,
    name: "Ultra Package",
    speed: "20 Mbps",
    price: "KSH 2,500", 
    duration: "monthly",
    features: ["Ultra HD streaming", "Heavy gaming", "Multiple users", "Unlimited devices"],
  },
];

app.get("/api/plans", (req, res) => {
  res.json(plans);
});

app.post("/api/contact", async (req, res) => {
  const { name, email, service, message } = req.body || {};

  if (!name || !email || !message) {
    return res.status(400).json({ message: "Name, email, and message are required." });
  }

  console.log("New contact submission:");
  console.log("Name:", name);
  console.log("Email:", email);
  console.log("Service:", service);
  console.log("Message:", message);

  if (mailTransporter) {
    try {
      await mailTransporter.sendMail({
        from: `"Uninets Contact Form" <${process.env.EMAIL_USER}>`,
        to: process.env.CONTACT_RECEIVER_EMAIL || process.env.EMAIL_USER,
        replyTo: email,
        subject: `New contact form message from ${name}`,
        text:
          `Name: ${name}\n` +
          `Email: ${email}\n` +
          `Service: ${service || "Not specified"}\n\n` +
          `Message:\n${message}`
      });
    } catch (error) {
      // The submission was still logged above, so nothing is lost - but
      // let the client know delivery isn't guaranteed right now.
      console.error("Failed to send contact form email:", error.message);
      return res.status(500).json({
        message: "Your message was received but we couldn't send the email notification. Please try calling us instead."
      });
    }

    // Auto-reply to the visitor confirming we received their message.
    // Sent separately from the notification email above so that a failure
    // here (e.g. bad visitor email address) never blocks the notification
    // to us or the success response to the visitor.
    try {
      await mailTransporter.sendMail({
        from: `"Uninets" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: "We've received your message — Uninets",
        text:
          `Hi ${name},\n\n` +
          `Thanks for reaching out to Uninets. We've received your message and ` +
          `our team will get back to you within 24 hours.\n\n` +
          `Here's a copy of what you sent us:\n` +
          `Service: ${service || "Not specified"}\n` +
          `Message: ${message}\n\n` +
          `If your inquiry is urgent, you can also reach us directly at ` +
          `0714014209.\n\n` +
          `— Uninets WiFi and CCTV Installation`
      });
    } catch (error) {
      // Not fatal - the visitor still gets a success response, we just
      // log it so we know their confirmation email didn't go out.
      console.error("Failed to send auto-reply email:", error.message);
    }
  }

  return res.json({
    message: "Thank you for contacting Uninets. Our team will reach out to you shortly.",
  });
});

app.get("/api/company", (req, res) => {
  res.json({
    name: "UNINETS WiFi and CCTV Installation",
    phone: ["0714014209"],
    email: "salvecarpe2017@gmail.com",
    hours: "24/7 - Open throughout the week and weekends",
    location: {
      latitude: -1.2921,
      longitude: 36.8219,
      address: "Nairobi, Kenya"
    }
  });
});

// Authentication Routes
app.post("/api/auth/register", (req, res) => {
  const { email, password, fullName, phone } = req.body;

  if (!email || !password || !fullName) {
    return res.status(400).json({ message: "Email, password, and full name are required" });
  }

  database.getUserByEmail(email, (err, existingUser) => {
    if (err) return res.status(500).json({ message: "Database error" });
    if (existingUser) return res.status(400).json({ message: "User already exists" });

    database.createUser({ email, password, fullName, phone }, (err, user) => {
      if (err) return res.status(500).json({ message: "Failed to create user" });
      
      const token = jwt.sign({ id: user.id, email: user.email, role: 'client' }, JWT_SECRET);
      res.json({ user, token });
    });
  });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  database.getUserByEmail(email, (err, user) => {
    if (err) return res.status(500).json({ message: "Database error" });
    if (!user) return res.status(401).json({ message: "Invalid credentials" });

    bcrypt.compare(password, user.password, (err, isValid) => {
      if (err) return res.status(500).json({ message: "Authentication error" });
      if (!isValid) return res.status(401).json({ message: "Invalid credentials" });

      const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET);
      res.json({ user: { id: user.id, email: user.email, fullName: user.full_name, role: user.role }, token });
    });
  });
});

// Client Dashboard Routes (protected)
app.get("/api/client/subscription", authenticateToken, (req, res) => {
  database.getUserSubscription(req.user.id, (err, subscription) => {
    if (err) return res.status(500).json({ message: "Database error" });
    res.json(subscription || null);
  });
});

app.get("/api/client/usage", authenticateToken, (req, res) => {
  database.getUserSubscription(req.user.id, (err, subscription) => {
    if (err) return res.status(500).json({ message: "Database error" });
    if (!subscription) return res.json([]);
    
    database.getUserUsage(req.user.id, subscription.id, (err, usage) => {
      if (err) return res.status(500).json({ message: "Database error" });
      res.json(usage);
    });
  });
});

app.get("/api/client/tickets", authenticateToken, (req, res) => {
  database.getUserTickets(req.user.id, (err, tickets) => {
    if (err) return res.status(500).json({ message: "Database error" });
    res.json(tickets);
  });
});

app.post("/api/client/tickets", authenticateToken, (req, res) => {
  const { subject, description, priority } = req.body;
  
  if (!subject || !description) {
    return res.status(400).json({ message: "Subject and description are required" });
  }

  database.createTicket({ 
    userId: req.user.id, 
    subject, 
    description, 
    priority: priority || 'medium' 
  }, (err, ticket) => {
    if (err) return res.status(500).json({ message: "Failed to create ticket" });
    res.json({ message: "Ticket created successfully", ticket });
  });
});

app.get("/api/client/notifications", authenticateToken, (req, res) => {
  database.getUserNotifications(req.user.id, (err, notifications) => {
    if (err) return res.status(500).json({ message: "Database error" });
    res.json(notifications);
  });
});

// Admin Routes (protected, admin role only)
app.get("/api/admin/accounts", authenticateToken, requireAdmin, (req, res) => {
  database.getAllAccounts((err, accounts) => {
    if (err) return res.status(500).json({ message: "Database error" });
    res.json(accounts);
  });
});

// Manually record a usage entry for a client. This is the "real-time"
// entry point for now - call it whenever you have a usage figure to log
// (e.g. from a router export, or entered by hand). Once router/RADIUS
// integration exists, that system can call this same endpoint instead.
app.post("/api/admin/usage", authenticateToken, requireAdmin, (req, res) => {
  const { userId, subscriptionId, dataUsed } = req.body || {};

  if (!userId || !subscriptionId || dataUsed === undefined) {
    return res.status(400).json({ message: "userId, subscriptionId, and dataUsed are required" });
  }

  database.recordUsage(userId, subscriptionId, dataUsed, (err) => {
    if (err) return res.status(500).json({ message: "Failed to record usage" });
    res.json({ message: "Usage recorded successfully" });
  });
});

app.get("/api/admin/subscriptions", authenticateToken, requireAdmin, (req, res) => {
  database.getAllAccounts((err, accounts) => {
    if (err) return res.status(500).json({ message: "Database error" });
    // Reuse the accounts join since it already carries subscription +
    // expiry info per user; the admin page filters/sorts client-side.
    res.json(accounts);
  });
});

// Payment and Subscription Routes
app.post("/api/subscribe", authenticateToken, (req, res) => {
  const { planId, transactionId } = req.body;
  
  const plan = plans.find(p => p.id === planId);
  if (!plan) return res.status(400).json({ message: "Invalid plan" });

  const expiryDate = new Date();
  expiryDate.setMonth(expiryDate.getMonth() + 1);

  database.createSubscription({
    userId: req.user.id,
    planId: plan.id,
    planName: plan.name,
    planSpeed: plan.speed,
    planPrice: plan.price,
    expiryDate: expiryDate.toISOString()
  }, (err, subscription) => {
    if (err) return res.status(500).json({ message: "Failed to create subscription" });

    // Create payment record
    database.createPayment({
      userId: req.user.id,
      subscriptionId: subscription.id,
      amount: parseFloat(plan.price.replace('KSH ', '').replace(',', '')),
      transactionId
    }, (err) => {
      if (err) return res.status(500).json({ message: "Failed to record payment" });

      // Create notification
      database.createNotification({
        userId: req.user.id,
        title: "Subscription Activated",
        message: `Your ${plan.name} subscription has been activated successfully.`,
        type: "success"
      }, () => {});

      res.json({ message: "Subscription created successfully", subscription });
    });
  });
});

// M-Pesa STK Push Payment Integration
app.post("/api/payment/mpesa", authenticateToken, async (req, res) => {
  const { phoneNumber, amount, planId } = req.body;
  
  if (!phoneNumber || !amount) {
    return res.status(400).json({ message: "Phone number and amount are required" });
  }

  // Format phone number (ensure it starts with 254)
  const formattedPhone = phoneNumber.startsWith('0') 
    ? '254' + phoneNumber.substring(1) 
    : phoneNumber.startsWith('254') 
    ? phoneNumber 
    : '254' + phoneNumber;

  try {
    // Try to send STK push
    const response = await mpesaService.sendSTKPush(
      formattedPhone,
      amount,
      `PLAN_${planId}`,
      `Payment for UNINETS WiFi Plan ${planId}`
    );

    if (response.ResponseCode === '0') {
      // STK push sent successfully
      res.json({
        success: true,
        message: "M-Pesa STK push sent successfully. Please check your phone to complete payment.",
        checkoutRequestID: response.CheckoutRequestID,
        merchantRequestID: response.MerchantRequestID,
        customerMessage: response.CustomerMessage,
        paybillNumber: "5524944",
        businessName: "BARAKA UNINETS SOLUTION"
      });
    } else {
      // Fallback to mock payment for testing
      console.log('STK push failed, using mock payment:', response);
      const mockResponse = await mpesaService.mockPayment(phoneNumber, amount);
      
      res.json({
        success: true,
        message: "Payment processed successfully (Demo Mode)",
        transactionId: mockResponse.CheckoutRequestID,
        paybillNumber: "5524944",
        businessName: "BARAKA UNINETS SOLUTION",
        demoMode: true
      });
    }
  } catch (error) {
    console.error('M-Pesa payment error:', error);
    
    // Fallback to mock payment
    try {
      const mockResponse = await mpesaService.mockPayment(phoneNumber, amount);
      res.json({
        success: true,
        message: "Payment processed successfully (Demo Mode)",
        transactionId: mockResponse.CheckoutRequestID,
        paybillNumber: "5524944",
        businessName: "BARAKA UNINETS SOLUTION",
        demoMode: true
      });
    } catch (mockError) {
      res.status(500).json({ 
        message: "Payment processing failed. Please try again.",
        error: error.message 
      });
    }
  }
});

// M-Pesa Callback URL (for handling payment confirmations)
app.post("/api/mpesa/callback", (req, res) => {
  try {
    const { Body } = req.body;
    
    if (Body.stkCallback && Body.stkCallback.ResultCode === '0') {
      // Payment was successful
      const callbackData = Body.stkCallback.CallbackMetadata;
      const amount = callbackData.Item.find(item => item.Name === 'Amount').Value;
      const mpesaReceiptNumber = callbackData.Item.find(item => item.Name === 'MpesaReceiptNumber').Value;
      const phoneNumber = callbackData.Item.find(item => item.Name === 'PhoneNumber').Value;
      
      console.log('Payment successful:', {
        amount,
        mpesaReceiptNumber,
        phoneNumber,
        timestamp: new Date()
      });
      
      // Here you would typically:
      // 1. Update the payment status in your database
      // 2. Activate the user's subscription
      // 3. Send confirmation notification
      
    } else {
      // Payment failed
      console.log('Payment failed:', Body.stkCallback);
    }
    
    // Always respond with success to Safaricom
    res.json({ ResultCode: 0, ResultDesc: "Success" });
    
  } catch (error) {
    console.error('Callback error:', error);
    res.json({ ResultCode: 0, ResultDesc: "Success" });
  }
});

// Check payment status
app.get("/api/payment/status/:checkoutRequestID", authenticateToken, async (req, res) => {
  try {
    const { checkoutRequestID } = req.params;
    
    // In a real implementation, you would query Safaricom API for payment status
    // For now, return a mock response
    res.json({
      success: true,
      status: "completed",
      message: "Payment completed successfully",
      checkoutRequestID
    });
    
  } catch (error) {
    res.status(500).json({ message: "Failed to check payment status" });
  }
});

// Public maintenance alerts
app.get("/api/maintenance", (req, res) => {
  database.getActiveMaintenance((err, maintenance) => {
    if (err) return res.status(500).json({ message: "Database error" });
    res.json(maintenance);
  });
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "Uninets backend" });
});

// Renewal reminders: once a day, find active subscriptions expiring within
// 3 days that haven't been reminded about yet, then notify the client both
// in-app (notifications table, shown on their dashboard) and by email.
async function checkRenewalReminders() {
  database.getSubscriptionsExpiringSoon(3, async (err, subs) => {
    if (err) {
      console.error("[renewal reminders] Database error:", err.message);
      return;
    }

    for (const sub of subs) {
      database.createNotification({
        userId: sub.user_id,
        title: "Subscription Renewal Due Soon",
        message: `Your ${sub.plan_name} plan expires on ${new Date(sub.expiry_date).toLocaleDateString()}. Renew soon to avoid interruption.`,
        type: "warning"
      }, () => {});

      if (mailTransporter) {
        try {
          await mailTransporter.sendMail({
            from: `"Uninets" <${process.env.EMAIL_USER}>`,
            to: sub.email,
            subject: "Your Uninets subscription is expiring soon",
            text:
              `Hi ${sub.full_name},\n\n` +
              `Your ${sub.plan_name} (${sub.plan_speed}) subscription expires on ` +
              `${new Date(sub.expiry_date).toLocaleDateString()}.\n\n` +
              `Please renew soon to avoid any interruption to your service. ` +
              `You can renew by logging in and selecting your plan again, or ` +
              `by paying directly via M-Pesa PayBill 5524944.\n\n` +
              `Questions? Call us at 0714014209.\n\n` +
              `— Uninets WiFi and CCTV Installation`
          });
        } catch (error) {
          console.error(`[renewal reminders] Failed to email ${sub.email}:`, error.message);
        }
      }

      database.markRenewalReminderSent(sub.id, () => {});
    }

    if (subs.length > 0) {
      console.log(`[renewal reminders] Sent ${subs.length} renewal reminder(s).`);
    }
  });
}

// Run once at startup, then daily at 8:00 AM server time.
checkRenewalReminders();
cron.schedule("0 8 * * *", checkRenewalReminders);

app.listen(PORT, () => {
  console.log(`Uninets backend listening on http://localhost:${PORT}`);
});