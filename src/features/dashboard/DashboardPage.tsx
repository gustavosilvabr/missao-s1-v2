import { useEffect, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ArrowUpRight, BookOpen, ChevronRight, Clock3, Medal, RadioTower, ShieldCheck, Target, Trophy } from 'lucide-react';
import { gsap } from 'gsap';
import { supabase } from '../../lib/supabase/client';
import { useAuth } from '../auth/AuthProvider';
import type { Subject, PresenceMember } from '../../types/app';

const studyExams = [
  { slug: 'etica-profissional-militar', title: 'Ética Profissional Militar', source: 'Apostila CESD · 2024', detail: 'DICA, princípios humanitários e Direito de Genebra, Haia e Nova York.', code: 'PDF 01', accent: 'ETH' },
  { slug: 'higiene-seguranca-trabalho', title: 'Higiene e Segurança do Trabalho', source: 'Apostila CESD · 2024', detail: 'Riscos ocupacionais, prevenção de acidentes, avaliações, EPC e EPI.', code: 'PDF 02', accent: 'HST' },
  { slug: 'legislacao-militar-doutrina', title: 'Legislação Militar e Doutrina', source: 'Apostila CESD · 2024', detail: 'Profissão militar, Estatuto, RISAER e Regulamento Disciplinar.', code: 'PDF 03', accent: 'LMD' },
  { slug: 'campo-tecnico-aap', title: 'Campo Técnico AAP', source: 'Apostila de Apoio · 2026', detail: 'Informática, redação oficial, logística, manutenção e biossegurança.', code: 'PDF 06', accent: 'AAP' },
];

export function DashboardPage() {
  const { user } = useAuth();
  const { online } = useOutletContext<{ online: PresenceMember[] }>();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [completed, setCompleted] = useState(0);
  const [totalCorrect, setTotalCorrect] = useState(0);
  const [loading, setLoading] = useState(true);
  const cardsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase || !user) { setLoading(false); return; }
      const [subjectResult, attemptsResult] = await Promise.all([
        supabase.from('subjects').select('id,slug,title,description,sort_order').eq('is_active', true).order('sort_order'),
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

  useEffect(() => {
    if (!cardsRef.current || loading) return;
    const cards = cardsRef.current.querySelectorAll('.subject-card');
    gsap.fromTo(cards, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.65, stagger: 0.09, ease: 'power3.out' });
  }, [loading, subjects.length]);

  return <div className="dashboard-page">
    <section className="dashboard-hero">
      <div className="hero-grid-lines" />
      <div className="hero-copy">
        <span className="eyebrow"><span className="eyebrow-line" />CENTRO DE PREPARAÇÃO · CESD 2026</span>
        <h1>MISSÃO<br /><em>APROVAÇÃO.</em></h1>
        <p>Conhecimento, precisão e disciplina. Escolha uma matéria, inicie seu simulado e acompanhe seu desempenho.</p>
        <a href="#materias" className="button button-primary hero-cta">ESCOLHER MATÉRIA <ArrowUpRight size={17} /></a>
      </div>
      <div className="hero-mark" aria-hidden="true"><div className="hero-ring hero-ring-one" /><div className="hero-ring hero-ring-two" /><div className="hero-crosshair">✦</div><div className="hero-coordinates">S 22°48' / W 45°12'<br />EEAR · GUARATINGUETÁ</div></div>
      <div className="hero-index">01 <span>/</span> 04</div>
    </section>

    <section className="stats-strip">
      <article className="stat-card"><span className="stat-icon"><BookOpen size={17} /></span><div><strong>{subjects.length.toString().padStart(2, '0')}</strong><small>MATÉRIAS DISPONÍVEIS</small></div></article>
      <article className="stat-card"><span className="stat-icon"><Target size={17} /></span><div><strong>{completed.toString().padStart(2, '0')}</strong><small>SIMULADOS CONCLUÍDOS</small></div></article>
      <article className="stat-card"><span className="stat-icon"><Medal size={17} /></span><div><strong>{totalCorrect.toString().padStart(2, '0')}</strong><small>ACERTOS ACUMULADOS</small></div></article>
      <article className="stat-card stat-online"><span className="stat-icon"><RadioTower size={17} /></span><div><strong>{online.length.toString().padStart(2, '0')}</strong><small>ALUNOS ONLINE AGORA</small></div></article>
    </section>

    <section className="content-section" id="materias">
      <div className="section-heading"><div><span className="section-index">02 / CONTEÚDO</span><h2>Selecione sua matéria.</h2><p>Os simulados são organizados por matéria e modelo fixo de questões.</p></div><span className="section-counter">{subjects.length.toString().padStart(2, '0')} DISCIPLINAS</span></div>
      {loading ? <div className="empty-state">Carregando matérias...</div> : <div className="subject-grid" ref={cardsRef}>
        {subjects.map((subject, index) => <Link className="subject-card" key={subject.id} to={`/materias/${subject.slug}`}>
          <div className="subject-card-top"><span className="subject-number">0{index + 1}</span><span className="subject-icon">{index === 0 ? <ShieldCheck /> : index === 1 ? <Target /> : index === 2 ? <Medal /> : <BookOpen />}</span></div>
          <div className="subject-card-copy"><h3>{subject.title}</h3><p>{subject.description}</p></div>
          <div className="subject-card-bottom"><span>ACESSAR SIMULADOS</span><ChevronRight size={18} /></div>
        </Link>)}
      </div>}
    </section>

    <section className="content-section study-section" id="apostilas">
      <div className="section-heading"><div><span className="section-index">03 / FIXAÇÃO DO CONTEÚDO</span><h2>Terminou de estudar? Faça a prova.</h2><p>Um simulado pós-estudo independente para cada PDF enviado. Cada participante recebe a mesma sequência de 10 questões.</p></div><span className="section-counter">04 APOSTILAS</span></div>
      <div className="study-grid">
        {studyExams.map((exam, index) => <Link className="study-card" key={exam.slug} to={`/apostilas/${exam.slug}`}>
          <div className="study-card-top"><span>{exam.code}</span><span className="study-card-index">0{index + 1} / 04</span></div>
          <div className="study-card-mark">{exam.accent}</div>
          <div className="study-card-copy"><small>{exam.source}</small><h3>{exam.title}</h3><p>{exam.detail}</p></div>
          <div className="study-card-bottom"><span>INICIAR REVISÃO · 10 QUESTÕES</span><ChevronRight size={18} /></div>
        </Link>)}
      </div>
      <div className="study-note"><ShieldCheck size={16} /><span>As questões são autorais e baseadas no conteúdo das apostilas. A avaliação AAP é uma amostra de revisão dos módulos descritos no PDF, não substitui o estudo integral do material.</span></div>
    </section>

    <section className="lower-grid">
      <div className="ranking-preview panel-card"><div className="panel-heading"><div><span className="section-index">04 / DESEMPENHO</span><h3>Rankings por matéria</h3></div><Trophy size={20} /></div><p>Compare seus acertos acumulados com os demais participantes.</p><div className="ranking-links">{subjects.map((subject) => <Link key={subject.id} to={`/ranking/${subject.slug}`}><span>{subject.title}</span><ArrowUpRight size={15} /></Link>)}</div></div>
      <div className="online-preview panel-card"><div className="panel-heading"><div><span className="section-index">05 / PRESENÇA</span><h3>Alunos conectados</h3></div><span className="presence-count"><i />{online.length}</span></div><p>Participantes presentes na plataforma neste momento.</p><div className="online-list">{online.slice(0, 6).map((member: PresenceMember) => <div className="online-member" key={member.user_id}><span className="avatar avatar-small">{member.display_name.slice(0, 1).toUpperCase()}</span><strong>{member.display_name}</strong><small>ONLINE</small></div>)}{online.length === 0 && <div className="no-online">Você aparecerá aqui enquanto estiver conectado.</div>}</div></div>
    </section>
    <div className="dashboard-footnote"><Clock3 size={14} /> O cronômetro de cada prova começa somente quando você inicia a tentativa. <span>MODELOS FIXOS · MESMA ORDEM PARA TODOS</span></div>
  </div>;
}
