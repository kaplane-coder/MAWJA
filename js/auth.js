/* ============================================
   MAWJA — Authentication Module
   ============================================ */

const getSb = () => (typeof getSupabase === 'function' ? getSupabase() : window.mawjaSupabase);

// ============================================
// Sign Up with Email
// ============================================
async function signUpWithEmail(firstName, lastName, email, password) {
  try {
    const sb = getSb();
    if (!sb) throw new Error('Supabase client is not ready. Please try again.');
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: {
        data: {
          first_name: firstName,
          last_name: lastName,
        },
        emailRedirectTo: window.location.origin + '/login.html?verified=true'
      }
    });

    if (error) throw error;

    // Create profile in profiles table
    if (data.user) {
      const { error: profileError } = await window.mawjaSupabase
        .from('profiles')
        .upsert({
          id: data.user.id,
          first_name: firstName,
          last_name: lastName,
          role: 'student'
        });

      if (profileError) console.warn('Profile creation warning:', profileError.message);
    }

    return { success: true, data, needsVerification: !data.session };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================
// Sign In with Email
// ============================================
async function signInWithEmail(email, password) {
  try {
    const sb = getSb();
    if (!sb) throw new Error('Supabase client is not ready.');
    const { data, error } = await sb.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================
// Sign In with OAuth (Google / Facebook)
// ============================================
async function signInWithOAuth(provider) {
  try {
    const sb = getSb();
    if (!sb) throw new Error('Supabase client is not ready.');
    const { data, error } = await sb.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: window.location.origin + '/dashboard.html'
      }
    });

    if (error) throw error;
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================
// Reset Password
// ============================================
async function resetPassword(email) {
  try {
    const { data, error } = await window.mawjaSupabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + '/settings.html?reset=true'
    });

    if (error) throw error;
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================
// Update Password (for logged-in users)
// ============================================
async function updatePassword(newPassword) {
  try {
    const { data, error } = await window.mawjaSupabase.auth.updateUser({
      password: newPassword
    });

    if (error) throw error;
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================
// Get Current User
// ============================================
async function getCurrentUser() {
  const { data: { session } } = await window.mawjaSupabase.auth.getSession();
  return session?.user || null;
}

// ============================================
// Get User Profile (from profiles table)
// ============================================
async function getUserProfile() {
  const user = await getCurrentUser();
  if (!user) return null;

  const { data, error } = await window.mawjaSupabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (error) {
    console.warn('Profile fetch error:', error.message);
    return null;
  }

  return { ...data, email: user.email };
}

// ============================================
// Update User Profile
// ============================================
async function updateUserProfile(updates) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: 'Not authenticated' };

  try {
    const { data, error } = await window.mawjaSupabase
      .from('profiles')
      .upsert({ id: user.id, ...updates })
      .select()
      .single();

    if (error) throw error;

    // Also update auth metadata
    await window.mawjaSupabase.auth.updateUser({
      data: {
        first_name: updates.first_name,
        last_name: updates.last_name,
      }
    });

    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================
// Protect Page (redirect if not logged in)
// ============================================
async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    window.location.href = 'login.html?redirect=' + encodeURIComponent(window.location.pathname);
    return null;
  }
  return user;
}

// ============================================
// UI Helper: Show Alert Message
// ============================================
function showAuthMessage(containerId, message, type = 'error') {
  const container = document.getElementById(containerId);
  if (!container) return;

  const colors = {
    error: { bg: '#FEF2F2', border: '#EF4444', text: '#B91C1C', icon: 'fa-exclamation-circle' },
    success: { bg: '#F0FDF4', border: '#10B981', text: '#047857', icon: 'fa-check-circle' },
    info: { bg: '#EFF6FF', border: '#3B82F6', text: '#1D4ED8', icon: 'fa-info-circle' },
    warning: { bg: '#FEF2F2', border: '#EF4444', text: '#B91C1C', icon: 'fa-exclamation-triangle' }
  };

  const c = colors[type] || colors.error;

  container.innerHTML = `
    <div style="background:${c.bg};border:2px solid ${c.border};color:${c.text};padding:14px 18px;border-radius:12px;font-size:14px;font-weight:600;display:flex;align-items:center;gap:12px;margin-bottom:20px;box-shadow:0 4px 12px rgba(239,68,68,0.15);animation:fadeIn 0.3s ease;">
      <i class="fas ${c.icon}" style="font-size:18px;"></i>
      <span>${message}</span>
    </div>
  `;

  // Auto-hide after 8 seconds
  setTimeout(() => {
    if (container.firstChild) {
      container.firstChild.style.opacity = '0';
      container.firstChild.style.transition = 'opacity 0.3s';
      setTimeout(() => container.innerHTML = '', 300);
    }
  }, 8000);
}

// ============================================
// UI Helper: Loading State for Buttons
// ============================================
function setButtonLoading(button, loading) {
  if (loading) {
    button.dataset.originalText = button.innerHTML;
    button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Please wait...';
    button.disabled = true;
    button.style.opacity = '0.7';
  } else {
    button.innerHTML = button.dataset.originalText || button.innerHTML;
    button.disabled = false;
    button.style.opacity = '1';
  }
}
