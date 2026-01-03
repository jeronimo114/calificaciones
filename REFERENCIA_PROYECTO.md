# Archivo de Referencia - App de Calificacion para Profesores

Este documento es la guia base del proyecto. Resume la funcionalidad, explica el por que de las decisiones y describe los pasos a seguir.

## 1. Proposito y principio rector
- Objetivo: reducir friccion cognitiva al profesor en el proceso de calificacion.
- Principio rector: la IA asiste, el profesor decide y confirma siempre.
- Razon: mantener control humano evita errores y aumenta confianza en el sistema.

## 2. Alcance del MVP
- Gestion de cursos y entregables por profesor.
- Rubricas cualitativas reutilizables.
- Carga de entregas (archivos).
- Calificacion asistida por IA con sugerencia de nota y feedback.
- Historial de cambios por calificacion.
- Dashboard con promedios, distribucion e historial.
- Exportacion a PDF (uso docente).
- Panel admin con usuarios, planes, facturacion, logs y backups.
- Razon: cubre el flujo completo de calificacion y operacion SaaS sin depender de integraciones externas.

## 3. Fuera de alcance (por ahora)
- Estudiantes como usuarios.
- Integraciones LMS.
- App nativa.
- Modo offline.
- Multi-idioma.
- Comparativos entre cohortes.
- Calificacion por pares.
- Razon: mantener foco en el flujo central del profesor para acelerar el MVP.

## 4. Roles y permisos
### Profesor
- CRUD de cursos y entregables propios.
- CRUD de rubricas propias.
- Subida de entregas y calificacion.
- Acceso a dashboard y PDFs para uso docente.
- Razon: rol operativo principal con alcance limitado a sus datos.

### Admin
- Gestion de usuarios, planes, facturacion, logs y backups.
- Acceso a metricas globales.
- Razon: operacion SaaS y cumplimiento.

## 5. Funcionalidad detallada (Profesor)
### 5.1 Cursos
- Crear, editar, archivar cursos.
- Vista de cursos con estado y promedios.
- Razon: estructura basica para ordenar entregables y metricas.

### 5.2 Entregables
- Crear entregables por curso (individual o grupal).
- Definir fecha, descripcion, y rubrica asociada.
- Razon: el entregable es el nodo de evaluacion.

### 5.3 Rubricas
- Crear y reutilizar rubricas en diferentes cursos/entregables.
- Definir criterios y niveles cualitativos (sin pesos).
- Razon: mantiene consistencia pedagogica y reduce trabajo repetitivo.

### 5.4 Entregas (archivos)
- Subir archivos por entregable.
- Ver metadatos: nombre, tamano, fecha, autor/identificador.
- Razon: centraliza evidencia y evita dependencias con plataformas externas.

### 5.5 Calificacion asistida
- Seleccionar niveles por criterio.
- Enviar a IA para sugerir nota y feedback.
- Revisar sugerencia, ajustar y confirmar.
- Razon: acelera sin reemplazar criterio humano.

### 5.6 Historial y auditoria
- Guardar cada cambio con usuario, timestamp y motivo opcional.
- Razon: transparencia y recuperacion de decisiones.

### 5.7 Dashboard
- Promedios por curso y entregable.
- Distribucion de notas.
- Historial reciente y accesos rapidos a PDFs docentes.
- Razon: vista accionable, no solo administrativa.

### 5.8 Exportacion PDF
- Exportar resultados por entregable o curso.
- Incluir resumen y feedback por entrega.
- Uso exclusivo del profesor; la entrega institucional se realiza fuera de la app.

## 6. Funcionalidad detallada (Admin)
### 6.1 Usuarios
- Alta/baja y control de estado.
- Razon: operacion y soporte.

### 6.2 Planes y facturacion
- Planes activos, estado de suscripciones y cobros.
- Razon: SaaS con monetizacion desde el MVP.

### 6.3 Logs y backups
- Acceso a logs operativos y de auditoria.
- Gestion de backups y restauracion.
- Razon: continuidad operativa y cumplimiento.

### 6.4 Metricas globales
- Uso general, volumen de calificaciones, actividad por periodo.
- Razon: decisiones de producto y salud del negocio.

## 7. Flujo principal (end-to-end)
1. Profesor crea curso.
2. Crea entregable y asocia rubrica.
3. Sube entregas (archivos).
4. Evalua con la rubrica.
5. Envia a IA para sugerir nota y feedback.
6. Ajusta y confirma calificacion.
7. Se guarda historial y se refleja en dashboard.
8. Exporta PDF para uso docente cuando lo necesita.

## 8. Arquitectura y componentes
- Frontend web: interfaz principal del profesor y admin.
- Supabase Auth: login propio y gestion de sesiones.
- Supabase DB: persistencia de cursos, entregables, rubricas, calificaciones e historial.
- Supabase Storage: archivos de entregas.
- n8n: orquestacion de IA via webhooks.
- PDF generation: generacion en cliente o funcion serverless si el navegador no alcanza.
- Razon: se minimiza backend propio y se acelera el delivery.

## 9. Modelo de datos (Supabase)
Tablas sugeridas (MVP):
- profiles: user_id, role, nombre, acepto_terminos, created_at.
- courses: id, profesor_id, nombre, estado.
- deliverables: id, course_id, tipo, fecha, descripcion, rubric_id.
- rubrics: id, profesor_id, titulo, descripcion.
- rubric_criteria: id, rubric_id, titulo, descripcion, orden.
- rubric_levels: id, criterion_id, nombre, descripcion, orden.
- submissions: id, deliverable_id, archivo_url, archivo_nombre, subido_por, created_at.
- grades: id, submission_id, profesor_id, nota_final, estado, created_at.
- grade_feedback: id, grade_id, criterion_id, nivel_seleccionado, feedback_texto.
- grade_history: id, grade_id, cambio_json, actor_id, created_at.
- ai_suggestions: id, grade_id, payload_in, payload_out, created_at.
- pdf_exports: id, deliverable_id, archivo_url, created_at.
- admin_logs: id, actor_id, tipo, detalle_json, created_at.
- plans: id, nombre, precio, limites_json.
- subscriptions: id, profesor_id, plan_id, estado, periodo_fin.

Razon de este modelo:
- Separar rubricas y criterios permite reutilizacion.
- Guardar feedback por criterio permite trazabilidad.
- Mantener historial en tabla separada evita perder versiones.
- ai_suggestions separa lo sugerido de lo confirmado.

## 10. Integracion con IA (n8n)
### Entrada esperada (webhook)
```json
{
  "course_id": "c_123",
  "deliverable_id": "d_456",
  "submission_id": "s_789",
  "rubric": {
    "title": "Analisis de caso",
    "criteria": [
      {
        "id": "cr_1",
        "title": "Argumentacion",
        "levels": ["Excelente", "Bien", "Regular"]
      }
    ]
  },
  "submission_text": "Contenido extraido o transcrito",
  "instructor_notes": "Enfasis en claridad y fuentes"
}
```

### Salida esperada
```json
{
  "suggested_score": 87,
  "criteria_feedback": [
    {
      "criterion_id": "cr_1",
      "suggested_level": "Bien",
      "feedback": "Argumenta bien, pero faltan fuentes."
    }
  ],
  "overall_feedback": "Buen trabajo con areas de mejora.",
  "warnings": ["La nota sugerida podria ser alta respecto al nivel."]
}
```

Razon:
- Estructura simple reduce acoplamiento con el frontend.
- warnings habilita alertas sin automatizar decisiones.

## 11. Seguridad y privacidad
- RLS en Supabase para aislar datos por profesor.
- Acceso a archivos con politicas por owner.
- Aceptacion de terminos en primer acceso.
- Sin SSO, login propio.
- Razon: se mantiene privacidad basica y control de acceso sin complejidad extra.

## 12. UX y comportamiento de la IA
- La sugerencia de IA siempre es editable.
- Mostrar explicaciones por criterio y nota global.
- Senalar inconsistencias entre criterios y nota.
- Razon: transparencia y control docente.

## 13. Pasos a seguir (plan de trabajo)
1. Definir esquema de datos y politicas RLS en Supabase.
2. Construir autenticacion y perfiles (profesor/admin).
3. Implementar CRUD de cursos, entregables y rubricas.
4. Implementar carga de archivos y listado de entregas.
5. Construir vista de calificacion con rubrica.
6. Integrar webhook n8n para sugerencias de IA.
7. Guardar historial y mostrarlo en UI.
8. Construir dashboard con metricas clave.
9. Implementar exportacion PDF.
10. Panel admin con usuarios, planes y logs.
11. QA funcional y ajustes finales.

## 14. Criterios de aceptacion MVP
- Profesor puede crear curso, entregable y rubrica.
- Profesor puede cargar entregas y calificarlas.
- IA devuelve sugerencias visibles y editables.
- Historial registra cambios con actor y timestamp.
- Dashboard muestra promedios y distribucion.
- Exportacion PDF funcional.
- Admin puede ver usuarios, planes y logs.

## 15. Riesgos y mitigaciones
- Calidad de IA: incluir warnings y control humano.
- Archivos grandes: limites de tamano y compresion.
- PDFs inconsistentes: pruebas con plantillas base.
- RLS mal configurado: pruebas por rol y entorno.

## 16. Preguntas abiertas
- Proveedor de pagos definido (Stripe u otro).
- Limite de almacenamiento por plan.
- Formato final del PDF para uso docente.
