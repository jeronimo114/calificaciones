
# Prompt de Desarrollo — App de Calificación para Profesores

## 1. Objetivo del Producto

Desarrollar una aplicación web para **profesores** que centralice, acelere y estructure el proceso de **calificación de entregables académicos**, utilizando **rúbricas cualitativas**, **asistencia de modelo (IA)** y un **dashboard claro**, sin interacción directa con estudiantes.

La app es **interna**, pensada para que el profesor luego suba las calificaciones finales a su plataforma institucional externa.

---

## 2. Roles de Usuario

### Profesor
- Crear y gestionar cursos
- Crear entregables por curso
- Subir entregas (archivos)
- Calificar usando rúbricas
- Interactuar con el modelo para sugerencias de nota y feedback
- Ver dashboard de resultados

### Admin
- Gestionar usuarios
- Acceder a logs
- Gestionar backups
- Gestionar planes y facturación
- Ver métricas globales

---

## 3. Estructura Académica 

### Curso
- Representa una materia o curso académico
- Pertenece a un profesor
- Contiene múltiples **entregables**

### Entregable
- Pertenece a un curso
- Representa una actividad evaluable
- Puede ser:
  - Individual
  - Grupal
- Tiene:
  - Fecha
  - Descripción
  - Rúbrica asociada
  - Entregas (archivos)

---

## 4. Flujo Principal (MVP)

1. El profesor crea un **curso**
2. Dentro del curso, crea uno o más **entregables**
3. Para cada entregable:
   - Asocia una **rúbrica**
   - Sube entregas (archivos)
4. El profesor revisa cada entrega:
   - Aplica la rúbrica
   - El modelo analiza criterios cualitativos
   - El modelo sugiere:
     - Nota porcentual
     - Feedback textual
5. El profesor:
   - Ajusta
   - Confirma
   - Guarda la calificación
6. El sistema guarda historial de cambios
7. El resultado puede exportarse a PDF

---

## 5. Rúbricas

- Reutilizables entre cursos y entregables
- Compuestas por:
  - Criterios cualitativos
  - Niveles (Ej. Excelente / Bien / Regular)
- **Sin pesos numéricos**
- El modelo:
  - Interpreta los niveles
  - Sugiere nota final en porcentaje
  - Genera feedback por criterio y general

La nota sugerida **no es automática**, siempre editable.

---

## 6. Modelo (IA) — Rol y Límites

El modelo:
- Analiza la entrega según la rúbrica
- Sugiere:
  - Nota porcentual
  - Feedback argumentado
- Detecta:
  - Inconsistencias entre criterios y nota
- Nunca publica ni guarda sin confirmación humana

No:
- No mide tiempos
- No envía alertas
- No evalúa participación
- No interactúa con estudiantes

El modelo estara en n8n y recibira y devolvera un webhook.

---

## 7. Dashboard del Profesor

Debe incluir:
- Vista general por curso
- Promedios por entregable
- Distribución de notas
- Historial de calificaciones
- Acceso rápido a PDFs de resultados

El dashboard debe sentirse **útil e interesante**, no administrativo.

---

## 8. Historial y Auditoría

- Cada cambio de calificación se guarda
- Visible para el profesor y admin
- Logs accesibles solo para admin

---

## 9. Exportación

- Exportación a **PDF**
- No se requiere Excel o CSV

---

## 10. Seguridad y Operación

- App web, siempre online
- Sin SSO
- Login propio
- Aceptación de términos en primer acceso
- Backups y restauración gestionados por admin
- Privacidad básica, no institucional

---

## 11. Producto y Monetización

- SaaS con planes pagos desde el inicio
- Facturación activa desde el MVP
- Panel admin para:
  - Usuarios
  - Planes
  - Facturación
  - Logs
  - Backups

---

## 12. Fuera de Alcance (por ahora)

- Estudiantes como usuarios
- LMS integrations
- Mobile app nativa
- Modo offline
- Multi-idioma
- Comparativos entre cohortes
- Calificación por pares

---

## 13. Principio Rector

> La app existe para **reducir fricción cognitiva al profesor**, no para reemplar su criterio.

La IA asiste, el profesor decide.

## 14. Tecnologia

Se desarrollara un frontend. Autenticacion a traves de Supabase, base de datos supabase.
Funcionalidad de IA de la aplicacion sera a traves de n8n, webhooks de input y output.

Debes incluir un archivo detallado que explique la funcionalidad de la aplicacion, 
el por que de cada decision, pasos a seguir, este sera nuestro archivo de referencia
sobre el cual trabajaremos todo lo que es el proyecto.
