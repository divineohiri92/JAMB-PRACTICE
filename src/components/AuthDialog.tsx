import { useState, type FormEvent } from 'react'
import { ArrowRight, BookOpen, LockKeyhole, X } from 'lucide-react'
import { supabase, supabaseConfigured } from '../lib/supabase'

interface Props { onClose: () => void; signedIn?: boolean }

export function AuthDialog({ onClose }: Props) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(''); setMessage('')
    if (!supabase) { setError('Cloud sign-in is not configured yet. You can keep studying in local mode.'); return }
    if (password.length < 8) { setError('Use a password with at least 8 characters.'); return }
    setBusy(true)
    try {
      if (mode === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim() } } })
        if (authError) throw authError
        if (!data.session) setMessage('Account created. Check your inbox to confirm your email, then sign in here.')
        else onClose()
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (authError) throw authError
        onClose()
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'We couldn’t complete sign-in. Please try again.')
    } finally { setBusy(false) }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="icon-button auth-close" onClick={onClose} aria-label="Close"><X size={19} /></button>
        <div className="auth-logo"><BookOpen size={21} /></div>
        <span className="eyebrow">YOUR LEARNING, SAVED</span>
        <h2 id="auth-title">{mode === 'signin' ? 'Welcome back.' : 'Create your account.'}</h2>
        <p className="auth-description">{supabaseConfigured ? 'Sign in to keep your profile and progress in sync across devices.' : 'Cloud sync is ready to connect when your Supabase project keys are added.'}</p>
        {!supabaseConfigured ? (
          <div className="setup-callout"><LockKeyhole size={18} /><div><strong>Local mode is active</strong><p>Complete your study plan and practice offline. Add the public Supabase URL and anon key to your local environment to enable accounts.</p></div></div>
        ) : (
          <form onSubmit={submit} className="auth-form">
            {mode === 'signup' && <label className="field"><span>Your name</span><input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required /></label>}
            <label className="field"><span>Email address</span><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
            <label className="field"><span>Password <small>At least 8 characters</small></span><input type="password" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} /></label>
            {error && <div className="form-error auth-error">{error}</div>}{message && <div className="form-success">{message}</div>}
            <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'} <ArrowRight size={16} /></button>
            <p className="auth-switch">{mode === 'signin' ? 'New to JAMB 350+?' : 'Already have an account?'} <button type="button" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setMessage('') }}>{mode === 'signin' ? 'Create an account' : 'Sign in'}</button></p>
          </form>
        )}
        <div className="auth-safety"><LockKeyhole size={13} /> Your password is handled by Supabase Auth, never sent to the tutor.</div>
      </section>
    </div>
  )
}
