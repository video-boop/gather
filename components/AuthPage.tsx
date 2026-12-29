'use client'

import { useState } from 'react'
import Image from 'next/image'
import { type CommunitySettings } from '@/lib/community-settings'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import PlatformAttribution from '@/components/PlatformAttribution'

type Panel = 'closed' | 'join' | 'signin'

const ROLES = [
  { value: 'audio_engineer', label: 'Audio Engineer' },
  { value: 'camera_operator', label: 'Camera Operator' },
  { value: 'lighting_designer', label: 'Lighting Designer' },
  { value: 'broadcast_director', label: 'Broadcast Director' },
  { value: 'technical_director', label: 'Technical Director' },
  { value: 'worship_director', label: 'Worship Director' },
  { value: 'avl_volunteer', label: 'AVL Volunteer' },
  { value: 'production_pastor', label: 'Production Pastor' },
  { value: 'other', label: 'Other' },
]

export default function AuthPage({ settings, nextPath = '/dashboard' }: { settings: CommunitySettings; nextPath?: string }) {
  const router = useRouter()
  const supabase = createClient()
  const [panel, setPanel] = useState<Panel>('closed')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [joinSubmitted, setJoinSubmitted] = useState(false)

  const [joinForm, setJoinForm] = useState({
    firstName: '', lastName: '', churchName: '', role: '', email: '', password: '',
  })
  const [signinForm, setSigninForm] = useState({ email: '', password: '' })

  function openPanel(p: Panel) {
    setError('')
    setJoinSubmitted(false)
    setPanel(p)
  }

  function closePanel() {
    setPanel('closed')
    setError('')
    setJoinSubmitted(false)
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: joinForm.email,
      password: joinForm.password,
      options: {
        emailRedirectTo: `${window.location.origin}/callback?next=${encodeURIComponent(nextPath)}`,
        data: {
          first_name: joinForm.firstName,
          last_name: joinForm.lastName,
          church_name: joinForm.churchName,
          role: joinForm.role,
        },
      },
    })

    if (signUpError) {
      setError(signUpError.message)
      setLoading(false)
      return
    }

    if (data.session) {
      router.push(nextPath)
    } else {
      setJoinForm(form => ({ ...form, password: '' }))
      setJoinSubmitted(true)
      setLoading(false)
    }
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: signinForm.email,
      password: signinForm.password,
    })

    if (signInError) {
      setError(signInError.message)
      setLoading(false)
      return
    }

    router.push(nextPath)
  }

  const isOpen = panel !== 'closed'

  return (
    <>
      {/* Center stage */}
      <div style={{
        position: 'relative',
        zIndex: 1,
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem',
      }}>
        {settings.logo_url ? <img src={settings.logo_url} alt={settings.community_name} style={{ width: 'min(320px, 72vw)', height: 'auto' }} /> : <Image
          src="/assets/gather-logo-white.png"
          alt={settings.community_name}
          width={320}
          height={80}
          style={{ width: 'min(320px, 72vw)', height: 'auto', opacity: 0, animation: 'fadeUp 0.7s ease forwards 0.1s' }}
          priority
        />}

        <p style={{
          fontWeight: 300,
          fontStyle: 'italic',
          fontSize: 'clamp(14px, 2vw, 16px)',
          color: 'var(--grey)',
          letterSpacing: '0.08em',
          marginTop: 20,
          opacity: 0,
          animation: 'fadeUp 0.7s ease forwards 0.35s',
        }}>
          {settings.tagline}
        </p>

        <Link href="/community-info" style={{ marginTop: 16 }}>Community guidelines & contact</Link>
        <div style={{ display: 'flex', gap: 12, marginTop: 36, opacity: 0, animation: 'fadeUp 0.7s ease forwards 0.55s' }}>
          <button className="btn btn-primary" onClick={() => openPanel('join')}>
            Join the Community
          </button>
          <button className="btn btn-ghost" onClick={() => openPanel('signin')}>
            Sign In
          </button>
        </div>

        <p style={{
          fontSize: 12,
          color: 'rgba(255,255,255,0.28)',
          marginTop: 16,
          letterSpacing: '0.03em',
          opacity: 0,
          animation: 'fadeUp 0.7s ease forwards 0.7s',
        }}>
          Free to join · No credit card required
        </p>
        <PlatformAttribution communityName={settings.community_name} platformName={settings.platform_name} platformUrl={settings.platform_url} visible={settings.show_platform_attribution} />
      </div>

      {/* Tier strip */}
      <div style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        padding: '14px 24px',
        background: 'rgba(8,8,8,0.85)',
        borderTop: '0.5px solid var(--border)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        zIndex: 1,
        opacity: 0,
        animation: 'fadeUp 0.6s ease forwards 1s',
      }}>
        {['Free', 'Community', 'Training', 'Mentorship'].map((tier, i) => (
          <div key={tier} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {i > 0 && <span style={{ color: 'rgba(255,255,255,0.12)', fontSize: 10 }}>·</span>}
            <span style={{
              fontSize: 11,
              fontWeight: 500,
              letterSpacing: '0.06em',
              padding: '5px 14px',
              borderRadius: 20,
              border: `0.5px solid ${tier === 'Free' ? 'var(--purple)' : 'var(--border)'}`,
              color: tier === 'Free' ? 'var(--purple)' : 'var(--grey)',
            }}>
              {tier}
            </span>
          </div>
        ))}
      </div>

      {/* Overlay */}
      <div
        onClick={closePanel}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 20,
          background: 'rgba(0,0,0,0.7)',
          opacity: isOpen ? 1 : 0,
          pointerEvents: isOpen ? 'all' : 'none',
          transition: 'opacity 0.3s ease',
        }}
      />

      {/* Slide-up panel */}
      <div style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        background: 'var(--dark)',
        borderTop: '0.5px solid var(--border)',
        borderRadius: '12px 12px 0 0',
        padding: '32px 28px 40px',
        transform: isOpen ? 'translateY(0)' : 'translateY(100%)',
        transition: 'transform 0.4s cubic-bezier(0.32, 0.72, 0, 1)',
        zIndex: 21,
        maxHeight: '92vh',
        overflowY: 'auto',
      }}>
        <button
          onClick={closePanel}
          style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', color: 'var(--grey)', fontSize: 20, cursor: 'pointer', padding: '4px 8px', lineHeight: 1 }}
        >
          ×
        </button>

        <div style={{ width: 36, height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.15)', margin: '0 auto 24px' }} />

        {panel === 'join' && joinSubmitted && (
          <div style={{ maxWidth: 480, margin: '0 auto' }} role="status">
            <p className="font-display" style={{ fontSize: 28, letterSpacing: '0.04em', marginBottom: 12 }}>CONTINUE TO YOUR ACCOUNT</p>
            <p style={{ color: 'var(--grey)', lineHeight: 1.6 }}>
              If this is a new account, check your email for a confirmation link. If you accepted an invitation or already have an account, a new confirmation email may not be sent.
            </p>
            <p style={{ color: 'var(--grey)', lineHeight: 1.6, marginTop: 12 }}>
              Once your email is confirmed, sign in below. If you have not set a password, use the password reset link.
            </p>
            <button type="button" className="btn btn-primary btn-full" style={{ marginTop: 24, padding: 15 }} onClick={() => {
              setSigninForm(form => ({ ...form, email: joinForm.email }))
              openPanel('signin')
            }}>Sign in →</button>
            <p style={{ textAlign: 'center', marginTop: 20 }}><Link href="/forgot-password">Set or reset your password</Link></p>
          </div>
        )}

        {panel === 'join' && !joinSubmitted && (
          <form onSubmit={handleJoin} style={{ maxWidth: 480, margin: '0 auto' }}>
            <p className="font-display" style={{ fontSize: 28, letterSpacing: '0.04em', marginBottom: 6 }}>JOIN THE COMMUNITY</p>
            <p style={{ fontSize: 13, color: 'var(--grey)', marginBottom: 28, lineHeight: 1.5 }}>
              Create your account and get access to {settings.community_name}.
            </p>

            <div className="form-row">
              <div className="form-group">
                <label>First Name</label>
                <input type="text" placeholder="First name" value={joinForm.firstName}
                  onChange={e => setJoinForm(f => ({ ...f, firstName: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label>Last Name</label>
                <input type="text" placeholder="Maitland" value={joinForm.lastName}
                  onChange={e => setJoinForm(f => ({ ...f, lastName: e.target.value }))} required />
              </div>
            </div>

            <div className="form-group">
              <label>Church Name</label>
              <input type="text" placeholder="Your church or organization" value={joinForm.churchName}
                onChange={e => setJoinForm(f => ({ ...f, churchName: e.target.value }))} />
            </div>

            <div className="form-group">
              <label>Your Role</label>
              <select value={joinForm.role} onChange={e => setJoinForm(f => ({ ...f, role: e.target.value }))} required>
                <option value="">Select your role...</option>
                {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label>Email</label>
              <input type="email" placeholder="you@church.com" value={joinForm.email}
                onChange={e => setJoinForm(f => ({ ...f, email: e.target.value }))} required />
            </div>

            <div className="form-group">
              <label>Password</label>
              <input type="password" placeholder="Minimum 8 characters" value={joinForm.password}
                onChange={e => setJoinForm(f => ({ ...f, password: e.target.value }))} required minLength={8} />
            </div>

            {error && <p className="form-error">{error}</p>}

            <button type="submit" className="btn btn-primary btn-full" style={{ marginTop: 8, padding: 15 }} disabled={loading}>
              {loading ? <span className="spinner" /> : 'Join Free →'}
            </button>

            <p style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: 'var(--grey)' }}>
              Already have an account?{' '}
              <a onClick={() => openPanel('signin')} style={{ color: 'var(--purple)', cursor: 'pointer' }}>Sign in</a>
            </p>
            <p style={{ textAlign: 'center', marginTop: 8, fontSize: 12, color: 'var(--grey)' }}>
              Invited by an admin? Use the invitation link in your email to finish joining.
            </p>
          </form>
        )}

        {panel === 'signin' && (
          <form onSubmit={handleSignIn} style={{ maxWidth: 480, margin: '0 auto' }}>
            <p className="font-display" style={{ fontSize: 28, letterSpacing: '0.04em', marginBottom: 6 }}>WELCOME BACK</p>
            <p style={{ fontSize: 13, color: 'var(--grey)', marginBottom: 28, lineHeight: 1.5 }}>
              Sign in to your {settings.community_name} account.
            </p>

            <div className="form-group">
              <label>Email</label>
              <input type="email" placeholder="you@church.com" value={signinForm.email}
                onChange={e => setSigninForm(f => ({ ...f, email: e.target.value }))} required />
            </div>

            <div className="form-group">
              <label>Password</label>
              <input type="password" placeholder="Your password" value={signinForm.password}
                onChange={e => setSigninForm(f => ({ ...f, password: e.target.value }))} required />
            </div>

            {error && <p className="form-error">{error}</p>}

            <button type="submit" className="btn btn-primary btn-full" style={{ marginTop: 8, padding: 15 }} disabled={loading}>
              {loading ? <span className="spinner" /> : 'Sign In →'}
            </button>

            <p style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: 'var(--grey)' }}>
              Don&apos;t have an account?{' '}
              <a onClick={() => openPanel('join')} style={{ color: 'var(--purple)', cursor: 'pointer' }}>Join for free</a>
              <br /><Link href="/forgot-password" style={{ color: 'var(--purple)' }}>Forgot your password?</Link>
            </p>
          </form>
        )}
      </div>
    </>
  )
}
