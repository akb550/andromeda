#!/usr/bin/env node

/**
 * Test Prisma database connection
 */

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient({
  log: ['error', 'warn'],
});

async function testConnection() {
  try {
    console.log('Testing database connection...');
    console.log('DATABASE_URL format:', process.env.DATABASE_URL ? 'Found' : 'Missing');
    
    if (process.env.DATABASE_URL) {
      const url = process.env.DATABASE_URL;
      // Mask password for display
      const masked = url.replace(/:([^:@]+)@/, ':****@');
      console.log('Connection string (masked):', masked.substring(0, 100) + '...');
    }
    
    // Try a simple query
    await prisma.$connect();
    console.log('✅ Successfully connected to database!');
    
    // Try a simple query
    const userCount = await prisma.user.count();
    console.log(`✅ Database is accessible (User table has ${userCount} records)`);
    
  } catch (error) {
    console.error('❌ Connection failed:');
    console.error('   Error:', error.message);
    
    if (error.message.includes('invalid domain character')) {
      console.error('\n💡 Fix: URL-encode special characters in your password');
      console.error('   Example: node -e "console.log(encodeURIComponent(\'YOUR_PASSWORD\'))"');
    }
    
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

testConnection();

