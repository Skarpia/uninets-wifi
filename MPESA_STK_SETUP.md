# M-Pesa STK Push Integration Setup

This guide will help you set up M-Pesa STK Push payment integration for UNINETS WiFi using PayBill number 5524944.

## 📋 Prerequisites

1. **Node.js** installed on your system
2. **Safaricom Developer Account** - Register at https://developer.safaricom.co.ke/
3. **Active M-Pesa PayBill Number** - Your PayBill number: 5524944

## 🔧 Setup Steps

### 1. Get M-Pesa API Credentials

1. Go to [Safaricom Developer Portal](https://developer.safaricom.co.ke/)
2. Login or create an account
3. Create a new app
4. Select **M-Pesa API** and add the following endpoints:
   - Lipa Na M-Pesa Online Payment (STK Push)
   - Transaction Status
   - OAuth Token Generation

5. You'll receive your existing credentials:
   - **Consumer Key**: `sH764HAGsD6vbgvtqtrdK8wouUAwhTsgDnAhyppH5zggQ15t`
   - **Consumer Secret**: `KgStTmVSmYsg8XXJER9gpYyK8PPQYg2RBX8sTmqoMJynyRBfNWeGGOEVRcsJqmmJ`

### 2. Get Passkey

1. In your Safaricom Developer Portal
2. Go to your app's **Lipa Na M-Pesa Online** credentials
3. Copy the **Passkey** (this is different from Consumer Secret)
4. Update the passkey in `backend/config.js`:
   ```javascript
   passkey: 'YOUR_SANDBOX_PASSKEY' // Replace with actual passkey
   ```

### 3. Configure Callback URL

1. **For Testing (Sandbox):** Use ngrok or similar service
   ```bash
   # Install ngrok
   npm install -g ngrok
   
   # Run your backend on port 4000
   cd backend && npm start
   
   # In another terminal, expose port 4000
   ngrok http 4000
   ```

2. **Update Callback URL:**
   - Copy the ngrok URL (e.g., https://abc123.ngrok.io)
   - Update `backend/config.js`:
   ```javascript
   callbackURL: 'https://abc123.ngrok.io/api/mpesa/callback'
   ```

3. **In Safaricom Developer Portal:**
   - Go to your app's Lipa Na M-Pesa Online settings
   - Set Confirmation URL to: `https://abc123.ngrok.io/api/mpesa/callback`
   - Set Validation URL to: `https://abc123.ngrok.io/api/mpesa/callback`

### 4. Install Dependencies

```bash
cd backend
npm install
```

### 5. Start Server

```bash
npm start
```

You should see:
```
Uninets backend listening on http://localhost:4000
M-Pesa service initialized with PayBill number: 5524944
```

## 🚀 How STK Push Works

### STK Push Flow:
1. User enters phone number and amount on your website
2. System sends STK push request to M-Pesa
3. User receives M-Pesa prompt on their phone
4. User enters M-Pesa PIN to confirm payment
5. M-Pesa sends confirmation to your callback URL
6. System automatically activates user's subscription
7. User receives confirmation notification

### Payment Status:
- System automatically checks payment status
- Updates user dashboard when payment is confirmed
- Sends notifications for successful payments

## 🌐 Production Deployment

For live payments:

1. **Update `backend/config.js`:**
   ```javascript
   const currentConfig = mpesaConfig.production;
   ```

2. **Get Production Credentials:**
   - Contact Safaricom for production API access
   - Update consumer keys and secrets
   - Get production passkey

3. **Set Live Callback URL:**
   ```javascript
   callbackURL: 'https://your-domain.com/api/mpesa/callback'
   ```

4. **Update Safaricom Portal:**
   - Set production callback URLs
   - Test with small amounts first

## 🔍 Testing

### Sandbox Mode:
The system automatically uses Safaricom sandbox for testing. You can test with:
- Phone: `254708374149` (Safaricom test number)
- Amount: Any amount (no actual charges)
- Real STK push responses

### Demo Mode:
If API fails, system falls back to demo mode for testing purposes.

## 🔧 Configuration Files

### `backend/mpesa.js`
- M-Pesa service class with STK push functionality
- Handles OAuth token generation
- Formats phone numbers correctly
- Includes error handling and fallback

### `backend/config.js`
- Environment configuration (sandbox/production)
- PayBill number: 5524944
- Consumer credentials and callback URL

### `backend/server.js`
- STK push API endpoints
- Payment status checking
- Callback handling for confirmations

## 📞 Support

- **Safaricom Developer Support:** developers@safaricom.co.ke
- **M-Pesa Business Support:** 100 (Safaricom customer care)
- **Your PayBill Number:** 5524944

## 🔒 Security Notes

- Never expose Consumer Secret in frontend code
- Use HTTPS in production
- Validate all callback responses
- Implement proper error handling
- Keep logs secure (don't log sensitive data)

---

**Your Business Details:**
- **PayBill Number:** 5524944
- **Business Name:** BARAKA UNINETS SOLUTION
- **Consumer Key:** sH764HAGsD6vbgvtqtrdK8wouUAwhTsgDnAhyppH5zggQ15t
- **Consumer Secret:** KgStTmVSmYsg8XXJER9gpYyK8PPQYg2RBX8sTmqoMJynyRBfNWeGGOEVRcsJqmmJ

The system is now ready for M-Pesa STK push payments with your PayBill number!
