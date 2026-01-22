-- Test query to verify auth.uid() is working
-- This should return the currently authenticated user's ID
-- Run this while logged into Supabase to see if RLS can access auth.uid()

-- Test 1: Check if you can see your own profile
SELECT id, email, name, role 
FROM "User" 
WHERE id = auth.uid();

-- Test 2: Check what auth.uid() returns (this might fail if not authenticated)
-- SELECT auth.uid() as current_user_id;

-- Test 3: List all RLS policies on User table
SELECT 
    policyname, 
    cmd as operation,
    qual as using_expression,
    with_check as with_check_expression
FROM pg_policies 
WHERE schemaname = 'public' 
AND tablename = 'User'
ORDER BY policyname;

