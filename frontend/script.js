let currentUser = JSON.parse(localStorage.getItem('currentUser')) || null;
let isRegisterMode = false;

// Premium UI Logic: Reveal on Scroll
const revealOnScroll = () => {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.room-card, .section-header, .glass-panel, .inventory-card').forEach(el => {
    el.style.opacity = "0";
    el.style.transform = "translateY(30px)";
    el.style.transition = "all 0.8s cubic-bezier(0.2, 0.8, 0.2, 1)";
    observer.observe(el);
  });
};

const injectStyles = () => {
  const style = document.createElement('style');
  style.textContent = `
    .revealed { opacity: 1 !important; transform: translateY(0) !important; }
    ::selection { background: var(--accent); color: #020617; }
    .glass-panel { transition: var(--transition); }
    .glass-panel:hover { box-shadow: 0 20px 40px rgba(0,0,0,0.4); }
  `;
  document.head.appendChild(style);
};

document.addEventListener("DOMContentLoaded", () => {
  injectStyles();
  initNavbar();
  initTheme();
  initAuthModals();

  const path = window.location.pathname;
  
  if (path.includes('rooms.html')) {
    initRoomsPage();
  } else if (path.includes('profile.html')) {
    initProfilePage();
  } else if (path.includes('admin.html') || path.endsWith('/admin') || path.endsWith('/admin/')) {
    initAdminPage();
  } else if (path.includes('booking.html')) {
    initBookingPage();
  } else if (path.includes('hotels.html')) {
    initHotelsPage();
  } else {
    initHomePage();
  }

  // Trigger animations
  setTimeout(revealOnScroll, 600);
});

function initTheme() {
  const savedTheme = localStorage.getItem('theme') || 'dark';
  if (savedTheme === 'light') {
    document.body.classList.add('light-mode');
  }
}

function toggleTheme() {
  document.body.classList.toggle('light-mode');
  const theme = document.body.classList.contains('light-mode') ? 'light' : 'dark';
  localStorage.setItem('theme', theme);
  
  // Re-render components to apply mode-specific styles if any (like images)
  const path = window.location.pathname;
  if (path.includes('rooms.html')) fetchRooms(currentFilters, "rooms");
  else if (path.includes('hotels.html')) loadHotels('hotelCards');
}

function initNavbar() {
  const navAuthBtn = document.getElementById("navAuthBtn");
  const adminBtn = document.getElementById("adminBtn");
  const navActions = document.querySelector(".nav-actions");

  // Re-sync currentUser
  currentUser = JSON.parse(localStorage.getItem('currentUser')) || null;

  // Add Theme Toggle if it doesn't exist (helpful for transitioning existing HTML)
  if (navActions && !document.getElementById("themeToggle")) {
    const toggle = document.createElement("button");
    toggle.id = "themeToggle";
    toggle.className = "theme-toggle";
    toggle.innerHTML = '<i class="fa-solid fa-circle-half-stroke"></i>';
    toggle.onclick = toggleTheme;
    navActions.prepend(toggle);
  }

  if (currentUser && navAuthBtn) {
    navAuthBtn.innerHTML = `<i class="fa-solid fa-user"></i> Profile`;
    navAuthBtn.onclick = () => window.location.href = "profile.html";
    if (adminBtn && Number(currentUser.is_admin) === 1) {
      adminBtn.style.display = "block";
      adminBtn.onclick = () => window.location.href = "admin.html";
    }
  } else if (navAuthBtn) {
    navAuthBtn.innerText = "Sign In";
    navAuthBtn.onclick = () => {
      const loginModal = document.getElementById("loginModal");
      if (loginModal) loginModal.style.display = "block";
    };
  }
}

function initHotelsPage() {
  loadHotels("hotelCards");
}

function initAuthModals() {
  const loginModal = document.getElementById("loginModal");
  if (!loginModal) return;

  const closeLogin = document.getElementById("closeLogin");
  const loginForm = document.getElementById("loginForm");
  const toggleRegister = document.getElementById("toggleRegister");
  const regName = document.getElementById("regName");
  
  const authTitle = document.getElementById("authTitle");
  const authSubtitle = document.getElementById("authSubtitle");
  const authSubmitBtn = document.getElementById("authSubmitBtn");
  const loginError = document.getElementById("loginError");

  closeLogin.onclick = () => loginModal.style.display = "none";
  window.addEventListener('click', (e) => {
    if (e.target == loginModal) loginModal.style.display = "none";
  });

  toggleRegister.addEventListener("click", (e) => {
    e.preventDefault();
    isRegisterMode = !isRegisterMode;
    if (isRegisterMode) {
      regName.style.display = "block";
      regName.required = true;
      authTitle.innerText = "Create Account";
      authSubtitle.innerText = "Join LuxeStays today for exclusive perks.";
      authSubmitBtn.innerText = "Register";
      toggleRegister.innerText = "Already have an account? Sign In";
    } else {
      regName.style.display = "none";
      regName.required = false;
      authTitle.innerText = "Welcome Back";
      authSubtitle.innerText = "Sign in to access your profile and bookings.";
      authSubmitBtn.innerText = "Sign In";
      toggleRegister.innerText = "Don't have an account? Register";
    }
    loginError.innerText = "";
  });

  loginForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;
    const name = regName.value;
    
    const endpoint = isRegisterMode ? '/register' : '/login';
    const bodyPayload = isRegisterMode ? { name, email, password } : { email, password };
    
    fetch(`${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bodyPayload)
    })
    .then(res => res.json())
    .then(data => {
      if (data.success) {
        localStorage.setItem('currentUser', JSON.stringify(data.user));
        currentUser = data.user;
        loginModal.style.display = "none";
        window.location.reload();
      } else {
        loginError.innerText = data.message || data.error || "Authentication failed.";
      }
    })
    .catch(err => {
      console.error(err);
      loginError.innerText = "Error connecting to server.";
    });
  });
}

// Reusable functions
function fetchRooms(filters = {}, containerId = "rooms") {
  let url = '/rooms?';
  const params = new URLSearchParams();
  if (filters.location) params.append('location', filters.location);
  if (filters.minPrice) params.append('minPrice', filters.minPrice);
  if (filters.maxPrice) params.append('maxPrice', filters.maxPrice);
  if (filters.minRating) params.append('minRating', filters.minRating);
  url += params.toString();
  
  fetch(url)
    .then(res => res.json())
    .then(data => {
      const container = document.getElementById(containerId);
      if(!container) return;
      container.innerHTML = ''; 
      
      if (data.length === 0) {
        container.innerHTML = `<p style="text-align:center; grid-column:1/-1;">No rooms found.</p>`;
        return;
      }

      data.forEach((room, index) => {
        const delay = index * 0.1;
        const fallbackSVG = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHdpZHRoPScxMDAlJyBoZWlnaHQ9JzI1MCc+PHJlY3Qgd2lkdGg9JzEwMCUnIGhlaWdodD0nMTAwJScgZmlsbD0nIzFlMjkzYicvPjx0ZXh0IHg9JzUwJScgeT0nNTAlJyBmb250LWZhbWlseT0nQXJpYWwnIGZvbnQtc2l6ZT0nMjAnIGZpbGw9JyM5NGEzYjgnIGRvbWluYW50LWJhc2VsaW5lPSdtaWRkbGUnIHRleHQtYW5jaG9yPSdtaWRkbGUnPk5vIEltYWdlPC90ZXh0Pjwvc3ZnPg==";
        
        container.innerHTML += `
          <div class="room-card" style="animation: fadeInUp 0.5s ease backwards ${delay}s">
            <div class="room-image-container">
              <img src="${room.image_url}" onerror="this.onerror=null; this.src='${fallbackSVG}';">
              <div class="room-rating">
                <i class="fa-solid fa-star"></i> ${room.rating || '4.5'}
              </div>
            </div>
            <div class="room-info">
              <h2>${room.hotel_name}</h2>
              <p><i class="fa-solid fa-location-dot"></i> ${room.street ? room.street + ', ' : ''}${room.city}</p>
              <p><i class="fa-solid fa-bed"></i> ${room.room_type}</p>
              <div class="room-footer">
                <div class="room-price">₹${room.price} <span>/ night</span></div>
                <button class="book-btn" onclick="window.location.href='booking.html?roomId=${room.room_id}'">View Detail</button>
              </div>
            </div>
          </div>
        `;
      });
    })
    .catch(err => {
      console.error(err);
      const container = document.getElementById(containerId);
      if(container) {
        container.innerHTML = `
          <div style="grid-column:1/-1; text-align:center; padding: 2rem;">
            <p style="color:var(--text-light); margin-bottom: 1rem;">Failed to load rooms. The database might be disconnected.</p>
            <a href="/api/status" target="_blank" style="color:var(--accent-color); text-decoration:underline;">Check API & Database Status</a>
          </div>
        `;
      }
    });
}

function loadHotels(containerId = "hotelCards") {
  const container = document.getElementById(containerId);
  if (!container) return;
  const fallbackHotel = `https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?ixlib=rb-1.2.1&auto=format&fit=crop&w=800&q=80`;

  fetch('/hotels')
    .then(res => res.json())
    .then(data => {
      container.innerHTML = "";
      if (!data.length) {
        container.innerHTML = `<p style="text-align:center;grid-column:1/-1;color:var(--text-light);">No hotels found.</p>`;
        return;
      }
      const html = data.map((hotel, index) => {
        const delay = index * 0.1;
        const fallbackSVG = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHdpZHRoPScxMDAlJyBoZWlnaHQ9JzI1MCc+PHJlY3Qgd2lkdGg9JzEwMCUnIGhlaWdodD0nMTAwJScgZmlsbD0nIzFlMjkzYicvPjx0ZXh0IHg9JzUwJScgeT0nNTAlJyBmb250LWZhbWlseT0nQXJpYWwnIGZvbnQtc2l6ZT0nMjAnIGZpbGw9JyM5NGEzYjgnIGRvbWluYW50LWJhc2VsaW5lPSdtaWRkbGUnIHRleHQtYW5jaG9yPSdtaWRkbGUnPk5vIEltYWdlPC90ZXh0Pjwvc3ZnPg==";
        const img = hotel.image_url ? `${hotel.image_url}` : fallbackHotel;

        return `
          <div class="room-card" style="animation: fadeInUp 0.5s ease backwards ${delay}s">
            <div class="room-image-container">
              <img src="${img}" alt="${hotel.hotel_name}" loading="lazy" onerror="this.src='${fallbackHotel}'">
              <div class="room-rating"><i class="fa-solid fa-star"></i> ${hotel.rating || '4.5'}</div>
            </div>
            <div class="room-info">
              <h2>${hotel.hotel_name}</h2>
              <p><i class="fa-solid fa-location-dot"></i> ${hotel.city}</p>
              <button onclick="window.location.href='rooms.html?location=${encodeURIComponent(hotel.city)}'" class="auth-btn" style="width:100%; margin-top:10px;">Explore Selection</button>
            </div>
          </div>`;
      }).join('');
      container.innerHTML = html;
    })
    .catch(() => {
      if (container) container.innerHTML = `<p style="grid-column:1/-1;text-align:center;color:var(--text-light);">Could not load hotels.</p>`;
    });
}

function initHomePage() {
  fetchRooms({location: ""}, "rooms"); 
  loadHotels();
  
  const searchBtn = document.getElementById("searchBtn");
  const searchInput = document.getElementById("searchInput");
  if(searchBtn && searchInput) {
    searchBtn.addEventListener("click", () => {
      window.location.href = `rooms.html?location=${encodeURIComponent(searchInput.value.trim())}`;
    });
  }
}

function initRoomsPage() {
  const urlParams = new URLSearchParams(window.location.search);
  const locationParam = urlParams.get('location') || "";
  
  const searchInput = document.getElementById("searchInput");
  const minPrice = document.getElementById("minPrice");
  const maxPrice = document.getElementById("maxPrice");
  const minRating = document.getElementById("minRating");

  if(searchInput && locationParam) searchInput.value = locationParam;
  
  fetchRooms({ location: locationParam }, "rooms");

  const searchBtn = document.getElementById("searchBtn");
  if(searchBtn) {
    searchBtn.addEventListener("click", () => {
      fetchRooms({
        location: searchInput ? searchInput.value.trim() : "",
        minPrice: minPrice ? minPrice.value.trim() : "",
        maxPrice: maxPrice ? maxPrice.value.trim() : "",
        minRating: minRating ? minRating.value.trim() : ""
      }, "rooms");
    });
  }
}

function initProfilePage() {
  if (!currentUser) {
    window.location.href = "index.html";
    return;
  }
  
  document.getElementById("profileDetails").innerHTML = `
    <p><strong>Name:</strong> ${currentUser.name}</p>
    <p><strong>Email:</strong> ${currentUser.email}</p>
    <p><strong>Status:</strong> ${currentUser.is_admin === 1 ? '<span style="color:var(--accent-color)"><i class="fa-solid fa-crown"></i> Admin</span>' : 'Standard Member'}</p>
  `;

  document.getElementById("logoutBtn").addEventListener("click", () => {
    localStorage.removeItem("currentUser");
    window.location.href = "index.html";
  });

  fetch(`/profile/${currentUser.user_id}/bookings`)
    .then(res => res.json())
    .then(data => {
      const bookingsContainer = document.getElementById("profileBookings");
      bookingsContainer.innerHTML = '';
      
      if (data.length === 0) {
        bookingsContainer.innerHTML = `<p>You have no recent bookings.</p>`;
        return;
      }

      data.forEach(b => {
        let statusClass = "status-completed";
        if (b.booking_status === "Booked") statusClass = "status-booked";
        if (b.booking_status === "Cancelled") statusClass = "status-cancelled";

        const checkIn = new Date(b.check_in).toLocaleDateString();
        const checkOut = new Date(b.check_out).toLocaleDateString();
        const amtHTML = b.amount ? `₹${b.amount} (${b.payment_status || 'Pending'})` : 'No Record';

        bookingsContainer.innerHTML += `
          <div class="booking-item">
            <div class="booking-info">
              <h4>${b.hotel_name} - ${b.room_type}</h4>
              <p><i class="fa-solid fa-calendar"></i> ${checkIn} to ${checkOut}</p>
              <p><i class="fa-solid fa-credit-card"></i> ${amtHTML}</p>
            </div>
            <div style="display:flex; flex-direction:column; gap:10px; align-items:flex-end;">
              <div class="booking-status ${statusClass}">${b.booking_status}</div>
              ${statusClass === 'status-completed' ? `<button class="auth-btn feedback-btn" style="padding:5px 10px; font-size:0.8rem;" onclick="openFeedback('${b.hotel_name}', ${b.hotel_id || 0}, ${b.booking_id})">Review Stay</button>` : ''}
            </div>
          </div>
        `;
      });
    });

  const feedbackModal = document.getElementById("feedbackModal");
  const closeFeedback = document.getElementById("closeFeedback");
  if(closeFeedback) {
    closeFeedback.onclick = () => feedbackModal.style.display = "none";
  }

  const feedbackForm = document.getElementById("feedbackForm");
  if(feedbackForm) {
    feedbackForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const hotel_id = document.getElementById("fbHotelId").value;
      const rating = document.getElementById("fbRating").value;
      const comment = document.getElementById("fbComment").value;
      
      fetch('/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          user_id: currentUser.user_id, 
          hotel_id, 
          booking_id: document.getElementById("fbBookingId").value,
          rating, 
          comment 
        })
      }).then(res=>res.json()).then(data => {
        if(data.success) {
          document.getElementById("feedbackMsg").innerText = data.message || "Feedback submitted!";
          document.getElementById("feedbackMsg").style.color = "green";
          setTimeout(() => {
            feedbackModal.style.display = "none";
            initProfilePage(); // Refresh list to show updated button states if any
          }, 1500);
        } else {
           document.getElementById("feedbackMsg").innerText = "Error: " + (data.message || data.error || "Unknown error occurred.");
           document.getElementById("feedbackMsg").style.color = "red";
        }
      }).catch(err => {
        console.error("Feedback submission error:", err);
        document.getElementById("feedbackMsg").innerText = "Error connecting to server.";
        document.getElementById("feedbackMsg").style.color = "red";
      });
    });
  }
}

window.openFeedback = (hotelName, hotelId, bookingId) => {
  const modal = document.getElementById("feedbackModal");
  const form = document.getElementById("feedbackForm");
  const submitBtn = form.querySelector('button[type="submit"]');
  const msg = document.getElementById("feedbackMsg");

  document.getElementById("feedbackHotelName").innerText = hotelName;
  document.getElementById("fbHotelId").value = hotelId;
  document.getElementById("fbBookingId").value = bookingId;
  msg.innerText = "Checking history...";
  form.reset();
  submitBtn.innerText = "Submit Feedback";
  
  modal.style.display = "block";

  if (currentUser) {
    fetch(`/feedback/check/${bookingId}`)
      .then(res => res.json())
      .then(existing => {
        if (existing) {
          document.getElementById("fbRating").value = existing.rating;
          document.getElementById("fbComment").value = existing.comment;
          submitBtn.innerText = "Update Feedback";
          msg.innerText = "You can edit your review for this stay.";
          msg.style.color = "var(--text-light)";
        } else {
          msg.innerText = "Share your experience!";
        }
      })
      .catch(() => { msg.innerText = ""; });
  }
};

let editingHotelId = null;

function initAdminPage() {
  if (!currentUser || Number(currentUser.is_admin) !== 1) {
    window.location.href = "index.html";
    return;
  }

  loadAdminHotels();
  loadAdminRooms();
  loadAdminBookings();

  const addHotelForm = document.getElementById("addHotelForm");
  const addRoomForm = document.getElementById("addRoomForm");
  const adminMsg = document.getElementById("adminMsg");

  if (addHotelForm) {
    addHotelForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const formData = new FormData();
      formData.append('hotel_name', document.getElementById("hotelName").value);
      formData.append('street', document.getElementById("hotelStreet").value);
      formData.append('city', document.getElementById("hotelCity").value);
      formData.append('rating', document.getElementById("hotelRating").value);
      
      const imgFile = document.getElementById("hotelImageFile").files[0];
      if(imgFile) formData.append('image', imgFile);

      const url = editingHotelId ? `http://localhost:5000/admin/hotel/${editingHotelId}` : 'http://localhost:5000/admin/hotel';
      const method = editingHotelId ? 'PUT' : 'POST';

      fetch(url, { method: method, body: formData })
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            adminMsg.style.color = "green";
            adminMsg.innerText = editingHotelId ? "Hotel updated!" : "Hotel added!";
            addHotelForm.reset();
            editingHotelId = null;
            addHotelForm.querySelector("button").innerText = "Create Hotel";
            loadAdminHotels();
          } else {
            adminMsg.style.color = "red";
            adminMsg.innerText = data.error || "Failed to add/update hotel.";
          }
        })
        .catch(err => {
            console.error(err);
            adminMsg.style.color = "red";
            adminMsg.innerText = "Network error. Make sure the server is running.";
        });
    });
  }

  // Image Preview function logic for Admin Add/Edit Forms
  const rImage = document.getElementById("rImage");
  if (rImage) {
    const preview = document.createElement("img");
    preview.style.cssText = "display:none; width:100%; max-height:200px; object-fit:cover; border-radius:8px; margin-top:10px;";
    rImage.parentNode.insertBefore(preview, rImage.nextSibling);
    rImage.addEventListener("change", (e) => {
      if (e.target.files[0]) {
        preview.src = URL.createObjectURL(e.target.files[0]);
        preview.style.display = "block";
      } else {
        preview.style.display = "none";
      }
    });
  }
  const editRImage = document.getElementById("editRImage");
  if (editRImage) {
    const preview = document.createElement("img");
    preview.style.cssText = "display:none; width:100%; max-height:200px; object-fit:cover; border-radius:8px; margin-top:10px;";
    editRImage.parentNode.insertBefore(preview, editRImage.nextSibling);
    editRImage.addEventListener("change", (e) => {
      if (e.target.files[0]) {
        preview.src = URL.createObjectURL(e.target.files[0]);
        preview.style.display = "block";
      } else {
        preview.style.display = "none";
      }
    });
  }

  addRoomForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const hotel_id = document.getElementById("roomHotelIdSelect").value;
    const room_type = document.getElementById("rType").value;
    const price = document.getElementById("rPrice").value;
    const imageFile = document.getElementById("rImage").files[0];

    if(!imageFile) {
        adminMsg.style.color = "red";
        adminMsg.innerText = "Please provide an image.";
        return;
    }

    const formData = new FormData();
    formData.append("hotel_id", hotel_id);
    formData.append("room_type", room_type);
    formData.append("price", price);
    formData.append("image", imageFile);

    fetch('http://localhost:5000/admin/room', {
      method: 'POST',
      body: formData
    })
    .then(res => res.json())
    .then(data => {
      if (data.success) {
        adminMsg.style.color = "green";
        adminMsg.innerText = `Room added successfully!`;
        addRoomForm.reset();
        loadAdminRooms();
      } else {
        adminMsg.style.color = "red";
        adminMsg.innerText = data.error || "Failed to add room";
      }
    });
  });

  // Admin Modals Logic
  const editHotelModal = document.getElementById("editHotelModal");
  const editRoomModal = document.getElementById("editRoomModal");

  document.getElementById("closeEditHotel").onclick = () => editHotelModal.style.display = "none";
  document.getElementById("closeEditRoom").onclick = () => editRoomModal.style.display = "none";

  window.addEventListener('click', (e) => {
    if (e.target == editHotelModal) editHotelModal.style.display = "none";
    if (e.target == editRoomModal) editRoomModal.style.display = "none";
  });

  document.getElementById("editRoomForm").addEventListener("submit", (e) => {
     e.preventDefault();
     const id = document.getElementById("editRoomId").value;
     const hotel_id = document.getElementById("editRHotelId").value;
     const room_type = document.getElementById("editRType").value;
     const price = document.getElementById("editRPrice").value;
     const imageFile = document.getElementById("editRImage").files[0];
     
     const formData = new FormData();
     formData.append("hotel_id", hotel_id);
     formData.append("room_type", room_type);
     formData.append("price", price);
     if (imageFile) {
       formData.append("image", imageFile);
     }
     
     fetch('http://localhost:5000/admin/room/' + id, {
       method: 'PUT',
       body: formData
     }).then(res => res.json()).then(data => {
       if (data.success) {
         document.getElementById("editRoomMsg").innerText = "";
         editRoomModal.style.display = "none";
         loadAdminRooms();
       } else {
         document.getElementById("editRoomMsg").innerText = data.error || "Failed to update room.";
       }
     }).catch(err => {
         document.getElementById("editRoomMsg").innerText = "Network error.";
     });
  });
  // Auto-refresh admin data every 30 seconds for real-time feel
  setInterval(() => {
    if (window.location.pathname.includes('admin.html')) {
      loadAdminBookings();
      loadAdminRooms();
    }
  }, 30000);
}

let adminHotelsList = [];

function loadAdminHotels() {
  fetch('/hotels')
    .then(res=>res.json())
    .then(data => {
      adminHotelsList = data; // Store globally for editing
      const list = document.getElementById("hotelListAdmin");
      if(!list) return;
      list.innerHTML = "";
      data.forEach(h => {
        list.innerHTML += `
          <li class="inventory-card">
            <div class="inventory-info">
              <h4>${h.hotel_name}</h4>
              <p><i class="fa-solid fa-location-dot"></i> ${h.city} (ID: ${h.hotel_id})</p>
            </div>
            <div class="inventory-actions">
              <button onclick="openEditHotel(${h.hotel_id})" class="nav-btn" style="padding:8px 15px; font-size:0.85rem; background:var(--primary-light); color:var(--accent); border:1px solid var(--glass-border);" title="Edit"><i class="fa-solid fa-pen"></i></button>
              <button onclick="deleteHotel(${h.hotel_id})" class="nav-btn" style="padding:8px 15px; font-size:0.85rem; background:rgba(239, 68, 68, 0.1); color:#ef4444; border:1px solid rgba(239, 68, 68, 0.2);" title="Delete"><i class="fa-solid fa-trash"></i></button>
            </div>
          </li>
        `;
      });
      // Also update any hotel selects in room forms
      const hotelSelect = document.getElementById("roomHotelIdSelect");
      if(hotelSelect) {
        hotelSelect.innerHTML = '<option value="">Select Hotel for Room</option>';
        data.forEach(h => {
          hotelSelect.innerHTML += `<option value="${h.hotel_id}">${h.hotel_name}</option>`;
        });
      }
    });
}

function loadAdminRooms() {
  fetch('/rooms?all=true') // We need an 'all' flag to see unavailable rooms too
    .then(res=>res.json())
    .then(data => {
      const list = document.getElementById("roomListAdmin");
      if(!list) return;
      list.innerHTML = "";
      data.forEach(r => {
        const statusClass = r.is_available ? 'status-confirmed' : 'status-pending';
        const statusText = r.is_available ? 'Available' : 'Booked/Hidden';
        list.innerHTML += `
          <li class="inventory-card">
            <div class="inventory-info">
              <h4>${r.room_type}</h4>
              <p><i class="fa-solid fa-hotel"></i> ${r.hotel_name} <span class="status-pill ${statusClass}" style="margin-left:10px; padding:2px 8px;">${statusText}</span></p>
            </div>
            <div class="inventory-actions">
              <button onclick="toggleRoomAvailability(${r.room_id})" class="nav-btn" style="padding:8px; background:var(--primary-light); color:var(--white); border:1px solid var(--glass-border);" title="Toggle Status"><i class="fa-solid fa-rotate"></i></button>
              <button onclick="openEditRoom(${r.room_id})" class="nav-btn" style="padding:8px; background:var(--primary-light); color:var(--accent); border:1px solid var(--glass-border);" title="Edit"><i class="fa-solid fa-pen"></i></button>
              <button onclick="deleteRoom(${r.room_id})" class="nav-btn" style="padding:8px; background:rgba(239, 68, 68, 0.1); color:#ef4444; border:1px solid rgba(239, 68, 68, 0.2);" title="Delete"><i class="fa-solid fa-trash"></i></button>
            </div>
          </li>
        `;
      });
    });
}

window.toggleRoomAvailability = (id) => {
  fetch(`http://localhost:5000/admin/room/${id}/toggle-availability`, { method: 'PATCH' })
  .then(res => res.json())
  .then(data => {
    if(data.success) loadAdminRooms();
    else alert("Failed to toggle availability");
  }).catch(err => alert("Network Error"));
};

window.openEditHotel = (id) => {
   const hotel = adminHotelsList.find(h => h.hotel_id == id);
   if (hotel) {
     editingHotelId = id;
     document.getElementById("hotelName").value = hotel.hotel_name;
     document.getElementById("hotelStreet").value = hotel.street || "";
     document.getElementById("hotelCity").value = hotel.city || "";
     document.getElementById("hotelRating").value = hotel.rating;
     document.getElementById("addHotelForm").querySelector("button").innerText = "Update Hotel";
     window.scrollTo({ top: document.getElementById("addHotelForm").offsetTop - 100, behavior: 'smooth' });
   }
};

window.openEditRoom = (id) => {
   fetch('/rooms/' + id)
     .then(res => res.json())
     .then(room => {
        if(!room.error) {
           document.getElementById("editRoomId").value = room.room_id;
           document.getElementById("editRHotelId").value = room.hotel_id;
           document.getElementById("editRType").value = room.room_type;
           document.getElementById("editRPrice").value = room.price;
           document.getElementById("editRImage").value = "";
           document.getElementById("editRoomMsg").innerText = "";
           document.getElementById("editRoomModal").style.display = "block";
        } else {
           alert(room.error);
        }
     });
};

window.deleteHotel = (id) => {
  if(!confirm("Are you sure? This will delete all rooms associated with this hotel immediately.")) return;
  fetch('http://localhost:5000/admin/hotel/' + id, { method: 'DELETE' })
  .then(res=>res.json()).then(data => {
    if(data.success) {
      loadAdminHotels();
      loadAdminRooms();
    }
    else alert(data.error || "Failed to delete hotel");
  }).catch(err => alert("Network Error"));
};

window.deleteRoom = (id) => {
  if(!confirm("Are you sure you want to delete this room?")) return;
  fetch('http://localhost:5000/admin/room/' + id, { method: 'DELETE' })
  .then(res=>res.json()).then(data => {
    if(data.success) loadAdminRooms();
    else alert(data.error || "Failed to delete room");
  }).catch(err => alert("Network Error"));
};

function initBookingPage() {
  const urlParams = new URLSearchParams(window.location.search);
  const roomId = urlParams.get('roomId');
  
  if(!roomId) {
    document.getElementById("bookingRoomContent").innerHTML = "<p>No room selected.</p>";
    return;
  }
  
  document.getElementById("bookRoomId").value = roomId;

  fetch('/rooms/' + roomId)
    .then(res => res.json())
    .then(room => {
      if(room.error) {
        document.getElementById("bookingRoomContent").innerHTML = `<p>${room.error}</p>`;
        return;
      }
      
      const fallbackSVG = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHdpZHRoPScxMDAlJyBoZWlnaHQ9JzI1MCc+PHJlY3Qgd2lkdGg9JzEwMCUnIGhlaWdodD0nMTAwJScgZmlsbD0nI2UyZThmMCcvPjx0ZXh0IHg9JzUwJScgeT0nNTAlJyBmb250LWZhbWlseT0nQXJpYWwnIGZvbnQtc2l6ZT0nMjAnIGZpbGw9JyM2NDc0OGInIGRvbWluYW50LWJhc2VsaW5lPSdtaWRkbGUnIHRleHQtYW5jaG9yPSdtaWRkbGUnPk5vIEltYWdlPC90ZXh0Pjwvc3ZnPg==";
      document.getElementById("bookingRoomContent").innerHTML = `
        <img src="${room.image_url}" onerror="this.onerror=null; this.src='${fallbackSVG}';" class="booking-room-image">
        <div class="booking-info-group">
          <h3>${room.hotel_name}</h3>
          <p><i class="fa-solid fa-location-dot"></i> ${room.location}</p>
          <p><i class="fa-solid fa-bed"></i> <strong>Room:</strong> ${room.room_type}</p>
          <p><i class="fa-solid fa-star" style="color:var(--accent);"></i> <strong>Rating:</strong> ${room.rating}</p>
        </div>
        <div class="booking-price-tag">
          ₹${room.price} <span>/ per night</span>
        </div>
      `;
    })
    .catch(err => {
      document.getElementById("bookingRoomContent").innerHTML = "<p>Error loading room details.</p>";
    });

  document.getElementById("bookingForm").addEventListener("submit", (e) => {
    e.preventDefault();
    
    // Always check for latest user state before proceeding
    currentUser = JSON.parse(localStorage.getItem('currentUser')) || null;
    
    if(!currentUser) {
      const loginModal = document.getElementById("loginModal");
      if (loginModal) loginModal.style.display = "block";
      return;
    }

    const checkIn = document.getElementById("bookCheckIn").value;
    const checkOut = document.getElementById("bookCheckOut").value;
    const rid = document.getElementById("bookRoomId").value;
    const btn = e.target.querySelector('button');

    if (new Date(checkIn) >= new Date(checkOut)) {
      document.getElementById("bookError").innerText = "Check-out must be after check-in date.";
      return;
    }

    btn.disabled = true;
    btn.innerText = "Processing...";

    fetch('/book', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: currentUser.user_id,
        room_id: rid,
        check_in: checkIn,
        check_out: checkOut
      })
    })
    .then(res => res.json())
    .then(data => {
      if(data.success) {
        alert("Booking confirmed successfully!");
        window.location.href = "profile.html";
      } else {
        document.getElementById("bookError").innerText = data.message || "Failed to book.";
        btn.disabled = false;
        btn.innerText = "Confirm Booking";
      }
    });
  });
}

function loadAdminBookings() {
  fetch('/admin/bookings')
    .then(res => res.json())
    .then(data => {
      const list = document.getElementById("adminBookingList");
      if(!list) return;
      list.innerHTML = "";
      
      data.forEach(b => {
        const checkIn = new Date(b.check_in).toLocaleDateString();
        const checkOut = new Date(b.check_out).toLocaleDateString();
        const amount = b.amount ? `₹${b.amount}` : 'N/A';
        
        let statusClass = "status-booked";
        if (b.booking_status === "Completed") statusClass = "status-completed";
        if (b.booking_status === "Cancelled") statusClass = "status-cancelled";

        list.innerHTML += `
          <tr style="border-bottom: 1px solid #eee;">
            <td style="padding:10px;">${b.booking_id}</td>
            <td style="padding:10px;">${b.user_name}</td>
            <td style="padding:10px;">${b.hotel_name}<br><small>${b.room_type}</small></td>
            <td style="padding:10px;">${checkIn} - ${checkOut}</td>
            <td style="padding:10px;">${amount}<br><small>${b.payment_status || '-'}</small></td>
            <td style="padding:10px;"><span class="booking-status ${statusClass}">${b.booking_status}</span></td>
            <td style="padding:10px;">
              <select onchange="updateBookingStatus(${b.booking_id}, this.value)" style="padding:5px; border-radius:5px; border:1px solid #ccc;">
                <option value="">Update Status</option>
                <option value="Booked">Booked</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </td>
          </tr>
        `;
      });
    });
}

window.updateBookingStatus = (id, newStatus) => {
  if(!newStatus) return;
  fetch(`http://localhost:5000/admin/booking/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: newStatus })
  }).then(res => res.json()).then(data => {
    if(data.success) {
      loadAdminBookings();
      if (typeof loadAdminRooms === 'function') loadAdminRooms(); // Refresh rooms list to reflect availability change
    } else {
      alert("Failed to update status");
    }
  });
};