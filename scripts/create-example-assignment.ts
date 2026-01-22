import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Creating example homework assignment...\n')

  // Find the first class (or you can specify a classId)
  const class_ = await prisma.class.findFirst({
    include: {
      teacher: true,
    },
  })

  if (!class_) {
    console.error('No classes found. Please create a class first.')
    process.exit(1)
  }

  console.log(`Using class: ${class_.name} (${class_.subject})\n`)

  // Get or create skills for the assignment
  let distributingSkill = await prisma.skill.findFirst({
    where: {
      subject: 'Algebra',
      name: 'Distributing',
    },
  })

  let solving2StepSkill = await prisma.skill.findFirst({
    where: {
      subject: 'Algebra',
      name: 'Solving 2-Step Equations',
    },
  })

  let areaRectSkill = await prisma.skill.findFirst({
    where: {
      subject: 'Geometry',
      name: 'Area of Rectangle',
    },
  })

  // Create skills if they don't exist
  if (!distributingSkill) {
    distributingSkill = await prisma.skill.create({
      data: {
        subject: 'Algebra',
        name: 'Distributing',
        description: 'Distributive property of multiplication over addition',
      },
    })
    console.log('Created skill: Distributing')
  }

  if (!solving2StepSkill) {
    solving2StepSkill = await prisma.skill.create({
      data: {
        subject: 'Algebra',
        name: 'Solving 2-Step Equations',
        description: 'Solving linear equations requiring two operations',
      },
    })
    console.log('Created skill: Solving 2-Step Equations')
  }

  if (!areaRectSkill) {
    areaRectSkill = await prisma.skill.create({
      data: {
        subject: 'Geometry',
        name: 'Area of Rectangle',
        description: 'Calculating area of rectangles',
      },
    })
    console.log('Created skill: Area of Rectangle')
  }

  // Create the assignment
  const dueDate = new Date()
  dueDate.setDate(dueDate.getDate() + 7) // Due in 7 days

  const assignment = await prisma.assignment.create({
    data: {
      classId: class_.id,
      title: 'Week 1 Homework: Algebra and Geometry Review',
      dueAt: dueDate,
      status: 'PUBLISHED',
      feedbackPolicy: 'PRACTICE',
      calculatorAllowed: false,
    },
  })

  console.log(`\nCreated assignment: ${assignment.title}`)
  console.log(`Due date: ${dueDate.toLocaleDateString()}\n`)

  // Link skills to assignment
  await Promise.all([
    prisma.assignmentSkill.create({
      data: {
        assignmentId: assignment.id,
        skillId: distributingSkill.id,
      },
    }),
    prisma.assignmentSkill.create({
      data: {
        assignmentId: assignment.id,
        skillId: solving2StepSkill.id,
      },
    }),
    prisma.assignmentSkill.create({
      data: {
        assignmentId: assignment.id,
        skillId: areaRectSkill.id,
      },
    }),
  ])

  console.log('Linked skills to assignment\n')

  // Create questions with different types
  const questions = [
    // MCQ Question
    {
      type: 'MCQ',
      prompt: 'Which expression is equivalent to 3(x + 4)?',
      choices: JSON.stringify(['3x + 4', '3x + 12', 'x + 12', '3x + 7']),
      answerKey: JSON.stringify({ type: 'multiple-choice', value: ['3x + 12'] }),
      skillId: distributingSkill.id,
      difficulty: 2,
    },
    // NUMERIC Question
    {
      type: 'NUMERIC',
      prompt: 'Simplify: 5(x + 2) + 3. What is the coefficient of x?',
      choices: null,
      answerKey: JSON.stringify({ type: 'numeric', value: 5 }),
      skillId: distributingSkill.id,
      difficulty: 2,
    },
    // SHORT Answer Question (expression)
    {
      type: 'SHORT',
      prompt: 'Expand and simplify: 2(x + 5) + 4',
      choices: null,
      answerKey: JSON.stringify({ type: 'expression', value: '2x + 14' }),
      skillId: distributingSkill.id,
      difficulty: 3,
    },
    // NUMERIC Question (solving equation)
    {
      type: 'NUMERIC',
      prompt: 'Solve for x: 3x + 5 = 14',
      choices: null,
      answerKey: JSON.stringify({ type: 'numeric', value: 3 }),
      skillId: solving2StepSkill.id,
      difficulty: 3,
    },
    // SHORT Answer Question (equation solution)
    {
      type: 'SHORT',
      prompt: 'Solve for x: 2x - 7 = 9. Enter just the value of x.',
      choices: null,
      answerKey: JSON.stringify({ type: 'numeric', value: 8 }),
      skillId: solving2StepSkill.id,
      difficulty: 3,
    },
    // MCQ Question (geometry)
    {
      type: 'MCQ',
      prompt: 'A rectangle has length 8 and width 6. What is its area?',
      choices: JSON.stringify(['14', '28', '48', '56']),
      answerKey: JSON.stringify({ type: 'multiple-choice', value: ['48'] }),
      skillId: areaRectSkill.id,
      difficulty: 1,
    },
    // NUMERIC Question (geometry)
    {
      type: 'NUMERIC',
      prompt: 'Find the area of a rectangle with length 12 and width 5.',
      choices: null,
      answerKey: JSON.stringify({ type: 'numeric', value: 60 }),
      skillId: areaRectSkill.id,
      difficulty: 2,
    },
    // SHORT Answer Question (word problem)
    {
      type: 'SHORT',
      prompt: 'A rectangular garden is 15 feet long and 8 feet wide. What is the area in square feet? Enter just the number.',
      choices: null,
      answerKey: JSON.stringify({ type: 'numeric', value: 120 }),
      skillId: areaRectSkill.id,
      difficulty: 3,
    },
  ]

  // Create all questions
  for (const q of questions) {
    await prisma.question.create({
      data: {
        assignmentId: assignment.id,
        type: q.type,
        prompt: q.prompt,
        choices: q.choices,
        answerKey: q.answerKey,
        skillId: q.skillId,
        difficulty: q.difficulty,
      },
    })
  }

  console.log(`Created ${questions.length} questions:\n`)
  questions.forEach((q, i) => {
    console.log(`${i + 1}. [${q.type}] ${q.prompt.substring(0, 60)}...`)
  })

  console.log(`\n✅ Assignment created successfully!`)
  console.log(`Assignment ID: ${assignment.id}`)
  console.log(`View at: /s/${class_.id}/assignments/${assignment.id}`)
  console.log(`\nQuestion types included:`)
  console.log(`  - ${questions.filter(q => q.type === 'MCQ').length} Multiple Choice (MCQ)`)
  console.log(`  - ${questions.filter(q => q.type === 'NUMERIC').length} Numeric Answer`)
  console.log(`  - ${questions.filter(q => q.type === 'SHORT').length} Short Answer`)
}

main()
  .catch((e) => {
    console.error('Error creating assignment:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })

