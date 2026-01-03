export const formatDate = (value: string) => {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('es-ES', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(date)
}

export const formatDateShort = (value: string) => {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('es-ES', {
    month: 'short',
    day: '2-digit',
  }).format(date)
}

export const average = (values: number[]) => {
  if (!values.length) return 0
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
}

export const scoreBand = (score: number) => {
  if (score >= 90) return '90-100'
  if (score >= 80) return '80-89'
  if (score >= 70) return '70-79'
  if (score >= 60) return '60-69'
  return '0-59'
}

export const generateId = () => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `id-${Math.random().toString(36).slice(2)}`
}
