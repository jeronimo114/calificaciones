export type Role = 'profesor' | 'admin'

export type Profile = {
  id: string
  name: string
  role: Role
  accepted_terms: boolean
}

export type CourseStatus = 'active' | 'archived'

export type Course = {
  id: string
  title: string
  term: string
  status: CourseStatus
  created_at: string
}

export type DeliverableType = 'individual' | 'group'

export type Deliverable = {
  id: string
  course_id: string
  title: string
  description: string
  type: DeliverableType
  due_date: string
  rubric_id: string
}

export type RubricCriterion = {
  id: string
  title: string
  description: string
  levels: string[]
}

export type Rubric = {
  id: string
  title: string
  description: string
  criteria: RubricCriterion[]
}

export type Submission = {
  id: string
  deliverable_id: string
  label: string
  file_name: string
  file_url?: string
  created_at: string
  text: string
}

export type GradeCriterionFeedback = {
  criterion_id: string
  selected_level: string
  feedback: string
}

export type GradeStatus = 'draft' | 'final'

export type Grade = {
  id: string
  submission_id: string
  score: number
  status: GradeStatus
  overall_feedback: string
  criteria: GradeCriterionFeedback[]
  updated_at: string
}

export type GradeHistory = {
  id: string
  grade_id: string
  actor: string
  action: string
  created_at: string
  snapshot: {
    score: number
    status: GradeStatus
  }
}

export type AiSuggestion = {
  suggested_score: number
  criteria_feedback: Array<{
    criterion_id: string
    suggested_level: string
    feedback: string
  }>
  overall_feedback: string
  warnings: string[]
}
