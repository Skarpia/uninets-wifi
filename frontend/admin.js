// Admin dashboard functionality.
//
// Field names confirmed against backend/database.js -> getAllAccounts(),
// which joins users + their active subscription and computes total data
// used via a subquery. Column aliases from that query:
//   user_id, email, full_name, phone, registered_at, subscription_id,
//   plan_name, plan_speed, plan_price, subscription_status, expiry_date,
//   total_data_used

const ACCOUNT_FIELD_MAP = {
  userId: 'user_id',
  fullName: 'full_name',
  email: 'email',
  phone: 'phone',
  planName: 'plan_name',
  planSpeed: 'plan_speed',
  planPrice: 'plan_price',
  expiryDate: 'expiry_date',
  subscriptionId: 'subscription_id',
  totalDataUsed: 'total_data_used',
  createdAt: 'registered_at'
};

class AdminManager {
  constructor() {
    this.token = localStorage.getItem('uninets_token');
    this.user = JSON.parse(localStorage.getItem('uninets_user') || '{}');
    this.accounts = [];
    this.init();
  }

  getAuthHeaders() {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.token}`
    };
  }

  async init() {
    // No token at all -> definitely not logged in.
    if (!this.token) {
      this.showGate();
      return;
    }

    this.setupLogout();
    this.setupRefresh();
    this.setupUsageForm();
    this.setupUsageModalClose();

    await this.loadAccounts();
  }

  showGate() {
    document.getElementById('gate').style.display = 'block';
    document.getElementById('admin-content').style.display = 'none';
  }

  showContent() {
    document.getElementById('gate').style.display = 'none';
    document.getElementById('admin-content').style.display = 'block';
  }

  setupLogout() {
    const logoutLink = document.getElementById('logout-link');
    if (logoutLink) {
      logoutLink.addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.removeItem('uninets_token');
        localStorage.removeItem('uninets_user');
        window.location.href = 'login.html';
      });
    }
  }

  setupRefresh() {
    const refreshBtn = document.getElementById('refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => this.loadAccounts());
    }
  }

  async loadAccounts() {
    const status = document.getElementById('admin-status');
    const tbody = document.getElementById('accounts-body');
    status.textContent = 'Loading accounts…';
    status.style.color = '#555';

    try {
      const response = await fetch(`${API_BASE_URL}/api/admin/accounts`, {
        headers: this.getAuthHeaders()
      });

      // Not logged in as admin -> the backend's requireAdmin middleware
      // returns 403. Token itself being invalid/expired returns 403 too
      // (authenticateToken). Either way, show the gate instead of the table.
      if (response.status === 401 || response.status === 403) {
        this.showGate();
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to load accounts');
      }

      this.accounts = Array.isArray(data) ? data : [];
      this.showContent();
      this.renderSummary();
      this.renderTable();
      status.textContent = `Loaded ${this.accounts.length} account(s).`;
      status.style.color = '#0b7832';
    } catch (error) {
      tbody.innerHTML = `<tr><td colspan="9">Unable to load accounts.</td></tr>`;
      status.textContent = error.message || 'Unable to load accounts.';
      status.style.color = '#b00020';
    }
  }

  // Classify an account's subscription status from its expiry date.
  // Returns one of: 'none', 'active', 'soon', 'expired'.
  getStatus(account) {
    const expiryRaw = account[ACCOUNT_FIELD_MAP.expiryDate];
    if (!expiryRaw) return 'none';

    const expiry = new Date(expiryRaw);
    const now = new Date();
    const daysLeft = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));

    if (daysLeft < 0) return 'expired';
    if (daysLeft <= 3) return 'soon';
    return 'active';
  }

  renderSummary() {
    const container = document.getElementById('summary-cards');
    const total = this.accounts.length;
    const active = this.accounts.filter(a => this.getStatus(a) === 'active').length;
    const soon = this.accounts.filter(a => this.getStatus(a) === 'soon').length;
    const expired = this.accounts.filter(a => this.getStatus(a) === 'expired').length;

    container.innerHTML = `
      <div class="summary-card">
        <div class="num">${total}</div>
        <div class="label">Total Accounts</div>
      </div>
      <div class="summary-card">
        <div class="num">${active}</div>
        <div class="label">Active</div>
      </div>
      <div class="summary-card">
        <div class="num">${soon}</div>
        <div class="label">Expiring Soon</div>
      </div>
      <div class="summary-card">
        <div class="num">${expired}</div>
        <div class="label">Expired</div>
      </div>
    `;
  }

  renderTable() {
    const tbody = document.getElementById('accounts-body');

    if (this.accounts.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9">No accounts found.</td></tr>`;
      return;
    }

    const badgeFor = (status) => {
      const map = {
        active: '<span class="badge badge-active">Active</span>',
        soon: '<span class="badge badge-soon">Expiring Soon</span>',
        expired: '<span class="badge badge-expired">Expired</span>',
        none: '<span class="badge badge-none">No Plan</span>'
      };
      return map[status] || map.none;
    };

    tbody.innerHTML = this.accounts.map(account => {
      const status = this.getStatus(account);
      const fullName = account[ACCOUNT_FIELD_MAP.fullName] || '—';
      const email = account[ACCOUNT_FIELD_MAP.email] || '—';
      const phone = account[ACCOUNT_FIELD_MAP.phone] || '—';
      const planName = account[ACCOUNT_FIELD_MAP.planName] || '—';
      const expiryRaw = account[ACCOUNT_FIELD_MAP.expiryDate];
      const expiry = expiryRaw ? new Date(expiryRaw).toLocaleDateString() : '—';
      const totalUsed = account[ACCOUNT_FIELD_MAP.totalDataUsed];
      const totalUsedDisplay = (totalUsed === undefined || totalUsed === null)
        ? '—'
        : `${Number(totalUsed).toFixed(2)} GB`;
      const createdRaw = account[ACCOUNT_FIELD_MAP.createdAt];
      const registered = createdRaw ? new Date(createdRaw).toLocaleDateString() : '—';
      const userId = account[ACCOUNT_FIELD_MAP.userId];
      const subscriptionId = account[ACCOUNT_FIELD_MAP.subscriptionId] || '';

      return `
        <tr>
          <td>${fullName}</td>
          <td>${email}</td>
          <td>${phone}</td>
          <td>${planName}</td>
          <td>${badgeFor(status)}</td>
          <td>${expiry}</td>
          <td>${totalUsedDisplay}</td>
          <td>${registered}</td>
          <td>
            <button class="log-btn" data-user-id="${userId}" data-subscription-id="${subscriptionId}" data-name="${fullName}">
              Log Usage
            </button>
          </td>
        </tr>
      `;
    }).join('');

    // Wire up "Log Usage" buttons after render (event delegation avoids
    // needing to re-bind every time the table refreshes).
    tbody.querySelectorAll('.log-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.openUsageModal(
          btn.dataset.userId,
          btn.dataset.subscriptionId,
          btn.dataset.name
        );
      });
    });
  }

  openUsageModal(userId, subscriptionId, name) {
    document.getElementById('usage-user-id').value = userId;
    document.getElementById('usage-subscription-id').value = subscriptionId;
    document.getElementById('usage-modal-client').textContent = `Client: ${name}`;
    document.getElementById('usage-data').value = '';
    document.getElementById('usage-result').textContent = '';

    if (!subscriptionId) {
      document.getElementById('usage-result').textContent =
        'This client has no active subscription to log usage against.';
      document.getElementById('usage-result').style.color = '#b00020';
    }

    document.getElementById('usage-modal').style.display = 'block';
  }

  setupUsageModalClose() {
    window.closeUsageModal = () => {
      document.getElementById('usage-modal').style.display = 'none';
    };

    window.addEventListener('click', (e) => {
      if (e.target.id === 'usage-modal') {
        window.closeUsageModal();
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        window.closeUsageModal();
      }
    });
  }

  setupUsageForm() {
    const form = document.getElementById('usage-form');
    const result = document.getElementById('usage-result');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const userId = document.getElementById('usage-user-id').value;
      const subscriptionId = document.getElementById('usage-subscription-id').value;
      const dataUsed = parseFloat(document.getElementById('usage-data').value);

      if (!subscriptionId) {
        result.textContent = 'Cannot log usage: no subscription for this client.';
        result.style.color = '#b00020';
        return;
      }

      result.textContent = 'Saving…';
      result.style.color = '#555';

      try {
        const response = await fetch(`${API_BASE_URL}/api/admin/usage`, {
          method: 'POST',
          headers: this.getAuthHeaders(),
          body: JSON.stringify({
            userId,
            subscriptionId,
            dataUsed
          })
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || 'Failed to record usage');
        }

        result.textContent = 'Usage recorded successfully.';
        result.style.color = '#0b7832';

        setTimeout(() => {
          window.closeUsageModal();
          this.loadAccounts(); // refresh totals
        }, 1000);
      } catch (error) {
        result.textContent = error.message || 'Failed to record usage.';
        result.style.color = '#b00020';
      }
    });
  }
}

const adminManager = new AdminManager();