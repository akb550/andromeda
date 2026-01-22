-- Enable Row Level Security (RLS) on all tables (safe version - only enables on existing tables)
-- This migration enables RLS and creates policies for all tables that exist in the database

-- ============================================================================
-- HELPER FUNCTION TO ENABLE RLS SAFELY
-- ============================================================================

-- Drop function if it exists (in case of old version)
DROP FUNCTION IF EXISTS enable_rls_if_exists(text);

-- Create a function to safely enable RLS only if table exists
CREATE FUNCTION enable_rls_if_exists(tbl_name text)
RETURNS void AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_tables 
    WHERE schemaname = 'public' 
    AND tablename = tbl_name
  ) THEN
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl_name);
    RAISE NOTICE 'Enabled RLS on table: %', tbl_name;
  ELSE
    RAISE NOTICE 'Table does not exist, skipping: %', tbl_name;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- ENABLE RLS ON ALL TABLES (SAFELY)
-- ============================================================================

SELECT enable_rls_if_exists('User');
SELECT enable_rls_if_exists('Class');
SELECT enable_rls_if_exists('ClassMembership');
SELECT enable_rls_if_exists('Skill');
SELECT enable_rls_if_exists('Assignment');
SELECT enable_rls_if_exists('AssignmentSkill');
SELECT enable_rls_if_exists('Question');
SELECT enable_rls_if_exists('Attempt');
SELECT enable_rls_if_exists('PersonalizedSet');
SELECT enable_rls_if_exists('PersonalizedSetItem');
SELECT enable_rls_if_exists('LessonTag');
SELECT enable_rls_if_exists('TeacherMessage');
SELECT enable_rls_if_exists('AIOfficeHoursSettings');
SELECT enable_rls_if_exists('ClassPersonalizationSettings');
SELECT enable_rls_if_exists('FocusConcept');
SELECT enable_rls_if_exists('SpacedRepetitionItem');

-- Clean up helper function
DROP FUNCTION IF EXISTS enable_rls_if_exists(text);

-- ============================================================================
-- CREATE POLICIES (SAFELY - only if table exists)
-- ============================================================================

-- Drop function if it exists (in case of old version)
DROP FUNCTION IF EXISTS create_policy_if_table_exists(text, text, text);

-- Helper function to create policy only if table exists
CREATE FUNCTION create_policy_if_table_exists(
  tbl_name text,
  pol_name text,
  pol_sql text
)
RETURNS void AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_tables 
    WHERE schemaname = 'public' 
    AND tablename = tbl_name
  ) THEN
    -- Drop policy if it exists
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', pol_name, tbl_name);
    -- Create new policy
    EXECUTE format('CREATE POLICY %I ON %I %s', pol_name, tbl_name, pol_sql);
    RAISE NOTICE 'Created policy: % on table: %', pol_name, tbl_name;
  ELSE
    RAISE NOTICE 'Table does not exist, skipping policy: % on %', pol_name, tbl_name;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- USER TABLE POLICIES
-- ============================================================================

SELECT create_policy_if_table_exists('User', 'Users can view own profile', 
  'FOR SELECT USING (auth.uid() = id)');

SELECT create_policy_if_table_exists('User', 'Users can update own profile', 
  'FOR UPDATE USING (auth.uid() = id)');

SELECT create_policy_if_table_exists('User', 'Teachers can view all users', 
  'FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  )');

-- ============================================================================
-- CLASS TABLE POLICIES
-- ============================================================================

SELECT create_policy_if_table_exists('Class', 'Teachers can manage own classes', 
  'FOR ALL USING (auth.uid() = "teacherId")');

SELECT create_policy_if_table_exists('Class', 'Students can view their classes', 
  'FOR SELECT USING (
    id IN (
      SELECT "classId" FROM "ClassMembership" 
      WHERE "userId" = auth.uid()
    )
  )');

-- ============================================================================
-- CLASSMEMBERSHIP TABLE POLICIES
-- ============================================================================

SELECT create_policy_if_table_exists('ClassMembership', 'Users can view class memberships', 
  'FOR SELECT USING (
    "classId" IN (
      SELECT "classId" FROM "ClassMembership" 
      WHERE "userId" = auth.uid()
    )
  )');

SELECT create_policy_if_table_exists('ClassMembership', 'Teachers can manage class memberships', 
  'FOR ALL USING (
    "classId" IN (
      SELECT id FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  )');

-- ============================================================================
-- SKILL TABLE POLICIES
-- ============================================================================

SELECT create_policy_if_table_exists('Skill', 'Authenticated users can view skills', 
  'FOR SELECT USING (auth.uid() IS NOT NULL)');

SELECT create_policy_if_table_exists('Skill', 'Teachers can manage skills', 
  'FOR ALL USING (
    EXISTS (
      SELECT 1 FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  )');

-- ============================================================================
-- ASSIGNMENT TABLE POLICIES
-- ============================================================================

SELECT create_policy_if_table_exists('Assignment', 'Teachers can manage assignments', 
  'FOR ALL USING (
    "classId" IN (
      SELECT id FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  )');

SELECT create_policy_if_table_exists('Assignment', 'Students can view published assignments', 
  'FOR SELECT USING (
    "status" = ''PUBLISHED'' AND
    "classId" IN (
      SELECT "classId" FROM "ClassMembership" 
      WHERE "userId" = auth.uid()
    )
  )');

-- ============================================================================
-- ASSIGNMENTSKILL TABLE POLICIES
-- ============================================================================

SELECT create_policy_if_table_exists('AssignmentSkill', 'Users can view assignment skills', 
  'FOR SELECT USING (
    "assignmentId" IN (
      SELECT id FROM "Assignment" a
      WHERE a."classId" IN (
        SELECT "classId" FROM "ClassMembership" 
        WHERE "userId" = auth.uid()
      )
      OR a."classId" IN (
        SELECT id FROM "Class" 
        WHERE "teacherId" = auth.uid()
      )
    )
  )');

SELECT create_policy_if_table_exists('AssignmentSkill', 'Teachers can manage assignment skills', 
  'FOR ALL USING (
    "assignmentId" IN (
      SELECT id FROM "Assignment" 
      WHERE "classId" IN (
        SELECT id FROM "Class" 
        WHERE "teacherId" = auth.uid()
      )
    )
  )');

-- ============================================================================
-- QUESTION TABLE POLICIES
-- ============================================================================

SELECT create_policy_if_table_exists('Question', 'Teachers can manage questions', 
  'FOR ALL USING (
    "assignmentId" IN (
      SELECT id FROM "Assignment" 
      WHERE "classId" IN (
        SELECT id FROM "Class" 
        WHERE "teacherId" = auth.uid()
      )
    )
  )');

SELECT create_policy_if_table_exists('Question', 'Students can view questions for published assignments', 
  'FOR SELECT USING (
    "assignmentId" IN (
      SELECT id FROM "Assignment" 
      WHERE "status" = ''PUBLISHED'' AND
      "classId" IN (
        SELECT "classId" FROM "ClassMembership" 
        WHERE "userId" = auth.uid()
      )
    )
  )');

-- ============================================================================
-- ATTEMPT TABLE POLICIES
-- ============================================================================

SELECT create_policy_if_table_exists('Attempt', 'Students can manage own attempts', 
  'FOR ALL USING (auth.uid() = "userId")');

SELECT create_policy_if_table_exists('Attempt', 'Teachers can view attempts for their assignments', 
  'FOR SELECT USING (
    "assignmentId" IN (
      SELECT id FROM "Assignment" 
      WHERE "classId" IN (
        SELECT id FROM "Class" 
        WHERE "teacherId" = auth.uid()
      )
    )
  )');

-- ============================================================================
-- PERSONALIZEDSET TABLE POLICIES
-- ============================================================================

SELECT create_policy_if_table_exists('PersonalizedSet', 'Students can manage own personalized sets', 
  'FOR ALL USING (auth.uid() = "userId")');

SELECT create_policy_if_table_exists('PersonalizedSet', 'Teachers can view personalized sets in their classes', 
  'FOR SELECT USING (
    "classId" IN (
      SELECT id FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  )');

-- ============================================================================
-- PERSONALIZEDSETITEM TABLE POLICIES
-- ============================================================================

SELECT create_policy_if_table_exists('PersonalizedSetItem', 'Students can view own set items', 
  'FOR SELECT USING (
    "setId" IN (
      SELECT id FROM "PersonalizedSet" 
      WHERE "userId" = auth.uid()
    )
  )');

-- ============================================================================
-- LESSONTAG TABLE POLICIES (only if table exists)
-- ============================================================================

SELECT create_policy_if_table_exists('LessonTag', 'Teachers can manage lesson tags', 
  'FOR ALL USING (
    "classId" IN (
      SELECT id FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  )');

SELECT create_policy_if_table_exists('LessonTag', 'Students can view lesson tags', 
  'FOR SELECT USING (
    "classId" IN (
      SELECT "classId" FROM "ClassMembership" 
      WHERE "userId" = auth.uid()
    )
  )');

-- ============================================================================
-- TEACHERMESSAGE TABLE POLICIES
-- ============================================================================

SELECT create_policy_if_table_exists('TeacherMessage', 'Teachers can manage messages', 
  'FOR ALL USING (
    "teacherId" = auth.uid() AND
    "classId" IN (
      SELECT id FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  )');

SELECT create_policy_if_table_exists('TeacherMessage', 'Students can view messages for their classes', 
  'FOR SELECT USING (
    "classId" IN (
      SELECT "classId" FROM "ClassMembership" 
      WHERE "userId" = auth.uid()
    )
  )');

-- ============================================================================
-- AIOFFICEHOURSSETTINGS TABLE POLICIES
-- ============================================================================

SELECT create_policy_if_table_exists('AIOfficeHoursSettings', 'Teachers can manage AI office hours settings', 
  'FOR ALL USING (
    "classId" IN (
      SELECT id FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  )');

SELECT create_policy_if_table_exists('AIOfficeHoursSettings', 'Students can view AI office hours settings', 
  'FOR SELECT USING (
    "classId" IN (
      SELECT "classId" FROM "ClassMembership" 
      WHERE "userId" = auth.uid()
    )
  )');

-- ============================================================================
-- CLASSPERSONALIZATIONSETTINGS TABLE POLICIES
-- ============================================================================

SELECT create_policy_if_table_exists('ClassPersonalizationSettings', 'Teachers can manage personalization settings', 
  'FOR ALL USING (
    "classId" IN (
      SELECT id FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  )');

SELECT create_policy_if_table_exists('ClassPersonalizationSettings', 'Students can view personalization settings', 
  'FOR SELECT USING (
    "classId" IN (
      SELECT "classId" FROM "ClassMembership" 
      WHERE "userId" = auth.uid()
    )
  )');

-- ============================================================================
-- FOCUSCONCEPT TABLE POLICIES
-- ============================================================================

SELECT create_policy_if_table_exists('FocusConcept', 'Students can manage own focus concepts', 
  'FOR ALL USING (auth.uid() = "userId")');

SELECT create_policy_if_table_exists('FocusConcept', 'Teachers can view focus concepts in their classes', 
  'FOR SELECT USING (
    "classId" IN (
      SELECT id FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  )');

-- ============================================================================
-- SPACEDREPETITIONITEM TABLE POLICIES
-- ============================================================================

SELECT create_policy_if_table_exists('SpacedRepetitionItem', 'Students can manage own spaced repetition items', 
  'FOR ALL USING (auth.uid() = "userId")');

-- Clean up helper function
DROP FUNCTION IF EXISTS create_policy_if_table_exists(text, text, text);

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- You can run this to verify RLS is enabled:
-- SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' AND tablename IN ('User', 'Class', 'Assignment', 'Attempt');

-- To check policies:
-- SELECT schemaname, tablename, policyname FROM pg_policies WHERE schemaname = 'public';

