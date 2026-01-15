# Quick Start: Supabase Setup

## 1. Create Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a project
2. Wait for project to be ready (~2 minutes)

## 2. Get Your Credentials

From Supabase Dashboard → Settings → API:
- Copy **Project URL**
- Copy **anon/public key**

From Settings → Database:
- Copy **Connection string** (URI format)

## 3. Create `.env.local`

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGc...
DATABASE_URL=postgresql://postgres:[PASSWORD]@db.xxxxx.supabase.co:5432/postgres
```

## 4. Set Up Database

```bash
npm run db:generate
npm run db:push
```

## 5. Create Demo Users

In Supabase Dashboard → Authentication → Users:
1. Click "Add user" → "Create new user"
2. Create:
   - `teacher@example.com` / `password123` (role: TEACHER)
   - `alice@example.com` / `password123` (role: STUDENT)
   - `bob@example.com` / `password123` (role: STUDENT)
   - `charlie@example.com` / `password123` (role: STUDENT)

**Optional**: Disable email confirmation in Settings → Authentication → Email Auth

## 6. Seed Database

```bash
npm run db:seed
```

## 7. Run App

```bash
npm run dev
```

Visit `http://localhost:3000` and log in!

---

**Note**: The seed script will create user profiles for the users you created in Supabase Auth.

