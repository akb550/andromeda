#!/usr/bin/env node

/**
 * Helper script to fix DATABASE_URL encoding issues
 * Usage: node fix-db-url.js
 */

const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '.env');

if (!fs.existsSync(envPath)) {
  console.error('❌ .env file not found');
  process.exit(1);
}

const envContent = fs.readFileSync(envPath, 'utf-8');
const lines = envContent.split('\n');

let found = false;
const fixedLines = lines.map(line => {
  if (line.startsWith('DATABASE_URL=')) {
    found = true;
    const url = line.substring('DATABASE_URL='.length).trim();
    
    // Check if it's a valid URL format
    try {
      const urlObj = new URL(url);
      
      // Extract password from the URL
      const password = urlObj.password;
      
      if (password && password !== encodeURIComponent(decodeURIComponent(password))) {
        // Password needs encoding
        console.log('⚠️  Password contains special characters that may need encoding');
        console.log('   Original password:', password);
        console.log('   Encoded password:', encodeURIComponent(password));
        
        // Reconstruct URL with encoded password
        urlObj.password = encodeURIComponent(password);
        const fixedUrl = urlObj.toString();
        
        console.log('\n✅ Fixed DATABASE_URL:');
        console.log('   ' + fixedUrl.substring(0, 50) + '...');
        
        return `DATABASE_URL=${fixedUrl}`;
      } else {
        // Check if there are unencoded special characters in the URL string itself
        if (url.includes('@') && !url.includes('%40')) {
          // Might have issues with @ in password
          const match = url.match(/postgresql:\/\/[^:]+:([^@]+)@/);
          if (match && match[1]) {
            const rawPassword = match[1];
            const encodedPassword = encodeURIComponent(rawPassword);
            if (rawPassword !== encodedPassword) {
              const fixedUrl = url.replace(`:${rawPassword}@`, `:${encodedPassword}@`);
              console.log('✅ Fixed DATABASE_URL (encoded password)');
              return `DATABASE_URL=${fixedUrl}`;
            }
          }
        }
        
        console.log('✅ DATABASE_URL looks fine');
        return line;
      }
    } catch (error) {
      console.error('❌ Invalid DATABASE_URL format:', error.message);
      console.log('\n📝 Expected format:');
      console.log('   postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-us-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true');
      console.log('\n💡 Make sure to URL-encode special characters in the password');
      return line;
    }
  }
  return line;
});

if (!found) {
  console.error('❌ DATABASE_URL not found in .env file');
  process.exit(1);
}

// Write back to file
fs.writeFileSync(envPath, fixedLines.join('\n'), 'utf-8');
console.log('\n✅ Updated .env file');

