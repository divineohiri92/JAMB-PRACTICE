import { BookOpenCheck, Brain, ChartNoAxesColumnIncreasing, CircleHelp, ClipboardList, GraduationCap, Home, Layers3, ListChecks, LogOut, Menu, Settings2, Sparkles, WifiOff, X } from 'lucide-react'

export type Page = 'home' | 'syllabus' | 'learn' | 'practice' | 'progress' | 'tutor' | 'content'
interface Props {
  page: Page
  onNavigate: (page: Page) => void
  name: string
  course: string
  online: boolean
  isAdmin: boolean
  onAuth: () => void
  onProfile: () => void
  onSignOut: () => void
  isSignedIn: boolean
  mobileOpen: boolean
  setMobileOpen: (open: boolean) => void
}

const mainLinks: { id: Page; label: string; icon: typeof Home; subtitle: string }[] = [
  { id: 'home', label: 'Home', icon: Home, subtitle: 'Your study desk' },
  { id: 'syllabus', label: 'Syllabus', icon: ClipboardList, subtitle: 'Your JAMB year map' },
  { id: 'learn', label: 'Learn', icon: BookOpenCheck, subtitle: 'Lessons & notes' },
  { id: 'practice', label: 'CBT practice', icon: ListChecks, subtitle: 'Test your recall' },
]
const journeyLinks: { id: Page; label: string; icon: typeof Home; subtitle: string }[] = [
  { id: 'progress', label: 'My progress', icon: ChartNoAxesColumnIncreasing, subtitle: 'Patterns & mastery' },
  { id: 'tutor', label: 'AI study buddy', icon: Sparkles, subtitle: 'Ask for an explanation' },
]
const mobileLinks: { id: Page; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home }, { id: 'syllabus', label: 'Syllabus', icon: ClipboardList },
  { id: 'learn', label: 'Learn', icon: BookOpenCheck }, { id: 'practice', label: 'Practice', icon: ListChecks },
  { id: 'progress', label: 'Progress', icon: ChartNoAxesColumnIncreasing }, { id: 'tutor', label: 'Tutor', icon: Sparkles },
]

export function Sidebar(props: Props) {
  const { page, onNavigate, name, course, online, isAdmin, onAuth, onProfile, onSignOut, isSignedIn, mobileOpen, setMobileOpen } = props
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'S'
  function link(id: Page, label: string, icon: typeof Home, subtitle?: string) {
    const Icon = icon
    return <button key={id} className={`nav-link ${page === id ? 'active' : ''}`} onClick={() => { onNavigate(id); setMobileOpen(false) }}>
      <span className="nav-icon"><Icon size={18} strokeWidth={1.8} /></span><span className="nav-link-copy"><strong>{label}</strong>{subtitle && <small>{subtitle}</small>}</span>{page === id && <span className="nav-active-dot" />}
    </button>
  }
  return <>
    {mobileOpen && <button className="mobile-nav-scrim" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}
    <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <div className="sidebar-brand"><span className="brand-mark"><BookOpenCheck size={19} /></span><span>JAMB <b>350+</b></span><button className="icon-button sidebar-mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={18} /></button></div>
      <div className="sidebar-profile" role="button" tabIndex={0} onClick={onProfile} onKeyDown={(event) => { if (event.key === 'Enter') onProfile() }}>
        <span className="profile-avatar">{initials}</span><span className="sidebar-profile-copy"><b>{name || 'Your study plan'}</b><small>{course || 'Set your goal'}</small></span><Settings2 size={15} className="profile-settings-icon" />
      </div>
      <div className="nav-section-label">YOUR STUDY DESK</div>
      <nav className="sidebar-nav" aria-label="Main navigation">{mainLinks.map((item) => link(item.id, item.label, item.icon, item.subtitle))}</nav>
      <div className="nav-section-label nav-section-spaced">YOUR JOURNEY</div>
      <nav className="sidebar-nav" aria-label="Progress and tutor">{journeyLinks.map((item) => link(item.id, item.label, item.icon, item.subtitle))}</nav>
      {isAdmin && <><div className="nav-section-label nav-section-spaced">MANAGE CONTENT</div><nav className="sidebar-nav">{link('content', 'Content studio', Layers3, 'Questions & lessons')}</nav></>}
      <div className="sidebar-bottom">
        <div className={`connection-card ${online ? 'is-online' : 'is-offline'}`}><span className="connection-indicator" />{online ? 'Ready to sync' : <><WifiOff size={14} /> Offline mode</>}<span className="connection-subline">{online ? 'Your progress is up to date' : 'Saved on this device'}</span></div>
        <button className="sidebar-bottom-link" onClick={onProfile}><GraduationCap size={16} /> Study preferences</button>
        {isSignedIn ? <button className="sidebar-bottom-link" onClick={onSignOut}><LogOut size={16} /> Sign out</button> : <button className="sidebar-bottom-link" onClick={onAuth}><CircleHelp size={16} /> Save progress to cloud <span className="new-badge">optional</span></button>}
        <div className="sidebar-footer">Made for your next big step <Brain size={14} /></div>
      </div>
    </aside>
    <div className="mobile-topbar"><button className="icon-button mobile-menu-button" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={20} /></button><div className="brand-lockup"><span className="brand-mark"><BookOpenCheck size={17} /></span><span>JAMB <b>350+</b></span></div><span className={`mobile-status-dot ${online ? '' : 'offline'}`} title={online ? 'Online' : 'Offline'} /></div>
    <nav className="mobile-bottom-nav" aria-label="Quick navigation">
      {(isAdmin ? [...mobileLinks, { id: 'content' as Page, label: 'Studio', icon: Layers3 }] : mobileLinks).map(({ id, label, icon: Icon }) =>
        <button key={id} onClick={() => onNavigate(id)} className={`mobile-nav-item ${page === id ? 'active' : ''}`}><Icon size={18} strokeWidth={1.8} /><span>{label}</span></button>
      )}
    </nav>
  </>
}
