// Authentication management
// API_BASE_URL is declared once in api-config.js, which must be loaded
// before this script on every page. Do NOT redeclare it here - a second
// `const API_BASE_URL` in the same global scope throws a SyntaxError and
// silently breaks this entire file (which is what was blocking login).

class AuthManager {
  constructor() {
    this.token = localStorage.getItem('uninets_token');
    this.user = JSON.parse(localStorage.getItem('uninets_user') || '{}');
    this.init();
  }

  init() {
    // Check if user is logged in and redirect if needed
    if (window.location.pathname.includes('dashboard.html') && !this.token) {
      window.location.href = 'login.html';
      return;
    }

    // Setup forms
    this.setupLoginForm();
    this.setupRegisterForm();
    this.setupLogout();
  }

  setupLoginForm() {
    const loginForm = document.getElementById('login-form');
    const loginResult = document.getElementById('login-result');
    
    if (!loginForm) return;

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      loginResult.textContent = 'Logging in...';
      loginResult.style.color = '#555';

      const formData = new FormData(loginForm);
      const payload = Object.fromEntries(formData);

      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (response.ok) {
          this.token = data.token;
          this.user = data.user;
          localStorage.setItem('uninets_token', this.token);
          localStorage.setItem('uninets_user', JSON.stringify(this.user));
          
          loginResult.textContent = 'Login successful! Redirecting...';
          loginResult.style.color = '#0b7832';
          
          setTimeout(() => {
            window.location.href = 'dashboard.html';
          }, 1500);
        } else {
          throw new Error(data.message || 'Login failed');
        }
      } catch (error) {
        loginResult.textContent = error.message || 'Login failed. Please try again.';
        loginResult.style.color = '#b00020';
      }
    });
  }

  setupRegisterForm() {
    const registerForm = document.getElementById('register-form');
    const registerResult = document.getElementById('register-result');
    
    if (!registerForm) return;

    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      registerResult.textContent = 'Creating account...';
      registerResult.style.color = '#555';

      const formData = new FormData(registerForm);
      const payload = Object.fromEntries(formData);

      // Validate passwords match
      if (payload.password !== payload.confirmPassword) {
        registerResult.textContent = 'Passwords do not match';
        registerResult.style.color = '#b00020';
        return;
      }

      // Remove confirmPassword from payload
      delete payload.confirmPassword;

      try {
        const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (response.ok) {
          this.token = data.token;
          this.user = data.user;
          localStorage.setItem('uninets_token', this.token);
          localStorage.setItem('uninets_user', JSON.stringify(this.user));
          
          registerResult.textContent = 'Account created successfully! Redirecting...';
          registerResult.style.color = '#0b7832';
          
          setTimeout(() => {
            window.location.href = 'dashboard.html';
          }, 1500);
        } else {
          throw new Error(data.message || 'Registration failed');
        }
      } catch (error) {
        registerResult.textContent = error.message || 'Registration failed. Please try again.';
        registerResult.style.color = '#b00020';
      }
    });
  }

  setupLogout() {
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

// Initialize auth manager
const auth = new AuthManager();