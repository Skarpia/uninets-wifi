// M-Pesa Daraja API Configuration
//
// SECURITY: credentials are read from environment variables only.
// See .env.example for the keys you need to fill in.
// NOTE: this file is currently unused (server.js only requires ./mpesa),
// but is kept in sync in case something starts requiring it later.
require('dotenv').config();

const mpesaConfig = {
  sandbox: {
    consumerKey: process.env.MPESA_CONSUMER_KEY,
    consumerSecret: process.env.MPESA_CONSUMER_SECRET,
    shortCode: process.env.MPESA_SHORTCODE || '5524944', // Your PayBill number
    passkey: process.env.MPESA_PASSKEY,
    baseURL: 'https://sandbox.safaricom.co.ke',
    callbackURL: process.env.MPESA_CALLBACK_URL
  },

  production: {
    consumerKey: process.env.MPESA_CONSUMER_KEY,
    consumerSecret: process.env.MPESA_CONSUMER_SECRET,
    shortCode: process.env.MPESA_SHORTCODE || '5524944',
    passkey: process.env.MPESA_PASSKEY,
    baseURL: 'https://api.safaricom.co.ke',
    callbackURL: process.env.MPESA_CALLBACK_URL
  }
};

// Use sandbox for development, change to production for live
const currentConfig = mpesaConfig[process.env.MPESA_ENV || 'sandbox'];

module.exports = currentConfig;