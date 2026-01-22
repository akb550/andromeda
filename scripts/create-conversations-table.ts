import { PrismaClient } from '@prisma/client'
import { readFileSync } from 'fs'
import { join } from 'path'

const prisma = new PrismaClient()

async function main() {
  console.log('Creating TeachingAssistantConversation table...')
  
  try {
    // Read the SQL migration file
    const sqlPath = join(process.cwd(), 'prisma/migrations/create_teaching_assistant_conversations.sql')
    const sql = readFileSync(sqlPath, 'utf-8')
    
    // Execute the SQL
    try {
      await prisma.$executeRawUnsafe(sql)
      console.log('✓ Table created')
    } catch (error: any) {
      // Ignore "already exists" errors
      if (error.message?.includes('already exists') || error.message?.includes('duplicate')) {
        console.log('⚠ Table already exists, skipping...')
      } else {
        throw error
      }
    }
    
    // Create indexes separately
    console.log('Creating indexes...')
    const indexes = [
      'CREATE INDEX IF NOT EXISTS "TeachingAssistantConversation_userId_idx" ON "TeachingAssistantConversation"("userId")',
      'CREATE INDEX IF NOT EXISTS "TeachingAssistantConversation_userId_classId_idx" ON "TeachingAssistantConversation"("userId", "classId")',
      'CREATE INDEX IF NOT EXISTS "TeachingAssistantConversation_updatedAt_idx" ON "TeachingAssistantConversation"("updatedAt")',
    ]
    
    for (const indexSql of indexes) {
      try {
        await prisma.$executeRawUnsafe(indexSql)
        console.log('✓ Index created')
      } catch (error: any) {
        if (error.message?.includes('already exists') || error.message?.includes('duplicate')) {
          console.log('⚠ Index already exists, skipping...')
        } else {
          console.error('Error creating index:', error.message)
        }
      }
    }
    
    // Add foreign keys
    console.log('Adding foreign key constraints...')
    const foreignKeys = [
      `DO $$ 
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint 
          WHERE conname = 'TeachingAssistantConversation_userId_fkey'
        ) THEN
          ALTER TABLE "TeachingAssistantConversation" 
          ADD CONSTRAINT "TeachingAssistantConversation_userId_fkey" 
          FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
      END $$;`,
      `DO $$ 
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint 
          WHERE conname = 'TeachingAssistantConversation_classId_fkey'
        ) THEN
          ALTER TABLE "TeachingAssistantConversation" 
          ADD CONSTRAINT "TeachingAssistantConversation_classId_fkey" 
          FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
      END $$;`,
    ]
    
    for (const fkSql of foreignKeys) {
      try {
        await prisma.$executeRawUnsafe(fkSql)
        console.log('✓ Foreign key constraint added')
      } catch (error: any) {
        if (error.message?.includes('already exists') || error.message?.includes('duplicate')) {
          console.log('⚠ Foreign key already exists, skipping...')
        } else {
          console.error('Error adding foreign key:', error.message)
        }
      }
    }
    
    console.log('✅ TeachingAssistantConversation table created successfully!')
  } catch (error) {
    console.error('❌ Error creating table:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()

