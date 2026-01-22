
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Executing SQL migration...')
  
  const statements = [
    `CREATE TABLE IF NOT EXISTS "Tutorial" (
        "id" TEXT NOT NULL,
        "title" TEXT NOT NULL,
        "description" TEXT,
        "skillId" TEXT NOT NULL,
        "content" TEXT,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "Tutorial_pkey" PRIMARY KEY ("id")
    )`,
    `CREATE TABLE IF NOT EXISTS "TutorialStep" (
        "id" TEXT NOT NULL,
        "tutorialId" TEXT NOT NULL,
        "order" INTEGER NOT NULL,
        "title" TEXT NOT NULL,
        "content" TEXT NOT NULL,
        "type" TEXT NOT NULL,
        "questionId" TEXT,

        CONSTRAINT "TutorialStep_pkey" PRIMARY KEY ("id")
    )`,
    `CREATE TABLE IF NOT EXISTS "UserTutorialProgress" (
        "id" TEXT NOT NULL,
        "userId" UUID NOT NULL,
        "tutorialId" TEXT NOT NULL,
        "currentStep" INTEGER NOT NULL DEFAULT 0,
        "completed" BOOLEAN NOT NULL DEFAULT false,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "UserTutorialProgress_pkey" PRIMARY KEY ("id")
    )`,
    `CREATE INDEX IF NOT EXISTS "Tutorial_skillId_idx" ON "Tutorial"("skillId")`,
    `CREATE INDEX IF NOT EXISTS "TutorialStep_tutorialId_idx" ON "TutorialStep"("tutorialId")`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "UserTutorialProgress_userId_tutorialId_key" ON "UserTutorialProgress"("userId", "tutorialId")`,
    `CREATE INDEX IF NOT EXISTS "UserTutorialProgress_userId_idx" ON "UserTutorialProgress"("userId")`,
    `DO $$ 
    BEGIN
        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint 
            WHERE conname = 'Tutorial_skillId_fkey'
        ) THEN
            ALTER TABLE "Tutorial" 
            ADD CONSTRAINT "Tutorial_skillId_fkey" 
            FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
    END $$`,
    `DO $$ 
    BEGIN
        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint 
            WHERE conname = 'TutorialStep_tutorialId_fkey'
        ) THEN
            ALTER TABLE "TutorialStep" 
            ADD CONSTRAINT "TutorialStep_tutorialId_fkey" 
            FOREIGN KEY ("tutorialId") REFERENCES "Tutorial"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
    END $$`,
    `DO $$ 
    BEGIN
        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint 
            WHERE conname = 'TutorialStep_questionId_fkey'
        ) THEN
            ALTER TABLE "TutorialStep" 
            ADD CONSTRAINT "TutorialStep_questionId_fkey" 
            FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE SET NULL ON UPDATE CASCADE;
        END IF;
    END $$`,
    `DO $$ 
    BEGIN
        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint 
            WHERE conname = 'UserTutorialProgress_userId_fkey'
        ) THEN
            ALTER TABLE "UserTutorialProgress" 
            ADD CONSTRAINT "UserTutorialProgress_userId_fkey" 
            FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
    END $$`,
    `DO $$ 
    BEGIN
        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint 
            WHERE conname = 'UserTutorialProgress_tutorialId_fkey'
        ) THEN
            ALTER TABLE "UserTutorialProgress" 
            ADD CONSTRAINT "UserTutorialProgress_tutorialId_fkey" 
            FOREIGN KEY ("tutorialId") REFERENCES "Tutorial"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
    END $$`
  ]

  try {
    for (const statement of statements) {
      await prisma.$executeRawUnsafe(statement)
    }
    console.log('Migration completed successfully.')
  } catch (error) {
    console.error('Error executing migration:', error)
  } finally {
    await prisma.$disconnect()
  }
}

main()
