document.addEventListener("DOMContentLoaded", () => {
  const yearSpan = document.getElementById("year");
  if (yearSpan) yearSpan.textContent = new Date().getFullYear();

  loadPlans();
  loadCompanyInfo();
  setupPaymentModal();

  const availabilityForm = document.getElementById("availability-form");
  const availabilityResult = document.getElementById("availability-result");
  if (availabilityForm && availabilityResult) {
    availabilityForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(availabilityForm));
      if (!data.location) return;
      availabilityResult.textContent = `Good news! UNINETS service is likely available in ${data.location}. Our team will confirm exact coverage when you contact us.`;
      availabilityResult.style.color = "#0b7832";
    });
  }

  const contactForm = document.getElementById("contact-form");
  const contactResult = document.getElementById("contact-result");
  if (contactForm && contactResult) {
    contactForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      contactResult.textContent = "Sending...";
      contactResult.style.color = "#555";

      const payload = Object.fromEntries(new FormData(contactForm));

      try {
        const res = await fetch(`${API_BASE_URL}/api/contact`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (res.ok) {
          contactResult.textContent = data.message || "Message sent successfully.";
          contactResult.style.color = "#0b7832";
          contactForm.reset();
        } else {
          throw new Error(data.message || "Failed to send message");
        }
      } catch (err) {
        contactResult.textContent = "Could not send message. Please try again later.";
        contactResult.style.color = "#b00020";
      }
    });
  }
});

async function loadCompanyInfo() {
  try {
    const res = await fetch(`${API_BASE_URL}/api/company`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to load company info");
    
    // Update contact info in the page if needed
    const contactInfo = document.querySelector(".contact-info");
    if (contactInfo) {
      contactInfo.innerHTML = `
        <li><strong>Email:</strong> ${data.email}</li>
        <li><strong>Phone:</strong> ${data.phone.join(" / ")}</li>
        <li><strong>Hours:</strong> ${data.hours}</li>
      `;
    }

    // Add map if location is available
    if (data.location) {
      addMapToContact(data.location);
    }
  } catch (err) {
    console.log("Could not load company info");
  }
}

function addMapToContact(location) {
  const contactSection = document.getElementById("contact");
  if (!contactSection) return;

  const mapDiv = document.createElement("div");
  mapDiv.className = "map-container";
  mapDiv.innerHTML = `
    <h3>Our Location</h3>
    <div class="map-wrapper">
      <iframe 
        src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3988.8174255084485!2d${location.longitude}!3d${location.latitude}!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2z${location.latitude}!5e0!3m2!1sen!2ske!4v1!5m2!1sen!2ske"
        width="100%" 
        height="300" 
        style="border:0; border-radius: 8px;" 
        allowfullscreen="" 
        loading="lazy">
      </iframe>
    </div>
    <p><a href="https://www.google.com/maps?q=${location.latitude},${location.longitude}" target="_blank">Get directions on Google Maps</a></p>
  `;
  
  contactSection.querySelector(".section-split").appendChild(mapDiv);
}

async function loadPlans() {
  const container = document.getElementById("plans-container");
  if (!container) return;

  try {
    const res = await fetch(`${API_BASE_URL}/api/plans`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || "Failed to load");

    container.innerHTML = "";
    data.forEach((plan) => {
      const card = document.createElement("article");
      card.className = "plan-card";
      card.innerHTML = `
        <div class="plan-name">${plan.name}</div>
        <div class="plan-speed">${plan.speed}</div>
        <div class="plan-price">${plan.price}<span>/${plan.duration || 'month'}</span></div>
        <div class="plan-features">${plan.features.join(" • ")}</div>
        <div class="plan-cta">
          <button class="btn btn-secondary select-plan" data-plan-id="${plan.id}" data-plan-name="${plan.name}" data-plan-price="${plan.price}">Select plan</button>
        </div>
      `;
      container.appendChild(card);
    });
  } catch (err) {
    container.innerHTML = "<p>Unable to load plans right now. Please try again later.</p>";
  }
}

// Payment Modal functionality
function setupPaymentModal() {
  // Payment modal functions
  window.showPaymentModal = (planId, planName, planPrice) => {
    const modal = document.getElementById('payment-modal');
    const selectedPlanName = document.getElementById('selected-plan-name');
    const selectedPlanPrice = document.getElementById('selected-plan-price');
    
    if (selectedPlanName) selectedPlanName.textContent = planName || 'Selected Plan';
    if (selectedPlanPrice) selectedPlanPrice.textContent = planPrice || 'Price';
    
    modal.style.display = 'block';
    
    // Store plan data for form submission
    modal.dataset.planId = planId;
    modal.dataset.planName = planName;
    modal.dataset.planPrice = planPrice;
  };

  window.closePaymentModal = () => {
    document.getElementById('payment-modal').style.display = 'none';
  };

  // Handle plan selection buttons
  document.addEventListener('click', (e) => {
    if (e.target.classList.contains('select-plan')) {
      const planId = e.target.dataset.planId;
      const planName = e.target.dataset.planName;
      const planPrice = e.target.dataset.planPrice;
      showPaymentModal(planId, planName, planPrice);
    }
  });

  // Close modal when clicking outside
  window.addEventListener('click', (e) => {
    const modal = document.getElementById('payment-modal');
    if (e.target === modal) {
      closePaymentModal();
    }
  });

  // Close modal with Escape key
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closePaymentModal();
    }
  });

  // Handle payment form submission
  const paymentForm = document.getElementById('payment-form');
  const paymentResult = document.getElementById('payment-result');
  
  if (paymentForm && paymentResult) {
    paymentForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      paymentResult.textContent = 'Processing subscription...';
      paymentResult.style.color = '#555';

      const modal = document.getElementById('payment-modal');
      const formData = new FormData(paymentForm);
      const payload = Object.fromEntries(formData);
      payload.planId = modal.dataset.planId;

      try {
        // Check if user is logged in
        const token = localStorage.getItem('uninets_token');
        
        if (token) {
          // Authenticated user - send STK push
          const response = await fetch(`${API_BASE_URL}/api/payment/mpesa`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
              phoneNumber: payload.phoneNumber,
              amount: parseFloat(payload.amount),
              planId: parseInt(payload.planId)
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
              checkPaymentStatus(data.checkoutRequestID);
            }
            
            setTimeout(() => {
              closePaymentModal();
              window.location.href = 'dashboard.html';
            }, 3000);
          } else {
            throw new Error(data.message || 'Failed to send M-Pesa prompt');
          }
        } else {
          // Guest user - show success message and prompt to register
          paymentResult.textContent = 'M-Pesa prompt sent! Please register or login to activate your subscription.';
          paymentResult.style.color = '#0b7832';
          paymentForm.reset();
          
          setTimeout(() => {
            closePaymentModal();
            window.location.href = 'register.html';
          }, 3000);
        }
      } catch (error) {
        paymentResult.textContent = error.message || 'Failed to send M-Pesa prompt. Please try again.';
        paymentResult.style.color = '#b00020';
      }
    });
  }

  // Payment status checking function
  function checkPaymentStatus(checkoutRequestID) {
    const maxAttempts = 10;
    let attempts = 0;

    const checkStatus = async () => {
      if (attempts >= maxAttempts) return;
      
      attempts++;
      
      try {
        const response = await fetch(`${API_BASE_URL}/api/payment/status/${checkoutRequestID}`);
        const data = await response.json();

        if (data.success && data.status === 'completed') {
          console.log('Payment completed successfully!');
          return;
        }

        setTimeout(checkStatus, 3000);
      } catch (error) {
        console.error('Error checking payment status:', error);
      }
    };

    setTimeout(checkStatus, 5000);
  }
}