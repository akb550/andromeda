# Supabase Setup Guide

This guide will help you set up Supabase for the Andromeda application.

## Step 1: Create a Supabase Project

1. Go to [https://supabase.com](https://supabase.com)
2. Sign up or log in
3. Click "New Project"
4. Fill in:
   - **Name**: andromeda (or your preferred name)
   - **Database Password**: Choose a strong password (save this!)
   - **Region**: Choose closest to you
5. Click "Create new project"
6. Wait for the project to be created (takes ~2 minutes)

## Step 2: Get Your Supabase Credentials

1. In your Supabase project dashboard, go to **Settings** → **API**
2. Copy the following:
   - **Project URL** (under "Project URL")
   - **anon/public key** (under "Project API keys")

## Step 3: Set Up Environment Variables

1. Create a `.env.local` file in the root of your project (if it doesn't exist)
2. Add the following:

```env
NEXT_PUBLIC_SUPABASE_URL=your-project-url-here
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
DATABASE_URL=postgresql://postgres:[YOUR-PASSWORD]@db.[YOUR-PROJECT-REF].supabase.co:5432/postgres
```

Replace:
- `your-project-url-here` with your Project URL
- `your-anon-key-here` with your anon/public key
- `[YOUR-PASSWORD]` with the database password you set
- `[YOUR-PROJECT-REF]` with your project reference (found in the database connection string in Supabase dashboard)

## Step 4: Set Up Database Schema

### Option A: Using Prisma (Recommended)

1. Update your `.env.local` with the DATABASE_URL from Step 3
2. Run the following commands:

```bash
# Generate Prisma client
npm run db:generate

# Push schema to Supabase
npm run db:push
```

### Option B: Using SQL Editor in Supabase

1. Go to **SQL Editor** in your Supabase dashboard
2. Run the SQL from `prisma/migrations` or create tables manually based on the Prisma schema

## Step 5: Set Up Authentication

Supabase Auth is already configured! The app uses:
- Email/Password authentication
- Session management via cookies
- Automatic user profile creation

## Step 6: Seed the Database (Optional)

Update the seed script to work with Supabase, then run:

```bash
npm run db:seed
```

**Note**: The seed script needs to be updated to:
- Use Supabase client instead of Prisma for user creation
- Create users via Supabase Auth API
- Then create profiles in the User table

## Step 7: Run the Application

```bash
npm run dev
```

## Important Notes

1. **User IDs**: Supabase uses UUIDs for user IDs. Make sure your User table uses `id` as UUID that references `auth.users(id)`

2. **Row Level Security (RLS)**: You may want to set up RLS policies in Supabase for security:
   - Go to **Authentication** → **Policies**
   - Create policies for your tables

3. **Email Confirmation**: By default, Supabase requires email confirmation. You can disable this in:
   - **Authentication** → **Settings** → **Email Auth** → Uncheck "Enable email confirmations"

## Troubleshooting

### "Invalid API key" error
- Check that your `.env.local` file has the correct keys
- Make sure the keys are prefixed with `NEXT_PUBLIC_` for client-side access

### "User profile not found" error
- Make sure the User table exists and has the correct schema
- Check that user profiles are created after signup

### Database connection errors
- Verify your DATABASE_URL is correct
- Check that your database password is correct
- Ensure your IP is allowed (or use connection pooling)

## Next Steps

1. Set up Row Level Security policies
2. Configure email templates (optional)
3. Set up database backups
4. Configure custom domains (for production)

