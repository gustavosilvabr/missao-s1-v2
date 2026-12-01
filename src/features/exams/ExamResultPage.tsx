import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Award, CheckCircle2, Clock3, Medal, XCircle, MinusCircle } from 'lucide-react';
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
  const [rankingError, setRankingError] = useState('');

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError('');
      setRankingError('');

      const [reviewResult, boardResult] = await Promise.allSettled([
        loadReview(attemptId),
        loadExamLeaderboard(attemptId),
      ]);

      if (!active) return;

      if (reviewResult.status === 'fulfilled') {
        setReview(reviewResult.value);
      } else {
        setError(reviewResult.reason instanceof Error
          ? reviewResult.reason.message
          : 'Não foi possível carregar a correção.');
      }

      if (boardResult.status === 'fulfilled') {
        setRanking(boardResult.value as any[]);
      } else {
        // Um erro no placar nunca deve ocultar o resultado e o gabarito.
        setRanking([]);
        setRankingError('O gabarito foi carregado, mas o placar desta prova está indisponível no momento.');
      }

      setLoading(false);
    }

    void load();
    return () => { active = false; };
  }, [attemptId]);

  if (loading) return <div className="page-loading">Carregando correção e resultado…</div>;
  if (error || !review) return <div className="result-error"><h2>Não foi possível abrir a correção</h2><p>{error || 'Resultado indisponível.'}</p><Link to="/" className="button button-secondary">Voltar ao painel</Link></div>;

  const missed = review.question_count - review.correct_count;
  const myPosition = ranking.findIndex((row) => row.user_id === user?.id) + 1;
  const elapsed = review.elapsed_seconds ?? 0;
  const timeText = `${Math.floor(elapsed / 60)} min ${elapsed % 60} s`;

  return <div className="result-page">
    <Link to="/" className="back-link"><ArrowLeft size={16} /> Painel inicial</Link>

    <section className="result-hero">
      <div>
        <span className="section-index">RESULTADO DO SIMULADO</span>
        <h1>Prova finalizada</h1>
        <p>Veja seu desempenho e revise, questão por questão, o que acertou e o que precisa estudar novamente.</p>
      </div>
      <div className="result-hero-badge"><Award size={20} /><span>RESULTADO SALVO</span></div>
    </section>

    <section className="result-summary-grid" aria-label="Resumo do desempenho">
      <article className="result-score-card">
        <span>APROVEITAMENTO</span>
        <strong>{Number(review.score_percent).toFixed(0)}<small>%</small></strong>
        <div className="score-bar"><i style={{ width: `${review.score_percent}%` }} /></div>
        <small>{review.correct_count} de {review.question_count} questões corretas</small>
      </article>
      <article className="result-metric metric-correct"><CheckCircle2 size={20} /><span>ACERTOS</span><strong>{review.correct_count}</strong></article>
      <article className="result-metric metric-wrong"><XCircle size={20} /><span>ERROS E BRANCOS</span><strong>{missed}</strong></article>
      <article className="result-metric"><Clock3 size={20} /><span>TEMPO UTILIZADO</span><strong>{timeText}</strong></article>
    </section>

    <div className="result-content-grid">
      <section className="review-section">
        <div className="section-heading compact">
          <div><span className="section-index">CORREÇÃO COMENTADA</span><h2>Revisão das questões</h2><p>As respostas certas aparecem em verde e as respostas erradas em vermelho. O gabarito e a explicação ficam abaixo de cada questão.</p></div>
        </div>

        <div className="review-list">
          {review.questions.map((question) => {
            const correctOption = question.options.find((option) => option.key === question.correct_option);
            const selectedOption = question.options.find((option) => option.key === question.selected_option);
            const unanswered = question.is_unanswered ?? !question.selected_option;

            return <article
              className={`review-card ${question.is_correct ? 'review-correct' : 'review-wrong'} ${unanswered ? 'review-unanswered' : ''}`}
              key={question.question_id}
            >
              <div className="review-card-heading">
                <span>Questão {String(question.position).padStart(2, '0')} <small>· {question.topic}</small></span>
                <strong className={question.is_correct ? 'status-correct' : unanswered ? 'status-unanswered' : 'status-wrong'}>
                  {question.is_correct
                    ? <><CheckCircle2 size={16} /> ACERTO</>
                    : unanswered
                      ? <><MinusCircle size={16} /> EM BRANCO</>
                      : <><XCircle size={16} /> ERRO</>}
                </strong>
              </div>

              <h3>{question.statement}</h3>

              <div className="review-options">
                {question.options.map((option) => {
                  const isAnswer = option.key === question.correct_option;
                  const isSelected = option.key === question.selected_option;
                  const wrongSelection = isSelected && !question.is_correct;
                  return <div
                    className={`review-option ${isAnswer ? 'is-answer' : ''} ${wrongSelection ? 'is-selected-wrong' : ''}`}
                    key={option.key}
                  >
                    <b>{option.key}</b>
                    <span>{option.text}</span>
                    <small>{isAnswer ? 'RESPOSTA CORRETA' : isSelected ? 'SUA RESPOSTA' : ''}</small>
                  </div>;
                })}
              </div>

              <div className={`answer-review ${question.is_correct ? 'answer-review-correct' : 'answer-review-wrong'}`}>
                <div className="answer-review-title">
                  <CheckCircle2 size={17} />
                  <strong>Gabarito: {question.correct_option}{correctOption ? ` — ${correctOption.text}` : ''}</strong>
                </div>
                <p><b>Sua resposta:</b> {unanswered ? 'Não respondeu.' : `${question.selected_option} — ${selectedOption?.text ?? 'Alternativa selecionada'}`}</p>
                <div className="explanation-box"><strong>POR QUE ESTA É A RESPOSTA?</strong><p>{question.explanation}</p></div>
                <small className="source-line">Fonte: {question.source_document}{question.source_page > 0 ? ` · Página ${question.source_page}` : ' · Conteúdo programático AAP'}</small>
              </div>
            </article>;
          })}
        </div>
      </section>

      <aside className="result-ranking">
        <div className="panel-heading"><div><span className="section-index">CLASSIFICAÇÃO</span><h3>Placar desta prova</h3></div><Medal size={20} /></div>
        <p>Participantes do mesmo modelo e quantidade de questões. Em caso de empate, menor tempo fica à frente.</p>
        {myPosition > 0 && <div className="my-position"><span>SUA COLOCAÇÃO</span><strong>#{myPosition}</strong></div>}
        {rankingError && <div className="notice notice-warning">{rankingError}</div>}
        <div className="mini-ranking">
          {ranking.slice(0, 10).map((row, i) => <div className={`mini-ranking-row ${row.user_id === user?.id ? 'is-me' : ''}`} key={`${row.display_name}-${i}`}>
            <span className="rank-number">{String(row.position).padStart(2, '0')}</span><strong>{row.display_name}</strong><small>{row.correct_count}/{row.question_count}</small>
          </div>)}
          {ranking.length === 0 && !rankingError && <div className="no-online">Este é o primeiro resultado publicado deste modelo.</div>}
        </div>
        <Link to="/" className="button button-secondary ranking-return">Fazer outro simulado <ArrowUpRight size={16} /></Link>
      </aside>
    </div>
  </div>;
}
