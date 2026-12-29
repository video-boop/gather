export type QuizQuestion = {
  prompt: string
  options: string[]
  correctIndex: number
}

export type QuizDefinition = {
  title: string
  passingScore: number
  questions: QuizQuestion[]
  published: boolean
}

function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function parseQuizDefinition(value: unknown): QuizDefinition {
  if (!record(value)) throw new Error('Invalid quiz.')
  const title = typeof value.title === 'string' ? value.title.trim() : ''
  const passingScore = Number(value.passingScore)
  if (!title || title.length > 200) throw new Error('Enter a quiz title.')
  if (!Number.isInteger(passingScore) || passingScore < 1 || passingScore > 100) throw new Error('Passing score must be between 1 and 100.')
  if (!Array.isArray(value.questions) || value.questions.length < 1 || value.questions.length > 20) throw new Error('Add between 1 and 20 questions.')
  const questions = value.questions.map((candidate, index) => {
    if (!record(candidate)) throw new Error(`Question ${index + 1} is invalid.`)
    const prompt = typeof candidate.prompt === 'string' ? candidate.prompt.trim() : ''
    const options = Array.isArray(candidate.options) ? candidate.options.map(option => typeof option === 'string' ? option.trim() : '') : []
    const correctIndex = Number(candidate.correctIndex)
    if (!prompt || prompt.length > 500) throw new Error(`Question ${index + 1} needs a prompt.`)
    if (options.length < 2 || options.length > 6 || options.some(option => !option || option.length > 300)) throw new Error(`Question ${index + 1} needs 2 to 6 answers.`)
    if (new Set(options.map(option => option.toLocaleLowerCase())).size !== options.length) throw new Error(`Question ${index + 1} has duplicate answers.`)
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) throw new Error(`Choose the correct answer for question ${index + 1}.`)
    return { prompt, options, correctIndex }
  })
  return { title, passingScore, questions, published: value.published === true }
}

export function publicQuizQuestions(questions: QuizQuestion[]) {
  return questions.map(({ prompt, options }) => ({ prompt, options }))
}

export function gradeQuiz(questions: QuizQuestion[], answers: unknown) {
  if (!Array.isArray(answers) || answers.length !== questions.length || answers.some(answer => !Number.isInteger(answer))) throw new Error('Answer every question.')
  const correct = questions.reduce((total, question, index) => total + (answers[index] === question.correctIndex ? 1 : 0), 0)
  return Math.round((correct / questions.length) * 100)
}
