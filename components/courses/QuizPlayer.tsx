'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { requestJson } from '@/lib/http'

type PublicQuestion = { prompt: string; options: string[] }
type Result = { scorePercent: number; passed: boolean; passingScore: number }

export default function QuizPlayer({ quiz, latestAttempt }: { quiz: { id: string; title: string; passingScore: number; questions: PublicQuestion[] }; latestAttempt?: { score_percent: number; passed: boolean } }) {
  const router = useRouter()
  const [answers, setAnswers] = useState<(number | null)[]>(quiz.questions.map(() => null))
  const [result, setResult] = useState<Result | null>(latestAttempt ? { scorePercent: latestAttempt.score_percent, passed: latestAttempt.passed, passingScore: quiz.passingScore } : null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const response = await requestJson(`/api/courses/quizzes/${quiz.id}/attempt`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers }) }) as Result
      setResult(response)
      if (response.passed) router.refresh()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not submit the quiz.') }
    finally { setBusy(false) }
  }

  return <section className="lesson-quiz" aria-labelledby={`quiz-${quiz.id}`}>
    <p className="explore-eyebrow">KNOWLEDGE CHECK</p><h2 id={`quiz-${quiz.id}`}>{quiz.title}</h2><p>Score {quiz.passingScore}% or higher to complete this lesson.</p>
    {result && <p role="status" className={result.passed ? 'quiz-result pass' : 'quiz-result retry'}>{result.passed ? `Passed with ${result.scorePercent}%. Lesson complete.` : `${result.scorePercent}%. Review the lesson and try again.`}</p>}
    <form onSubmit={submit}>
      {quiz.questions.map((question, questionIndex) => <fieldset className="quiz-question" key={questionIndex}><legend>{questionIndex + 1}. {question.prompt}</legend>
        {question.options.map((option, optionIndex) => <label className="quiz-answer" key={optionIndex}><input required type="radio" name={`question-${questionIndex}`} checked={answers[questionIndex] === optionIndex} onChange={() => setAnswers(current => current.map((answer, index) => index === questionIndex ? optionIndex : answer))} />{option}</label>)}
      </fieldset>)}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Checking…' : result?.passed ? 'Retake quiz' : 'Submit answers'}</button>{error && <p role="alert" className="form-error">{error}</p>}
    </form>
  </section>
}
