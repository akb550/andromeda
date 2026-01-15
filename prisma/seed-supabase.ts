/**
 * Supabase-compatible seed script
 * 
 * This script creates users via Supabase Auth and then creates profiles.
 * Requires SUPABASE_SERVICE_ROLE_KEY for admin operations.
 */

import { createClient } from '@supabase/supabase-js'
import { PrismaClient } from '@prisma/client'
import { generateJoinCode, getJoinCodeExpiration } from '../lib/utils'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
// Use service role key for admin operations (creating users)
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
})
const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database with Supabase...')

  // Clear existing data (except users - handled by Supabase Auth)
  await prisma.attempt.deleteMany()
  await prisma.personalizedSetItem.deleteMany()
  await prisma.personalizedSet.deleteMany()
  await prisma.question.deleteMany()
  await prisma.assignmentSkill.deleteMany()
  await prisma.assignment.deleteMany()
  await prisma.classMembership.deleteMany()
  await prisma.class.deleteMany()
  await prisma.skill.deleteMany()
  // Don't delete users - they're managed by Supabase Auth

  // Create skills
  const skills = await Promise.all([
    prisma.skill.create({
      data: {
        subject: 'Algebra',
        name: 'Distributing',
        description: 'Distributive property of multiplication over addition',
      },
    }),
    prisma.skill.create({
      data: {
        subject: 'Algebra',
        name: 'Solving 2-Step Equations',
        description: 'Solving linear equations requiring two operations',
      },
    }),
    prisma.skill.create({
      data: {
        subject: 'Algebra',
        name: 'Systems by Elimination',
        description: 'Solving systems of equations using elimination method',
      },
    }),
    prisma.skill.create({
      data: {
        subject: 'Geometry',
        name: 'Area of Rectangle',
        description: 'Calculating area of rectangles',
      },
    }),
    prisma.skill.create({
      data: {
        subject: 'Geometry',
        name: 'Pythagorean Theorem',
        description: 'Applying the Pythagorean theorem',
      },
    }),
    prisma.skill.create({
      data: {
        subject: 'Trigonometry',
        name: 'Sine (Basic)',
        description: 'Evaluating sine of common angles',
      },
    }),
  ])

  console.log(`Created ${skills.length} skills`)

  // Create users via Supabase Auth
  const password = 'password123'
  const teacherEmail = 'teacher@example.com'
  const studentEmails = [
    { email: 'alice@example.com', name: 'Alice Johnson' },
    { email: 'bob@example.com', name: 'Bob Williams' },
    { email: 'charlie@example.com', name: 'Charlie Brown' },
  ]

  // Check if service role key is available (needed for admin operations)
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.log('⚠️  SUPABASE_SERVICE_ROLE_KEY not found. Using anon key (may have limited permissions).')
    console.log('   For best results, add SUPABASE_SERVICE_ROLE_KEY to your .env file.')
  }

  // Create or get teacher user
  let teacherUser
  const { data: existingUsers } = await supabase.auth.admin.listUsers()
  const existingTeacher = existingUsers?.users.find(u => u.email === teacherEmail)

  if (existingTeacher) {
    console.log(`Found existing teacher user: ${teacherEmail}`)
    teacherUser = existingTeacher
  } else {
    console.log(`Creating teacher user: ${teacherEmail}`)
    const { data: newTeacher, error: teacherError } = await supabase.auth.admin.createUser({
      email: teacherEmail,
      password,
      email_confirm: true, // Auto-confirm email
    })
    if (teacherError) {
      console.error('Error creating teacher:', teacherError)
      throw teacherError
    }
    teacherUser = newTeacher.user
  }

  // Create or get teacher profile
  let teacher = await prisma.user.findUnique({ where: { id: teacherUser!.id } })
  if (!teacher) {
    teacher = await prisma.user.create({
      data: {
        id: teacherUser!.id,
        name: 'Dr. Smith',
        email: teacherEmail,
        role: 'TEACHER',
      },
    })
  }

  // Create student users
  const students = []
  for (const { email, name } of studentEmails) {
    const existingStudent = existingUsers?.users.find(u => u.email === email)
    let studentUser

    if (existingStudent) {
      console.log(`Found existing student user: ${email}`)
      studentUser = existingStudent
    } else {
      console.log(`Creating student user: ${email}`)
      const { data: newStudent, error: studentError } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true, // Auto-confirm email
      })
      if (studentError) {
        console.error(`Error creating student ${email}:`, studentError)
        continue
      }
      studentUser = newStudent.user
    }

    // Create or get student profile
    let student = await prisma.user.findUnique({ where: { id: studentUser!.id } })
    if (!student) {
      student = await prisma.user.create({
        data: {
          id: studentUser!.id,
          name,
          email,
          role: 'STUDENT',
        },
      })
    }
    students.push(student)
  }

  console.log(`Created/found ${1 + students.length} users`)

  // Create class
  const class1 = await prisma.class.create({
    data: {
      name: 'Algebra I',
      period: 'Period 1',
      subject: 'Mathematics',
      teacherId: teacher.id,
      joinCode: generateJoinCode(),
      joinCodeExpiresAt: getJoinCodeExpiration(),
    },
  })

  // Add teacher to class
  await prisma.classMembership.create({
    data: {
      classId: class1.id,
      userId: teacher.id,
      roleInClass: 'TEACHER',
    },
  })

  // Add students to class
  await Promise.all(
    students.map((student) =>
      prisma.classMembership.create({
        data: {
          classId: class1.id,
          userId: student.id,
          roleInClass: 'STUDENT',
        },
      })
    )
  )

  console.log(`Created class: ${class1.name}`)
  console.log(`Join code: ${class1.joinCode}`)

  // Create an assignment
  const assignment = await prisma.assignment.create({
    data: {
      classId: class1.id,
      title: 'Chapter 5 Review',
      dueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      status: 'DRAFT',
    },
  })

  // Link skills to assignment
  await Promise.all([
    prisma.assignmentSkill.create({
      data: {
        assignmentId: assignment.id,
        skillId: skills[0].id, // Distributing
      },
    }),
    prisma.assignmentSkill.create({
      data: {
        assignmentId: assignment.id,
        skillId: skills[1].id, // Solving 2-Step
      },
    }),
  ])

  console.log('Seeding complete!')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

