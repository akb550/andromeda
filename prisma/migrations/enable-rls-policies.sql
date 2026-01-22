-- Enable Row Level Security (RLS) on all tables
-- This migration enables RLS and creates policies for all tables in the Andromeda database

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================

ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Class" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ClassMembership" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Skill" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Assignment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AssignmentSkill" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Question" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Attempt" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PersonalizedSet" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PersonalizedSetItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LessonTag" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TeacherMessage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AIOfficeHoursSettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ClassPersonalizationSettings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "FocusConcept" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SpacedRepetitionItem" ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- DROP EXISTING POLICIES (if any) - comment out if you want to keep existing
-- ============================================================================

-- Uncomment if you want to drop existing policies first
-- DROP POLICY IF EXISTS "Users can view own profile" ON "User";
-- DROP POLICY IF EXISTS "Users can update own profile" ON "User";
-- ... (add more DROP statements as needed)

-- ============================================================================
-- USER TABLE POLICIES
-- ============================================================================

-- Users can read their own profile
CREATE POLICY "Users can view own profile" ON "User"
  FOR SELECT USING (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "Users can update own profile" ON "User"
  FOR UPDATE USING (auth.uid() = id);

-- Teachers can view all users (for class management)
CREATE POLICY "Teachers can view all users" ON "User"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  );

-- ============================================================================
-- CLASS TABLE POLICIES
-- ============================================================================

-- Teachers can do everything with their own classes
CREATE POLICY "Teachers can manage own classes" ON "Class"
  FOR ALL USING (auth.uid() = "teacherId");

-- Students can view classes they're members of
CREATE POLICY "Students can view their classes" ON "Class"
  FOR SELECT USING (
    id IN (
      SELECT "classId" FROM "ClassMembership" 
      WHERE "userId" = auth.uid()
    )
  );

-- ============================================================================
-- CLASSMEMBERSHIP TABLE POLICIES
-- ============================================================================

-- Users can view memberships for classes they belong to
CREATE POLICY "Users can view class memberships" ON "ClassMembership"
  FOR SELECT USING (
    "classId" IN (
      SELECT "classId" FROM "ClassMembership" 
      WHERE "userId" = auth.uid()
    )
  );

-- Teachers can manage memberships for their classes
CREATE POLICY "Teachers can manage class memberships" ON "ClassMembership"
  FOR ALL USING (
    "classId" IN (
      SELECT id FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  );

-- ============================================================================
-- SKILL TABLE POLICIES
-- ============================================================================

-- All authenticated users can view skills (public read)
CREATE POLICY "Authenticated users can view skills" ON "Skill"
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- Teachers can create/edit skills
CREATE POLICY "Teachers can manage skills" ON "Skill"
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  );

-- ============================================================================
-- ASSIGNMENT TABLE POLICIES
-- ============================================================================

-- Teachers can manage assignments for their classes
CREATE POLICY "Teachers can manage assignments" ON "Assignment"
  FOR ALL USING (
    "classId" IN (
      SELECT id FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  );

-- Students can view published assignments for their classes
CREATE POLICY "Students can view published assignments" ON "Assignment"
  FOR SELECT USING (
    "status" = 'PUBLISHED' AND
    "classId" IN (
      SELECT "classId" FROM "ClassMembership" 
      WHERE "userId" = auth.uid()
    )
  );

-- ============================================================================
-- ASSIGNMENTSKILL TABLE POLICIES
-- ============================================================================

-- Users can view assignment skills for assignments they can see
CREATE POLICY "Users can view assignment skills" ON "AssignmentSkill"
  FOR SELECT USING (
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
  );

-- Teachers can manage assignment skills for their assignments
CREATE POLICY "Teachers can manage assignment skills" ON "AssignmentSkill"
  FOR ALL USING (
    "assignmentId" IN (
      SELECT id FROM "Assignment" 
      WHERE "classId" IN (
        SELECT id FROM "Class" 
        WHERE "teacherId" = auth.uid()
      )
    )
  );

-- ============================================================================
-- QUESTION TABLE POLICIES
-- ============================================================================

-- Teachers can manage questions for their assignments
CREATE POLICY "Teachers can manage questions" ON "Question"
  FOR ALL USING (
    "assignmentId" IN (
      SELECT id FROM "Assignment" 
      WHERE "classId" IN (
        SELECT id FROM "Class" 
        WHERE "teacherId" = auth.uid()
      )
    )
  );

-- Students can view questions for published assignments they have access to
CREATE POLICY "Students can view questions for published assignments" ON "Question"
  FOR SELECT USING (
    "assignmentId" IN (
      SELECT id FROM "Assignment" 
      WHERE "status" = 'PUBLISHED' AND
      "classId" IN (
        SELECT "classId" FROM "ClassMembership" 
        WHERE "userId" = auth.uid()
      )
    )
  );

-- ============================================================================
-- ATTEMPT TABLE POLICIES
-- ============================================================================

-- Students can view and create their own attempts
CREATE POLICY "Students can manage own attempts" ON "Attempt"
  FOR ALL USING (auth.uid() = "userId");

-- Teachers can view attempts for their class assignments
CREATE POLICY "Teachers can view attempts for their assignments" ON "Attempt"
  FOR SELECT USING (
    "assignmentId" IN (
      SELECT id FROM "Assignment" 
      WHERE "classId" IN (
        SELECT id FROM "Class" 
        WHERE "teacherId" = auth.uid()
      )
    )
  );

-- ============================================================================
-- PERSONALIZEDSET TABLE POLICIES
-- ============================================================================

-- Students can manage their own personalized sets
CREATE POLICY "Students can manage own personalized sets" ON "PersonalizedSet"
  FOR ALL USING (auth.uid() = "userId");

-- Teachers can view personalized sets for their classes (for insights)
CREATE POLICY "Teachers can view personalized sets in their classes" ON "PersonalizedSet"
  FOR SELECT USING (
    "classId" IN (
      SELECT id FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  );

-- ============================================================================
-- PERSONALIZEDSETITEM TABLE POLICIES
-- ============================================================================

-- Students can view items for their personalized sets
CREATE POLICY "Students can view own set items" ON "PersonalizedSetItem"
  FOR SELECT USING (
    "setId" IN (
      SELECT id FROM "PersonalizedSet" 
      WHERE "userId" = auth.uid()
    )
  );

-- ============================================================================
-- LESSONTAG TABLE POLICIES
-- ============================================================================

-- Teachers can manage lesson tags for their classes
CREATE POLICY "Teachers can manage lesson tags" ON "LessonTag"
  FOR ALL USING (
    "classId" IN (
      SELECT id FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  );

-- Students can view lesson tags for their classes
CREATE POLICY "Students can view lesson tags" ON "LessonTag"
  FOR SELECT USING (
    "classId" IN (
      SELECT "classId" FROM "ClassMembership" 
      WHERE "userId" = auth.uid()
    )
  );

-- ============================================================================
-- TEACHERMESSAGE TABLE POLICIES
-- ============================================================================

-- Teachers can manage messages for their classes
CREATE POLICY "Teachers can manage messages" ON "TeacherMessage"
  FOR ALL USING (
    "teacherId" = auth.uid() AND
    "classId" IN (
      SELECT id FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  );

-- Students can view messages for their classes
CREATE POLICY "Students can view messages for their classes" ON "TeacherMessage"
  FOR SELECT USING (
    "classId" IN (
      SELECT "classId" FROM "ClassMembership" 
      WHERE "userId" = auth.uid()
    )
  );

-- ============================================================================
-- AIOFFICEHOURSSETTINGS TABLE POLICIES
-- ============================================================================

-- Teachers can manage AI office hours settings for their classes
CREATE POLICY "Teachers can manage AI office hours settings" ON "AIOfficeHoursSettings"
  FOR ALL USING (
    "classId" IN (
      SELECT id FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  );

-- Students can view AI office hours settings for their classes
CREATE POLICY "Students can view AI office hours settings" ON "AIOfficeHoursSettings"
  FOR SELECT USING (
    "classId" IN (
      SELECT "classId" FROM "ClassMembership" 
      WHERE "userId" = auth.uid()
    )
  );

-- ============================================================================
-- CLASSPERSONALIZATIONSETTINGS TABLE POLICIES
-- ============================================================================

-- Teachers can manage personalization settings for their classes
CREATE POLICY "Teachers can manage personalization settings" ON "ClassPersonalizationSettings"
  FOR ALL USING (
    "classId" IN (
      SELECT id FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  );

-- Students can view personalization settings for their classes
CREATE POLICY "Students can view personalization settings" ON "ClassPersonalizationSettings"
  FOR SELECT USING (
    "classId" IN (
      SELECT "classId" FROM "ClassMembership" 
      WHERE "userId" = auth.uid()
    )
  );

-- ============================================================================
-- FOCUSCONCEPT TABLE POLICIES
-- ============================================================================

-- Students can manage their own focus concepts
CREATE POLICY "Students can manage own focus concepts" ON "FocusConcept"
  FOR ALL USING (auth.uid() = "userId");

-- Teachers can view focus concepts for their classes (for insights)
CREATE POLICY "Teachers can view focus concepts in their classes" ON "FocusConcept"
  FOR SELECT USING (
    "classId" IN (
      SELECT id FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  );

-- ============================================================================
-- SPACEDREPETITIONITEM TABLE POLICIES
-- ============================================================================

-- Students can manage their own spaced repetition items
CREATE POLICY "Students can manage own spaced repetition items" ON "SpacedRepetitionItem"
  FOR ALL USING (auth.uid() = "userId");

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- You can run these queries in Supabase SQL Editor to verify RLS is enabled:
-- SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' AND tablename IN ('User', 'Class', 'Assignment', 'Attempt');

-- To check policies:
-- SELECT schemaname, tablename, policyname FROM pg_policies WHERE schemaname = 'public';

