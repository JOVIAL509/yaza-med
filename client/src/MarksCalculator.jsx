import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BarChart3, BookOpen, Brain, Calculator, CircleHelp, FileText, RotateCcw } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { ASSESSMENT_FIELDS, calculateMarks, validateAssessmentMarks } from './marksCalculator.js';
import './marksCalculator.css';

const EMPTY_MARKS = { midSemester1: '', endSemester1: '', midSemester2: '' };

function targetCopy(target, bestPossibleGrade) {
  if (target.status === 'secured') return 'Already secured, even if you score 0% in End Semester 2.';
  if (target.status === 'impossible') return `Not mathematically achievable. Even 100% in End Semester 2 would give you ${bestPossibleGrade.toFixed(2)}% overall.`;
  return `You need at least ${target.requiredMark.toFixed(2)}% in End Semester 2. Aim for ${target.minimumWholeMark}% if your exam mark is a whole number.`;
}

function resultRemark(results) {
  const pass = results.targets.find(target => target.key === 'pass');
  const distinction = results.targets.find(target => target.key === 'distinction');
  if (distinction.status === 'secured') return 'Outstanding work — you have already reached distinction level. Keep the momentum going.';
  if (pass.status === 'secured' && distinction.status === 'achievable') return `Strong progress — your pass is secured, and distinction is still within reach. Keep aiming high; you need ${distinction.requiredMark.toFixed(2)}% in your final exam.`;
  if (pass.status === 'secured') return 'Well done — your pass is already secured. Keep preparing so you can finish as strongly as possible.';
  if (pass.status === 'achievable') return `You’re making progress, and a pass is still within reach. Stay focused; you need ${pass.requiredMark.toFixed(2)}% in your final exam.`;
  return 'Thank you for checking your standing. Keep learning and speak with your course advisor about the best next steps.';
}

export default function MarksCalculator({ user }) {
  const [marks, setMarks] = useState(EMPTY_MARKS);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const errors = useMemo(() => validateAssessmentMarks(marks), [marks]);
  const hasAllMarks = Object.keys(errors).length === 0;
  const results = useMemo(() => hasAllMarks ? calculateMarks(marks) : null, [hasAllMarks, marks]);
  const bestPossibleGrade = results ? results.completedWeightedMarks + results.remainingContribution : 0;
  const navLinks = [
    { label: 'Dashboard', href: '/dashboard', icon: BarChart3 },
    { label: 'Notes', href: '/learn?type=note', icon: BookOpen },
    { label: 'Practice', href: '/learn?type=practice', icon: CircleHelp },
    { label: 'Yaza-Med AI', href: '/learn?type=ai-quiz', icon: Brain },
    { label: 'Nyani Library', href: '/nyani', icon: FileText },
    { label: 'Marks Calculator', href: '/marks', icon: Calculator, active: true }
  ];

  const updateMark = (name, value) => {
    setMarks(current => ({ ...current, [name]: value }));
    setTouched(current => ({ ...current, [name]: true }));
  };

  const reset = () => {
    setMarks(EMPTY_MARKS);
    setTouched({});
    setSubmitted(false);
  };

  const handleSubmit = event => {
    event.preventDefault();
    setSubmitted(true);
    setTouched({ midSemester1: true, endSemester1: true, midSemester2: true });
  };

  return <main className="workspace marks-workspace">
    <aside className="side-nav marks-side-nav" aria-label="Student navigation">
      <Link to="/dashboard" className="side-brand"><span className="brand-symbol" aria-hidden="true"><span></span><span></span><span></span></span> yaza<span>med</span></Link>
      <small>YOUR SPACE</small>
      {navLinks.map(({ label, href, icon: Icon, active }) => <NavLink key={label} to={href} end={active} className={active ? 'side-active' : undefined}><Icon size={19}/>{label}</NavLink>)}
      <small>ACCOUNT</small>
      <div className="side-user"><span className="user-avatar">{user?.name?.slice(0, 1).toUpperCase()}</span><span><b>{user?.name || 'Student'}</b><small>Student</small></span></div>
    </aside>

    <section className="workspace-main marks-main">
      <div className="marks-breadcrumb"><Link to="/dashboard"><ArrowLeft size={15}/> Dashboard</Link><span> / Marks Calculator</span></div>
      <header className="marks-heading">
        <span className="marks-heading-icon"><Calculator size={22}/></span>
        <div><div className="eyebrow muted">PLAN YOUR NEXT EXAM</div><h1>Marks Calculator</h1><p>See where you stand and what you need in End Semester 2.</p></div>
      </header>

      <div className="marks-layout">
        <section className="marks-panel marks-input-panel" aria-labelledby="completed-assessments-heading">
          <div className="marks-panel-heading"><div><span className="eyebrow muted">YOUR COMPLETED ASSESSMENTS</span><h2 id="completed-assessments-heading">Enter your marks</h2></div><span className="marks-step">3 marks</span></div>
          <p className="marks-instructions" id="marks-input-instructions">Enter each mark as a percentage from 0 to 100. Your results update when all three marks are valid.</p>
          <form noValidate onSubmit={handleSubmit}>
            <div className="marks-input-list">
              {ASSESSMENT_FIELDS.map((field, index) => {
                const error = errors[field.name];
                const showError = Boolean(error && (touched[field.name] || submitted));
                return <div className="marks-field" key={field.name}>
                  <label htmlFor={`mark-${field.name}`}><span className="marks-field-number">0{index + 1}</span><span>{field.label}</span></label>
                  <div className={`marks-input-wrap${showError ? ' has-error' : ''}`}>
                    <input id={`mark-${field.name}`} name={field.name} type="number" min="0" max="100" step="any" inputMode="decimal" autoComplete="off" aria-required="true" aria-invalid={showError} aria-describedby={showError ? `error-${field.name}` : 'marks-input-instructions'} value={marks[field.name]} onChange={event => updateMark(field.name, event.target.value)} placeholder="e.g. 65"/>
                    <span aria-hidden="true">%</span>
                  </div>
                  {showError&&<span className="marks-field-error" id={`error-${field.name}`} role="alert">{error}</span>}
                </div>;
              })}
            </div>
            <div className="marks-form-footer"><span><span className="marks-live-dot"/> Results update automatically</span><button className="button-outline marks-reset" type="button" onClick={reset}><RotateCcw size={15}/> Reset</button></div>
          </form>
        </section>

        <section className="marks-results" aria-labelledby="marks-results-heading" aria-live="polite">
          <div className="marks-results-heading"><div><span className="eyebrow muted">YOUR ANNUAL GRADE</span><h2 id="marks-results-heading">Your targets</h2></div></div>
          {!results ? <div className="marks-empty-result"><span><BarChart3 size={21}/></span><div><b>Add your three completed marks</b><p>We’ll show your weighted points, the minimum End Semester 2 marks for each goal, and projected annual grades.</p></div></div> : <>
            <div className="marks-position-card"><div><span>Your points so far</span></div><strong>{results.completedWeightedMarks.toFixed(2)}<i>%</i></strong></div>
            <p className="marks-result-remark" role="status">{resultRemark(results)}</p>
            <div className="marks-target-grid">
              {results.targets.map(target => <article className={`marks-target-card target-${target.key} status-${target.status}`} key={target.key}>
                <div className="marks-target-top"><span>{target.label} target</span><span className="marks-target-badge">{target.threshold}%</span></div>
                <strong>{target.status === 'secured' ? 'Secured' : target.status === 'impossible' ? 'Out of reach' : `${target.requiredMark.toFixed(2)}%`}</strong>
                <p>{targetCopy(target, bestPossibleGrade)}</p>
              </article>)}
            </div>
            <div className="marks-projection-panel">
              <div className="marks-projection-heading"><div><h3>What-if projections</h3><p>Annual grade at different End Semester 2 marks</p></div><span>{bestPossibleGrade.toFixed(2)}% max possible</span></div>
              <div className="marks-projection-table-wrap"><table className="marks-projection-table"><thead><tr><th scope="col">End Sem 2</th><th scope="col">Projected annual grade</th><th scope="col">Outcome</th></tr></thead><tbody>
                {results.projections.map(projection => {
                  const outcome = projection.annualGrade + 1e-9 >= 75 ? 'Distinction' : projection.annualGrade + 1e-9 >= 50 ? 'Pass' : 'Below pass';
                  return <tr key={projection.endSemester2Mark}><th scope="row">{projection.endSemester2Mark}%</th><td>{projection.annualGrade.toFixed(2)}%</td><td><span className={`marks-outcome outcome-${outcome.toLowerCase().replace(' ', '-')}`}>{outcome}</span></td></tr>;
                })}
              </tbody></table></div>
            </div>
          </>}
        </section>
      </div>

      <div className="marks-help-link"><span>Want to keep studying?</span><Link to="/nyani">Open Nyani Library <ArrowRight size={15}/></Link></div>
    </section>
    <nav className="marks-mobile-nav" aria-label="Quick navigation">
      <NavLink to="/dashboard"><BarChart3 size={19}/><span>Dashboard</span></NavLink>
      <NavLink to="/learn?type=note"><BookOpen size={19}/><span>Notes</span></NavLink>
      <NavLink to="/learn?type=practice"><CircleHelp size={19}/><span>Practice</span></NavLink>
      <NavLink to="/marks"><Calculator size={19}/><span>Marks</span></NavLink>
      <NavLink to="/nyani"><FileText size={19}/><span>Nyani</span></NavLink>
    </nav>
  </main>;
}
