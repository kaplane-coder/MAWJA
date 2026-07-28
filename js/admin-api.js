/* ============================================
   MAWJA — Admin Dashboard API Module
   ============================================ */

const getAdminSb = () => (typeof getSupabase === 'function' ? getSupabase() : window.mawjaSupabase);

// Check if current user has Admin role
async function checkAdminRole() {
  const sb = getAdminSb();
  if (!sb) return false;

  const { data: { session } } = await sb.auth.getSession();
  if (!session) return false;

  const { data: profile } = await sb
    .from('profiles')
    .select('role')
    .eq('id', session.user.id)
    .single();

  return profile?.role === 'admin';
}

// 1. Fetch Overview Analytics
async function fetchAdminAnalytics() {
  const sb = getAdminSb();
  if (!sb) return null;

  const { count: totalUsers } = await sb.from('profiles').select('*', { count: 'exact', head: true });
  const { count: totalStudents } = await sb.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'student');
  const { count: totalInstructors } = await sb.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'instructor');
  const { count: totalCourses } = await sb.from('courses').select('*', { count: 'exact', head: true });
  const { count: totalMessages } = await sb.from('contact_messages').select('*', { count: 'exact', head: true });

  return {
    totalUsers: totalUsers || 0,
    totalStudents: totalStudents || 0,
    totalInstructors: totalInstructors || 0,
    totalCourses: totalCourses || 0,
    totalMessages: totalMessages || 0
  };
}

// 2. Fetch All Profiles / Users
async function fetchAllProfiles() {
  const sb = getAdminSb();
  if (!sb) return [];

  const { data, error } = await sb
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching profiles:', error);
    return [];
  }
  return data;
}

// Update User Role (e.g. promote to instructor or admin)
async function updateUserRole(userId, newRole) {
  const sb = getAdminSb();
  if (!sb) return { success: false };

  const { error } = await sb
    .from('profiles')
    .update({ role: newRole })
    .eq('id', userId);

  return { success: !error, error: error?.message };
}

// 3. Fetch All Applications & Contact Messages
async function fetchAllMessages() {
  const sb = getAdminSb();
  if (!sb) return [];

  const { data, error } = await sb
    .from('contact_messages')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching messages:', error);
    return [];
  }
  return data;
}

// Mark message as read
async function markMessageRead(messageId) {
  const sb = getAdminSb();
  if (!sb) return false;

  const { error } = await sb
    .from('contact_messages')
    .update({ is_read: true })
    .eq('id', messageId);

  return !error;
}

// Delete Message
async function deleteMessage(messageId) {
  const sb = getAdminSb();
  if (!sb) return false;

  const { error } = await sb
    .from('contact_messages')
    .delete()
    .eq('id', messageId);

  return !error;
}

// 4. Fetch All Courses (Published & Unpublished)
async function fetchAdminCourses() {
  const sb = getAdminSb();
  if (!sb) return [];

  const { data, error } = await sb
    .from('courses')
    .select('*, profiles!instructor_id(first_name, last_name)')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching admin courses:', error);
    return [];
  }
  return data;
}

// Toggle Course Published Status
async function toggleCoursePublish(courseId, currentStatus) {
  const sb = getAdminSb();
  if (!sb) return false;

  const { error } = await sb
    .from('courses')
    .update({ is_published: !currentStatus })
    .eq('id', courseId);

  return !error;
}

// Delete Course
async function deleteCourse(courseId) {
  const sb = getAdminSb();
  if (!sb) return false;

  const { error } = await sb
    .from('courses')
    .delete()
    .eq('id', courseId);

  return !error;
}
