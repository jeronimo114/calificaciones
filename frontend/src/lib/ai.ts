import type { AiSuggestion } from './types'

const demoSuggestion: AiSuggestion = {
  suggested_score: 84,
  criteria_feedback: [
    {
      criterion_id: 'crit-1',
      suggested_level: 'Bien',
      feedback: 'Argumenta con claridad, podria profundizar en contraejemplos.',
    },
    {
      criterion_id: 'crit-2',
      suggested_level: 'Regular',
      feedback: 'Se mencionan fuentes, pero faltan citas directas.',
    },
  ],
  overall_feedback: 'Trabajo con buena estructura, requiere mas evidencia.',
  warnings: ['La nota sugerida puede ser alta respecto al nivel de evidencia.'],
}

export type AiPayload = {
  course_id: string
  deliverable_id: string
  submission_id: string
  rubric: {
    title: string
    criteria: Array<{
      id: string
      title: string
      levels: string[]
    }>
  }
  submission_text: string
  instructor_notes: string
}

export const requestAiSuggestion = async (payload: AiPayload): Promise<AiSuggestion> => {
  const webhookUrl = import.meta.env.VITE_N8N_WEBHOOK_URL
  if (!webhookUrl) {
    return demoSuggestion
  }

  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw new Error('AI webhook failed')
  }

  const data = (await response.json()) as AiSuggestion
  return data
}
