create index lesson_quizzes_created_by_idx on public.lesson_quizzes(created_by);
create index quiz_attempts_quiz_idx on public.quiz_attempts(quiz_id);
create index learning_paths_created_by_idx on public.learning_paths(created_by);
create index training_assignments_user_idx on public.training_assignments(user_id);
create index training_assignments_assigned_by_idx on public.training_assignments(assigned_by);
