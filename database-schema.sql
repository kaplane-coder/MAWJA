-- ============================================
-- MAWJA Database Schema for Supabase
-- Run this in Supabase SQL Editor
-- ============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- 1. Profiles Table (linked to auth.users)
-- ============================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  first_name TEXT,
  last_name TEXT,
  avatar_url TEXT,
  bio TEXT,
  role TEXT DEFAULT 'student' CHECK (role IN ('student', 'instructor', 'admin')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Auto-create profile when user signs up
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, first_name, last_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'first_name',
    NEW.raw_user_meta_data->>'last_name',
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================
-- 2. Courses Table
-- ============================================
CREATE TABLE IF NOT EXISTS courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  short_description TEXT,
  category TEXT NOT NULL,
  level TEXT DEFAULT 'beginner' CHECK (level IN ('beginner', 'intermediate', 'advanced')),
  thumbnail_url TEXT,
  price DECIMAL(10,2) DEFAULT 0,
  badge TEXT CHECK (badge IN ('Bestseller', 'New', 'Popular', 'Hot', NULL)),
  instructor_id UUID REFERENCES profiles(id),
  lessons_count INT DEFAULT 0,
  duration_hours DECIMAL(5,1) DEFAULT 0,
  rating DECIMAL(2,1) DEFAULT 0,
  students_count INT DEFAULT 0,
  is_published BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 3. Lessons Table
-- ============================================
CREATE TABLE IF NOT EXISTS lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  video_url TEXT,
  duration_minutes INT DEFAULT 0,
  sort_order INT DEFAULT 0,
  is_free BOOLEAN DEFAULT false,
  section_name TEXT DEFAULT 'Introduction',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 4. Enrollments Table
-- ============================================
CREATE TABLE IF NOT EXISTS enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
  enrolled_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ,
  UNIQUE(user_id, course_id)
);

-- ============================================
-- 5. Progress Table
-- ============================================
CREATE TABLE IF NOT EXISTS progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
  lesson_id UUID REFERENCES lessons(id) ON DELETE CASCADE,
  completed BOOLEAN DEFAULT false,
  completed_at TIMESTAMPTZ,
  UNIQUE(user_id, lesson_id)
);

-- ============================================
-- 6. Wishlist Table
-- ============================================
CREATE TABLE IF NOT EXISTS wishlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
  added_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, course_id)
);

-- ============================================
-- 7. Contact Messages Table
-- ============================================
CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT,
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- Row Level Security (RLS) Policies
-- ============================================

-- Profiles: users can read all, update own
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public profiles are viewable by everyone"
  ON profiles FOR SELECT USING (true);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Courses: everyone can read published courses
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Published courses are viewable by everyone"
  ON courses FOR SELECT USING (is_published = true);

CREATE POLICY "Instructors can manage own courses"
  ON courses FOR ALL USING (auth.uid() = instructor_id);

-- Lessons: everyone can read lessons of published courses
ALTER TABLE lessons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Lessons are viewable for published courses"
  ON lessons FOR SELECT USING (
    EXISTS (SELECT 1 FROM courses WHERE courses.id = lessons.course_id AND courses.is_published = true)
  );

-- Enrollments: users manage own enrollments
ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own enrollments"
  ON enrollments FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can enroll themselves"
  ON enrollments FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Progress: users manage own progress
ALTER TABLE progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own progress"
  ON progress FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update own progress"
  ON progress FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can modify own progress"
  ON progress FOR UPDATE USING (auth.uid() = user_id);

-- Wishlist: users manage own wishlist
ALTER TABLE wishlist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own wishlist"
  ON wishlist FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can manage own wishlist"
  ON wishlist FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete from own wishlist"
  ON wishlist FOR DELETE USING (auth.uid() = user_id);

-- Contact Messages: anyone can insert, only admin reads
ALTER TABLE contact_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can send a message"
  ON contact_messages FOR INSERT WITH CHECK (true);

CREATE POLICY "Only admins can read messages"
  ON contact_messages FOR SELECT USING (
    EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
  );

-- ============================================
-- Seed Sample Courses Data
-- ============================================
INSERT INTO courses (title, short_description, description, category, level, thumbnail_url, price, badge, lessons_count, duration_hours, rating, students_count, is_published) VALUES
(
  'Complete Digital Marketing Mastery',
  'Learn SEO, social media marketing, Google Ads, and content strategy from scratch to advanced.',
  'This comprehensive course covers everything you need to become a digital marketing expert. From SEO fundamentals to advanced social media strategies, you''ll learn the skills that companies are actively hiring for. Includes hands-on projects, real-world case studies, and actionable frameworks you can implement immediately.',
  'Digital Marketing',
  'beginner',
  'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400&h=250&fit=crop',
  29.99,
  'Bestseller',
  42,
  12.5,
  4.8,
  1250,
  true
),
(
  'UI/UX Design Fundamentals',
  'Master Figma, design thinking, and create stunning user interfaces for web and mobile apps.',
  'Learn the complete UI/UX design workflow from research to high-fidelity prototypes. This course teaches you Figma from scratch, design principles, wireframing, prototyping, and user testing. Build a professional portfolio of 5+ real projects.',
  'Design & Creative',
  'beginner',
  'https://images.unsplash.com/photo-1561070791-2526d30994b5?w=400&h=250&fit=crop',
  34.99,
  'New',
  38,
  15.0,
  4.9,
  890,
  true
),
(
  'Full Stack Web Development',
  'Build modern web applications with HTML, CSS, JavaScript, React, Node.js and more.',
  'Go from zero to full-stack developer. This course covers front-end (HTML, CSS, JavaScript, React), back-end (Node.js, Express, databases), and deployment. Build 8+ real projects including an e-commerce site and a social media app.',
  'Programming & AI',
  'intermediate',
  'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=400&h=250&fit=crop',
  49.99,
  'Popular',
  65,
  30.0,
  4.7,
  2100,
  true
),
(
  'Freelancing Masterclass',
  'Start and grow your freelance career. Learn to find clients, price services, and build your brand.',
  'Everything you need to build a profitable freelance business. Learn how to find high-paying clients, write winning proposals, manage projects, price your services, and build a personal brand that attracts opportunities.',
  'Freelancing',
  'beginner',
  'https://images.unsplash.com/photo-1553877522-43269d4ea984?w=400&h=250&fit=crop',
  19.99,
  NULL,
  28,
  8.0,
  4.6,
  750,
  true
),
(
  'AI & Machine Learning Basics',
  'Introduction to artificial intelligence, Python for ML, and building your first AI projects.',
  'Demystify AI and machine learning in this beginner-friendly course. Learn Python basics, understand ML algorithms, work with popular libraries (scikit-learn, TensorFlow), and build real AI projects including image classification and chatbots.',
  'Programming & AI',
  'intermediate',
  'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=400&h=250&fit=crop',
  44.99,
  'Hot',
  52,
  20.0,
  4.8,
  1680,
  true
),
(
  'Starting Your Online Business',
  'From idea to launch - learn how to validate, build, and grow a profitable online business.',
  'A step-by-step guide to launching your online business. Covers idea validation, business model canvas, MVP development, digital marketing basics, and scaling strategies. Includes case studies of successful online businesses.',
  'Business',
  'beginner',
  'https://images.unsplash.com/photo-1507679799987-c73779587ccf?w=400&h=250&fit=crop',
  24.99,
  NULL,
  35,
  10.0,
  4.5,
  620,
  true
);
