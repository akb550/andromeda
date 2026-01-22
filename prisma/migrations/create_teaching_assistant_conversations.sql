-- Create TeachingAssistantConversation table
CREATE TABLE IF NOT EXISTS "TeachingAssistantConversation" (
    "id" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "classId" TEXT NOT NULL,
    "skillId" TEXT,
    "skillName" TEXT,
    "messages" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeachingAssistantConversation_pkey" PRIMARY KEY ("id")
);

