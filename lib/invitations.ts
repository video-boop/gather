export function invitationError(code?: string) {
  if (['email_exists', 'user_already_exists'].includes(code ?? '')) return { status: 409, code: 'account_exists', error: 'This account already exists. Ask the member to sign in or use password recovery. Their existing access is unchanged.' }
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') return { status: 429, code: 'rate_limited', error: 'Too many email requests. Please wait a few minutes before trying again.' }
  if (code === 'email_address_not_authorized') return { status: 400, code: 'email_restricted', error: 'The email provider does not allow invitations to this address. Check your Supabase email delivery configuration.' }
  return { status: 502, code: 'delivery_failed', error: 'The invitation service could not send this email. Please try again later or check email delivery in Supabase.' }
}
export function accountStatus(user: { email_confirmed_at?: string; invited_at?: string }) {
  return user.email_confirmed_at ? 'Confirmed' : user.invited_at ? 'Invited' : 'Unconfirmed'
}
