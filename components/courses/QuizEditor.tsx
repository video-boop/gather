'use client'

import { useState } from 'react'
import { deleteOrganizationQuiz, saveOrganizationQuiz } from '@/app/(app)/churches/[slug]/training/manage/actions'
import { DeleteButton } from '@/components/courses/AdminFormControls'
import type { QuizQuestion } from '@/lib/training'

type Quiz = { id: string; title: string; passing_score: number; questions: QuizQuestion[]; published: boolean }
const blankQuestion = (): QuizQuestion => ({ prompt: '', options: ['', ''], correctIndex: 0 })

export default function QuizEditor({ slug, lessonId, quiz }: { slug: string; lessonId: string; quiz?: Quiz }) {
  const [title, setTitle] = useState(quiz?.title ?? 'Lesson check')
  const [passingScore, setPassingScore] = useState(quiz?.passing_score ?? 80)
  const [published, setPublished] = useState(quiz?.published ?? false)
  const [questions, setQuestions] = useState<QuizQuestion[]>(quiz?.questions?.length ? quiz.questions : [blankQuestion()])

  function updateQuestion(index: number, values: Partial<QuizQuestion>) {
    setQuestions(current => current.map((question, questionIndex) => questionIndex === index ? { ...question, ...values } : question))
  }
  function updateOption(questionIndex: number, optionIndex: number, value: string) {
    setQuestions(current => current.map((question, index) => index === questionIndex ? { ...question, options: question.options.map((option, currentOption) => currentOption === optionIndex ? value : option) } : question))
  }
  function removeOption(questionIndex: number, optionIndex: number) {
    setQuestions(current => current.map((question, index) => {
      if (index !== questionIndex || question.options.length <= 2) return question
      const options = question.options.filter((_, currentOption) => currentOption !== optionIndex)
      const correctIndex = question.correctIndex === optionIndex ? 0 : question.correctIndex > optionIndex ? question.correctIndex - 1 : question.correctIndex
      return { ...question, options, correctIndex }
    }))
  }

  return <div className="quiz-editor">
    <form action={saveOrganizationQuiz} className="course-admin-form">
      <input type="hidden" name="slug" value={slug} /><input type="hidden" name="lesson_id" value={lessonId} /><input type="hidden" name="id" value={quiz?.id ?? ''} />
      <input type="hidden" name="quiz_definition" value={JSON.stringify({ title, passingScore, published, questions })} />
      <label>Quiz title<input required maxLength={200} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label>Passing score<input required type="number" min={1} max={100} value={passingScore} onChange={event => setPassingScore(Number(event.target.value))} /></label>
      {questions.map((question, questionIndex) => <fieldset className="quiz-question" key={questionIndex}>
        <legend>Question {questionIndex + 1}</legend>
        <label>Prompt<input required maxLength={500} value={question.prompt} onChange={event => updateQuestion(questionIndex, { prompt: event.target.value })} /></label>
        <p className="form-help">Select the correct answer.</p>
        {question.options.map((option, optionIndex) => <div className="quiz-option-row" key={optionIndex}>
          <input aria-label={`Correct answer ${optionIndex + 1}`} type="radio" name={`correct-${lessonId}-${questionIndex}`} checked={question.correctIndex === optionIndex} onChange={() => updateQuestion(questionIndex, { correctIndex: optionIndex })} />
          <input aria-label={`Answer ${optionIndex + 1}`} required maxLength={300} value={option} onChange={event => updateOption(questionIndex, optionIndex, event.target.value)} />
          {question.options.length > 2 && <button className="btn btn-ghost btn-sm" type="button" onClick={() => removeOption(questionIndex, optionIndex)}>Remove</button>}
        </div>)}
        {question.options.length < 6 && <button className="btn btn-ghost btn-sm" type="button" onClick={() => updateQuestion(questionIndex, { options: [...question.options, ''] })}>+ Answer</button>}
        {questions.length > 1 && <button className="btn btn-ghost btn-sm" type="button" onClick={() => setQuestions(current => current.filter((_, index) => index !== questionIndex))}>Remove question</button>}
      </fieldset>)}
      {questions.length < 20 && <button className="btn btn-ghost" type="button" onClick={() => setQuestions(current => [...current, blankQuestion()])}>+ Add question</button>}
      <label><input type="checkbox" checked={published} onChange={event => setPublished(event.target.checked)} /> Published to learners</label>
      <button className="btn btn-primary">{quiz ? 'Save quiz' : 'Create quiz'}</button>
    </form>
    {quiz && <form action={deleteOrganizationQuiz}><input type="hidden" name="slug" value={slug} /><input type="hidden" name="id" value={quiz.id} /><DeleteButton message={`Delete “${quiz.title}” and all quiz attempts?`} /></form>}
  </div>
}
