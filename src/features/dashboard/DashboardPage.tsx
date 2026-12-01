import { useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2, Clock3, Medal, RadioTower, ShieldCheck, Target, Trophy } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { useAuth } from '../auth/AuthProvider';
import type { Subject, PresenceMember } from '../../types/app';

const trackGroups = [
  { track: 'CFC' as const, label: 'CFC · AVALIAÇÃO', shortLabel: 'CFC — Prova geral', title: 'Provas no padrão CFC', description: 'Questões de referência da prova fotografada e simulado geral com 40 questões em 2 horas.' },
  { track: 'AAP' as const, label: 'AAP · CAMPO TÉCNICO', shortLabel: 'AAP — Campo técnico', title: 'Especialidade de Apoio — AAP', description: 'Simulados separados por submatéria da apostila técnica de 48 páginas.' },
  { track: 'CESD' as const, label: 'CESD · CAMPO GERAL', shortLabel: 'CESD — Campo geral', title: 'Matérias do CESD', description: 'Simulados separados por submatéria nos PDFs de DICA, Higiene e Segurança do Trabalho e Legislação Militar.' },
];

export function DashboardPage() {
  const { user } = useAuth();
  const { online } = useOutletContext<{ online: PresenceMember[] }>();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [completed, setCompleted] = useState(0);
  const [totalCorrect, setTotalCorrect] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTrack, setActiveTrack] = useState<'CFC' | 'AAP' | 'CESD'>('CFC');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase || !user) { setLoading(false); return; }
      const [subjectResult, attemptsResult] = await Promise.all([
        supabase.from('subjects').select('id,slug,title,description,sort_order,track').eq('is_active', true).order('sort_order'),
        supabase.from('exam_attempts').select('id,correct_count,status').eq('user_id', user.id).in('status', ['completed', 'expired']),
      ]);
      if (!active) return;
      if (!subjectResult.error) setSubjects((subjectResult.data ?? []) as Subject[]);
      if (!attemptsResult.error) {
        const list = attemptsResult.data ?? [];
        setCompleted(list.length);
        setTotalCorrect(list.reduce((sum, item) => sum + item.correct_count, 0));
      }
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [user]);

  return <div className="dashboard-page">
    <section className="dashboard-hero">
      <div className="hero-copy">
        <span className="eyebrow"><span className="eyebrow-line" />PREPARAÇÃO OPERACIONAL · CFC / CESD 2026</span>
        <h1>Organize seus estudos.<br /><em>Treine com método.</em></h1>
        <p>Escolha uma matéria, faça os simulados e use a correção comentada para revisar os pontos que precisam de atenção.</p>
        <a href="#materias" className="button button-primary hero-cta">Ver matérias <ArrowRight size={17} /></a>
      </div>
      <div className="hero-info-card">
        <span className="hero-info-kicker">CENTRAL DE SIMULADOS</span>
        <strong>Escolha a prova e pratique</strong>
        <p>Treine por matéria ou faça uma avaliação geral com correção comentada.</p>
        <div className="hero-info-footer"><CheckCircle2 size={16} /> Respostas e desempenho salvos</div>
      </div>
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
          className={`track-tab ${activeTrack === group.track ? 'active' : ''}`}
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
            {groupSubjects.map((subject, index) => <Link className="subject-card" key={subject.id} to={`/materias/${subject.slug}`}>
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
        <div className="ranking-links">{subjects.map((subject) => <Link key={subject.id} to={`/ranking/${subject.slug}`}><span>{subject.title}</span><ArrowRight size={16} /></Link>)}</div>
      </div>
      <div className="online-preview panel-card">
        <div className="panel-heading"><div><span className="section-index">03 / PRESENÇA</span><h3>Alunos conectados</h3></div><span className="presence-count"><i />{online.length}</span></div>
        <p>Participantes presentes na plataforma neste momento.</p>
        <div className="online-list">{online.slice(0, 6).map((member: PresenceMember) => <div className="online-member" key={member.user_id}><span className="avatar avatar-small">{member.display_name.slice(0, 1).toUpperCase()}</span><strong>{member.display_name}</strong><small>ONLINE</small></div>)}{online.length === 0 && <div className="no-online">Você aparecerá aqui enquanto estiver conectado.</div>}</div>
      </div>
    </section>

    <div className="dashboard-footnote"><Clock3 size={14} /> O cronômetro começa quando você inicia a prova. <span>QUESTÕES FIXAS · CORREÇÃO COMENTADA</span></div>
  </div>;
}
