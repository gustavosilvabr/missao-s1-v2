import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Flag, Home, RotateCcw, Send, ShieldAlert } from 'lucide-react';
import { abandonExam, finishExam, loadExam, saveAnswer } from './exam.service';
import type { ExamQuestion } from '../../types/app';

function formatTime(seconds: number) {
  const safe = Math.max(0, seconds);
  return `${Math.floor(safe / 60).toString().padStart(2, '0')}:${(safe % 60).toString().padStart(2, '0')}`;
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
        if (data.attempt.status !== 'in_progress') {
          navigate(`/resultado/${attemptId}`, { replace: true });
          return;
        }
        setQuestions(data.questions);
        setAnswers(data.answers);
        setAttempt(data.attempt);
        const deadline = new Date(new Date(data.attempt.started_at).getTime() + data.attempt.duration_minutes * 60_000).toISOString();
        setExpiresAt(deadline);
        setRemaining(Math.max(0, Math.floor((new Date(deadline).getTime() - Date.now()) / 1000)));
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

  return <div className="exam-page">
    <header className="exam-header"><div><span className="section-index">SIMULADO EM ANDAMENTO</span><h1>{attempt?.question_count} QUESTÕES <span>· SELEÇÃO SALVA</span></h1></div><div className={`timer-box ${remaining < 300 ? 'timer-warning' : ''}`}><span>TEMPO RESTANTE</span><strong>{formatTime(remaining)}</strong></div></header>
    <div className="exam-progress-row"><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><span>{answered}/{questions.length} RESPONDIDAS</span></div>
    <div className="exam-body">
      <aside className="question-rail"><div className="rail-heading"><span>QUESTÕES</span><small>{questions.length}</small></div><div className="question-index-grid">{questions.map((item, i) => <button key={item.id} className={`${i === index ? 'current' : ''} ${answers[item.id] ? 'answered' : ''}`} onClick={() => setIndex(i)}>{String(i + 1).padStart(2, '0')}</button>)}</div><div className="rail-legend"><span><i className="legend-current" />ATUAL</span><span><i className="legend-answered" />RESPONDIDA</span><span><i className="legend-empty" />PENDENTE</span></div><button className="rail-action" onClick={() => { if (window.confirm('Parar e corrigir o simulado agora? As questões em branco contarão como erradas.')) void complete(); }} disabled={busy}><Flag size={14} /> Parar simulado</button><button className="rail-action" onClick={() => void restart()} disabled={busy}><RotateCcw size={14} /> Reiniciar simulado</button><button className="rail-action" onClick={() => void quit()} disabled={busy}><Home size={14} /> Voltar ao início</button></aside>
      <section className="question-stage"><div className="question-topline"><span>QUESTÃO {String(index + 1).padStart(2, '0')} <i>/</i> {String(questions.length).padStart(2, '0')}</span><span className="topic-chip">{question.topic}</span></div><h2>{question.statement}</h2><p className="question-instruction">Selecione apenas uma alternativa.</p><div className="answer-options">{question.options.map((option) => <button key={option.key} className={`answer-option ${answers[question.id] === option.key ? 'selected' : ''}`} onClick={() => void choose(option.key)} disabled={saving || busy}><span className="option-key">{option.key}</span><span>{option.text}</span>{answers[question.id] === option.key && <Check size={17} className="option-selected-icon" />}</button>)}</div>
        {error && <div className="notice notice-error exam-error"><ShieldAlert size={15} />{error}</div>}
        <div className="question-footer"><button className="button button-ghost" disabled={index === 0 || busy} onClick={() => setIndex((old) => Math.max(0, old - 1))}><ArrowLeft size={15} /> ANTERIOR</button><div className="question-footer-center">{saving ? 'SALVANDO RESPOSTA...' : `${answered} DE ${questions.length} RESPONDIDAS`}</div>{index < questions.length - 1 ? <button className="button button-primary" disabled={busy} onClick={() => setIndex((old) => Math.min(questions.length - 1, old + 1))}>PRÓXIMA <ArrowRight size={15} /></button> : <button className="button button-primary" disabled={busy || saving} onClick={() => { if (window.confirm(`Finalizar agora? Você respondeu ${answered} de ${questions.length} questões.`)) void complete(); }}>{busy ? 'FINALIZANDO...' : 'FINALIZAR SIMULADO'}<Send size={15} /></button>}</div>
      </section>
    </div>
    <div className="exam-bottom-note"><Flag size={14} /> A prova será corrigida ao finalizar. Questões em branco serão consideradas incorretas. <span>RESPOSTAS SALVAS NO BANCO</span></div>
  </div>;
}
