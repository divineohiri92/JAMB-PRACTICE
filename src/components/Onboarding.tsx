import { useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, Check, Clock3, GraduationCap, Moon, Sun, Target } from 'lucide-react'
import { courses, subjects } from '../data/learning'
import { getExamYearOptions, getUpcomingJambYear, withSelectedExamYear } from '../lib/examYear'
import type { ExperienceLevel, StudentProfile } from '../types'

export type ProfileDraft = Omit<StudentProfile, 'id' | 'updatedAt'>

interface Props {
  initial?: StudentProfile | null
  onSave: (profile: ProfileDraft) => Promise<void>
  onCancel?: () => void
  saving?: boolean
  isDark: boolean
  onToggleTheme: () => void
}

const defaultSubjects = ['english', 'mathematics', 'physics', 'chemistry']

export function Onboarding({ initial, onSave, onCancel, saving = false, isDark, onToggleTheme }: Props) {
  const [step, setStep] = useState(1)
  const [name, setName] = useState(initial?.displayName ?? '')
  const [course, setCourse] = useState(initial?.course ?? 'Medicine & Surgery')
  const [otherCourse, setOtherCourse] = useState('')
  const [institution, setInstitution] = useState(initial?.institution ?? '')
  const [experience, setExperience] = useState<ExperienceLevel>(initial?.experienceLevel ?? 'beginner')
  const [selected, setSelected] = useState<string[]>(initial?.subjects ?? defaultSubjects)
  const [examYear, setExamYear] = useState(initial?.examYear ?? getUpcomingJambYear())
  const examYearOptions = withSelectedExamYear(getExamYearOptions(), initial?.examYear)
  const [targetScore, setTargetScore] = useState(initial?.targetScore ?? 350)
  const [dailyStudyMinutes, setDailyStudyMinutes] = useState(initial?.dailyStudyMinutes ?? 60)
  const [error, setError] = useState('')

  function toggleSubject(id: string) {
    if (id === 'english') return
    setSelected((current) => current.includes(id)
      ? current.filter((subject) => subject !== id)
      : current.length < 4 ? [...current, id] : current)
    setError('')
  }

  async function submit() {
    if (selected.length !== 4 || !selected.includes('english')) {
      setError('Choose exactly four subjects, including Use of English.')
      setStep(2)
      return
    }
    await onSave({
      displayName: name.trim(), course: course === 'Other' ? otherCourse.trim() : course,
      institution: institution.trim(), subjects: selected, examYear, targetScore, dailyStudyMinutes, experienceLevel: experience,
    })
  }

  return (
    <div className="onboarding-backdrop">
      <div className="onboarding-shell">
        <div className="onboarding-brand">
          <div className="brand-lockup"><span className="brand-mark"><BookOpen size={20} /></span><span>JAMB <b>350+</b></span></div>
          <div className="onboarding-brand-actions">
            <button className="header-icon-button theme-toggle-button" onClick={onToggleTheme} title={`Switch to ${isDark ? 'light' : 'dark'} mode`} aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`} aria-pressed={isDark}>{isDark ? <Sun size={17} /> : <Moon size={17} />}</button>
            {onCancel && <button className="icon-button onboarding-close" onClick={onCancel} aria-label="Close profile setup">×</button>}
          </div>
        </div>
        <div className="onboarding-progress"><span style={{ width: `${step * 50}%` }} /></div>
        <div className="onboarding-content">
          <div className="onboarding-step-label">YOUR PERSONAL STUDY PLAN <span>0{step} / 02</span></div>
          {step === 1 ? (
            <>
              <h1>Let’s make this<br /><em>your</em> journey.</h1>
              <p className="onboarding-intro">A little context helps us build a plan that fits your goal, your course and the way you learn.</p>
              <div className="form-grid onboarding-fields">
                <label className="field full-field"><span>Your name</span><input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="What should we call you?" /></label>
                <label className="field"><span>Course you’re aiming for</span><select value={course} onChange={(event) => setCourse(event.target.value)}>{courses.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label className="field"><span>Preferred institution</span><input value={institution} onChange={(event) => setInstitution(event.target.value)} placeholder="e.g. University of Lagos" /></label>
                {course === 'Other' && <label className="field full-field"><span>Your intended course</span><input value={otherCourse} onChange={(event) => setOtherCourse(event.target.value)} placeholder="Tell us what you want to study" /></label>}
              </div>
              <div className="experience-heading"><span className="field-label">Where are you starting from?</span><span className="soft-note">You can change this anytime</span></div>
              <div className="experience-options">
                <button className={`experience-card ${experience === 'beginner' ? 'selected' : ''}`} onClick={() => setExperience('beginner')} type="button">
                  <span className="experience-icon warm"><BookOpen size={20} /></span><span className="experience-copy"><strong>Beginner</strong><small>Teach me from the foundations, one idea at a time.</small></span>{experience === 'beginner' && <Check size={17} className="selected-check" />}
                </button>
                <button className={`experience-card ${experience === 'advanced' ? 'selected' : ''}`} onClick={() => setExperience('advanced')} type="button">
                  <span className="experience-icon cool"><Target size={20} /></span><span className="experience-copy"><strong>Advanced</strong><small>I know the basics. Give me focused CBT practice.</small></span>{experience === 'advanced' && <Check size={17} className="selected-check" />}
                </button>
              </div>
              {error && <p className="form-error">{error}</p>}
              <button className="button button-primary onboarding-next" onClick={() => { if (!name.trim()) { setError('Add your name to continue.'); return } if (course === 'Other' && !otherCourse.trim()) { setError('Add the course you’re aiming for.'); return } setError(''); setStep(2) }}>
                Choose my subjects <ArrowRight size={17} />
              </button>
            </>
          ) : (
            <>
              <h1>Set your<br /><em>starting line.</em></h1>
              <p className="onboarding-intro">Choose your exam cycle and four subjects. Your syllabus checklist, practice and offline pack will follow this plan.</p>
              <div className="exam-year-selection"><span className="experience-icon cool"><CalendarDays size={18} /></span><span className="exam-year-copy"><strong>JAMB exam year</strong><small>Pick the cycle you’re preparing for</small></span><label className="exam-year-select"><span className="sr-only">JAMB exam year</span><select value={examYear} onChange={(event) => setExamYear(Number(event.target.value))}>{examYearOptions.map((year) => <option value={year} key={year}>JAMB {year}</option>)}</select></label></div>
              <div className="subject-picker-heading"><span className="field-label">Your four UTME subjects</span><span className={`subject-count ${selected.length === 4 ? 'complete' : ''}`}>{selected.length} of 4 selected</span></div>
              <div className="subject-picker">
                {subjects.map((subject) => {
                  const isSelected = selected.includes(subject.id)
                  return <button key={subject.id} type="button" className={`subject-chip ${isSelected ? 'selected' : ''}`} onClick={() => toggleSubject(subject.id)} aria-pressed={isSelected}>
                    <span className={`subject-dot dot-${subject.color}`} />{subject.name}{subject.id === 'english' && <span className="required-tag">required</span>}{isSelected && <Check size={15} />}
                  </button>
                })}
              </div>
              <div className="goal-controls">
                <div className="goal-control-card">
                  <div className="goal-control-top"><span className="experience-icon cool"><Target size={18} /></span><div><strong>Target UTME score</strong><small>Set a goal worth working toward</small></div><b className="goal-value">{targetScore}</b></div>
                  <input aria-label="Target UTME score" className="range-input" type="range" min="200" max="400" step="5" value={targetScore} onChange={(event) => setTargetScore(Number(event.target.value))} />
                  <div className="range-ends"><span>200</span><span>350+</span><span>400</span></div>
                </div>
                <div className="goal-control-card">
                  <div className="goal-control-top"><span className="experience-icon warm"><Clock3 size={18} /></span><div><strong>Time you can study daily</strong><small>We’ll keep your plan realistic</small></div><b className="goal-value">{dailyStudyMinutes >= 60 ? `${Math.floor(dailyStudyMinutes / 60)}h${dailyStudyMinutes % 60 ? ` ${dailyStudyMinutes % 60}m` : ''}` : `${dailyStudyMinutes}m`}</b></div>
                  <input aria-label="Daily study time in minutes" className="range-input warm-range" type="range" min="15" max="240" step="15" value={dailyStudyMinutes} onChange={(event) => setDailyStudyMinutes(Number(event.target.value))} />
                  <div className="range-ends"><span>15 min</span><span>2 hours</span><span>4 hours</span></div>
                </div>
              </div>
              {error && <p className="form-error">{error}</p>}
              <div className="onboarding-actions"><button className="button button-quiet" type="button" onClick={() => setStep(1)}><ArrowLeft size={16} /> Back</button><button className="button button-primary" type="button" disabled={saving || selected.length !== 4} onClick={submit}>{saving ? 'Saving your plan…' : 'Build my study plan'} <ArrowRight size={17} /></button></div>
            </>
          )}
          <div className="privacy-note"><GraduationCap size={15} /><span>Your plan is yours. We only use these details to personalise your learning.</span></div>
        </div>
      </div>
      <div className="onboarding-art" aria-hidden="true"><div className="art-circle circle-one" /><div className="art-circle circle-two" /><div className="art-card"><div className="art-card-icon"><BookOpen size={25} /></div><span>ONE STEP<br />AT A TIME</span><div className="art-lines"><i /><i /><i /></div><div className="art-check"><Check size={14} /></div></div><div className="art-caption">Good progress is built<br />one session at a time.</div></div>
    </div>
  )
}
