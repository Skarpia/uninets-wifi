// Dashboard functionality
class Dashboard {
  constructor() {
    this.auth = new AuthManager();
    this.init();
  }

  async init() {
    if (!this.auth.isAuthenticated()) {
      window.location.href = 'login.html';
      return;
    }

    this.updateUserInfo();
    this.setupModals();
    this.setupForms();
    await this.loadDashboardData();
  }

  updateUserInfo() {
    const userNameElement = document.getElementById('user-name');
    if (userNameElement && this.auth.user.fullName) {
      userNameElement.textContent = this.auth.user.fullName;
    }
  }

  setupModals() {
    // Payment modal
    window.showPaymentModal = () => {
      const modal = document.getElementById('payment-modal');
      if (modal) {
        modal.style.display = 'block';
        modal.style.zIndex = '10000';
      }
    };

    window.closePaymentModal = () => {
      const modal = document.getElementById('payment-modal');
      if (modal) {
        modal.style.display = 'none';
      }
    };

    // Ticket modal
    window.showTicketModal = () => {
      document.getElementById('ticket-modal').style.display = 'block';
    };

    window.closeTicketModal = () => {
      document.getElementById('ticket-modal').style.display = 'none';
    };

    // Close modals when clicking outside
    window.addEventListener('click', (e) => {
      if (e.target.classList.contains('modal')) {
        e.target.style.display = 'none';
      }
    });

    // Close modals with Escape key
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal').forEach(modal => {
          modal.style.display = 'none';
        });
      }
    });
  }

  setupForms() {
    this.setupPaymentForm();
    this.setupTicketForm();
  }

  setupPaymentForm() {
    const paymentForm = document.getElementById('payment-form');
    const paymentResult = document.getElementById('payment-result');
    
    if (!paymentForm) return;

    paymentForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      paymentResult.textContent = 'Sending M-Pesa prompt...';
      paymentResult.style.color = '#555';

      const formData = new FormData(paymentForm);
      const payload = Object.fromEntries(formData);
      // Note: dashboard "Pay Bill" pays an existing subscription, so there's
      // no planId to attach here (that only applies on the landing-page
      // plan-selection flow in script.js).

      try {
        const response = await fetch(`${API_BASE_URL}/api/payment/mpesa`, {
          method: 'POST',
          headers: this.auth.getAuthHeaders(),
          body: JSON.stringify({
            phoneNumber: payload.phoneNumber,
            amount: parseFloat(payload.amount)
          })
        });

        const data = await response.json();

        if (response.ok && data.success) {
          if (data.demoMode) {
            paymentResult.textContent = `Demo Mode: ${data.message} Transaction ID: ${data.transactionId}`;
          } else {
            paymentResult.textContent = data.message || `M-Pesa prompt sent! Check your phone. Transaction ID: ${data.checkoutRequestID}`;
          }
          paymentResult.style.color = '#0b7832';
          paymentForm.reset();
          
          // Start checking payment status periodically
          if (data.checkoutRequestID) {
            this.checkPaymentStatus(data.checkoutRequestID);
          }
          
          setTimeout(() => {
            closePaymentModal();
            this.loadDashboardData(); // Refresh dashboard data
          }, 3000);
        } else {
          throw new Error(data.message || 'Failed to send M-Pesa prompt');
        }
      } catch (error) {
        paymentResult.textContent = error.message || 'Failed to send M-Pesa prompt. Please try again.';
        paymentResult.style.color = '#b00020';
      }
    });
  }

  async checkPaymentStatus(checkoutRequestID) {
    const maxAttempts = 10; // Check for 30 seconds (10 attempts × 3 seconds)
    let attempts = 0;

    const checkStatus = async () => {
      if (attempts >= maxAttempts) return;
      
      attempts++;
      
      try {
        const response = await fetch(`${API_BASE_URL}/api/payment/status/${checkoutRequestID}`, {
          headers: this.auth.getAuthHeaders()
        });

        const data = await response.json();

        if (response.ok && data.status === 'completed') {
          console.log('Payment completed successfully!');
          this.loadDashboardData(); // Refresh dashboard
          return;
        }

        // Check again in 3 seconds
        setTimeout(checkStatus, 3000);
      } catch (error) {
        console.error('Error checking payment status:', error);
      }
    };

    // Start checking after 5 seconds
    setTimeout(checkStatus, 5000);
  }

  setupTicketForm() {
    const ticketForm = document.getElementById('ticket-form');
    const ticketResult = document.getElementById('ticket-result');
    
    if (!ticketForm) return;

    ticketForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      ticketResult.textContent = 'Submitting ticket...';
      ticketResult.style.color = '#555';

      const formData = new FormData(ticketForm);
      const payload = Object.fromEntries(formData);

      try {
        const response = await fetch(`${API_BASE_URL}/api/client/tickets`, {
          method: 'POST',
          headers: this.auth.getAuthHeaders(),
          body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (response.ok) {
          ticketResult.textContent = 'Ticket submitted successfully!';
          ticketResult.style.color = '#0b7832';
          ticketForm.reset();
          
          setTimeout(() => {
            closeTicketModal();
            this.loadTickets(); // Refresh tickets list
          }, 1500);
        } else {
          throw new Error(data.message || 'Failed to submit ticket');
        }
      } catch (error) {
        ticketResult.textContent = error.message || 'Failed to submit ticket. Please try again.';
        ticketResult.style.color = '#b00020';
      }
    });
  }

  async loadDashboardData() {
    await Promise.all([
      this.loadSubscription(),
      this.loadUsage(),
      this.loadTickets(),
      this.loadNotifications(),
      this.loadMaintenance()
    ]);
  }

  async loadSubscription() {
    const container = document.getElementById('subscription-info');
    if (!container) return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/client/subscription`, {
        headers: this.auth.getAuthHeaders()
      });

      const subscription = await response.json();

      if (response.ok && subscription) {
        const expiryDate = new Date(subscription.expiry_date);
        const isExpired = expiryDate < new Date();
        const daysLeft = Math.ceil((expiryDate - new Date()) / (1000 * 60 * 60 * 24));

        container.innerHTML = `
          <div class="subscription-details">
            <div class="plan-info">
              <h3>${subscription.plan_name}</h3>
              <p class="speed">${subscription.plan_speed}</p>
              <p class="price">${subscription.plan_price}/month</p>
            </div>
            <div class="status-info">
              <div class="status ${isExpired ? 'expired' : 'active'}">
                ${isExpired ? 'Expired' : 'Active'}
              </div>
              <div class="expiry">
                ${isExpired ? 'Expired on' : 'Expires on'}: ${expiryDate.toLocaleDateString()}
              </div>
              ${!isExpired ? `<div class="days-left">${daysLeft} days left</div>` : ''}
            </div>
          </div>
          ${isExpired ? '<button class="btn btn-primary" onclick="showPaymentModal()">Renew Now</button>' : ''}
        `;
      } else {
        container.innerHTML = `
          <div class="no-subscription">
            <p>You don't have an active subscription.</p>
            <a href="index.html#plans" class="btn btn-primary">Choose a Plan</a>
          </div>
        `;
      }
    } catch (error) {
      container.innerHTML = '<p>Unable to load subscription information.</p>';
    }
  }

  async loadUsage() {
    const container = document.getElementById('usage-stats');
    if (!container) return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/client/usage`, {
        headers: this.auth.getAuthHeaders()
      });

      const usage = await response.json();

      if (response.ok) {
        if (usage.length === 0) {
          container.innerHTML = '<p>No usage data available.</p>';
          return;
        }

        // Calculate totals
        const totalData = usage.reduce((sum, day) => sum + day.data_used, 0);
        const avgDaily = totalData / usage.length;

        container.innerHTML = `
          <div class="usage-summary">
            <div class="usage-stat">
              <h4>Total Usage</h4>
              <p class="stat-value">${totalData.toFixed(2)} GB</p>
            </div>
            <div class="usage-stat">
              <h4>Daily Average</h4>
              <p class="stat-value">${avgDaily.toFixed(2)} GB</p>
            </div>
            <div class="usage-stat">
              <h4>Days Tracked</h4>
              <p class="stat-value">${usage.length}</p>
            </div>
          </div>
          <div class="usage-chart">
            <h4>Recent Usage (Last 7 Days)</h4>
            <div class="usage-bars">
              ${usage.slice(0, 7).map(day => `
                <div class="usage-bar">
                  <div class="bar" style="height: ${(day.data_used / 10) * 100}%"></div>
                  <span>${new Date(day.date).toLocaleDateString()}</span>
                  <span>${day.data_used.toFixed(1)} GB</span>
                </div>
              `).join('')}
            </div>
          </div>
        `;
      } else {
        container.innerHTML = '<p>Unable to load usage statistics.</p>';
      }
    } catch (error) {
      container.innerHTML = '<p>Unable to load usage statistics.</p>';
    }
  }

  async loadTickets() {
    const container = document.getElementById('tickets-list');
    if (!container) return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/client/tickets`, {
        headers: this.auth.getAuthHeaders()
      });

      const tickets = await response.json();

      if (response.ok) {
        if (tickets.length === 0) {
          container.innerHTML = '<p>No support tickets found.</p>';
          return;
        }

        container.innerHTML = tickets.map(ticket => `
          <div class="ticket-card">
            <div class="ticket-header">
              <h4>${ticket.subject}</h4>
              <span class="ticket-status ${ticket.status}">${ticket.status}</span>
            </div>
            <p class="ticket-description">${ticket.description}</p>
            <div class="ticket-meta">
              <span class="priority ${ticket.priority}">${ticket.priority}</span>
              <span class="date">${new Date(ticket.created_at).toLocaleDateString()}</span>
            </div>
          </div>
        `).join('');
      } else {
        container.innerHTML = '<p>Unable to load support tickets.</p>';
      }
    } catch (error) {
      container.innerHTML = '<p>Unable to load support tickets.</p>';
    }
  }

  async loadNotifications() {
    const container = document.getElementById('notifications-list');
    if (!container) return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/client/notifications`, {
        headers: this.auth.getAuthHeaders()
      });

      const notifications = await response.json();

      if (response.ok) {
        if (notifications.length === 0) {
          container.innerHTML = '<p>No notifications.</p>';
          return;
        }

        container.innerHTML = notifications.map(notification => `
          <div class="notification-card ${notification.type}">
            <div class="notification-header">
              <h4>${notification.title}</h4>
              <span class="date">${new Date(notification.created_at).toLocaleDateString()}</span>
            </div>
            <p>${notification.message}</p>
          </div>
        `).join('');
      } else {
        container.innerHTML = '<p>Unable to load notifications.</p>';
      }
    } catch (error) {
      container.innerHTML = '<p>Unable to load notifications.</p>';
    }
  }

  async loadMaintenance() {
    const container = document.getElementById('maintenance-alerts');
    if (!container) return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/maintenance`);
      const maintenance = await response.json();

      if (response.ok) {
        if (maintenance.length === 0) {
          container.innerHTML = '<p>No scheduled maintenance at this time.</p>';
          return;
        }

        container.innerHTML = maintenance.map(item => `
          <div class="maintenance-card ${item.status}">
            <div class="maintenance-header">
              <h4>${item.title}</h4>
              <span class="status ${item.status}">${item.status}</span>
            </div>
            <p>${item.description}</p>
            <div class="maintenance-time">
              <strong>Start:</strong> ${new Date(item.start_time).toLocaleString()}<br>
              <strong>End:</strong> ${new Date(item.end_time).toLocaleString()}
            </div>
            ${item.affected_areas ? `<p><strong>Affected Areas:</strong> ${item.affected_areas}</p>` : ''}
          </div>
        `).join('');
      } else {
        container.innerHTML = '<p>Unable to load maintenance information.</p>';
      }
    } catch (error) {
      container.innerHTML = '<p>Unable to load maintenance information.</p>';
    }
  }
}

// Include AuthManager class (since it's not imported)
class AuthManager {
  constructor() {
    this.token = localStorage.getItem('uninets_token');
    this.user = JSON.parse(localStorage.getItem('uninets_user') || '{}');
    this.setupLogout();
  }

  setupLogout() {
    // dashboard.html uses id="logout-btn" for its logout link.
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.logout();
      });
    }
  }

  logout() {
    localStorage.removeItem('uninets_token');
    localStorage.removeItem('uninets_user');
    this.token = null;
    this.user = {};
    window.location.href = 'index.html';
  }

  getAuthHeaders() {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.token}`
    };
  }

  isAuthenticated() {
    return !!this.token;
  }
}

// Initialize dashboard
const dashboard = new Dashboard();