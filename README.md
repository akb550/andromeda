# Andromeda

A school-adoptable web application for class-aligned homework and personalized reinforcement practice.

## Features

- **Multi-class Navigation**: Students and teachers can switch between classes seamlessly
- **Class Management**: 
  - Teachers can create classes and generate join codes
  - Students can join classes with join codes
  - Teachers can add students by searching and adding them
- **Homework System**:
  - Teachers create assignments anchored to lesson/skill tags
  - Teachers preview and lock assignments
  - Students complete assignments with attempts logged
- **Personalized Practice**:
  - After completing an assignment, students get a required practice set based on missed skills
  - Rule-based question generation (not ML in MVP)
- **Teacher Dashboard**:
  - Per-class assignment completion rates
  - Skill mastery heatmap showing class average accuracy
- **Student Dashboard**:
  - Today's tasks (assignments + personalized practice)
  - Progress tracking per assignment

## Tech Stack

- **Next.js 14** (App Router) with TypeScript
- **TailwindCSS** for styling
- **Supabase** for authentication and database (PostgreSQL)
- **Prisma ORM** with PostgreSQL (via Supabase)
- **Supabase Auth** with role support (STUDENT/TEACHER)
- **Zod** for input validation
- **React Hook Form** for forms
- **Shadcn/ui** components

## Setup Instructions

### Prerequisites

- Node.js 18+ and npm/yarn/pnpm
- A code editor (VS Code recommended)

### Installation

1. **Clone the repository** (or navigate to the project directory)

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set up the database**:
   ```bash
   # Generate Prisma Client
   npm run db:generate
   
   # Create database and run migrations
   npm run db:push
   
   # Seed the database with demo data
   npm run db:seed
   ```

4. **Set environment variables** (optional for MVP):
   Create a `.env` file in the root directory:
   ```env
   JWT_SECRET=your-secret-key-change-in-production
   DATABASE_URL="file:./dev.db"
   ```
   Note: The default JWT_SECRET is used if not provided (not recommended for production).

5. **Run the development server**:
   ```bash
   npm run dev
   ```

6. **Open your browser**:
   Navigate to [http://localhost:3000](http://localhost:3000)

## Demo Accounts

**Important**: You need to create users in Supabase Dashboard first:

1. Go to your Supabase project → **Authentication** → **Users**
2. Click **Add user** → **Create new user**
3. Create these users:
   - **Teacher**: `teacher@example.com` / `password123`
   - **Students**: `alice@example.com`, `bob@example.com`, `charlie@example.com` / `password123`

Then run `npm run db:seed` to create profiles and seed data.

**Note**: You may need to disable email confirmation in Supabase Settings → Authentication → Email Auth for easier testing.

## Project Structure

```
andromeda/
├── app/                          # Next.js App Router pages
│   ├── api/                      # API routes
│   │   ├── auth/                 # Authentication endpoints
│   │   ├── classes/              # Class management
│   │   ├── assignments/          # Assignment CRUD
│   │   ├── attempts/             # Student attempts
│   │   └── personalized-sets/    # Practice set generation
│   ├── classes/                  # Class selection/management
│   ├── login/                    # Login page
│   ├── signup/                   # Signup page
│   ├── s/[classId]/              # Student routes
│   │   ├── home/                 # Student dashboard
│   │   ├── assignments/          # Assignment list
│   │   └── practice/             # Personalized practice
│   └── t/[classId]/              # Teacher routes
│       ├── dashboard/            # Teacher dashboard
│       ├── roster/               # Class roster management
│       └── assignments/          # Assignment management
├── components/                   # React components
│   ├── ui/                       # Shadcn/ui components
│   └── nav.tsx                   # Navigation component
├── lib/                          # Utility functions
│   ├── auth.ts                   # Authentication helpers
│   ├── db.ts                     # Prisma client
│   ├── session.ts                # Session management
│   ├── utils.ts                  # General utilities
│   └── question-templates.ts     # Rule-based question generation
├── prisma/
│   ├── schema.prisma             # Database schema
│   └── seed.ts                   # Seed script
└── middleware.ts                 # Next.js middleware for auth
```

## Key Workflows

### Teacher Creates Class
1. Teacher goes to `/classes`
2. Clicks "Create Class"
3. Enters class name, subject, and optional period
4. System generates a join code (valid for 30 days)

### Student Joins Class
1. Student goes to `/classes`
2. Clicks "Join Class"
3. Enters the join code
4. Added to class roster

### Teacher Creates Assignment
1. Teacher goes to `/t/[classId]/assignments/new`
2. Enters assignment title and optional due date
3. Selects skills and specifies question count per skill
4. Generates preview
5. Saves as DRAFT or Locks & Publishes

### Student Completes Homework
1. Student views assignment at `/s/[classId]/assignments/[assignmentId]`
2. Answers questions one at a time
3. Submits each answer (immediate feedback)
4. After completion, personalized practice set is generated

### Student Does Personalized Practice
1. Student views practice at `/s/[classId]/practice`
2. Completes questions based on missed skills
3. Set marked as DONE upon completion

## Database Schema

Key models:
- **User**: Students and teachers with role-based access
- **Class**: Classes created by teachers
- **ClassMembership**: Many-to-many relationship between users and classes
- **Assignment**: Homework assignments
- **Question**: Questions within assignments
- **Attempt**: Student answers to questions
- **Skill**: Subject skills for tagging questions
- **PersonalizedSet**: Practice sets generated for students
- **PersonalizedSetItem**: Questions in practice sets

## Question Generation (MVP)

The MVP uses rule-based templates stored in `lib/question-templates.ts`. Each skill has templates that generate questions with randomized values. Templates support:
- Algebraic expressions
- Geometry calculations
- Trigonometry basics

To add new question types, extend the templates in `lib/question-templates.ts`.

## Development

### Database Commands

```bash
# Generate Prisma Client
npm run db:generate

# Push schema changes to database
npm run db:push

# Run migrations (for production)
npm run db:migrate

# Seed database
npm run db:seed

# Open Prisma Studio (database GUI)
npm run db:studio
```

### Building for Production

```bash
npm run build
npm start
```

## Notes

- The MVP uses SQLite for easy local development. For production, consider PostgreSQL or MySQL.
- Authentication uses JWT tokens stored in HTTP-only cookies.
- Question generation is rule-based. Future versions could use ML/AI.
- The UI is minimal and academic-focused (no gamification).

## Extending the MVP

Areas for future enhancement:
- AI-powered question generation
- Advanced analytics and insights
- Real-time collaboration features
- Assignment scheduling
- Gradebook integration
- Mobile app
- Parent/guardian dashboard

## License

This project is part of a school-adoptable platform. Modify and deploy as needed for your institution.

