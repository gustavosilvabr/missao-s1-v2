import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Award, CheckCircle2, Clock3, Medal, XCircle } from 'lucide-react';
import { useAuth } from '../auth/AuthProvider';
import { loadExamLeaderboard, loadReview } from './exam.service';
import type { AttemptReview } from '../../types/app';

export function ExamResultPage() {
  const { attemptId = '' } = useParams();
  const { user } = useAuth();
  const [review, setReview] = useState<AttemptReview | null>(null);
  const [ranking, setRanking] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([loadReview(attemptId), loadExamLeaderboard(attemptId)])
      .then(([result, board]) => { if (active) { setReview(result); setRanking(board as any[]); } })
      .catch((err) => setError(err instanceof Error ? err.message : 'Não foi possível carregar o resultado.'))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attemptId]);

  if (loading) return <div className="empty-state">Corrigindo e carregando resultado...</div>;
  if (error || !review) return <div className="empty-state">{error || 'Resultado indisponível.'}</div>;

  const missed = review.question_count - review.correct_count;
  const myPosition = ranking.findIndex((row) => row.user_id === user?.id) + 1;
  const elapsed = review.elapsed_seconds ?? 0;
  const timeText = `${Math.floor(elapsed / 60)}m ${elapsed % 60}s`;

  return <div className="result-page">
    <Link to="/" className="back-link"><ArrowLeft size={15} /> VOLTAR AO PAINEL</Link>
    <div className="result-hero"><span className="section-index">RELATÓRIO DE DESEMPENHO</span><h1>SIMULADO <em>CONCLUÍDO.</em></h1><p>Confira seus acertos, revise os conceitos e veja sua colocação nesta versão da prova.</p><div className="result-hero-badge"><Award size={20} /><span>RESULTADO REGISTRADO</span></div></div>
    <section className="result-summary-grid"><article className="result-score-card"><span>SEU DESEMPENHO</span><strong>{review.score_percent.toFixed(0)}<small>%</small></strong><div className="score-bar"><i style={{ width: `${review.score_percent}%` }} /></div><small>{review.correct_count} de {review.question_count} questões corretas</small></article><article className="result-metric"><CheckCircle2 size={19} /><span>ACERTOS</span><strong>{review.correct_count}</strong></article><article className="result-metric"><XCircle size={19} /><span>ERROS / BRANCOS</span><strong>{missed}</strong></article><article className="result-metric"><Clock3 size={19} /><span>TEMPO UTILIZADO</span><strong>{timeText}</strong></article></section>
    <section className="result-content-grid"><div className="review-section"><div className="section-heading compact"><div><span className="section-index">01 / CORREÇÃO COMENTADA</span><h2>Revisão das questões</h2><p>Gabarito, sua resposta e a explicação de cada questão.</p></div></div><div className="review-list">{review.questions.map((question) => <article className={`review-card ${question.is_correct ? 'review-correct' : 'review-wrong'}`} key={question.question_id}><div className="review-card-heading"><span>QUESTÃO {String(question.position).padStart(2, '0')}</span><strong>{question.is_correct ? <><CheckCircle2 size={15} /> ACERTO</> : <><XCircle size={15} /> ERRO</>}</strong></div><h3>{question.statement}</h3><div className="review-options">{question.options.map((option) => <div className={`review-option ${option.key === question.correct_option ? 'is-answer' : ''} ${option.key === question.selected_option && !question.is_correct ? 'is-selected-wrong' : ''}`} key={option.key}><b>{option.key}</b><span>{option.text}</span>{option.key === question.correct_option && <small>GABARITO</small>}{option.key === question.selected_option && <small>SUA RESPOSTA</small>}</div>)}</div><div className="explanation-box"><strong>JUSTIFICATIVA</strong><p>{question.explanation}</p><small>FONTE: {question.source_document} · PÁGINA {question.source_page}</small></div></article>)}</div></div>
      <aside className="result-ranking"><div className="panel-heading"><div><span className="section-index">02 / CLASSIFICAÇÃO</span><h3>Placar desta prova</h3></div><Medal size={20} /></div><p>Participantes do mesmo modelo e quantidade de questões. Em caso de empate, menor tempo fica à frente.</p>{myPosition > 0 && <div className="my-position"><span>SUA COLOCAÇÃO</span><strong>#{myPosition}</strong></div>}<div className="mini-ranking">{ranking.slice(0, 10).map((row, i) => <div className={`mini-ranking-row ${row.user_id === user?.id ? 'is-me' : ''}`} key={`${row.display_name}-${i}`}><span className="rank-number">{String(row.position).padStart(2, '0')}</span><strong>{row.display_name}</strong><small>{row.correct_count}/{row.question_count}</small></div>)}{ranking.length === 0 && <div className="no-online">Este foi o primeiro resultado publicado deste modelo.</div>}</div><Link to="/" className="button button-secondary ranking-return">NOVO SIMULADO <ArrowUpRight size={15} /></Link></aside></section>
  </div>;
}
