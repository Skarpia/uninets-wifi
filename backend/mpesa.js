// ============================================================================
// DORMANT: Not currently wired into the app. Billing is manual for now
// (see billingManual.js / the "Confirm Payment" flow in dashboard.html and
// index.html). This file is kept so STK push can be re-enabled later once
// full Daraja credentials + a verified callback URL are available.
//
// SECURITY: all credentials below are read from environment variables only
// (see .env.example in this folder). Never hardcode keys/secrets in source
// files that might get committed to git or shared.
// ============================================================================
require('dotenv').config();
const https = require('https');
const crypto = require('crypto');

class MpesaService {
  constructor() {
    this.consumerKey = process.env.MPESA_CONSUMER_KEY;
    this.consumerSecret = process.env.MPESA_CONSUMER_SECRET;
    this.shortcode = process.env.MPESA_SHORTCODE || '5524944'; // Your PayBill number
    this.passkey = process.env.MPESA_PASSKEY;
    this.baseURL = process.env.MPESA_BASE_URL || 'https://sandbox.safaricom.co.ke'; // sandbox for testing
    this.callbackURL = process.env.MPESA_CALLBACK_URL; // set your real domain in .env

    if (!this.consumerKey || !this.consumerSecret) {
      console.warn(
        '[mpesa.js] MPESA_CONSUMER_KEY / MPESA_CONSUMER_SECRET are not set in .env. ' +
        'STK push calls will fail until these are configured. This is expected while ' +
        'billing is manual — safe to ignore for now.'
      );
    }
    this.accessToken = null;
    this.tokenExpiry = null;
  }

  // Get OAuth access token
  async getAccessToken() {
    // Check if we have a valid token
    if (this.accessToken && this.tokenExpiry && Date.now() < this.tokenExpiry) {
      return this.accessToken;
    }

    return new Promise((resolve, reject) => {
      const auth = Buffer.from(`${this.consumerKey}:${this.consumerSecret}`).toString('base64');
      
      const options = {
        hostname: this.baseURL.replace(/^https?:\/\//, ''),
        path: '/oauth/v1/generate?grant_type=client_credentials',
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/json'
        }
      };

      const req = https.request(options, (res) => {
        let data = '';
        
        res.on('data', (chunk) => {
          data += chunk;
        });
        
        res.on('end', () => {
          try {
            const response = JSON.parse(data);
            if (response.access_token) {
              this.accessToken = response.access_token;
              // Token expires in 1 hour (3600 seconds)
              this.tokenExpiry = Date.now() + (3500 * 1000); // Set expiry 50 seconds early
              resolve(this.accessToken);
            } else {
              reject(new Error('Failed to get access token'));
            }
          } catch (error) {
            reject(error);
          }
        });
      });

      req.on('error', (error) => {
        reject(error);
      });

      req.end();
    });
  }

  // Generate password for STK push
  generatePassword() {
    const timestamp = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, -1);
    const passwordString = `${this.shortcode}${this.passkey}${timestamp}`;
    return crypto.createHash('sha256').update(passwordString).digest('base64');
  }

  // Send STK push to customer
  async sendSTKPush(phoneNumber, amount, accountReference, transactionDesc) {
    try {
      const accessToken = await this.getAccessToken();
      const timestamp = new Date().toISOString().replace(/[-:T.]/g, '').slice(0, -1);
      const password = this.generatePassword();

      const requestBody = {
        BusinessShortCode: this.shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline',
        Amount: amount,
        PartyA: phoneNumber,
        PartyB: this.shortcode,
        PhoneNumber: phoneNumber,
        CallBackURL: this.callbackURL,
        AccountReference: accountReference,
        TransactionDesc: transactionDesc
      };

      return new Promise((resolve, reject) => {
        const options = {
          hostname: this.baseURL.replace(/^https?:\/\//, ''),
          path: '/mpesa/stkpush/v1/processrequest',
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
          }
        };

        const req = https.request(options, (res) => {
          let data = '';
          
          res.on('data', (chunk) => {
            data += chunk;
          });
          
          res.on('end', () => {
            try {
              const response = JSON.parse(data);
              resolve(response);
            } catch (error) {
              reject(error);
            }
          });
        });

        req.on('error', (error) => {
          reject(error);
        });

        req.write(JSON.stringify(requestBody));
        req.end();
      });

    } catch (error) {
      throw error;
    }
  }

  // Mock payment for testing (when real API is not available)
  async mockPayment(phoneNumber, amount) {
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          ResponseCode: '0',
          ResponseDescription: 'Success. Request accepted for processing',
          MerchantRequestID: 'MOCK_' + Date.now(),
          CheckoutRequestID: 'MOCK_CHECKOUT_' + Date.now(),
          CustomerMessage: 'Success. Request accepted for processing'
        });
      }, 2000); // Simulate 2 second delay
    });
  }
}

module.exports = new MpesaService();