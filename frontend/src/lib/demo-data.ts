import type {
  Course,
  Deliverable,
  Grade,
  GradeHistory,
  Profile,
  Rubric,
  Submission,
} from './types'

export const demoProfile: Profile = {
  id: 'demo-profesor',
  name: 'Valeria Soto',
  role: 'profesor',
  accepted_terms: true,
}

export const demoCourses: Course[] = [
  {
    id: 'course-1',
    title: 'Metodologia de Investigacion',
    term: '2024-2',
    status: 'active',
    created_at: '2024-08-01T10:00:00Z',
  },
  {
    id: 'course-2',
    title: 'Historia del Arte Contemporaneo',
    term: '2024-2',
    status: 'active',
    created_at: '2024-08-05T10:00:00Z',
  },
]

export const demoRubrics: Rubric[] = [
  {
    id: 'rubric-1',
    title: 'Analisis de Caso',
    description: 'Evalua argumentacion, evidencia y claridad.',
    criteria: [
      {
        id: 'crit-1',
        title: 'Argumentacion',
        description: 'Solidez y coherencia del razonamiento.',
        levels: ['Excelente', 'Bien', 'Regular'],
      },
      {
        id: 'crit-2',
        title: 'Evidencia',
        description: 'Uso de fuentes y respaldo empirico.',
        levels: ['Excelente', 'Bien', 'Regular'],
      },
      {
        id: 'crit-3',
        title: 'Claridad',
        description: 'Estructura y comunicacion escrita.',
        levels: ['Excelente', 'Bien', 'Regular'],
      },
    ],
  },
  {
    id: 'rubric-2',
    title: 'Informe de Proyecto',
    description: 'Evalua diseno, ejecucion y reflexion.',
    criteria: [
      {
        id: 'crit-4',
        title: 'Diseno',
        description: 'Planteamiento metodologico.',
        levels: ['Alto', 'Medio', 'Inicial'],
      },
      {
        id: 'crit-5',
        title: 'Ejecucion',
        description: 'Consistencia y resultados.',
        levels: ['Alto', 'Medio', 'Inicial'],
      },
    ],
  },
]

export const demoDeliverables: Deliverable[] = [
  {
    id: 'del-1',
    course_id: 'course-1',
    title: 'Ensayo de marco teorico',
    description: 'Entrega individual con enfoque en metodologia.',
    type: 'individual',
    due_date: '2024-09-15',
    rubric_id: 'rubric-1',
  },
  {
    id: 'del-2',
    course_id: 'course-1',
    title: 'Presentacion de avances',
    description: 'Trabajo grupal con analisis de resultados.',
    type: 'group',
    due_date: '2024-10-03',
    rubric_id: 'rubric-2',
  },
  {
    id: 'del-3',
    course_id: 'course-2',
    title: 'Resena critica',
    description: 'Analisis de obra contemporanea.',
    type: 'individual',
    due_date: '2024-09-22',
    rubric_id: 'rubric-1',
  },
]

export const demoSubmissions: Submission[] = [
  {
    id: 'sub-1',
    deliverable_id: 'del-1',
    label: 'Equipo A',
    file_name: 'ensayo_marco_teorico_equipo_a.pdf',
    file_url: '',
    created_at: '2024-09-14T12:30:00Z',
    text: 'Se desarrolla una revision de conceptos clave con referencias limitadas.',
  },
  {
    id: 'sub-2',
    deliverable_id: 'del-1',
    label: 'Equipo B',
    file_name: 'ensayo_marco_teorico_equipo_b.pdf',
    file_url: '',
    created_at: '2024-09-14T13:10:00Z',
    text: 'El texto articula fuentes y presenta una estructura clara.',
  },
  {
    id: 'sub-3',
    deliverable_id: 'del-3',
    label: 'Estudiante C',
    file_name: 'resena_critica_c.pdf',
    file_url: '',
    created_at: '2024-09-21T09:15:00Z',
    text: 'La resena destaca el contexto historico y la propuesta visual.',
  },
]

export const demoGrades: Grade[] = [
  {
    id: 'grade-1',
    submission_id: 'sub-1',
    score: 78,
    status: 'final',
    overall_feedback: 'Trabajo consistente, falta mayor respaldo empirico.',
    criteria: [
      { criterion_id: 'crit-1', selected_level: 'Bien', feedback: 'Argumenta de forma ordenada.' },
      { criterion_id: 'crit-2', selected_level: 'Regular', feedback: 'Necesita mas fuentes.' },
      { criterion_id: 'crit-3', selected_level: 'Bien', feedback: 'Claridad adecuada.' },
    ],
    updated_at: '2024-09-15T10:20:00Z',
  },
  {
    id: 'grade-2',
    submission_id: 'sub-2',
    score: 91,
    status: 'draft',
    overall_feedback: 'Muy buen trabajo, revisar detalles de citacion.',
    criteria: [
      { criterion_id: 'crit-1', selected_level: 'Excelente', feedback: 'Argumento solido.' },
      { criterion_id: 'crit-2', selected_level: 'Bien', feedback: 'Buen uso de evidencia.' },
      { criterion_id: 'crit-3', selected_level: 'Excelente', feedback: 'Estructura clara.' },
    ],
    updated_at: '2024-09-15T12:10:00Z',
  },
]

export const demoHistory: GradeHistory[] = [
  {
    id: 'hist-1',
    grade_id: 'grade-1',
    actor: 'Valeria Soto',
    action: 'confirmed',
    created_at: '2024-09-15T10:20:00Z',
    snapshot: { score: 78, status: 'final' },
  },
  {
    id: 'hist-2',
    grade_id: 'grade-2',
    actor: 'Valeria Soto',
    action: 'ai_suggested',
    created_at: '2024-09-15T11:50:00Z',
    snapshot: { score: 90, status: 'draft' },
  },
  {
    id: 'hist-3',
    grade_id: 'grade-2',
    actor: 'Valeria Soto',
    action: 'edited',
    created_at: '2024-09-15T12:10:00Z',
    snapshot: { score: 91, status: 'draft' },
  },
]
