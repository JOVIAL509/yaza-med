import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ArrowRight, BookOpen, Brain, Calculator, Check, FileText, LoaderCircle, RotateCcw, Sparkles, Upload } from 'lucide-react';
import { api } from './api.js';

const ACCEPTED_FILES = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.odt,.odp,.ods,.odg,.rtf,.epub,.txt,.md,.csv,.html,.htm,.tex,.json,.xml,.png,.jpg,.jpeg,.webp,.gif';
const MAX_FILE_SIZE = 15 * 1024 * 1024;
const MAX_QUESTIONS = 30;
const MAX_SHORT_ANSWERS = 3;
const emptyShortAnswers=()=>Array.from({length:MAX_SHORT_ANSWERS},()=>({}));
function questionParts(prompt){
  const markers=[...prompt.matchAll(/\(([a-z])\)\s*/gi)];
  if(!markers.length)return [{label:'a',text:prompt}];
  return markers.map((match,index)=>({label:match[1].toLowerCase(),text:prompt.slice(match.index+match[0].length,markers[index+1]?.index??prompt.length).trim()}));
}

export default function AiQuiz({user}) {
  const location = useLocation();
  const fileInput = useRef(null);
  const resultsRef = useRef(null);
  const [file,setFile]=useState(null);
  const [dragging,setDragging]=useState(false);
  const [quiz,setQuiz]=useState(null);
  const [answers,setAnswers]=useState({});
  const [shortAnswers,setShortAnswers]=useState(emptyShortAnswers);
  const [result,setResult]=useState(null);
  const [loading,setLoading]=useState(false);
  const [submitting,setSubmitting]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{if(result)resultsRef.current?.scrollIntoView({behavior:'smooth',block:'start'});},[result]);

  const chooseFile=nextFile=>{
    setError('');
    if(!nextFile)return;
    if(nextFile.size>MAX_FILE_SIZE){setError('Handouts must be 15 MB or smaller.');return;}
    setFile(nextFile);
    setQuiz(null);
    setAnswers({});
    setShortAnswers(emptyShortAnswers());
    setResult(null);
  };

  const generate=async()=>{
    if(!file)return;
    setLoading(true);
    setError('');
    try{
      const formData=new FormData();
      formData.append('file',file);
      const {data}=await api.post('/ai-quiz/generate',formData,{timeout:180000});
      setQuiz(data);
      setAnswers({});
      setShortAnswers(emptyShortAnswers());
      setResult(null);
    }catch(e){
      setError(e.response?.data?.message||(e.code==='ECONNABORTED'?'Quiz generation took too long. Please try a smaller document.':e.response?'Yaza-Med AI could not create this quiz. Please try again.':'Could not reach the Yaza Med API. Please try again when the server is online.'));
    }finally{
      setLoading(false);
    }
  };

  const submit=async()=>{
    if(!quiz)return;
    setSubmitting(true);
    setError('');
    try{
      const {data}=await api.post('/ai-quiz/submit',{
        quizToken:quiz.quizToken,
        answers:quiz.questions.map((_,index)=>answers[index]),
        shortAnswers:shortAnswers.map(parts=>Object.entries(parts).map(([label,value])=>`(${label}) ${value}`).join('\n').slice(0,5000))
      });
      setResult(data);
    }catch(e){
      setError(e.response?.data?.message||'Could not score this quiz. Please try again.');
    }finally{
      setSubmitting(false);
    }
  };

  const reset=()=>{
    setFile(null);
    setQuiz(null);
    setAnswers({});
    setShortAnswers(emptyShortAnswers());
    setResult(null);
    setError('');
    if(fileInput.current)fileInput.current.value='';
  };

  const completedAnswers=Object.keys(answers).length+shortAnswers.filter(parts=>Object.values(parts).some(answer=>answer.trim())).length;
  const totalAnswers=MAX_QUESTIONS+MAX_SHORT_ANSWERS;
  return <main className="workspace">
    <aside className="side-nav">
      <Link className="side-brand" to="/dashboard">yaza<span>med</span></Link>
      <small>YOUR SPACE</small>
      <NavLink to="/dashboard"><BookOpen size={17}/> Dashboard</NavLink>
      <Link to="/learn?type=note" className={location.pathname === '/learn' && new URLSearchParams(location.search).get('type') === 'note' ? 'side-active' : undefined}><BookOpen size={17}/> Notes</Link>
      <Link to="/learn?type=ai-quiz" className={location.pathname === '/learn' && new URLSearchParams(location.search).get('type') === 'ai-quiz' ? 'side-active' : undefined}><Sparkles size={17}/> Yaza-Med AI</Link>
      <Link to="/learn?type=practice" className={location.pathname === '/learn' && new URLSearchParams(location.search).get('type') === 'practice' ? 'side-active' : undefined}><Brain size={17}/> Practice</Link>
      <NavLink to="/nyani"><Sparkles size={17}/> Nyani Library</NavLink>
      <NavLink to="/marks"><Calculator size={17}/> Marks Calculator</NavLink>
      <small>ACCOUNT</small>
      <div className="side-user"><span className="user-avatar">{user.name?.slice(0,1).toUpperCase()}</span><span><b>{user.name}</b><small>Student</small></span></div>
    </aside>
    <section className="workspace-main learn-main ai-quiz-main">
      <div className="learn-heading"><div className="eyebrow muted">EXAMINER-STYLE ASSESSMENT</div><h1>Yaza-Med AI<i>.</i></h1><p>Upload study material for 30 original multiple-choice questions and 3 structured short-answer questions.</p></div>
      {error&&<div className="error-message" role="alert">{error}</div>}
      {!quiz&&<section className={`ai-upload-panel ${dragging?'is-dragging':''}`} onDragOver={event=>{event.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={event=>{event.preventDefault();setDragging(false);chooseFile(event.dataTransfer.files?.[0]);}}>
        <input ref={fileInput} type="file" accept={ACCEPTED_FILES} hidden onChange={event=>chooseFile(event.target.files?.[0])}/>
        <div className="ai-upload-icon"><Upload size={23}/></div>
        <h2>{file?'Study material ready':'Drop your study material here'}</h2>
        <p>{file?file.name:'Upload your course material and turn it into a focused practice session.'}</p>
        <button className="button-outline" onClick={()=>file?reset():fileInput.current?.click()}>{file?'Choose a different file':'Browse files'} <ArrowRight size={14}/></button>
        <small>PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, OpenDocument, EPUB, RTF, TXT, Markdown, CSV, JSON, XML, HTML, and PNG/JPG/WEBP/GIF · 15 MB max</small>
        {file&&<button className="button-primary ai-generate-button" disabled={loading} onClick={generate}>{loading?<><LoaderCircle className="ai-spinner" size={16}/> Building your quiz…</>:<>Create my quiz <Sparkles size={15}/></>}</button>}
      </section>}
      {quiz&&!result&&<div className="ai-quiz-content">
        <div className="ai-quiz-toolbar">
          <div><span className="material-type">HANDOUT</span><b><FileText size={15}/>{quiz.fileName}</b>{quiz.cacheHit&&<span className="ai-cache-note"><Check size={13}/> Reused saved questions</span>}</div>
          <span>{completedAnswers} / {totalAnswers} answered</span>
        </div>
        <section className="ai-question-section"><div className="ai-section-title"><span>01</span><div><h2>Multiple choice</h2><p>Choose the best answer for each question.</p></div><b>30 QUESTIONS</b></div>
          {quiz.questions.map((question,index)=><article className="ai-question-card" key={index}>
            <div className="ai-question-number">QUESTION {String(index+1).padStart(2,'0')}</div>
            <h3>{question.prompt}</h3>
            <div className="ai-option-list">{question.options.map((option,optionIndex)=><label key={optionIndex} className={answers[index]===optionIndex?'is-selected':''}>
              <input type="radio" name={`ai-question-${index}`} checked={answers[index]===optionIndex} onChange={()=>setAnswers(current=>({...current,[index]:optionIndex}))}/>
              <span>{String.fromCharCode(65+optionIndex)}</span>{option}
            </label>)}</div>
          </article>)}
        </section>
        <section className="ai-question-section"><div className="ai-section-title"><span>02</span><div><h2>Structured short answer</h2><p>Answer each labeled part; each question is worth 10 marks.</p></div><b>3 QUESTIONS</b></div>
          {quiz.shortAnswerQuestions.map((question,index)=><article className="ai-question-card ai-short-answer-card" key={index}>
            <div className="ai-question-number">QUESTION {String(index+1).padStart(2,'0')}</div>
            {questionParts(question.prompt).map(part=><label className="ai-answer-part" style={{display:'grid',gap:8,marginTop:16}} key={part.label}>
              <b>({part.label}) {part.text}</b>
              <textarea value={shortAnswers[index]?.[part.label]||''} maxLength={1200} onChange={event=>{const value=event.target.value;setShortAnswers(current=>current.map((answer,i)=>i===index?{...answer,[part.label]:value}:answer));}} placeholder={`Answer part ${part.label}…`} aria-label={`Question ${index+1}, part ${part.label}`}/>
            </label>)}
          </article>)}
        </section>
        <button className="button-primary ai-submit-button" disabled={submitting} onClick={submit}>{submitting?<><LoaderCircle className="ai-spinner" size={16}/> Checking your answers…</>:<>Finish and see my score <ArrowRight size={15}/></>}</button>
      </div>}
      {result&&<section className="ai-results" ref={resultsRef}>
        <div className="ai-score-card"><div className="ai-score-icon"><Check size={22}/></div><div className="eyebrow muted">YOUR MULTIPLE-CHOICE SCORE</div><strong>{result.percentage}%</strong><p>{result.score} of {result.total} correct · Short answers are ready for self-review below.</p><button className="button-outline" onClick={reset}><RotateCcw size={14}/> Try another handout</button></div>
        <div className="ai-section-title"><span>01</span><div><h2>Multiple-choice review</h2><p>Review the correct option and explanation for each question.</p></div></div>
        {result.questions.map((question,index)=><article className={`ai-review-card ${question.correct?'is-correct':'is-incorrect'}`} key={index}>
          <div className="ai-question-number">QUESTION {String(index+1).padStart(2,'0')} · {question.correct?'CORRECT':'REVIEW'}</div><h3>{question.prompt}</h3>
          <div className="ai-review-answer"><b>Your answer:</b> {question.selectedAnswer===null?'Not answered':question.options[question.selectedAnswer]}</div>
          <div className="ai-review-answer"><b>Correct answer:</b> {question.options[question.correctAnswer]}</div>
          <p>{question.explanation}</p>
        </article>)}
        <div className="ai-section-title ai-saq-review-title"><span>02</span><div><h2>Short-answer review</h2><p>Compare your response with the model answer and 10-mark guide.</p></div></div>
        {result.shortAnswerQuestions.map((question,index)=><article className="ai-review-card ai-saq-review-card" key={index}>
          <div className="ai-question-number">QUESTION {String(index+1).padStart(2,'0')} · 10 MARKS</div><h3>{question.prompt}</h3><div><b>Your response</b><p>{question.response||'No response submitted.'}</p></div><div><b>Model answer</b><p>{question.modelAnswer}</p></div><div><b>Marking guide</b><ul>{question.keyPoints.map((point,pointIndex)=><li key={pointIndex}>{point}</li>)}</ul></div>
        </article>)}
      </section>}
    </section>
  </main>;
}
