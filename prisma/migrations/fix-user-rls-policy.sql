-- Fix RLS policy for User table to allow login
-- Users need to be able to read their own profile immediately after authentication

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view own profile" ON "User";
DROP POLICY IF EXISTS "Users can update own profile" ON "User";
DROP POLICY IF EXISTS "Teachers can view all users" ON "User";

-- Allow users to view their own profile (by ID matching auth.uid())
CREATE POLICY "Users can view own profile" ON "User"
  FOR SELECT 
  USING (auth.uid() = id);

-- Allow users to update their own profile
CREATE POLICY "Users can update own profile" ON "User"
  FOR UPDATE 
  USING (auth.uid() = id);

-- Allow teachers to view all users (for class management)
CREATE POLICY "Teachers can view all users" ON "User"
  FOR SELECT 
  USING (
    EXISTS (
      SELECT 1 FROM "Class" 
      WHERE "teacherId" = auth.uid()
    )
  );

-- Verify the policy exists
SELECT 
    schemaname, 
    tablename, 
    policyname, 
    cmd,
    qual
FROM pg_policies 
WHERE schemaname = 'public' 
AND tablename = 'User'
ORDER BY policyname;

