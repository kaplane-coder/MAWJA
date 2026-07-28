/* ============================================
   MAWJA — Supabase Configuration
   ============================================ */

// ⚠️ مفاتيح مشروع Supabase الخاص بك
const SUPABASE_URL = 'https://eebdrgemqaogiefaudgw.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_P9BZ3-LciXgBHxcCb25ypA_tR7zoakU';

// Initialize Supabase Client (Lazy Load to prevent script loading race conditions)
function getSupabase() {
  if (!window.mawjaSupabase) {
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      window.mawjaSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    } else {
      console.error('Supabase SDK CDN not loaded yet.');
    }
  }
  return window.mawjaSupabase;
}

// Auto-initialize if available immediately
if (window.supabase && typeof window.supabase.createClient === 'function') {
  window.mawjaSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// ============================================
// Auth State Listener
// ============================================
window.mawjaSupabase.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_IN') {
    updateHeaderForLoggedInUser(session.user);
    localStorage.setItem('mawja_user', JSON.stringify(session.user));
  } else if (event === 'SIGNED_OUT') {
    updateHeaderForGuest();
    localStorage.removeItem('mawja_user');
  }
});

// ============================================
// Header UI Update Functions
// ============================================
function updateHeaderForLoggedInUser(user) {
  const navCta = document.querySelector('.nav-cta');
  const mobileNav = document.getElementById('mobileNav');
  if (!navCta) return;

  const displayName = user.user_metadata?.first_name || user.email?.split('@')[0] || 'User';
  const avatarUrl = user.user_metadata?.avatar_url || null;
  const avatarHTML = avatarUrl
    ? `<img src="${avatarUrl}" alt="${displayName}" style="width:36px;height:36px;border-radius:50%;object-fit:cover;">`
    : `<div style="width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,var(--primary),var(--accent-purple));display:flex;align-items:center;justify-content:center;color:white;font-weight:600;font-size:14px;">${displayName.charAt(0).toUpperCase()}</div>`;

  navCta.innerHTML = `
    <div class="user-menu" style="position:relative;">
      <button id="userMenuBtn" style="display:flex;align-items:center;gap:8px;background:none;border:none;cursor:pointer;padding:6px 12px;border-radius:8px;transition:background 0.2s;" onmouseover="this.style.background='var(--gray-100)'" onmouseout="this.style.background='none'">
        ${avatarHTML}
        <span style="font-weight:500;color:var(--gray-700);font-size:14px;">${displayName}</span>
        <i class="fas fa-chevron-down" style="font-size:10px;color:var(--gray-400);"></i>
      </button>
      <div id="userDropdown" style="display:none;position:absolute;top:calc(100% + 8px);right:0;background:white;border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,0.12);min-width:220px;padding:8px;z-index:1000;">
        <a href="dashboard.html" style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;color:var(--gray-700);font-size:14px;transition:background 0.2s;" onmouseover="this.style.background='var(--gray-50)'" onmouseout="this.style.background='none'">
          <i class="fas fa-th-large" style="width:18px;color:var(--gray-400);"></i> Dashboard
        </a>
        <a href="my-courses.html" style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;color:var(--gray-700);font-size:14px;transition:background 0.2s;" onmouseover="this.style.background='var(--gray-50)'" onmouseout="this.style.background='none'">
          <i class="fas fa-book" style="width:18px;color:var(--gray-400);"></i> My Courses
        </a>
        <a href="profile.html" style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;color:var(--gray-700);font-size:14px;transition:background 0.2s;" onmouseover="this.style.background='var(--gray-50)'" onmouseout="this.style.background='none'">
          <i class="fas fa-user" style="width:18px;color:var(--gray-400);"></i> Profile
        </a>
        <a href="settings.html" style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;color:var(--gray-700);font-size:14px;transition:background 0.2s;" onmouseover="this.style.background='var(--gray-50)'" onmouseout="this.style.background='none'">
          <i class="fas fa-cog" style="width:18px;color:var(--gray-400);"></i> Settings
        </a>
        <div style="border-top:1px solid var(--gray-200);margin:4px 0;"></div>
        <button onclick="logoutUser()" style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;color:#EF4444;font-size:14px;background:none;border:none;cursor:pointer;width:100%;transition:background 0.2s;" onmouseover="this.style.background='#FEF2F2'" onmouseout="this.style.background='none'">
          <i class="fas fa-sign-out-alt" style="width:18px;"></i> Log Out
        </button>
      </div>
    </div>
  `;

  // Toggle dropdown
  const menuBtn = document.getElementById('userMenuBtn');
  const dropdown = document.getElementById('userDropdown');
  if (menuBtn && dropdown) {
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
    });
    document.addEventListener('click', () => {
      dropdown.style.display = 'none';
    });
  }

  // Update mobile nav
  if (mobileNav) {
    const getStartedLink = mobileNav.querySelector('.btn-primary');
    if (getStartedLink) {
      getStartedLink.textContent = 'Dashboard';
      getStartedLink.href = 'dashboard.html';
    }
  }
}

function updateHeaderForGuest() {
  const navCta = document.querySelector('.nav-cta');
  if (!navCta) return;

  navCta.innerHTML = `
    <a href="login.html" class="btn btn-outline btn-sm">Log In</a>
    <a href="signup.html" class="btn btn-primary btn-sm">Sign Up</a>
  `;
}

// ============================================
// Logout Function
// ============================================
async function logoutUser() {
  await window.mawjaSupabase.auth.signOut();
  window.location.href = 'index.html';
}

// ============================================
// Check Auth on Page Load
// ============================================
async function checkAuthAndUpdateUI() {
  const { data: { session } } = await window.mawjaSupabase.auth.getSession();
  if (session) {
    let userForHeader = session.user;
    try {
      const { data: profile } = await window.mawjaSupabase
        .from('profiles')
        .select('first_name, last_name, avatar_url')
        .eq('id', session.user.id)
        .single();
      
      if (profile) {
        userForHeader = {
          ...session.user,
          user_metadata: {
            ...session.user.user_metadata,
            first_name: [profile.first_name, profile.last_name].filter(Boolean).join(' ') || session.user.user_metadata?.first_name,
            avatar_url: profile.avatar_url || session.user.user_metadata?.avatar_url
          }
        };
      }
    } catch (e) {
      // Ignore fallback
    }
    updateHeaderForLoggedInUser(userForHeader);
  } else {
    updateHeaderForGuest();
  }
  return session;
}

// Auto-check on load
document.addEventListener('DOMContentLoaded', checkAuthAndUpdateUI);
