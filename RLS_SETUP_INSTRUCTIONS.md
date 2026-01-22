# RLS Setup Instructions

A comprehensive Row Level Security (RLS) policy file has been created at `prisma/migrations/enable-rls-policies.sql`.

## How to Apply RLS Policies

### Option 1: Using Supabase SQL Editor (Recommended)

1. Open your Supabase Dashboard
2. Go to **SQL Editor**
3. Click **New Query**
4. Copy the entire contents of `prisma/migrations/enable-rls-policies.sql`
5. Paste it into the SQL Editor
6. Click **Run** (or press `Cmd/Ctrl + Enter`)

### Option 2: Using psql or Database Connection

If you have direct database access:

```bash
psql $DATABASE_URL -f prisma/migrations/enable-rls-policies.sql
```

Or using environment variable:

```bash
psql "postgresql://postgres:[YOUR-PASSWORD]@[YOUR-PROJECT-REF].supabase.co:5432/postgres" -f prisma/migrations/enable-rls-policies.sql
```

## What This Migration Does

This migration will:

1. **Enable RLS on all 16 tables**:
   - User
   - Class
   - ClassMembership
   - Skill
   - Assignment
   - AssignmentSkill
   - Question
   - Attempt
   - PersonalizedSet
   - PersonalizedSetItem
   - LessonTag
   - TeacherMessage
   - AIOfficeHoursSettings
   - ClassPersonalizationSettings
   - FocusConcept
   - SpacedRepetitionItem

2. **Create security policies** that enforce:
   - Users can only view/edit their own data
   - Students can only access classes they're members of
   - Teachers can manage their classes and view student data
   - Assignment visibility based on publication status
   - Proper access controls for all features

## Key Policies

### User Access
- Users can view and update their own profile
- Teachers can view all users (for class management)

### Class Access
- Teachers have full control over their classes
- Students can only view classes they're members of

### Assignment Access
- Teachers can manage all assignments for their classes
- Students can only view published assignments

### Attempt Access
- Students can create/view their own attempts
- Teachers can view all attempts in their classes

### And more...
See the SQL file for complete policy details.

## Verify RLS is Enabled

Run this query in Supabase SQL Editor to verify:

```sql
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('User', 'Class', 'Assignment', 'Attempt');
```

All tables should show `rowsecurity = true`.

## Check Policies

To see all created policies:

```sql
SELECT schemaname, tablename, policyname 
FROM pg_policies 
WHERE schemaname = 'public';
```

## Troubleshooting

If you get errors about existing policies, you may need to drop them first. Uncomment the DROP statements at the top of the migration file, or manually drop existing policies:

```sql
-- Example: Drop all policies on a table
DROP POLICY IF EXISTS "policy_name" ON "TableName";
```

## Important Notes

- **This will restrict all database access** - make sure your application uses authenticated Supabase clients
- **Test thoroughly** after applying RLS to ensure all features still work
- **Backup your database** before applying if you're in production

