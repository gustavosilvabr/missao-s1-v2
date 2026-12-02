import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Flag, Home, PauseCircle, PlayCircle, RotateCcw, Send, ShieldAlert } from 'lucide-react';
import { abandonExam, finishExam, loadExam, pauseAudazesExam, resumeAudazesExam, saveAnswer } from './exam.service';
import type { ExamQuestion } from '../../types/app';

function formatTime(seconds: number) {
  const safe = Math.max(0, seconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function ExamRunnerPage() {
  const { attemptId = '' } = useParams();
  const navigate = useNavigate();
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [index, setIndex] = useState(0);
  const [expiresAt, setExpiresAt] = useState('');
  const [attempt, setAttempt] = useState<any>(null);
  const [remaining, setRemaining] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const expiredHandled = useRef(false);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const data = await loadExam(attemptId);
        if (!active) return;
        if (!['in_progress', 'paused'].includes(data.attempt.status)) {
          navigate(`/resultado/${attemptId}`, { replace: true });
          return;
        }
        setQuestions(data.questions);
        setAnswers(data.answers);
        setAttempt(data.attempt);
        setIndex(Math.max(0, Math.min(data.questions.length - 1, Number(data.attempt.current_position ?? 1) - 1)));
        if (data.attempt.status === 'paused') {
          setIsPaused(true);
          setExpiresAt('');
          setRemaining(Number(data.attempt.paused_remaining_seconds ?? 0));
        } else {
          setIsPaused(false);
          const deadline = new Date(new Date(data.attempt.started_at).getTime() + data.attempt.duration_minutes * 60_000).toISOString();
          setExpiresAt(deadline);
          setRemaining(Math.max(0, Math.floor((new Date(deadline).getTime() - Date.now()) / 1000)));
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Não foi possível carregar o simulado.');
      } finally { if (active) setLoading(false); }
    }
    void init();
    return () => { active = false; };
  }, [attemptId, navigate]);

  const complete = useCallback(async (auto = false) => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      await finishExam(attemptId);
      navigate(`/resultado/${attemptId}`, { replace: true, state: { auto } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível finalizar.');
      setBusy(false);
    }
  }, [attemptId, busy, navigate]);

  useEffect(() => {
    if (!expiresAt) return;
    const tick = () => {
      const seconds = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
      setRemaining(seconds);
      if (seconds === 0 && !expiredHandled.current) {
        expiredHandled.current = true;
        void complete(true);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt, complete]);

  const question = questions[index];
  const answered = questions.filter((item) => answers[item.id]).length;
  const progress = questions.length ? Math.round(((index + 1) / questions.length) * 100) : 0;
  const isAudazes = Number(attempt?.question_count) === 100;

  async function choose(option: string) {
    if (!question || saving || busy) return;
    setSaving(true); setError('');
    try {
      await saveAnswer(attemptId, question.id, option);
      setAnswers((old) => ({ ...old, [question.id]: option }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar sua resposta.');
    } finally { setSaving(false); }
  }

  async function quit() {
    const confirmed = window.confirm('Deseja parar o simulado e voltar ao início? A tentativa será abandonada e não entrará no ranking.');
    if (!confirmed) return;
    setBusy(true);
    try { await abandonExam(attemptId); navigate('/', { replace: true }); }
    catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível abandonar a tentativa.'); setBusy(false); }
  }

  async function pauseAndExit() {
    if (!attempt || Number(attempt.question_count) !== 100 || busy || saving) return;
    setBusy(true);
    setError('');
    try {
      const result = await pauseAudazesExam(attemptId, index + 1);
      if (result.status === 'paused') {
        navigate('/', { replace: true, state: { audazesPaused: true } });
      } else {
        navigate(`/resultado/${attemptId}`, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível pausar e salvar sua prova.');
      setBusy(false);
    }
  }

  async function resumePaused() {
    if (!attempt || busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await resumeAudazesExam(attemptId);
      if (result.status !== 'in_progress') {
        navigate(`/resultado/${attemptId}`, { replace: true });
        return;
      }
      const deadline = new Date(new Date(result.started_at).getTime() + result.duration_minutes * 60_000).toISOString();
      setAttempt((old: any) => ({ ...old, status: 'in_progress', started_at: result.started_at, paused_remaining_seconds: null }));
      setIndex(Math.max(0, Math.min(questions.length - 1, Number(result.current_position ?? 1) - 1)));
      setIsPaused(false);
      expiredHandled.current = false;
      setExpiresAt(deadline);
      setRemaining(result.remaining_seconds);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível retomar a prova.');
    } finally {
      setBusy(false);
    }
  }

  async function restart() {
    const confirmed = window.confirm('Deseja reiniciar? A tentativa atual será abandonada e uma nova prova idêntica começará do zero.');
    if (!confirmed || !attempt) return;
    setBusy(true);
    try {
      await abandonExam(attemptId);
      const { startExam } = await import('./exam.service');
      const next = await startExam(attempt.exam_model_id, attempt.question_count);
      navigate(`/simulado/${next.attempt_id}`, { replace: true });
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível reiniciar.'); setBusy(false); }
  }

  if (loading) return <div className="empty-state">Preparando caderno de questões...</div>;
  if (!questions.length || !question) return <div className="empty-state">{error || 'Não há questões disponíveis para esta tentativa.'}</div>;

  if (isPaused) return <div className="audazes-paused-screen">
    <div className="audazes-paused-icon"><PauseCircle size={34} /></div>
    <span className="section-index">DESAFIO DOS AUDAZES · PAUSADO</span>
    <h1>Sua prova está salva.</h1>
    <p>O cronômetro está congelado e suas respostas foram preservadas. Você pode voltar agora ou continuar quando estiver pronto.</p>
    <div className="audazes-paused-progress">
      <strong>Questão {index + 1} de {questions.length}</strong>
      <span>{answered} questões respondidas</span>
    </div>
    {error && <div className="notice notice-error"><ShieldAlert size={15} />{error}</div>}
    <button className="button button-primary audazes-resume-large" type="button" onClick={() => void resumePaused()} disabled={busy}>
      <PlayCircle size={20} /> {busy ? 'RETOMANDO...' : 'RETOMAR DE ONDE PAREI'}
    </button>
    <button className="button button-ghost" type="button" onClick={() => navigate('/', { replace: true })}>VOLTAR AO PAINEL</button>
  </div>;

  return <div className="exam-page">
    <header className={`exam-header ${isAudazes ? 'audazes-exam-header' : ''}`}>
      <div><span className="section-index">{isAudazes ? 'DESAFIO DOS AUDAZES' : 'SIMULADO EM ANDAMENTO'}</span><h1>{attempt?.question_count} QUESTÕES <span>· SELEÇÃO SALVA</span></h1></div>
      {isAudazes && <div className="audazes-header-actions">
        <button className="button button-secondary audazes-pause-cta" type="button" onClick={() => void pauseAndExit()} disabled={busy || saving}>
          <PauseCircle size={18} /> PAUSAR E SALVAR PARA DEPOIS
        </button>
        <button className="button button-primary audazes-finish-cta" type="button" onClick={() => { if (window.confirm(`Finalizar agora? Você respondeu ${answered} de ${questions.length} questões. As questões em branco contarão como erradas.`)) void complete(); }} disabled={busy || saving}>
          <Flag size={17} /> FINALIZAR PROVA
        </button>
      </div>}
      <div className={`timer-box ${remaining < 300 ? 'timer-warning' : ''}`}><span>{isAudazes ? 'TEMPO DO DESAFIO' : 'TEMPO RESTANTE'}</span><strong>{formatTime(remaining)}</strong></div>
    </header>
    <div className="exam-progress-row"><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><span>{answered}/{questions.length} RESPONDIDAS</span></div>
    <div className="exam-body">
      <aside className="question-rail"><div className="rail-heading"><span>QUESTÕES</span><small>{questions.length}</small></div><div className="question-index-grid">{questions.map((item, i) => <button key={item.id} className={`${i === index ? 'current' : ''} ${answers[item.id] ? 'answered' : ''}`} onClick={() => setIndex(i)}>{String(i + 1).padStart(2, '0')}</button>)}</div><div className="rail-legend"><span><i className="legend-current" />ATUAL</span><span><i className="legend-answered" />RESPONDIDA</span><span><i className="legend-empty" />PENDENTE</span></div>{isAudazes ? <>
          <button className="rail-action audazes-rail-pause" onClick={() => void pauseAndExit()} disabled={busy || saving}><PauseCircle size={15} /> PAUSAR E SALVAR PARA DEPOIS</button>
          <button className="rail-action audazes-rail-finish" onClick={() => { if (window.confirm(`Finalizar agora? Você respondeu ${answered} de ${questions.length} questões.`)) void complete(); }} disabled={busy || saving}><Flag size={15} /> FINALIZAR PROVA</button>
        </> : <>
          <button className="rail-action" onClick={() => { if (window.confirm('Parar e corrigir o simulado agora? As questões em branco contarão como erradas.')) void complete(); }} disabled={busy}><Flag size={14} /> Parar simulado</button>
          <button className="rail-action" onClick={() => void restart()} disabled={busy}><RotateCcw size={14} /> Reiniciar simulado</button>
          <button className="rail-action" onClick={() => void quit()} disabled={busy}><Home size={14} /> Voltar ao início</button>
        </>}</aside>
      <section className="question-stage"><div className="question-topline"><span>QUESTÃO {String(index + 1).padStart(2, '0')} <i>/</i> {String(questions.length).padStart(2, '0')}</span><span className="topic-chip">{question.topic}</span></div><h2>{question.statement}</h2><p className="question-instruction">Selecione apenas uma alternativa.</p><div className="answer-options">{question.options.map((option) => <button key={option.key} className={`answer-option ${answers[question.id] === option.key ? 'selected' : ''}`} onClick={() => void choose(option.key)} disabled={saving || busy}><span className="option-key">{option.key}</span><span>{option.text}</span>{answers[question.id] === option.key && <Check size={17} className="option-selected-icon" />}</button>)}</div>
        {error && <div className="notice notice-error exam-error"><ShieldAlert size={15} />{error}</div>}
        <div className="question-footer"><button className="button button-ghost" disabled={index === 0 || busy} onClick={() => setIndex((old) => Math.max(0, old - 1))}><ArrowLeft size={15} /> ANTERIOR</button><div className="question-footer-center">{saving ? 'SALVANDO RESPOSTA...' : `${answered} DE ${questions.length} RESPONDIDAS`}</div>{index < questions.length - 1 ? <button className="button button-primary" disabled={busy} onClick={() => setIndex((old) => Math.min(questions.length - 1, old + 1))}>PRÓXIMA <ArrowRight size={15} /></button> : <button className="button button-primary" disabled={busy || saving} onClick={() => { if (window.confirm(`Finalizar agora? Você respondeu ${answered} de ${questions.length} questões.`)) void complete(); }}>{busy ? 'FINALIZANDO...' : isAudazes ? 'FINALIZAR PROVA' : 'FINALIZAR SIMULADO'}<Send size={15} /></button>}</div>
      </section>
    </div>
    <div className="exam-bottom-note"><Flag size={14} /> A prova será corrigida ao finalizar. Questões em branco serão consideradas incorretas. <span>RESPOSTAS SALVAS NO BANCO</span></div>
  </div>;
}
