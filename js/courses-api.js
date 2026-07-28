/* ============================================
   MAWJA — Courses API Module
   ============================================ */

const db = () => {
  if (typeof getSupabase === 'function') {
    return getSupabase();
  }
  return window.mawjaSupabase;
};

// ============================================
// Fetch All Published Courses
// ============================================
async function fetchCourses({ category = 'all', search = '', limit = 50 } = {}) {
  let query = db()
    .from('courses')
    .select('*, profiles!instructor_id(first_name, last_name, avatar_url)')
    .eq('is_published', true)
    .order('created_at', { ascending: false });

  if (category && category !== 'all') {
    query = query.eq('category', category);
  }

  if (search) {
    query = query.or(`title.ilike.%${search}%,description.ilike.%${search}%`);
  }

  if (limit) {
    query = query.limit(limit);
  }

  const { data, error } = await query;
  if (error) {
    console.error('Error fetching courses:', error);
    return [];
  }
  return data;
}

// ============================================
// Fetch Single Course by ID
// ============================================
async function fetchCourseById(courseId) {
  const { data, error } = await db()
    .from('courses')
    .select('*, profiles!instructor_id(first_name, last_name, avatar_url, bio)')
    .eq('id', courseId)
    .single();

  if (error) {
    console.error('Error fetching course:', error);
    return null;
  }
  return data;
}

// ============================================
// Fetch Course Lessons
// ============================================
async function fetchCourseLessons(courseId) {
  const { data, error } = await db()
    .from('lessons')
    .select('*')
    .eq('course_id', courseId)
    .order('sort_order', { ascending: true });

  if (error) {
    console.error('Error fetching lessons:', error);
    return [];
  }
  return data;
}

// ============================================
// Fetch Featured Courses (for homepage)
// ============================================
async function fetchFeaturedCourses(limit = 6) {
  const { data, error } = await db()
    .from('courses')
    .select('*, profiles!instructor_id(first_name, last_name)')
    .eq('is_published', true)
    .not('badge', 'is', null)
    .order('students_count', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching featured courses:', error);
    return [];
  }
  return data;
}

// ============================================
// Fetch Categories with Count
// ============================================
async function fetchCategories() {
  const { data, error } = await db()
    .from('courses')
    .select('category')
    .eq('is_published', true);

  if (error) return [];

  const counts = {};
  data.forEach(c => {
    counts[c.category] = (counts[c.category] || 0) + 1;
  });

  return Object.entries(counts).map(([name, count]) => ({ name, count }));
}

// ============================================
// Enroll in Course
// ============================================
async function enrollInCourse(courseId) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: 'Please log in first' };

  try {
    const { data, error } = await db()
      .from('enrollments')
      .insert({ user_id: user.id, course_id: courseId })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return { success: false, error: 'You are already enrolled in this course' };
      }
      throw error;
    }

    // Increment students count
    await db().rpc('increment_students_count', { course_id_param: courseId });

    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================
// Check if User is Enrolled
// ============================================
async function isEnrolled(courseId) {
  const user = await getCurrentUser();
  if (!user) return false;

  const { data } = await db()
    .from('enrollments')
    .select('id')
    .eq('user_id', user.id)
    .eq('course_id', courseId)
    .single();

  return !!data;
}

// ============================================
// Get User's Enrolled Courses
// ============================================
async function getMyEnrollments() {
  const user = await getCurrentUser();
  if (!user) return [];

  const { data, error } = await db()
    .from('enrollments')
    .select('*, courses(*)')
    .eq('user_id', user.id)
    .order('enrolled_at', { ascending: false });

  if (error) {
    console.error('Error fetching enrollments:', error);
    return [];
  }
  return data;
}

// ============================================
// Get Course Progress Percentage
// ============================================
async function getCourseProgress(courseId) {
  const user = await getCurrentUser();
  if (!user) return 0;

  const { data: totalLessons } = await db()
    .from('lessons')
    .select('id', { count: 'exact' })
    .eq('course_id', courseId);

  const { data: completedLessons } = await db()
    .from('progress')
    .select('id', { count: 'exact' })
    .eq('user_id', user.id)
    .eq('course_id', courseId)
    .eq('completed', true);

  const total = totalLessons?.length || 0;
  const completed = completedLessons?.length || 0;

  return total > 0 ? Math.round((completed / total) * 100) : 0;
}

// ============================================
// Mark Lesson as Complete
// ============================================
async function markLessonComplete(courseId, lessonId) {
  const user = await getCurrentUser();
  if (!user) return { success: false };

  try {
    const { error } = await db()
      .from('progress')
      .upsert({
        user_id: user.id,
        course_id: courseId,
        lesson_id: lessonId,
        completed: true,
        completed_at: new Date().toISOString()
      });

    if (error) throw error;

    // Check if all lessons are completed
    const progress = await getCourseProgress(courseId);
    if (progress === 100) {
      await db()
        .from('enrollments')
        .update({ completed_at: new Date().toISOString() })
        .eq('user_id', user.id)
        .eq('course_id', courseId);
    }

    return { success: true, progress };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================
// Wishlist Functions
// ============================================
async function addToWishlist(courseId) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: 'Please log in first' };

  try {
    const { error } = await db()
      .from('wishlist')
      .insert({ user_id: user.id, course_id: courseId });

    if (error) {
      if (error.code === '23505') return { success: false, error: 'Already in wishlist' };
      throw error;
    }
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

async function removeFromWishlist(courseId) {
  const user = await getCurrentUser();
  if (!user) return { success: false };

  const { error } = await db()
    .from('wishlist')
    .delete()
    .eq('user_id', user.id)
    .eq('course_id', courseId);

  return { success: !error };
}

async function getMyWishlist() {
  const user = await getCurrentUser();
  if (!user) return [];

  const { data, error } = await db()
    .from('wishlist')
    .select('*, courses(*)')
    .eq('user_id', user.id)
    .order('added_at', { ascending: false });

  if (error) return [];
  return data;
}

async function isInWishlist(courseId) {
  const user = await getCurrentUser();
  if (!user) return false;

  const { data } = await db()
    .from('wishlist')
    .select('id')
    .eq('user_id', user.id)
    .eq('course_id', courseId)
    .single();

  return !!data;
}

// ============================================
// Contact Message
// ============================================
async function sendContactMessage(name, email, subject, message) {
  try {
    const client = db();
    if (!client) throw new Error('Supabase client is connecting... Please wait a second and try again.');

    const { error } = await client
      .from('contact_messages')
      .insert({ name, email, subject, message });

    if (error) throw error;
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================
// Dashboard Stats
// ============================================
async function getDashboardStats() {
  const user = await getCurrentUser();
  if (!user) return null;

  const { data: enrollments } = await db()
    .from('enrollments')
    .select('id, completed_at')
    .eq('user_id', user.id);

  const totalCourses = enrollments?.length || 0;
  const completedCourses = enrollments?.filter(e => e.completed_at)?.length || 0;
  const inProgress = totalCourses - completedCourses;

  const { data: progressData } = await db()
    .from('progress')
    .select('id')
    .eq('user_id', user.id)
    .eq('completed', true);

  const totalLessonsCompleted = progressData?.length || 0;

  return {
    totalCourses,
    completedCourses,
    inProgress,
    totalLessonsCompleted,
    certificates: completedCourses
  };
}

// ============================================
// Get Platform Stats (for homepage)
// ============================================
async function getPlatformStats() {
  const { count: coursesCount } = await db()
    .from('courses')
    .select('*', { count: 'exact', head: true })
    .eq('is_published', true);

  const { count: studentsCount } = await db()
    .from('profiles')
    .select('*', { count: 'exact', head: true })
    .eq('role', 'student');

  const { count: instructorsCount } = await db()
    .from('profiles')
    .select('*', { count: 'exact', head: true })
    .eq('role', 'instructor');

  return {
    courses: coursesCount || 0,
    students: studentsCount || 0,
    instructors: instructorsCount || 0
  };
}

// ============================================
// Render Course Card HTML
// ============================================
function renderCourseCard(course) {
  const instructor = course.profiles || {};
  const instructorName = [instructor.first_name, instructor.last_name].filter(Boolean).join(' ') || 'MAWJA Instructor';
  const badgeHTML = course.badge ? `<span class="course-badge">${course.badge}</span>` : '';
  const levelClass = course.level === 'intermediate' ? 'intermediate' : '';
  const priceDisplay = (!course.price || course.price == 0) ? 'مجاني' : `${course.price} د.ج`;

  return `
    <div class="course-card" data-category="${course.category}" data-id="${course.id}">
      <div class="course-thumbnail">
        <img src="${course.thumbnail_url || 'img/logo.png'}" alt="${course.title}" loading="lazy">
        ${badgeHTML}
      </div>
      <div class="course-content">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span class="course-category">${course.category}</span>
          <span style="font-weight:700;color:var(--primary);font-size:0.9rem;">${priceDisplay}</span>
        </div>
        <h4>${course.title}</h4>
        <p>${course.short_description || course.description?.substring(0, 100) + '...'}</p>
        <div class="course-meta">
          <div class="course-level ${levelClass}">
            <span></span>
            ${course.level.charAt(0).toUpperCase() + course.level.slice(1)}
          </div>
          <a href="course-detail.html?id=${course.id}" class="btn btn-sm btn-primary">View Course</a>
        </div>
      </div>
    </div>
  `;
}

// ============================================
// Create / Publish New Course
// ============================================
async function createCourse({ title, category, description, short_description, level = 'beginner', price = 0, thumbnail_url, badge = null, lessons_count = 0, duration_hours = 0 }) {
  const user = await getCurrentUser();
  if (!user) return { success: false, error: 'Must be logged in' };

  try {
    const { data, error } = await db()
      .from('courses')
      .insert({
        title,
        category,
        description,
        short_description: short_description || description?.substring(0, 100),
        level,
        price,
        thumbnail_url,
        badge,
        lessons_count,
        duration_hours,
        instructor_id: user.id,
        is_published: true
      })
      .select()
      .single();

    if (error) throw error;
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// ============================================
// Add Lesson to Course
// ============================================
async function addLessonToCourse({ course_id, title, description = '', video_url = '', duration_minutes = 10, section_name = 'Section 1', order_num = 1, is_free = false }) {
  try {
    const { data, error } = await db()
      .from('lessons')
      .insert({
        course_id,
        title,
        description,
        video_url,
        duration_minutes,
        section_name,
        order_num,
        is_free
      })
      .select()
      .single();

    if (error) throw error;
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

