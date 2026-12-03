import { useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { AlertTriangle, ArrowRight, BookOpen, Clock3, Flame, Medal, PlayCircle, RadioTower, ShieldAlert, ShieldCheck, Target, Trophy } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { useAuth } from '../auth/AuthProvider';
import { loadFinalIntegratedLeaderboard, resumeAudazesExam, startAudazesExam, startIntegratedFinalExam } from '../exams/exam.service';
import type { FinalIntegratedRankRow } from '../exams/exam.service';
import type { Subject, PresenceMember } from '../../types/app';

const trackGroups = [
  { track: 'CFC' as const, label: 'CFC · AVALIAÇÃO', shortLabel: 'CFC — Prova geral', title: 'Provas no padrão CFC', description: 'Questões de referência da prova fotografada e simulado geral com 40 questões em 2 horas.' },
  { track: 'AAP' as const, label: 'AAP · CAMPO TÉCNICO', shortLabel: 'AAP — Campo técnico', title: 'Especialidade de Apoio — AAP', description: 'Simulados separados por submatéria da apostila técnica de 48 páginas.' },
  { track: 'CESD' as const, label: 'CESD · CAMPO GERAL', shortLabel: 'CESD — Campo geral', title: 'Matérias do CESD', description: 'Simulados separados por submatéria nos PDFs de DICA, Higiene e Segurança do Trabalho e Legislação Militar.' },
];

function RankingColumn({ rows, offset }: { rows: FinalIntegratedRankRow[]; offset: number }) {
  if (!rows.length) return <div className="final-ranking-empty">As posições aparecerão conforme os alunos concluírem o simulado.</div>;
  return (
    <div className="final-ranking-column">
      {rows.map((row, index) => (
        <div className={'final-rank-row ' + (row.position <= 3 ? 'podium' : '')} key={row.user_id}>
          <span className="final-rank-position">{String(row.position || offset + index + 1).padStart(2, '0')}</span>
          <span className="final-rank-name" title={row.display_name}>{row.display_name}</span>
          <strong>{row.correct_count}/{row.question_count}</strong>
        </div>
      ))}
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { online } = useOutletContext<{ online: PresenceMember[] }>();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [completed, setCompleted] = useState(0);
  const [totalCorrect, setTotalCorrect] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTrack, setActiveTrack] = useState<'CFC' | 'AAP' | 'CESD'>('CFC');
  const [finalRanking, setFinalRanking] = useState<FinalIntegratedRankRow[]>([]);
  const [rankingLoading, setRankingLoading] = useState(true);
  const [finalBusy, setFinalBusy] = useState(false);
  const [finalError, setFinalError] = useState('');
  const [audazesAttempt, setAudazesAttempt] = useState<any>(null);
  const [audazesBusy, setAudazesBusy] = useState(false);
  const [audazesError, setAudazesError] = useState('');
  const [audazesResumeBusy, setAudazesResumeBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase || !user) {
        setLoading(false);
        setRankingLoading(false);
        return;
      }
      const [subjectResult, attemptsResult, finalRankingResult, audazesResult] = await Promise.all([
        supabase.from('subjects').select('id,slug,title,description,sort_order,track').eq('is_active', true).order('sort_order'),
        supabase.from('exam_attempts').select('id,correct_count,status').eq('user_id', user.id).in('status', ['completed', 'expired']),
        loadFinalIntegratedLeaderboard().catch(() => []),
        supabase.from('exam_attempts')
          .select('id,status,question_count,current_position,paused_remaining_seconds,created_at,attempt_answers(question_id,selected_option)')
          .eq('user_id', user.id)
          .eq('question_count', 100)
          .in('status', ['in_progress', 'paused'])
          .order('created_at', { ascending: false })
          .limit(1),
      ]);
      if (!active) return;
      if (!subjectResult.error) setSubjects((subjectResult.data ?? []) as Subject[]);
      if (!attemptsResult.error) {
        const list = attemptsResult.data ?? [];
        setCompleted(list.length);
        setTotalCorrect(list.reduce((sum, item) => sum + item.correct_count, 0));
      }
      setFinalRanking(finalRankingResult);
      if (!audazesResult.error) setAudazesAttempt(audazesResult.data?.[0] ?? null);
      setLoading(false);
      setRankingLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [user]);

  async function beginFinalExam() {
    setFinalBusy(true);
    setFinalError('');
    try {
      const attempt = await startIntegratedFinalExam();
      navigate('/simulado/' + attempt.attempt_id);
    } catch (err) {
      setFinalError(err instanceof Error ? err.message : 'Não foi possível iniciar o Simulado Final.');
    } finally {
      setFinalBusy(false);
    }
  }

  async function continueAudazesExam() {
    if (!audazesAttempt) return;
    setAudazesResumeBusy(true);
    setAudazesError('');
    try {
      await resumeAudazesExam(audazesAttempt.id);
      navigate('/simulado/' + audazesAttempt.id);
    } catch (err) {
      setAudazesError(err instanceof Error ? err.message : 'Não foi possível retomar o desafio.');
    } finally {
      setAudazesResumeBusy(false);
    }
  }

  async function beginAudazesExam() {
    if (audazesAttempt) {
      await continueAudazesExam();
      return;
    }
    setAudazesBusy(true);
    setAudazesError('');
    try {
      const attempt = await startAudazesExam();
      if (attempt.status === 'paused') await resumeAudazesExam(attempt.attempt_id);
      navigate('/simulado/' + attempt.attempt_id);
    } catch (err) {
      setAudazesError(err instanceof Error ? err.message : 'Não foi possível iniciar o desafio dos Audazes.');
    } finally {
      setAudazesBusy(false);
    }
  }

  return <div className="dashboard-page">
    <section className="dashboard-hero final-integrated-hero">
      <div className="final-hero-main">
        <span className="eyebrow"><span className="eyebrow-line" />DESAFIO FINAL · CESD + AAP + CFC</span>
        <div className="final-heading-line"><span className="final-kicker">50 QUESTÕES · TODOS OS GRUPOS DE CONTEÚDO</span><span className="final-live-label"><i /> SIMULADO GERAL</span></div>
        <h1>Faça agora o seu último<br /><em>Simulado Geral.</em></h1>
        <p>Teste sua preparação com 50 questões variadas: AAP, CESD e questões de referência do CFC transcritas das fotos da prova. A cada tentativa, a seleção muda para ampliar sua revisão.</p>
        <button className="button button-primary final-start-button" type="button" onClick={() => void beginFinalExam()} disabled={finalBusy}>
          <PlayCircle size={19} /> {finalBusy ? 'PREPARANDO SIMULADO...' : 'INICIAR SIMULADO — 50 QUESTÕES'} <ArrowRight size={17} />
        </button>
        {finalError && <div className="notice notice-error final-start-error"><AlertTriangle size={15} />{finalError}</div>}
        <div className="final-coverage-line"><span>20 CESD</span><i /><span>20 AAP</span><i /><span>10 CFC</span><i /><span>RANKING TOP 20</span></div>
      </div>

      <aside className="final-ranking-card">
        <div className="final-ranking-heading">
          <div><span className="section-index">CLASSIFICAÇÃO</span><h2><Trophy size={21} /> RANKING GERAL — TOP 20</h2></div>
          <span className="final-ranking-count">{finalRanking.length.toString().padStart(2, '0')}/20</span>
        </div>
        <p>Melhor pontuação de cada participante no Simulado Final de 50 questões.</p>
        {rankingLoading ? <div className="final-ranking-empty">Carregando classificação...</div> : finalRanking.length === 0 ? (
          <div className="final-ranking-empty"><Trophy size={21} /><strong>O ranking começa aqui!</strong><span>Conclua o Simulado Final para aparecer nesta classificação.</span></div>
        ) : (
          <div className="final-ranking-columns">
            <RankingColumn rows={finalRanking.slice(0, 10)} offset={0} />
            <RankingColumn rows={finalRanking.slice(10, 20)} offset={10} />
          </div>
        )}
        <div className="final-ranking-legend"><Medal size={14} /> Acertos no formato 00/50 · melhor resultado por aluno</div>
      </aside>

      <div className="final-notes-grid">
        <div className="final-disclaimer">
          <div className="final-note-icon"><ShieldAlert size={21} /></div>
          <div><strong>ATENÇÃO: AS QUESTÕES NÃO SÃO GARANTIA DE COBRANÇA NA PROVA OFICIAL.</strong>
            <p>Elas foram elaboradas com base nos tópicos e conteúdos extraídos dos PDFs e apostilas de estudo. A avaliação oficial poderá cobrar os mesmos assuntos por meio de questões diferentes e outras abordagens.</p>
          </div>
        </div>
        <div className="final-model-note">
          <div className="final-note-icon"><BookOpen size={21} /></div>
          <div><strong>MODELO 1 E MODELO 2: PRATIQUE COM QUESTÕES DIFERENTES.</strong>
            <p>Faça primeiro o Modelo 1, revise seus erros e depois conclua o Modelo 2. Ele prioriza questões que você ainda não recebeu naquele módulo. A quantidade inédita disponível depende do seu histórico de tentativas.</p>
          </div>
        </div>
      </div>

      <div className="final-motivation">
        <span className="final-motivation-overline">FOCO NA RETA FINAL</span>
        <strong>AMANHÃ TODO MUNDO JÁ TÁ APROVADO!</strong>
        <span className="final-motivation-faith">FÉ! 🙏🔥</span>
      </div>
    </section>

    <section className="audazes-challenge" aria-label="Simulado dos Audazes com 100 questões">
      <div className="audazes-challenge-main">
        <div className="audazes-eyebrow"><Flame size={17} /> SOMENTE PARA OS AUDAZES</div>
        <h2>O DESAFIO DOS <em>100.</em></h2>
        <p>Uma prova extensa e integrada para quem quer testar a preparação de verdade. São 100 questões variadas: 40 AAP, 40 CESD e 20 questões de referência do CFC, incluindo itens transcritos das fotos da prova.</p>
        <div className="audazes-facts">
          <span>100 QUESTÕES</span><i />
          <span>2H30 DE PROVA</span><i />
          <span>40 CESD + 40 AAP + 20 CFC</span><i />
          <span>30 GRUPOS DE CONTEÚDO</span>
        </div>
        <button className="button button-primary audazes-start-button" type="button" onClick={() => void beginAudazesExam()} disabled={audazesBusy || audazesResumeBusy}>
          <Flame size={18} />
          {audazesBusy ? 'PREPARANDO O DESAFIO...' : audazesResumeBusy ? 'RETOMANDO A PROVA...' : audazesAttempt ? 'RETOMAR MEU DESAFIO' : 'ACEITAR O DESAFIO — 100 QUESTÕES'}
          <ArrowRight size={17} />
        </button>
        {audazesError && <div className="notice notice-error audazes-error"><AlertTriangle size={15} />{audazesError}</div>}
      </div>
      <aside className="audazes-challenge-aside">
        {audazesAttempt ? (
          <>
            <span className="audazes-open-label">{audazesAttempt.status === 'paused' ? 'PROVA PAUSADA · TEMPO CONGELADO' : 'PROVA EM ANDAMENTO · RETOME LOGO'}</span>
            <strong>Questão {audazesAttempt.current_position ?? 1} de 100</strong>
            <div className="audazes-progress"><span style={{ width: (((audazesAttempt.attempt_answers ?? []).filter((answer: any) => answer.selected_option).length / 100) * 100) + '%' }} /></div>
            <span className="audazes-progress-caption">{(audazesAttempt.attempt_answers ?? []).filter((answer: any) => answer.selected_option).length} de 100 respondidas</span>
            <button className="button button-secondary audazes-resume-button" type="button" onClick={() => void continueAudazesExam()} disabled={audazesResumeBusy || audazesBusy}>
              <PlayCircle size={17} /> {audazesResumeBusy ? 'CARREGANDO...' : 'RETOMAR DE ONDE PAREI'}
            </button>
          </>
        ) : (
          <>
            <span className="audazes-open-label">UM DESAFIO COMPLETO</span>
            <strong>Todos os principais grupos CESD e AAP em uma só prova.</strong>
            <p>A seleção varia a cada tentativa e prioriza conceitos diferentes para ampliar sua revisão.</p>
          </>
        )}
        <div className="audazes-save-note"><ShieldCheck size={15} /> Você pode pausar, sair e voltar depois. O cronômetro e a questão atual ficam salvos.</div>
      </aside>
      <p className="audazes-disclaimer">As questões são elaboradas a partir dos tópicos dos PDFs e apostilas. Não há garantia de que as mesmas questões apareçam na avaliação oficial.</p>
    </section>

    <section className="stats-strip" aria-label="Resumo da atividade">
      <article className="stat-card"><span className="stat-icon"><BookOpen size={18} /></span><div><strong>{subjects.length.toString().padStart(2, '0')}</strong><small>MATÉRIAS DISPONÍVEIS</small></div></article>
      <article className="stat-card"><span className="stat-icon"><Target size={18} /></span><div><strong>{completed.toString().padStart(2, '0')}</strong><small>SIMULADOS CONCLUÍDOS</small></div></article>
      <article className="stat-card"><span className="stat-icon"><Medal size={18} /></span><div><strong>{totalCorrect.toString().padStart(2, '0')}</strong><small>ACERTOS REGISTRADOS</small></div></article>
      <article className="stat-card stat-online"><span className="stat-icon"><RadioTower size={18} /></span><div><strong>{online.length.toString().padStart(2, '0')}</strong><small>ALUNOS CONECTADOS</small></div></article>
    </section>

    <section className="content-section" id="materias">
      <div className="track-tabs" role="tablist" aria-label="Selecionar área de estudo">
        {trackGroups.map((group) => <button
          key={group.track}
          type="button"
          role="tab"
          aria-selected={activeTrack === group.track}
          className={'track-tab ' + (activeTrack === group.track ? 'active' : '')}
          onClick={() => setActiveTrack(group.track)}
        >
          <span>{group.shortLabel}</span>
          <small>{subjects.filter((subject) => subject.track === group.track).length.toString().padStart(2, '0')}</small>
        </button>)}
      </div>
      {loading ? <div className="page-loading">Carregando matérias…</div> : trackGroups.filter((group) => group.track === activeTrack).map((group) => {
        const groupSubjects = subjects.filter((subject) => subject.track === group.track);
        if (!groupSubjects.length) return null;
        return <div key={group.track}>
          <div className="section-heading">
            <div><span className="section-index">{group.label}</span><h2>{group.title}</h2><p>{group.description}</p></div>
            <span className="section-counter">{groupSubjects.length.toString().padStart(2, '0')} DISCIPLINAS</span>
          </div>
          <div className="subject-grid">
            {groupSubjects.map((subject, index) => <Link className="subject-card" key={subject.id} to={'/materias/' + subject.slug}>
              <div className="subject-card-top"><span className="subject-number">{group.track} · {String(index + 1).padStart(2, '0')}</span><span className="subject-icon">{group.track === 'CFC' ? <ShieldCheck /> : group.track === 'AAP' ? <BookOpen /> : index === 0 ? <ShieldCheck /> : index === 1 ? <Target /> : <Medal />}</span></div>
              <div className="subject-card-copy"><h3>{subject.title}</h3><p>{subject.description}</p></div>
              <div className="subject-card-bottom"><span>{subject.slug === 'cfc-geral' ? '40 questões · 120 minutos' : 'Abrir simulados'}</span><ArrowRight size={17} /></div>
            </Link>)}
          </div>
        </div>;
      })}
    </section>

    <section className="lower-grid">
      <div className="ranking-preview panel-card">
        <div className="panel-heading"><div><span className="section-index">02 / DESEMPENHO</span><h3>Rankings por matéria</h3></div><Trophy size={20} /></div>
        <p>Compare o total de acertos registrados em cada disciplina.</p>
        <div className="ranking-links">{subjects.map((subject) => <Link key={subject.id} to={'/ranking/' + subject.slug}><span>{subject.title}</span><ArrowRight size={16} /></Link>)}</div>
      </div>
      <div className="online-preview panel-card">
        <div className="panel-heading"><div><span className="section-index">03 / PRESENÇA</span><h3>Alunos conectados</h3></div><span className="presence-count"><i />{online.length}</span></div>
        <p>Participantes presentes na plataforma neste momento.</p>
        <div className="online-list">{online.slice(0, 6).map((member: PresenceMember) => <div className="online-member" key={member.user_id}><span className="avatar avatar-small">{member.display_name.slice(0, 1).toUpperCase()}</span><strong>{member.display_name}</strong><small>ONLINE</small></div>)}{online.length === 0 && <div className="no-online">Você aparecerá aqui enquanto estiver conectado.</div>}</div>
      </div>
    </section>

    <div className="dashboard-footnote"><Clock3 size={14} /> O cronômetro começa quando você inicia a prova. <span>QUESTÕES SALVAS · CORREÇÃO COMENTADA</span></div>
  </div>;
}
