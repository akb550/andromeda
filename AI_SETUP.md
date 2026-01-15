# AI API Setup for Andromeda

Andromeda uses AI for the Office Hours feature. You'll need to set up an AI API provider.

## Recommended: OpenAI

1. **Get an API Key:**
   - Go to [OpenAI Platform](https://platform.openai.com/)
   - Sign up or log in
   - Navigate to API Keys section
   - Create a new secret key
   - Copy the key (starts with `sk-`)

2. **Add to Environment Variables:**
   Add to your `.env.local` file:
   ```env
   OPENAI_API_KEY=sk-your-key-here
   ```

3. **Install OpenAI SDK:**
   ```bash
   npm install openai
   ```

## Alternative: Anthropic Claude

1. **Get an API Key:**
   - Go to [Anthropic Console](https://console.anthropic.com/)
   - Create an account
   - Generate an API key

2. **Add to Environment Variables:**
   ```env
   ANTHROPIC_API_KEY=your-key-here
   ```

3. **Install Anthropic SDK:**
   ```bash
   npm install @anthropic-ai/sdk
   ```

## Implementation

The AI integration is in `lib/ai.ts`. Update the `chatWithAI` function to call your chosen provider.

### Example with OpenAI:

```typescript
import OpenAI from 'openai'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

export async function chatWithAI(
  messages: AIMessage[],
  context: AIContext
): Promise<string> {
  const systemPrompt = buildSystemPrompt(context)
  
  const response = await openai.chat.completions.create({
    model: 'gpt-4',
    messages: [
      { role: 'system', content: systemPrompt },
      ...messages,
    ],
    temperature: 0.7,
  })

  return response.choices[0].message.content || 'I apologize, I could not generate a response.'
}
```

## Guardrails

The AI system includes built-in guardrails:
- Blocks direct answers during active homework
- Concept-only mode when enabled
- Class-specific guidance support
- Automatic detection of direct answer requests

## Cost Considerations

- OpenAI GPT-4: ~$0.03 per 1K tokens
- OpenAI GPT-3.5-turbo: ~$0.002 per 1K tokens (cheaper option)
- Anthropic Claude: Similar pricing

For development/testing, GPT-3.5-turbo is recommended for cost savings.

