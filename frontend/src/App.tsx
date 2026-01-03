import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  BadgeCheck,
  BookOpen,
  FileDown,
  LayoutDashboard,
  ListChecks,
  LogOut,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import './App.css'
import { requestAiSuggestion } from './lib/ai'
import {
  demoCourses,
  demoDeliverables,
  demoGrades,
  demoHistory,
  demoProfile,
  demoRubrics,
  demoSubmissions,
} from './lib/demo-data'
import { exportDeliverablePdf } from './lib/pdf'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import type {
  AiSuggestion,
  Course,
  Deliverable,
  Grade,
  GradeHistory,
  GradeStatus,
  Profile,
  Rubric,
  RubricCriterion,
  Submission,
} from './lib/types'
import { average, formatDate, formatDateShort, generateId, scoreBand } from './lib/utils'

type ViewId = 'dashboard' | 'courses' | 'rubrics' | 'grading' | 'history' | 'admin'

type Toast = { type: 'success' | 'error' | 'info'; message: string }

const navItems = (role: Profile['role']) => {
  const base = [
    { id: 'dashboard' as ViewId, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'courses' as ViewId, label: 'Cursos', icon: BookOpen },
    { id: 'rubrics' as ViewId, label: 'Rubricas', icon: ListChecks },
    { id: 'grading' as ViewId, label: 'Calificar', icon: Sparkles },
    { id: 'history' as ViewId, label: 'Historial', icon: Activity },
  ]

  if (role === 'admin') {
    base.push({ id: 'admin', label: 'Admin', icon: ShieldCheck })
  }

  return base
}

const buildEmptyCriteria = (criteria: RubricCriterion[]) =>
  criteria.reduce<Record<string, { level: string; feedback: string }>>((acc, item) => {
    acc[item.id] = { level: '', feedback: '' }
    return acc
  }, {})

const App = () => {
  const demoMode = !isSupabaseConfigured
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(demoMode ? demoProfile : null)
  const [view, setView] = useState<ViewId>('dashboard')
  const [toast, setToast] = useState<Toast | null>(null)

  const [courses, setCourses] = useState<Course[]>(demoMode ? demoCourses : [])
  const [deliverables, setDeliverables] = useState<Deliverable[]>(demoMode ? demoDeliverables : [])
  const [rubrics, setRubrics] = useState<Rubric[]>(demoMode ? demoRubrics : [])
  const [submissions, setSubmissions] = useState<Submission[]>(demoMode ? demoSubmissions : [])
  const [grades, setGrades] = useState<Grade[]>(demoMode ? demoGrades : [])
  const [history, setHistory] = useState<GradeHistory[]>(demoMode ? demoHistory : [])

  const [activeCourseId, setActiveCourseId] = useState<string>(demoCourses[0]?.id || '')
  const [activeDeliverableId, setActiveDeliverableId] = useState<string>('')
  const [activeSubmissionId, setActiveSubmissionId] = useState<string>('')

  const [isBusy, setIsBusy] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [aiSuggestion, setAiSuggestion] = useState<AiSuggestion | null>(null)

  const [courseDraft, setCourseDraft] = useState({ title: '', term: '' })
  const [deliverableDraft, setDeliverableDraft] = useState({
    title: '',
    description: '',
    type: 'individual' as Deliverable['type'],
    due_date: '',
    rubric_id: '',
  })

  const [rubricDraft, setRubricDraft] = useState({
    title: '',
    description: '',
    criteria: [
      {
        id: generateId(),
        title: '',
        description: '',
        levelsText: 'Excelente, Bien, Regular',
      },
    ],
  })

  const [gradingForm, setGradingForm] = useState({
    score: 0,
    status: 'draft' as GradeStatus,
    overallFeedback: '',
    criteria: {} as Record<string, { level: string; feedback: string }>,
    instructorNotes: '',
    submissionText: '',
  })

  const pushToast = (next: Toast) => {
    setToast(next)
    setTimeout(() => setToast(null), 3200)
  }

  useEffect(() => {
    if (demoMode || !supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
    })
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, currentSession) => {
      setSession(currentSession)
    })
    return () => subscription.unsubscribe()
  }, [demoMode])

  useEffect(() => {
    if (demoMode || !supabase || !session) return
    const baseProfile: Profile = {
      id: session.user.id,
      name: session.user.user_metadata?.full_name || session.user.email || 'Profesor',
      role: 'profesor',
      accepted_terms: false,
    }

    const loadProfileAndData = async () => {
      setIsBusy(true)
      setProfile(baseProfile)
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', session.user.id)
          .maybeSingle()

        if (data && !error) {
          setProfile({
            id: data.id || session.user.id,
            name: data.nombre || data.name || baseProfile.name,
            role: data.role || baseProfile.role,
            accepted_terms: data.acepto_terminos ?? data.accepted_terms ?? false,
          })
        } else if (!data && !error) {
          await supabase.from('profiles').upsert({
            id: session.user.id,
            name: baseProfile.name,
            role: baseProfile.role,
            accepted_terms: false,
          })
        }

        await loadLiveData(session.user.id)
      } catch {
        pushToast({ type: 'error', message: 'No se pudo cargar la data de Supabase.' })
      } finally {
        setIsBusy(false)
      }
    }

    loadProfileAndData()
  }, [demoMode, session])

  useEffect(() => {
    if (!courses.length) return
    if (!activeCourseId) {
      setActiveCourseId(courses[0].id)
    }
  }, [courses, activeCourseId])

  useEffect(() => {
    const available = deliverables.filter((item) => item.course_id === activeCourseId)
    if (!available.length) {
      setActiveDeliverableId('')
      return
    }
    if (!activeDeliverableId || !available.find((item) => item.id === activeDeliverableId)) {
      setActiveDeliverableId(available[0].id)
    }
  }, [deliverables, activeCourseId, activeDeliverableId])

  useEffect(() => {
    const available = submissions.filter((item) => item.deliverable_id === activeDeliverableId)
    if (!available.length) {
      setActiveSubmissionId('')
      return
    }
    if (!activeSubmissionId || !available.find((item) => item.id === activeSubmissionId)) {
      setActiveSubmissionId(available[0].id)
    }
  }, [submissions, activeDeliverableId, activeSubmissionId])

  useEffect(() => {
    const selected = submissions.find((item) => item.id === activeSubmissionId)
    if (!selected) return

    const deliverable = deliverables.find((item) => item.id === selected.deliverable_id)
    const rubric = deliverable ? rubrics.find((item) => item.id === deliverable.rubric_id) : null
    const existingGrade = grades.find((item) => item.submission_id === selected.id)

    const baseCriteria = rubric ? buildEmptyCriteria(rubric.criteria) : {}
    if (existingGrade) {
      const criteriaState = existingGrade.criteria.reduce<Record<string, { level: string; feedback: string }>>(
        (acc, item) => {
          acc[item.criterion_id] = { level: item.selected_level, feedback: item.feedback }
          return acc
        },
        baseCriteria,
      )

      setGradingForm((prev) => ({
        ...prev,
        score: existingGrade.score,
        status: existingGrade.status,
        overallFeedback: existingGrade.overall_feedback,
        criteria: criteriaState,
        submissionText: selected.text,
      }))
    } else {
      setGradingForm((prev) => ({
        ...prev,
        score: 0,
        status: 'draft',
        overallFeedback: '',
        criteria: baseCriteria,
        submissionText: selected.text,
      }))
    }
    setAiSuggestion(null)
  }, [activeSubmissionId, submissions, deliverables, rubrics, grades])

  const activeCourse = courses.find((item) => item.id === activeCourseId)
  const activeDeliverable = deliverables.find((item) => item.id === activeDeliverableId)
  const activeRubric = activeDeliverable
    ? rubrics.find((item) => item.id === activeDeliverable.rubric_id)
    : undefined
  const activeSubmission = submissions.find((item) => item.id === activeSubmissionId)

  const gradeMap = useMemo(() => {
    const map = new Map<string, Grade>()
    grades.forEach((grade) => map.set(grade.submission_id, grade))
    return map
  }, [grades])

  const pendingCount = submissions.filter((item) => {
    const grade = gradeMap.get(item.id)
    return !grade || grade.status === 'draft'
  }).length

  const scoreDistribution = useMemo(() => {
    const buckets = new Map<string, number>()
    grades.forEach((grade) => {
      const band = scoreBand(grade.score)
      buckets.set(band, (buckets.get(band) || 0) + 1)
    })
    const total = grades.length || 1
    return Array.from(buckets.entries()).map(([band, count]) => ({
      band,
      count,
      percent: Math.round((count / total) * 100),
    }))
  }, [grades])

  const averageScore = average(grades.map((item) => item.score))

  const handleCreateCourse = async () => {
    if (!courseDraft.title.trim()) {
      pushToast({ type: 'info', message: 'Agrega un nombre para el curso.' })
      return
    }
    const newCourse: Course = {
      id: generateId(),
      title: courseDraft.title.trim(),
      term: courseDraft.term.trim() || '2024-2',
      status: 'active',
      created_at: new Date().toISOString(),
    }

    if (!demoMode && supabase && profile) {
      const { error } = await supabase.from('courses').insert({
        id: newCourse.id,
        nombre: newCourse.title,
        term: newCourse.term,
        estado: newCourse.status,
        profesor_id: profile.id,
      })
      if (error) {
        pushToast({ type: 'error', message: 'No se pudo guardar el curso en Supabase.' })
      }
    }

    setCourses((prev) => [newCourse, ...prev])
    setCourseDraft({ title: '', term: '' })
    setActiveCourseId(newCourse.id)
  }

  const handleCreateDeliverable = async () => {
    if (!activeCourse) {
      pushToast({ type: 'info', message: 'Selecciona un curso primero.' })
      return
    }
    if (!deliverableDraft.title.trim()) {
      pushToast({ type: 'info', message: 'Agrega un titulo para el entregable.' })
      return
    }

    const newDeliverable: Deliverable = {
      id: generateId(),
      course_id: activeCourse.id,
      title: deliverableDraft.title.trim(),
      description: deliverableDraft.description.trim(),
      type: deliverableDraft.type,
      due_date: deliverableDraft.due_date || new Date().toISOString().slice(0, 10),
      rubric_id: deliverableDraft.rubric_id || rubrics[0]?.id || '',
    }

    if (!demoMode && supabase) {
      const { error } = await supabase.from('deliverables').insert({
        id: newDeliverable.id,
        course_id: newDeliverable.course_id,
        titulo: newDeliverable.title,
        descripcion: newDeliverable.description,
        tipo: newDeliverable.type,
        fecha: newDeliverable.due_date,
        rubric_id: newDeliverable.rubric_id,
      })
      if (error) {
        pushToast({ type: 'error', message: 'No se pudo guardar el entregable en Supabase.' })
      }
    }

    setDeliverables((prev) => [newDeliverable, ...prev])
    setDeliverableDraft({
      title: '',
      description: '',
      type: 'individual',
      due_date: '',
      rubric_id: '',
    })
    setActiveDeliverableId(newDeliverable.id)
  }

  const handleCreateRubric = async () => {
    if (!rubricDraft.title.trim()) {
      pushToast({ type: 'info', message: 'Agrega un titulo para la rubrica.' })
      return
    }

    const criteria: RubricCriterion[] = rubricDraft.criteria.map((item) => ({
      id: item.id,
      title: item.title.trim() || 'Criterio',
      description: item.description.trim(),
      levels: item.levelsText
        .split(',')
        .map((level) => level.trim())
        .filter(Boolean),
    }))

    const newRubric: Rubric = {
      id: generateId(),
      title: rubricDraft.title.trim(),
      description: rubricDraft.description.trim(),
      criteria,
    }

    if (!demoMode && supabase && profile) {
      const { error } = await supabase.from('rubrics').insert({
        id: newRubric.id,
        profesor_id: profile.id,
        titulo: newRubric.title,
        descripcion: newRubric.description,
        criteria: newRubric.criteria,
      })
      if (error) {
        pushToast({ type: 'error', message: 'No se pudo guardar la rubrica en Supabase.' })
      }
    }

    setRubrics((prev) => [newRubric, ...prev])
    setRubricDraft({
      title: '',
      description: '',
      criteria: [
        {
          id: generateId(),
          title: '',
          description: '',
          levelsText: 'Excelente, Bien, Regular',
        },
      ],
    })
  }

  const handleSaveGrade = async () => {
    if (!activeSubmission) return
    if (!activeRubric) {
      pushToast({ type: 'info', message: 'Asocia una rubrica para calificar.' })
      return
    }

    const existing = grades.find((item) => item.submission_id === activeSubmission.id)
    const gradeId = existing?.id || generateId()

    const criteria = activeRubric.criteria.map((criterion) => {
      const detail = gradingForm.criteria[criterion.id] || { level: '', feedback: '' }
      return {
        criterion_id: criterion.id,
        selected_level: detail.level,
        feedback: detail.feedback,
      }
    })

    const nextGrade: Grade = {
      id: gradeId,
      submission_id: activeSubmission.id,
      score: gradingForm.score,
      status: gradingForm.status,
      overall_feedback: gradingForm.overallFeedback,
      criteria,
      updated_at: new Date().toISOString(),
    }

    const nextHistory: GradeHistory = {
      id: generateId(),
      grade_id: gradeId,
      actor: profile?.name || 'Profesor',
      action: gradingForm.status === 'final' ? 'confirmed' : 'saved',
      created_at: new Date().toISOString(),
      snapshot: { score: nextGrade.score, status: nextGrade.status },
    }

    if (!demoMode && supabase) {
      await supabase.from('grades').upsert({
        id: nextGrade.id,
        submission_id: nextGrade.submission_id,
        nota_final: nextGrade.score,
        estado: nextGrade.status,
        feedback: nextGrade.overall_feedback,
      })
    }

    setGrades((prev) => {
      const rest = prev.filter((item) => item.submission_id !== activeSubmission.id)
      return [nextGrade, ...rest]
    })
    setHistory((prev) => [nextHistory, ...prev])
    pushToast({ type: 'success', message: 'Calificacion guardada.' })
  }

  const handleAiSuggestion = async () => {
    if (!activeCourse || !activeDeliverable || !activeRubric || !activeSubmission) return
    setIsBusy(true)
    try {
      const suggestion = await requestAiSuggestion({
        course_id: activeCourse.id,
        deliverable_id: activeDeliverable.id,
        submission_id: activeSubmission.id,
        rubric: {
          title: activeRubric.title,
          criteria: activeRubric.criteria.map((criterion) => ({
            id: criterion.id,
            title: criterion.title,
            levels: criterion.levels,
          })),
        },
        submission_text: gradingForm.submissionText,
        instructor_notes: gradingForm.instructorNotes,
      })
      setAiSuggestion(suggestion)
      setHistory((prev) => [
        {
          id: generateId(),
          grade_id: activeSubmission.id,
          actor: 'IA',
          action: 'ai_suggested',
          created_at: new Date().toISOString(),
          snapshot: { score: suggestion.suggested_score, status: 'draft' },
        },
        ...prev,
      ])
    } catch {
      pushToast({ type: 'error', message: 'No se pudo contactar la IA.' })
    } finally {
      setIsBusy(false)
    }
  }

  const handleUploadSubmission = async (label: string, file: File | null) => {
    if (!activeDeliverable) {
      pushToast({ type: 'info', message: 'Selecciona un entregable primero.' })
      return
    }
    if (!file) {
      pushToast({ type: 'info', message: 'Selecciona un archivo para subir.' })
      return
    }

    setIsUploading(true)
    try {
      const newSubmission: Submission = {
        id: generateId(),
        deliverable_id: activeDeliverable.id,
        label: label.trim() || 'Entrega',
        file_name: file.name,
        file_url: '',
        created_at: new Date().toISOString(),
        text: '',
      }

      if (!demoMode && supabase && profile) {
        const bucket = 'submissions'
        const path = `${profile.id}/${activeDeliverable.id}/${newSubmission.id}-${file.name}`
        const { error: uploadError } = await supabase.storage.from(bucket).upload(path, file, {
          upsert: true,
        })
        if (uploadError) throw uploadError

        const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(path)
        newSubmission.file_url = urlData?.publicUrl || ''

        const { error: insertError } = await supabase.from('submissions').insert({
          id: newSubmission.id,
          deliverable_id: newSubmission.deliverable_id,
          archivo_nombre: newSubmission.file_name,
          archivo_url: newSubmission.file_url,
          autor: newSubmission.label,
          created_at: newSubmission.created_at,
        })
        if (insertError) throw insertError
      }

      setSubmissions((prev) => [newSubmission, ...prev])
      pushToast({ type: 'success', message: 'Entrega cargada.' })
    } catch {
      pushToast({ type: 'error', message: 'No se pudo cargar la entrega.' })
    } finally {
      setIsUploading(false)
    }
  }

  const applyAiSuggestion = () => {
    if (!aiSuggestion || !activeRubric) return
    const nextCriteria = { ...gradingForm.criteria }
    aiSuggestion.criteria_feedback.forEach((item) => {
      nextCriteria[item.criterion_id] = {
        level: item.suggested_level,
        feedback: item.feedback,
      }
    })
    setGradingForm((prev) => ({
      ...prev,
      score: aiSuggestion.suggested_score,
      overallFeedback: aiSuggestion.overall_feedback,
      criteria: nextCriteria,
    }))
  }

  const handleAcceptTerms = async () => {
    if (!profile) return
    setProfile({ ...profile, accepted_terms: true })
    if (!demoMode && supabase) {
      await supabase.from('profiles').upsert({
        id: profile.id,
        accepted_terms: true,
      })
    }
  }

  const handleSignOut = async () => {
    if (!supabase) return
    await supabase.auth.signOut()
  }

  const loadLiveData = async (userId: string) => {
    if (!supabase) return
    const [coursesRes, deliverablesRes, rubricsRes, submissionsRes, gradesRes] = await Promise.all([
      supabase.from('courses').select('*').eq('profesor_id', userId),
      supabase.from('deliverables').select('*'),
      supabase.from('rubrics').select('*').eq('profesor_id', userId),
      supabase.from('submissions').select('*'),
      supabase.from('grades').select('*'),
    ])

    if (coursesRes.data) {
      setCourses(
        coursesRes.data.map((row) => ({
          id: row.id,
          title: row.nombre || row.title || row.name || 'Curso',
          term: row.term || row.periodo || row.ciclo || '2024-2',
          status: row.estado || row.status || 'active',
          created_at: row.created_at || new Date().toISOString(),
        })),
      )
    }

    if (deliverablesRes.data) {
      setDeliverables(
        deliverablesRes.data.map((row) => ({
          id: row.id,
          course_id: row.course_id,
          title: row.titulo || row.title || 'Entregable',
          description: row.descripcion || row.description || '',
          type: row.tipo || row.type || 'individual',
          due_date: row.fecha || row.due_date || new Date().toISOString().slice(0, 10),
          rubric_id: row.rubric_id || row.rubrica_id || '',
        })),
      )
    }

    if (rubricsRes.data) {
      setRubrics(
        rubricsRes.data.map((row) => ({
          id: row.id,
          title: row.titulo || row.title || 'Rubrica',
          description: row.descripcion || row.description || '',
          criteria: Array.isArray(row.criteria)
            ? row.criteria.map((crit: RubricCriterion) => ({
                id: crit.id || generateId(),
                title: crit.title || 'Criterio',
                description: crit.description || '',
                levels: crit.levels || ['Excelente', 'Bien', 'Regular'],
              }))
            : [],
        })),
      )
    }

    if (submissionsRes.data) {
      setSubmissions(
        submissionsRes.data.map((row) => ({
          id: row.id,
          deliverable_id: row.deliverable_id,
          label: row.autor || row.label || row.estudiante || 'Entrega',
          file_name: row.archivo_nombre || row.file_name || 'archivo.pdf',
          file_url: row.archivo_url || row.file_url || '',
          created_at: row.created_at || new Date().toISOString(),
          text: row.text || row.extracto || '',
        })),
      )
    }

    if (gradesRes.data) {
      setGrades(
        gradesRes.data.map((row) => ({
          id: row.id,
          submission_id: row.submission_id,
          score: row.nota_final ?? row.score ?? 0,
          status: row.estado || row.status || 'draft',
          overall_feedback: row.feedback || row.overall_feedback || '',
          criteria: row.criteria || [],
          updated_at: row.updated_at || row.created_at || new Date().toISOString(),
        })),
      )
    }
  }

  if (!demoMode && !session) {
    return <AuthScreen isBusy={isBusy} onToast={pushToast} />
  }

  if (!profile) {
    return (
      <div className="loading-screen">
        <div className="loading-card">
          <div className="loading-title">Cargando sesion...</div>
          <p>Preparando tu workspace de calificacion.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">CL</div>
          <div>
            <div className="brand-title">Califica</div>
            <div className="brand-subtitle">Workspace docente</div>
          </div>
        </div>
        <div className="nav">
          {navItems(profile.role).map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                className={`nav-item ${view === item.id ? 'active' : ''}`}
                onClick={() => setView(item.id)}
              >
                <Icon className="nav-icon" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>
        <div className="sidebar-footer">
          <div className="profile-chip">
            <div className="profile-avatar">{profile.name.slice(0, 2).toUpperCase()}</div>
            <div>
              <div className="profile-name">{profile.name}</div>
              <div className="profile-role">{profile.role === 'admin' ? 'Admin' : 'Profesor'}</div>
            </div>
          </div>
          {!demoMode && (
            <button className="btn btn-ghost" onClick={handleSignOut}>
              <LogOut size={16} />
              Salir
            </button>
          )}
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <div className="eyebrow">{demoMode ? 'Modo demo' : 'Sesion activa'}</div>
            <h1 className="page-title">
              {view === 'dashboard' && 'Dashboard de calificaciones'}
              {view === 'courses' && 'Cursos y entregables'}
              {view === 'rubrics' && 'Rubricas cualitativas'}
              {view === 'grading' && 'Calificacion asistida'}
              {view === 'history' && 'Historial y auditoria'}
              {view === 'admin' && 'Panel admin'}
            </h1>
          </div>
          <div className="topbar-actions">
            <div className="status-pill">
              <Sparkles size={16} />
              IA {import.meta.env.VITE_N8N_WEBHOOK_URL ? 'conectada' : 'en demo'}
            </div>
            <button
              className="btn btn-outline"
              onClick={() => {
                if (!activeCourse || !activeDeliverable) return
                exportDeliverablePdf({
                  course: activeCourse,
                  deliverable: activeDeliverable,
                  submissions: submissions.filter((item) => item.deliverable_id === activeDeliverable.id),
                  grades,
                })
              }}
            >
              <FileDown size={16} />
              Exportar PDF
            </button>
          </div>
        </header>

        <section className="content">
          {view === 'dashboard' && (
            <DashboardView
              courses={courses}
              deliverables={deliverables}
              submissions={submissions}
              grades={grades}
              history={history}
              averageScore={averageScore}
              pendingCount={pendingCount}
              scoreDistribution={scoreDistribution}
            />
          )}

          {view === 'courses' && (
            <CoursesView
              courses={courses}
              deliverables={deliverables}
              rubrics={rubrics}
              activeCourseId={activeCourseId}
              setActiveCourseId={setActiveCourseId}
              courseDraft={courseDraft}
              setCourseDraft={setCourseDraft}
              deliverableDraft={deliverableDraft}
              setDeliverableDraft={setDeliverableDraft}
              onCreateCourse={handleCreateCourse}
              onCreateDeliverable={handleCreateDeliverable}
              setActiveDeliverableId={setActiveDeliverableId}
            />
          )}

          {view === 'rubrics' && (
            <RubricsView
              rubrics={rubrics}
              rubricDraft={rubricDraft}
              setRubricDraft={setRubricDraft}
              onCreateRubric={handleCreateRubric}
            />
          )}

          {view === 'grading' && (
            <GradingView
              courses={courses}
              deliverables={deliverables}
              submissions={submissions}
              rubrics={rubrics}
              grades={grades}
              activeCourseId={activeCourseId}
              setActiveCourseId={setActiveCourseId}
              activeDeliverableId={activeDeliverableId}
              setActiveDeliverableId={setActiveDeliverableId}
              activeSubmissionId={activeSubmissionId}
              setActiveSubmissionId={setActiveSubmissionId}
              gradingForm={gradingForm}
              setGradingForm={setGradingForm}
              aiSuggestion={aiSuggestion}
              onRequestAi={handleAiSuggestion}
              onApplyAi={applyAiSuggestion}
              onSaveGrade={handleSaveGrade}
              onUploadSubmission={handleUploadSubmission}
              isUploading={isUploading}
              isBusy={isBusy}
            />
          )}

          {view === 'history' && <HistoryView history={history} grades={grades} submissions={submissions} />}

          {view === 'admin' && <AdminView courses={courses} grades={grades} history={history} />}
        </section>
      </main>

      {toast && (
        <div className={`toast toast-${toast.type}`}>
          <BadgeCheck size={16} />
          {toast.message}
        </div>
      )}

      {profile && !profile.accepted_terms && (
        <div className="terms-overlay">
          <div className="terms-card">
            <h2>Aceptacion de terminos</h2>
            <p>
              Esta plataforma es para uso docente interno. Las sugerencias de IA son solo apoyo y
              requieren confirmacion humana.
            </p>
            <button className="btn btn-primary" onClick={handleAcceptTerms}>
              Acepto y continuar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

type AuthScreenProps = {
  isBusy: boolean
  onToast: (toast: Toast) => void
}

const AuthScreen = ({ isBusy, onToast }: AuthScreenProps) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')

  const handleSubmit = async () => {
    if (!supabase) return
    if (!email || !password) {
      onToast({ type: 'info', message: 'Completa email y password.' })
      return
    }
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) {
          onToast({ type: 'error', message: 'No se pudo iniciar sesion.' })
        }
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: name } },
        })
        if (error) {
          onToast({ type: 'error', message: 'No se pudo crear la cuenta.' })
        } else {
          onToast({ type: 'success', message: 'Cuenta creada. Revisa tu correo.' })
        }
      }
    } catch {
      onToast({ type: 'error', message: 'No se pudo conectar con Supabase.' })
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-header">
          <div className="brand-mark">CL</div>
          <div>
            <h1>Califica</h1>
            <p>Workspace de calificacion docente</p>
          </div>
        </div>
        <div className="auth-tabs">
          <button className={mode === 'signin' ? 'active' : ''} onClick={() => setMode('signin')}>
            Ingresar
          </button>
          <button className={mode === 'signup' ? 'active' : ''} onClick={() => setMode('signup')}>
            Crear cuenta
          </button>
        </div>
        {mode === 'signup' && (
          <label className="field">
            Nombre
            <input value={name} onChange={(event) => setName(event.target.value)} />
          </label>
        )}
        <label className="field">
          Email
          <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" />
        </label>
        <label className="field">
          Password
          <input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            type="password"
          />
        </label>
        <button className="btn btn-primary" disabled={isBusy} onClick={handleSubmit}>
          {mode === 'signin' ? 'Ingresar' : 'Crear cuenta'}
        </button>
        <p className="auth-note">
          Requiere configurar <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code>.
        </p>
      </div>
    </div>
  )
}

type DashboardViewProps = {
  courses: Course[]
  deliverables: Deliverable[]
  submissions: Submission[]
  grades: Grade[]
  history: GradeHistory[]
  averageScore: number
  pendingCount: number
  scoreDistribution: Array<{ band: string; count: number; percent: number }>
}

const DashboardView = ({
  courses,
  deliverables,
  submissions,
  grades,
  history,
  averageScore,
  pendingCount,
  scoreDistribution,
}: DashboardViewProps) => {
  const upcoming = [...deliverables]
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .slice(0, 3)

  return (
    <div className="stack">
      <section className="hero-card">
        <div>
          <div className="eyebrow">Resumen del dia</div>
          <h2>Control total del flujo de calificacion</h2>
          <p>
            Revisa cursos, progreso y alertas de consistencia sin salir de tu workspace. La IA sugiere,
            tu decides.
          </p>
        </div>
        <div className="hero-metrics">
          <div>
            <div className="metric-value">{courses.length}</div>
            <div className="metric-label">Cursos activos</div>
          </div>
          <div>
            <div className="metric-value">{pendingCount}</div>
            <div className="metric-label">Pendientes</div>
          </div>
          <div>
            <div className="metric-value">{averageScore}%</div>
            <div className="metric-label">Promedio general</div>
          </div>
        </div>
      </section>

      <div className="grid grid-3">
        <div className="card">
          <div className="card-title">Entregables activos</div>
          <div className="stat-value">{deliverables.length}</div>
          <p>{submissions.length} entregas cargadas</p>
        </div>
        <div className="card">
          <div className="card-title">Calificaciones finales</div>
          <div className="stat-value">{grades.filter((item) => item.status === 'final').length}</div>
          <p>Con historial y feedback</p>
        </div>
        <div className="card">
          <div className="card-title">Alertas de IA</div>
          <div className="stat-value">{history.filter((item) => item.action === 'ai_suggested').length}</div>
          <p>Revisiones con sugerencias</p>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="card-title">Distribucion de notas</div>
          <div className="bars">
            {scoreDistribution.length ? (
              scoreDistribution.map((item) => (
                <div key={item.band} className="bar-row">
                  <span>{item.band}</span>
                  <div className="bar">
                    <span style={{ width: `${item.percent}%` }} />
                  </div>
                  <span>{item.count}</span>
                </div>
              ))
            ) : (
              <p>Sin datos suficientes aun.</p>
            )}
          </div>
        </div>
        <div className="card">
          <div className="card-title">Proximos entregables</div>
          <div className="list">
            {upcoming.map((item) => (
              <div key={item.id} className="list-item">
                <div>
                  <div className="list-title">{item.title}</div>
                  <div className="list-subtitle">{formatDateShort(item.due_date)}</div>
                </div>
                <span className="tag">{item.type === 'group' ? 'Grupal' : 'Individual'}</span>
              </div>
            ))}
            {!upcoming.length && <p>No hay entregables activos.</p>}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">Actividad reciente</div>
        <div className="timeline">
          {history.slice(0, 5).map((item) => (
            <div key={item.id} className="timeline-item">
              <div className="timeline-dot" />
              <div>
                <div className="list-title">{item.actor}</div>
                <div className="list-subtitle">
                  {item.action} - {formatDate(item.created_at)}
                </div>
              </div>
              <span className="tag">{item.snapshot.score}%</span>
            </div>
          ))}
          {!history.length && <p>Sin actividad registrada.</p>}
        </div>
      </div>
    </div>
  )
}

type CoursesViewProps = {
  courses: Course[]
  deliverables: Deliverable[]
  rubrics: Rubric[]
  activeCourseId: string
  setActiveCourseId: (id: string) => void
  courseDraft: { title: string; term: string }
  setCourseDraft: (draft: { title: string; term: string }) => void
  deliverableDraft: {
    title: string
    description: string
    type: Deliverable['type']
    due_date: string
    rubric_id: string
  }
  setDeliverableDraft: (draft: {
    title: string
    description: string
    type: Deliverable['type']
    due_date: string
    rubric_id: string
  }) => void
  onCreateCourse: () => void
  onCreateDeliverable: () => void
  setActiveDeliverableId: (id: string) => void
}

const CoursesView = ({
  courses,
  deliverables,
  rubrics,
  activeCourseId,
  setActiveCourseId,
  courseDraft,
  setCourseDraft,
  deliverableDraft,
  setDeliverableDraft,
  onCreateCourse,
  onCreateDeliverable,
  setActiveDeliverableId,
}: CoursesViewProps) => {
  const currentDeliverables = deliverables.filter((item) => item.course_id === activeCourseId)

  return (
    <div className="grid grid-2">
      <div className="stack">
        <div className="card">
          <div className="card-title">Cursos</div>
          <div className="list">
            {courses.map((course) => (
              <button
                key={course.id}
                className={`list-item ${course.id === activeCourseId ? 'active' : ''}`}
                onClick={() => setActiveCourseId(course.id)}
              >
                <div>
                  <div className="list-title">{course.title}</div>
                  <div className="list-subtitle">{course.term}</div>
                </div>
                <span className="tag">{course.status}</span>
              </button>
            ))}
            {!courses.length && <p>Aun no hay cursos.</p>}
          </div>
        </div>

        <div className="card">
          <div className="card-title">Nuevo curso</div>
          <div className="field-grid">
            <label className="field">
              Nombre
              <input
                value={courseDraft.title}
                onChange={(event) => setCourseDraft({ ...courseDraft, title: event.target.value })}
              />
            </label>
            <label className="field">
              Periodo
              <input
                value={courseDraft.term}
                onChange={(event) => setCourseDraft({ ...courseDraft, term: event.target.value })}
                placeholder="2024-2"
              />
            </label>
          </div>
          <button className="btn btn-primary" onClick={onCreateCourse}>
            Crear curso
          </button>
        </div>
      </div>

      <div className="stack">
        <div className="card">
          <div className="card-title">Entregables del curso</div>
          <div className="list">
            {currentDeliverables.map((deliverable) => (
              <button
                key={deliverable.id}
                className="list-item"
                onClick={() => setActiveDeliverableId(deliverable.id)}
              >
                <div>
                  <div className="list-title">{deliverable.title}</div>
                  <div className="list-subtitle">{formatDateShort(deliverable.due_date)}</div>
                </div>
                <span className="tag">{deliverable.type === 'group' ? 'Grupal' : 'Individual'}</span>
              </button>
            ))}
            {!currentDeliverables.length && <p>No hay entregables para este curso.</p>}
          </div>
        </div>

        <div className="card">
          <div className="card-title">Nuevo entregable</div>
          <div className="field-grid">
            <label className="field">
              Titulo
              <input
                value={deliverableDraft.title}
                onChange={(event) =>
                  setDeliverableDraft({ ...deliverableDraft, title: event.target.value })
                }
              />
            </label>
            <label className="field">
              Fecha
              <input
                type="date"
                value={deliverableDraft.due_date}
                onChange={(event) =>
                  setDeliverableDraft({ ...deliverableDraft, due_date: event.target.value })
                }
              />
            </label>
            <label className="field">
              Tipo
              <select
                value={deliverableDraft.type}
                onChange={(event) =>
                  setDeliverableDraft({
                    ...deliverableDraft,
                    type: event.target.value as Deliverable['type'],
                  })
                }
              >
                <option value="individual">Individual</option>
                <option value="group">Grupal</option>
              </select>
            </label>
            <label className="field">
              Rubrica
              <select
                value={deliverableDraft.rubric_id}
                onChange={(event) =>
                  setDeliverableDraft({ ...deliverableDraft, rubric_id: event.target.value })
                }
              >
                <option value="">Selecciona</option>
                {rubrics.map((rubric) => (
                  <option key={rubric.id} value={rubric.id}>
                    {rubric.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="field full">
              Descripcion
              <textarea
                rows={3}
                value={deliverableDraft.description}
                onChange={(event) =>
                  setDeliverableDraft({ ...deliverableDraft, description: event.target.value })
                }
              />
            </label>
          </div>
          <button className="btn btn-primary" onClick={onCreateDeliverable}>
            Crear entregable
          </button>
        </div>
      </div>
    </div>
  )
}

type RubricsViewProps = {
  rubrics: Rubric[]
  rubricDraft: {
    title: string
    description: string
    criteria: Array<{ id: string; title: string; description: string; levelsText: string }>
  }
  setRubricDraft: (draft: {
    title: string
    description: string
    criteria: Array<{ id: string; title: string; description: string; levelsText: string }>
  }) => void
  onCreateRubric: () => void
}

const RubricsView = ({ rubrics, rubricDraft, setRubricDraft, onCreateRubric }: RubricsViewProps) => {
  return (
    <div className="grid grid-2">
      <div className="stack">
        <div className="card">
          <div className="card-title">Banco de rubricas</div>
          <div className="list">
            {rubrics.map((rubric) => (
              <div key={rubric.id} className="list-item">
                <div>
                  <div className="list-title">{rubric.title}</div>
                  <div className="list-subtitle">{rubric.criteria.length} criterios</div>
                </div>
                <span className="tag">Reutilizable</span>
              </div>
            ))}
            {!rubrics.length && <p>Agrega tu primera rubrica.</p>}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">Nueva rubrica</div>
        <div className="field-grid">
          <label className="field">
            Titulo
            <input
              value={rubricDraft.title}
              onChange={(event) => setRubricDraft({ ...rubricDraft, title: event.target.value })}
            />
          </label>
          <label className="field">
            Descripcion
            <input
              value={rubricDraft.description}
              onChange={(event) =>
                setRubricDraft({ ...rubricDraft, description: event.target.value })
              }
            />
          </label>
        </div>
        <div className="rubric-builder">
          {rubricDraft.criteria.map((criterion, index) => (
            <div key={criterion.id} className="rubric-criterion">
              <div className="criterion-header">
                <span>Criterio {index + 1}</span>
                <button
                  className="btn btn-ghost"
                  onClick={() =>
                    setRubricDraft({
                      ...rubricDraft,
                      criteria: rubricDraft.criteria.filter((item) => item.id !== criterion.id),
                    })
                  }
                >
                  Quitar
                </button>
              </div>
              <div className="field-grid">
                <label className="field">
                  Titulo
                  <input
                    value={criterion.title}
                    onChange={(event) =>
                      setRubricDraft({
                        ...rubricDraft,
                        criteria: rubricDraft.criteria.map((item) =>
                          item.id === criterion.id ? { ...item, title: event.target.value } : item,
                        ),
                      })
                    }
                  />
                </label>
                <label className="field">
                  Descripcion
                  <input
                    value={criterion.description}
                    onChange={(event) =>
                      setRubricDraft({
                        ...rubricDraft,
                        criteria: rubricDraft.criteria.map((item) =>
                          item.id === criterion.id
                            ? { ...item, description: event.target.value }
                            : item,
                        ),
                      })
                    }
                  />
                </label>
                <label className="field full">
                  Niveles (separa con coma)
                  <input
                    value={criterion.levelsText}
                    onChange={(event) =>
                      setRubricDraft({
                        ...rubricDraft,
                        criteria: rubricDraft.criteria.map((item) =>
                          item.id === criterion.id
                            ? { ...item, levelsText: event.target.value }
                            : item,
                        ),
                      })
                    }
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
        <div className="rubric-actions">
          <button
            className="btn btn-outline"
            onClick={() =>
              setRubricDraft({
                ...rubricDraft,
                criteria: [
                  ...rubricDraft.criteria,
                  {
                    id: generateId(),
                    title: '',
                    description: '',
                    levelsText: 'Excelente, Bien, Regular',
                  },
                ],
              })
            }
          >
            Agregar criterio
          </button>
          <button className="btn btn-primary" onClick={onCreateRubric}>
            Guardar rubrica
          </button>
        </div>
      </div>
    </div>
  )
}

type GradingViewProps = {
  courses: Course[]
  deliverables: Deliverable[]
  submissions: Submission[]
  rubrics: Rubric[]
  grades: Grade[]
  activeCourseId: string
  setActiveCourseId: (id: string) => void
  activeDeliverableId: string
  setActiveDeliverableId: (id: string) => void
  activeSubmissionId: string
  setActiveSubmissionId: (id: string) => void
  gradingForm: {
    score: number
    status: GradeStatus
    overallFeedback: string
    criteria: Record<string, { level: string; feedback: string }>
    instructorNotes: string
    submissionText: string
  }
  setGradingForm: (value: {
    score: number
    status: GradeStatus
    overallFeedback: string
    criteria: Record<string, { level: string; feedback: string }>
    instructorNotes: string
    submissionText: string
  }) => void
  aiSuggestion: AiSuggestion | null
  onRequestAi: () => void
  onApplyAi: () => void
  onSaveGrade: () => void
  onUploadSubmission: (label: string, file: File | null) => void
  isUploading: boolean
  isBusy: boolean
}

const GradingView = ({
  courses,
  deliverables,
  submissions,
  rubrics,
  grades,
  activeCourseId,
  setActiveCourseId,
  activeDeliverableId,
  setActiveDeliverableId,
  activeSubmissionId,
  setActiveSubmissionId,
  gradingForm,
  setGradingForm,
  aiSuggestion,
  onRequestAi,
  onApplyAi,
  onSaveGrade,
  onUploadSubmission,
  isUploading,
  isBusy,
}: GradingViewProps) => {
  const [uploadLabel, setUploadLabel] = useState('')
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const currentDeliverables = deliverables.filter((item) => item.course_id === activeCourseId)
  const currentSubmissions = submissions.filter((item) => item.deliverable_id === activeDeliverableId)
  const currentDeliverable = deliverables.find((item) => item.id === activeDeliverableId)
  const rubric = currentDeliverable ? rubrics.find((item) => item.id === currentDeliverable.rubric_id) : null
  const gradeMap = useMemo(() => {
    const map = new Map<string, Grade>()
    grades.forEach((item) => map.set(item.submission_id, item))
    return map
  }, [grades])


  return (
    <div className="stack">
      <div className="card">
        <div className="field-grid">
          <label className="field">
            Curso
            <select value={activeCourseId} onChange={(event) => setActiveCourseId(event.target.value)}>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Entregable
            <select
              value={activeDeliverableId}
              onChange={(event) => setActiveDeliverableId(event.target.value)}
            >
              {currentDeliverables.map((deliverable) => (
                <option key={deliverable.id} value={deliverable.id}>
                  {deliverable.title}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="grading-grid">
        <div className="card">
          <div className="card-title">Entregas</div>
          <div className="upload-panel">
            <label className="field">
              Etiqueta
              <input
                value={uploadLabel}
                onChange={(event) => setUploadLabel(event.target.value)}
                placeholder="Equipo A"
              />
            </label>
            <label className="field">
              Archivo
              <input
                type="file"
                onChange={(event) => setUploadFile(event.target.files?.[0] || null)}
              />
            </label>
            <button
              className="btn btn-primary"
              onClick={() => onUploadSubmission(uploadLabel, uploadFile)}
              disabled={isUploading || !uploadFile}
            >
              {isUploading ? 'Subiendo...' : 'Subir entrega'}
            </button>
          </div>
          <div className="list">
            {currentSubmissions.map((submission) => {
              const grade = gradeMap.get(submission.id)
              return (
                <button
                  key={submission.id}
                  className={`list-item ${submission.id === activeSubmissionId ? 'active' : ''}`}
                  onClick={() => setActiveSubmissionId(submission.id)}
                >
                  <div>
                    <div className="list-title">{submission.label}</div>
                    <div className="list-subtitle">
                      {formatDateShort(submission.created_at)} - {submission.file_name}
                    </div>
                  </div>
                  <span className="tag">{grade ? `${grade.score}%` : 'Pendiente'}</span>
                </button>
              )
            })}
            {!currentSubmissions.length && <p>No hay entregas para este entregable.</p>}
          </div>
        </div>

        <div className="card">
          <div className="card-title">Rubrica y calificacion</div>
          {rubric ? (
            <div className="rubric-form">
              {rubric.criteria.map((criterion) => (
                <div key={criterion.id} className="rubric-row">
                  <div>
                    <div className="list-title">{criterion.title}</div>
                    <div className="list-subtitle">{criterion.description}</div>
                  </div>
                  <select
                    value={gradingForm.criteria[criterion.id]?.level || ''}
                    onChange={(event) =>
                      setGradingForm({
                        ...gradingForm,
                        criteria: {
                          ...gradingForm.criteria,
                          [criterion.id]: {
                            level: event.target.value,
                            feedback: gradingForm.criteria[criterion.id]?.feedback || '',
                          },
                        },
                      })
                    }
                  >
                    <option value="">Selecciona nivel</option>
                    {criterion.levels.map((level) => (
                      <option key={level} value={level}>
                        {level}
                      </option>
                    ))}
                  </select>
                  <textarea
                    rows={2}
                    value={gradingForm.criteria[criterion.id]?.feedback || ''}
                    placeholder="Feedback por criterio"
                    onChange={(event) =>
                      setGradingForm({
                        ...gradingForm,
                        criteria: {
                          ...gradingForm.criteria,
                          [criterion.id]: {
                            level: gradingForm.criteria[criterion.id]?.level || '',
                            feedback: event.target.value,
                          },
                        },
                      })
                    }
                  />
                </div>
              ))}

              <div className="field-grid">
                <label className="field">
                  Nota final (%)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={gradingForm.score}
                    onChange={(event) =>
                      setGradingForm({ ...gradingForm, score: Number(event.target.value) })
                    }
                  />
                </label>
                <label className="field">
                  Estado
                  <select
                    value={gradingForm.status}
                    onChange={(event) =>
                      setGradingForm({ ...gradingForm, status: event.target.value as GradeStatus })
                    }
                  >
                    <option value="draft">Borrador</option>
                    <option value="final">Final</option>
                  </select>
                </label>
                <label className="field full">
                  Feedback general
                  <textarea
                    rows={3}
                    value={gradingForm.overallFeedback}
                    onChange={(event) =>
                      setGradingForm({ ...gradingForm, overallFeedback: event.target.value })
                    }
                  />
                </label>
              </div>
              <button className="btn btn-primary" onClick={onSaveGrade}>
                Guardar calificacion
              </button>
            </div>
          ) : (
            <p>Asocia una rubrica al entregable para calificar.</p>
          )}
        </div>

        <div className="card">
          <div className="card-title">Asistente IA</div>
          <label className="field">
            Notas del profesor
            <textarea
              rows={3}
              value={gradingForm.instructorNotes}
              onChange={(event) =>
                setGradingForm({ ...gradingForm, instructorNotes: event.target.value })
              }
            />
          </label>
          <label className="field">
            Texto de entrega
            <textarea
              rows={6}
              value={gradingForm.submissionText}
              onChange={(event) =>
                setGradingForm({ ...gradingForm, submissionText: event.target.value })
              }
            />
          </label>
          <button className="btn btn-outline" onClick={onRequestAi} disabled={isBusy}>
            {isBusy ? 'Analizando...' : 'Pedir sugerencia'}
          </button>

          {aiSuggestion && (
            <div className="ai-panel">
              <div className="ai-score">{aiSuggestion.suggested_score}% sugerido</div>
              <p>{aiSuggestion.overall_feedback}</p>
              <div className="ai-list">
                {aiSuggestion.criteria_feedback.map((item) => (
                  <div key={item.criterion_id} className="ai-item">
                    <div className="list-title">{item.suggested_level}</div>
                    <div className="list-subtitle">{item.feedback}</div>
                  </div>
                ))}
              </div>
              {aiSuggestion.warnings.length > 0 && (
                <div className="warning">
                  {aiSuggestion.warnings.map((warning) => (
                    <div key={warning}>{warning}</div>
                  ))}
                </div>
              )}
              <button className="btn btn-primary" onClick={onApplyAi}>
                Aplicar sugerencia
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

type HistoryViewProps = {
  history: GradeHistory[]
  grades: Grade[]
  submissions: Submission[]
}

const HistoryView = ({ history, grades, submissions }: HistoryViewProps) => {
  return (
    <div className="card">
      <div className="card-title">Historial de calificaciones</div>
      <div className="timeline">
        {history.map((item) => {
          const grade = grades.find((gradeItem) => gradeItem.id === item.grade_id)
          const submission = submissions.find((sub) => sub.id === grade?.submission_id)
          return (
            <div key={item.id} className="timeline-item">
              <div className="timeline-dot" />
              <div>
                <div className="list-title">{submission?.label || 'Entrega'}</div>
                <div className="list-subtitle">
                  {item.action} por {item.actor} - {formatDate(item.created_at)}
                </div>
              </div>
              <span className="tag">{item.snapshot.score}%</span>
            </div>
          )
        })}
        {!history.length && <p>Sin historial aun.</p>}
      </div>
    </div>
  )
}

type AdminViewProps = {
  courses: Course[]
  grades: Grade[]
  history: GradeHistory[]
}

const AdminView = ({ courses, grades, history }: AdminViewProps) => {
  const revenue = courses.length * 45
  const aiUsage = history.filter((item) => item.action === 'ai_suggested').length

  return (
    <div className="stack">
      <div className="grid grid-3">
        <div className="card">
          <div className="card-title">Ingresos estimados</div>
          <div className="stat-value">${revenue}</div>
          <p>Planes activos</p>
        </div>
        <div className="card">
          <div className="card-title">Uso IA</div>
          <div className="stat-value">{aiUsage}</div>
          <p>Solicitudes totales</p>
        </div>
        <div className="card">
          <div className="card-title">Calificaciones</div>
          <div className="stat-value">{grades.length}</div>
          <p>Registros totales</p>
        </div>
      </div>

      <div className="card">
        <div className="card-title">Logs recientes</div>
        <div className="timeline">
          {history.slice(0, 8).map((item) => (
            <div key={item.id} className="timeline-item">
              <div className="timeline-dot" />
              <div>
                <div className="list-title">{item.actor}</div>
                <div className="list-subtitle">{item.action}</div>
              </div>
              <span className="tag">{formatDate(item.created_at)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default App
