/**
 * Question templates for rule-based question generation
 * Each template function generates questions with randomized values
 */

export interface QuestionTemplate {
  generateQuestion(difficulty: number): {
    prompt: string
    choices?: string[]
    answerKey: any
  }
}

// Algebra Templates
const algebraTemplates: Record<string, QuestionTemplate> = {
  distributing: {
    generateQuestion(difficulty: number) {
      const a = Math.floor(Math.random() * 10) + 1
      const b = Math.floor(Math.random() * 10) + 1
      const c = Math.floor(Math.random() * 10) + 1
      
      const prompt = `Simplify: ${a}(x + ${b}) + ${c}`
      const answer = a * b + c
      const answerKey = { type: 'expression', value: `${a}x + ${answer}` }
      
      return { prompt, answerKey }
    }
  },
  'solving-2step': {
    generateQuestion(difficulty: number) {
      const a = Math.floor(Math.random() * 10) + 2
      const b = Math.floor(Math.random() * 10) + 1
      const c = Math.floor(Math.random() * 10) + 1
      
      const x = c
      const result = a * x + b
      
      const prompt = `Solve for x: ${a}x + ${b} = ${result}`
      const answerKey = { type: 'numeric', value: x }
      
      return { prompt, answerKey }
    }
  },
  'systems-elimination': {
    generateQuestion(difficulty: number) {
      const x = Math.floor(Math.random() * 10) - 5
      const y = Math.floor(Math.random() * 10) - 5
      
      const a1 = 2
      const b1 = 3
      const c1 = a1 * x + b1 * y
      
      const a2 = 1
      const b2 = -1
      const c2 = a2 * x + b2 * y
      
      const prompt = `Solve the system:\n${a1}x + ${b1}y = ${c1}\n${a2}x + ${b2}y = ${c2}`
      const answerKey = { type: 'ordered-pair', value: { x, y } }
      
      return { prompt, answerKey }
    }
  }
}

// Geometry Templates
const geometryTemplates: Record<string, QuestionTemplate> = {
  'area-rectangle': {
    generateQuestion(difficulty: number) {
      const length = Math.floor(Math.random() * 10) + 5
      const width = Math.floor(Math.random() * 10) + 5
      
      const prompt = `Find the area of a rectangle with length ${length} and width ${width}.`
      const answerKey = { type: 'numeric', value: length * width }
      
      return { prompt, answerKey }
    }
  },
  'pythagorean-theorem': {
    generateQuestion(difficulty: number) {
      const a = Math.floor(Math.random() * 10) + 3
      const b = Math.floor(Math.random() * 10) + 3
      const c = Math.round(Math.sqrt(a * a + b * b))
      
      const prompt = `A right triangle has legs of length ${a} and ${b}. What is the length of the hypotenuse?`
      const answerKey = { type: 'numeric', value: c }
      
      return { prompt, answerKey }
    }
  }
}

// Trigonometry Templates
const trigTemplates: Record<string, QuestionTemplate> = {
  'sine-basic': {
    generateQuestion(difficulty: number) {
      const angle = [30, 45, 60][Math.floor(Math.random() * 3)]
      const values: Record<number, number> = { 30: 0.5, 45: 0.707, 60: 0.866 }
      
      const prompt = `What is sin(${angle}°)? (Round to 3 decimal places)`
      const answerKey = { type: 'numeric', value: values[angle] }
      
      return { prompt, answerKey }
    }
  }
}

// Combine all templates by skill name
export const skillTemplates: Record<string, Record<string, QuestionTemplate>> = {
  'Algebra': algebraTemplates,
  'Geometry': geometryTemplates,
  'Trigonometry': trigTemplates
}

export function generateQuestionFromTemplate(
  skillName: string,
  skillSubject: string,
  difficulty: number
): { prompt: string; choices?: string[]; answerKey: any } | null {
  const subjectTemplates = skillTemplates[skillSubject]
  if (!subjectTemplates) return null
  
  const templateName = skillName.toLowerCase().replace(/\s+/g, '-')
  const template = Object.entries(subjectTemplates).find(([key]) => 
    key.includes(templateName) || templateName.includes(key)
  )?.[1]
  
  if (!template) {
    // Fallback to first template in subject
    const firstTemplate = Object.values(subjectTemplates)[0]
    if (!firstTemplate) return null
    return firstTemplate.generateQuestion(difficulty)
  }
  
  return template.generateQuestion(difficulty)
}

