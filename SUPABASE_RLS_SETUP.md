# Supabase Row Level Security (RLS) Setup

## The Issue

Supabase enables Row Level Security (RLS) by default on all tables. This means queries will fail unless you:
1. Disable RLS (not recommended for production)
2. Create RLS policies (recommended)

## Quick Fix: Disable RLS (for MVP/Development)

Go to your Supabase Dashboard → **SQL Editor** and run:

```sql
-- Disable RLS on all tables (for development only)
ALTER TABLE "User" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "Class" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "ClassMembership" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "Skill" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "Assignment" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "AssignmentSkill" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "Question" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "Attempt" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "PersonalizedSet" DISABLE ROW LEVEL SECURITY;
ALTER TABLE "PersonalizedSetItem" DISABLE ROW LEVEL SECURITY;
```

## Better Solution: Create RLS Policies (Recommended)

Run this in SQL Editor:

```sql
-- Enable RLS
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

-- User table: Users can read their own profile
CREATE POLICY "Users can view own profile" ON "User"
  FOR SELECT USING (auth.uid() = id);

-- Class: Teachers can manage their classes, students can view classes they're in
CREATE POLICY "Teachers can manage own classes" ON "Class"
  FOR ALL USING (auth.uid() = "teacherId");

CREATE POLICY "Students can view their classes" ON "Class"
  FOR SELECT USING (
    id IN (SELECT "classId" FROM "ClassMembership" WHERE "userId" = auth.uid())
  );

-- ClassMembership: Users can view memberships for their classes
CREATE POLICY "Users can view class memberships" ON "ClassMembership"
  FOR SELECT USING (
    "classId" IN (
      SELECT "classId" FROM "ClassMembership" WHERE "userId" = auth.uid()
    )
  );

-- And so on for other tables...
```

## For MVP: Just Disable RLS

For the MVP, the quickest solution is to disable RLS on all tables. You can add proper policies later.

