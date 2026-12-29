// Do not expose provider messages, request bodies, tokens, or member content.
export function aiDiagnostic(error: unknown) {
  const e = error && typeof error === 'object' ? error as Record<string, unknown> : {}
  const message = typeof e.message === 'string' ? e.message.toLowerCase() : ''
  const status = typeof e.statusCode === 'number' ? e.statusCode : null
  const kind = typeof e.name === 'string' && /^Gateway[A-Za-z]+Error$/.test(e.name) ? e.name : 'GenerationError'
  const reason = /free.tier|restrictedmodel|paid credits.*access|access.*paid credits/.test(message) ? 'free_tier_model_restriction'
    : /credit.?card|payment method|verify.*account|account.*verif/.test(message) ? 'account_verification'
    : /credit|balance|billing|fund/.test(message) ? 'billing'
    : /region|country|territor/.test(message) ? 'region'
    : /policy|allowlist|routing rule|blocked/.test(message) ? 'policy'
    : /api.?key|authenticat|oidc|token/.test(message) ? 'authentication'
    : /permission|access|forbidden/.test(message) ? 'access'
    : /model.*not.*found|model.*unavailable/.test(message) ? 'model'
    : 'unknown'
  const generationId = typeof e.generationId === 'string' && /^gen_[A-Za-z0-9_-]{1,100}$/.test(e.generationId) ? e.generationId : null
  return { kind, status, reason, generationId }
}
