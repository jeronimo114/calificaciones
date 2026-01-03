import { jsPDF } from 'jspdf'
import type { Course, Deliverable, Grade, Submission } from './types'
import { formatDate } from './utils'

export const exportDeliverablePdf = (args: {
  course: Course
  deliverable: Deliverable
  submissions: Submission[]
  grades: Grade[]
}) => {
  const { course, deliverable, submissions, grades } = args
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const margin = 40
  let y = 50

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.text(`Reporte de calificacion`, margin, y)
  y += 22

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.text(`Curso: ${course.title} (${course.term})`, margin, y)
  y += 16
  doc.text(`Entregable: ${deliverable.title}`, margin, y)
  y += 16
  doc.text(`Fecha de entrega: ${deliverable.due_date}`, margin, y)
  y += 24

  doc.setFont('helvetica', 'bold')
  doc.text('Resumen de entregas', margin, y)
  y += 14
  doc.setFont('helvetica', 'normal')

  submissions.forEach((submission) => {
    const grade = grades.find((item) => item.submission_id === submission.id)
    const score = grade ? `${grade.score}%` : 'Sin calificar'
    const status = grade ? grade.status : 'pendiente'
    const header = `${submission.label} | ${score} | ${status}`
    const fileLine = `Archivo: ${submission.file_name} | Subido: ${formatDate(submission.created_at)}`

    doc.text(header, margin, y)
    y += 14
    doc.text(fileLine, margin, y)
    y += 14

    if (grade?.overall_feedback) {
      const feedbackLines = doc.splitTextToSize(`Feedback: ${grade.overall_feedback}`, pageWidth - margin * 2)
      doc.text(feedbackLines, margin, y)
      y += feedbackLines.length * 14
    }

    y += 12
    if (y > 760) {
      doc.addPage()
      y = 50
    }
  })

  doc.save(`reporte_${deliverable.title.replace(/\s+/g, '_').toLowerCase()}.pdf`)
}
