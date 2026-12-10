import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4'

const FALLBACK_LIMIT = 800
const MAX_CONTEXT_CHARS = 5000
const MAX_OUTPUT_TOKENS = 600
const MAX_REQUESTS_PER_MINUTE = 8
const corsMethods = 'POST, OPTIONS'
const corsHeadersFor = (origin: string | null) => {
  const configured = (Deno.env.get('APP_ORIGIN') ?? 'http://localhost:5173,http://127.0.0.1:5173,https://jamb-350-plus.vercel.app')
    .split(',').map((value) => value.trim()).filter(Boolean)
  const allowedOrigin = origin && configured.includes(origin) ? origin : ''
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': corsMethods,
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  }
}

type TutorResult = {
  answer: string
  steps: string[]
  checkQuestion: string
  sources: string[]
  mode: 'gemini' | 'fallback'
}

function jsonResponse(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers })
}

async function readLimitedBody(request: Request, maxBytes: number): Promise<string | null> {
  const contentLength = Number(request.headers.get('content-length'))
  if (Number.isFinite(contentLength) && contentLength > maxBytes) return null
  if (!request.body) return ''
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let totalBytes = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    totalBytes += value.byteLength
    if (totalBytes > maxBytes) {
      await reader.cancel().catch(() => undefined)
      return null
    }
    chunks.push(value)
  }
  const body = new Uint8Array(totalBytes)
  let offset = 0
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength }
  return new TextDecoder('utf-8', { fatal: true }).decode(body)
}

function fallbackReply(contextTitle: string | null, reason: string): TutorResult {
  const hasContext = Boolean(contextTitle)
  const lead = reason === 'quota'
    ? 'The tutor is taking a short breather because its free AI allowance is busy.'
    : 'The live tutor is unavailable right now.'
  return {
    answer: hasContext
      ? `${lead} We can still make progress with “${contextTitle}”. Identify the rule in the lesson, connect it to the question, then check your reasoning against the explanation. This study scaffold does not require another AI response.`
      : `${lead} Try a local study loop: name the topic, write down what you know, recall the relevant definition or formula, then check your reasoning against a worked example. This study scaffold does not require another AI response.`,
    steps: [
      hasContext ? `Revisit the key idea in “${contextTitle}” and restate it without looking.` : 'Name the exact topic and underline the information given in the question.',
      'Choose the relevant rule or definition, then apply it one step at a time.',
      'Check units, key terms or a substitution to see whether the answer makes sense.',
    ],
    checkQuestion: 'What part of that reasoning would you explain to a classmate first?',
    sources: contextTitle ? [contextTitle] : [],
    mode: 'fallback',
  }
}

function safeText(value: unknown, max: number) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function redactPersonalData(value: string) {
  return value
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[email redacted]')
    .replace(/\b(password|passcode|pin|otp|token|secret)\s*(?:is|=|:)\s*[^,;.!?\n]+/gi, '$1: [redacted]')
    .replace(/\bmy name is\s+[^,;.!?\n]+/gi, '[name redacted]')
    .replace(/(?<!\w)(?:\+?234|0)[\s()\-]*\d(?:[\s()\-]*\d){9,12}(?!\w)/g, '[phone redacted]')
}

function parseGeminiReply(text: string, lessonTitle: string | null): TutorResult | null {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>
    const answer = safeText(parsed.answer, 2600)
    const steps = Array.isArray(parsed.steps)
      ? parsed.steps.filter((step): step is string => typeof step === 'string').slice(0, 5).map((step) => step.trim().slice(0, 550)).filter(Boolean)
      : []
    const checkQuestion = safeText(parsed.checkQuestion, 320)
    if (!answer || steps.length === 0 || !checkQuestion) return null
    return {
      answer,
      steps,
      checkQuestion,
      sources: lessonTitle ? [lessonTitle] : [],
      mode: 'gemini',
    }
  } catch {
    return null
  }
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin')
  const headers = corsHeadersFor(origin)
  if (request.method === 'OPTIONS') {
    if (origin && !headers['Access-Control-Allow-Origin']) return new Response(null, { status: 403, headers })
    return new Response('ok', { headers })
  }
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405, headers)
  if (origin && !headers['Access-Control-Allow-Origin']) return jsonResponse({ error: 'Origin is not allowed.' }, 403, headers)

  const authorization = request.headers.get('authorization') ?? ''
  const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i)
  if (!tokenMatch) return jsonResponse({ error: 'Sign in to use the tutor.' }, 401, headers)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Tutor backend is not configured.', reply: fallbackReply(null, 'unavailable') }, 503, headers)
  }

  const authClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: userResult, error: authError } = await authClient.auth.getUser(tokenMatch[1])
  if (authError || !userResult.user) return jsonResponse({ error: 'Your session could not be verified.' }, 401, headers)
  const userId = userResult.user.id

  if (request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    return jsonResponse({ error: 'Send the request as application/json.' }, 415, headers)
  }
  let payload: Record<string, unknown>
  try {
    const bodyText = await readLimitedBody(request, 12000)
    if (bodyText === null) return jsonResponse({ error: 'Request is too large.' }, 413, headers)
    const parsed: unknown = JSON.parse(bodyText)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return jsonResponse({ error: 'Send a JSON object.' }, 400, headers)
    payload = parsed as Record<string, unknown>
  } catch {
    return jsonResponse({ error: 'Send a valid JSON request.' }, 400, headers)
  }

  const rawQuestion = typeof payload.question === 'string' ? payload.question.trim() : ''
  const subjectId = typeof payload.subjectId === 'string' ? payload.subjectId.trim() : ''
  const topicId = typeof payload.topicId === 'string' ? payload.topicId.trim() : ''
  const lessonId = typeof payload.lessonId === 'string' ? payload.lessonId.trim() : ''
  const idPattern = /^[a-z0-9][a-z0-9_-]{0,99}$/i
  if (!rawQuestion || rawQuestion.length > FALLBACK_LIMIT) return jsonResponse({ error: 'Question must be between 1 and 800 characters.' }, 400, headers)
  if (/\p{C}/u.test(rawQuestion)) return jsonResponse({ error: 'Question contains unsupported control characters.' }, 400, headers)
  const question = redactPersonalData(rawQuestion)
  if (!question.trim() || (/\[redacted\]/i.test(question) && question.trim().length < 24)) return jsonResponse({ error: 'Please remove private information and send only the study question.' }, 400, headers)
  if (subjectId.length > 80 || topicId.length > 100 || lessonId.length > 100 || (subjectId && !idPattern.test(subjectId)) || (topicId && !idPattern.test(topicId)) || (lessonId && !idPattern.test(lessonId))) {
    return jsonResponse({ error: 'Subject, topic and lesson identifiers must be stable IDs, not personal details.' }, 400, headers)
  }

  const service = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: allowed, error: quotaError } = await service.rpc('consume_ai_quota', {
    p_user_id: userId,
    p_window_seconds: 60,
    p_max_requests: MAX_REQUESTS_PER_MINUTE,
  })
  if (quotaError || allowed !== true) {
    const reply = fallbackReply(null, quotaError ? 'unavailable' : 'quota')
    return jsonResponse({ ...reply, retryAfterSeconds: 60 }, 200, headers)
  }

  // Resolve optional labels from the published curriculum rather than forwarding
  // arbitrary client-supplied identifiers to the model.
  let safeSubjectId = ''
  let subjectLabel = ''
  let safeTopicId = ''
  let topicLabel = ''
  try {
    if (subjectId) {
      const result = await service.from('subjects').select('id,name').eq('id', subjectId).eq('is_published', true).maybeSingle()
      if (!result.error && result.data) {
        safeSubjectId = result.data.id
        subjectLabel = redactPersonalData(safeText(result.data.name, 100))
      }
    }
    if (topicId) {
      let query = service.from('topics').select('id,name,subject_id').eq('id', topicId).eq('is_published', true)
      if (safeSubjectId) query = query.eq('subject_id', safeSubjectId)
      const result = await query.maybeSingle()
      if (!result.error && result.data) {
        safeTopicId = result.data.id
        topicLabel = redactPersonalData(safeText(result.data.name, 140))
        if (!safeSubjectId) {
          safeSubjectId = result.data.subject_id
          const subjectResult = await service.from('subjects').select('name').eq('id', safeSubjectId).eq('is_published', true).maybeSingle()
          if (!subjectResult.error && subjectResult.data) subjectLabel = redactPersonalData(safeText(subjectResult.data.name, 100))
        }
      }
    }
  } catch {
    // Labels are optional; do not use raw client IDs as prompt context.
  }

  // Retrieve only one published lesson. Do not fetch student profiles, attempt history,
  // auth email, password or unrelated rows for an AI call.
  let lesson: { id: string; title: string; body: string; subject_id: string; topic_id: string } | null = null
  try {
    if (lessonId) {
      const result = await service.from('lessons').select('id,title,body,subject_id,topic_id').eq('id', lessonId).eq('status', 'published').maybeSingle()
      if (!result.error && result.data && (!safeSubjectId || result.data.subject_id === safeSubjectId) && (!safeTopicId || result.data.topic_id === safeTopicId)) lesson = result.data
    }
    if (!lesson && safeTopicId) {
      let query = service.from('lessons').select('id,title,body,subject_id,topic_id').eq('topic_id', safeTopicId).eq('status', 'published')
      if (safeSubjectId) query = query.eq('subject_id', safeSubjectId)
      const result = await query.order('updated_at', { ascending: false }).limit(1).maybeSingle()
      if (!result.error && result.data) lesson = result.data
    }
    if (!lesson && safeSubjectId) {
      const result = await service.from('lessons').select('id,title,body,subject_id,topic_id').eq('subject_id', safeSubjectId).eq('status', 'published').order('updated_at', { ascending: false }).limit(1).maybeSingle()
      if (!result.error && result.data) lesson = result.data
    }
  } catch {
    // Context is optional; the tutor still has a safe fallback if content lookup fails.
  }

  const lessonTitle = lesson ? redactPersonalData(safeText(lesson.title, 180)) : null
  const context = lesson ? redactPersonalData(safeText(lesson.body, MAX_CONTEXT_CHARS)) : ''
  const apiKey = Deno.env.get('GEMINI_API_KEY')
  const model = (Deno.env.get('GEMINI_MODEL') ?? 'gemini-2.5-flash').trim()
  if (!apiKey) return jsonResponse(fallbackReply(lessonTitle, 'unavailable'), 200, headers)

  const prompt = [
    'You are a patient, precise JAMB UTME tutor. Teach the reasoning, not just the answer.',
    'Use the supplied published lesson context when relevant. If it does not answer the question, say what is uncertain rather than inventing syllabus facts.',
    'Do not claim a question is an official past question. Do not ask for identifying information. Keep the answer clear for a Nigerian secondary-school learner.',
    'Return only JSON with this exact shape: {"answer":"short explanation","steps":["step 1","step 2"],"checkQuestion":"one check-for-understanding question"}.',
    'Use at most five steps. Keep the complete response concise.',
    `Subject: ${subjectLabel || 'not specified'}`,
    `Topic: ${topicLabel || 'not specified'}`,
    lessonTitle ? `Published lesson title: ${lessonTitle}` : 'No matching published lesson was found.',
    context ? `Published lesson excerpt:\n${context}` : '',
    `Student question:\n${question}`,
  ].filter(Boolean).join('\n\n')

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 18000)
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.35, maxOutputTokens: MAX_OUTPUT_TOKENS, responseMimeType: 'application/json' },
          safetySettings: [
            { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
            { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
            { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
            { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_MEDIUM_AND_ABOVE' },
          ],
        }),
      })
      if (!response.ok) {
        // Do not forward provider text, headers, prompts or credentials to the browser.
        const reason = response.status === 429 ? 'quota' : 'unavailable'
        return jsonResponse(fallbackReply(lessonTitle, reason), 200, headers)
      }
      const providerData = await response.json()
      const text = providerData?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? '').join('') ?? ''
      const reply = parseGeminiReply(text, lessonTitle)
      if (!reply) return jsonResponse(fallbackReply(lessonTitle, 'unavailable'), 200, headers)
      return jsonResponse(reply, 200, headers)
    } finally {
      clearTimeout(timeout)
    }
  } catch {
    return jsonResponse(fallbackReply(lessonTitle, 'unavailable'), 200, headers)
  }
})
