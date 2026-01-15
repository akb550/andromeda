import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { generateJoinCode, getJoinCodeExpiration } from '../lib/utils'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  // Clear existing data
  await prisma.attempt.deleteMany()
  await prisma.personalizedSetItem.deleteMany()
  await prisma.personalizedSet.deleteMany()
  await prisma.question.deleteMany()
  await prisma.assignmentSkill.deleteMany()
  await prisma.assignment.deleteMany()
  await prisma.classMembership.deleteMany()
  await prisma.class.deleteMany()
  await prisma.skill.deleteMany()
  await prisma.user.deleteMany()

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

  // Create users
  const passwordHash = await bcrypt.hash('password123', 10)

  const teacher = await prisma.user.create({
    data: {
      name: 'Dr. Smith',
      email: 'teacher@example.com',
      passwordHash,
      role: 'TEACHER',
    },
  })

  const students = await Promise.all([
    prisma.user.create({
      data: {
        name: 'Alice Johnson',
        email: 'alice@example.com',
        passwordHash,
        role: 'STUDENT',
      },
    }),
    prisma.user.create({
      data: {
        name: 'Bob Williams',
        email: 'bob@example.com',
        passwordHash,
        role: 'STUDENT',
      },
    }),
    prisma.user.create({
      data: {
        name: 'Charlie Brown',
        email: 'charlie@example.com',
        passwordHash,
        role: 'STUDENT',
      },
    }),
  ])

  console.log(`Created ${1 + students.length} users`)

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

