-- Check which tables exist in the database
-- Run this first to see which tables are available

SELECT 
    tablename,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM pg_tables 
            WHERE schemaname = 'public' 
            AND tablename = t.tablename
        ) THEN 'EXISTS'
        ELSE 'DOES NOT EXIST'
    END as status,
    (
        SELECT rowsecurity 
        FROM pg_tables 
        WHERE schemaname = 'public' 
        AND tablename = t.tablename
    ) as rls_enabled
FROM (VALUES
    ('User'),
    ('Class'),
    ('ClassMembership'),
    ('Skill'),
    ('Assignment'),
    ('AssignmentSkill'),
    ('Question'),
    ('Attempt'),
    ('PersonalizedSet'),
    ('PersonalizedSetItem'),
    ('LessonTag'),
    ('TeacherMessage'),
    ('AIOfficeHoursSettings'),
    ('ClassPersonalizationSettings'),
    ('FocusConcept'),
    ('SpacedRepetitionItem')
) AS t(tablename)
ORDER BY tablename;

-- Or simpler: list all tables in public schema
SELECT tablename 
FROM pg_tables 
WHERE schemaname = 'public' 
ORDER BY tablename;

