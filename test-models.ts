
import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';

// Load .env.local manually
try {
  const envPath = path.resolve(process.cwd(), '.env.local');
  const envContent = fs.readFileSync(envPath, 'utf-8');
  envContent.split('\n').forEach(line => {
    const [key, ...valueParts] = line.split('=');
    if (key && valueParts.length > 0) {
      const value = valueParts.join('=').trim().replace(/^['"]|['"]$/g, '');
      process.env[key.trim()] = value;
    }
  });
} catch (e) {
  console.log('Could not load .env.local');
}

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

async function testModels() {
  const models = ['gpt-5-mini'];
  
  for (const model of models) {
    console.log(`Testing model: ${model} with more tokens`);
    try {
      const completion = await openai.chat.completions.create({
        model: model,
        messages: [{ role: 'user', content: 'Say hello' }],
        max_completion_tokens: 2000,
        temperature: 1,
      });
      
      const content = completion.choices[0]?.message?.content;
      if (content) {
        console.log(`Success ${model}: "${content}"`);
      } else {
        console.log(`Empty content ${model}. Full response:`, JSON.stringify(completion, null, 2));
      }
    } catch (error: any) {
      console.error(`Error ${model}:`, error.message);
    }
  }
}

testModels();
