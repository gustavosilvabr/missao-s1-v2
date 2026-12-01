import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Clock3, FileText, Lock, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { startExam } from './exam.service';
import type { ExamModel, Subject } from '../../types/app';

const sizes = [10, 15, 20, 30, 40];

export function ExamSetupPage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const postStudyMode = location.pathname.startsWith('/apostilas/');
  const [subject, setSubject] = useState<Subject | null>(null);
  const [models, setModels] = useState<ExamModel[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [modelId, setModelId] = useState('');
  const isFixedCfcGeneral = slug === 'cfc-geral';
  const isGeneralSubject = ['campo-tecnico-aap', 'etica-profissional-militar', 'higiene-seguranca-trabalho', 'legislacao-militar-doutrina', 'cfc-geral'].includes(slug);
  const isCfcSpecial = slug === 'cfc-geral' || slug === 'cfc-questoes-referencia';
  const isTopicSubject = slug.startsWith('aap-') || slug.startsWith('cesd-');
  const isSingleModel = isCfcSpecial || isTopicSubject;
  const visibleSizes = sizes.filter((size) => size <= (counts[modelId] ?? 0));
  const [questionCount, setQuestionCount] = useState(isFixedCfcGeneral ? 40 : 10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) return;
      const { data: subjectData } = await supabase.from('subjects').select('*').eq('slug', slug).single();
      if (!active || !subjectData) return;
      setSubject(subjectData as Subject);
      let modelQuery = supabase.from('exam_models').select('*').eq('subject_id', subjectData.id).eq('status', 'published');
      modelQuery = postStudyMode ? modelQuery.eq('model_number', 90) : modelQuery.in('model_number', isSingleModel ? [1] : [1, 2, 3]);
      const { data: modelData } = await modelQuery.order('model_number');
      if (!active) return;
      // A versão mais nova de cada modelo publicado substitui a anterior na tela.
      const byNumber = new Map<number, ExamModel>();
      for (const model of ((modelData ?? []) as ExamModel[]).sort((a, b) => b.version - a.version)) {
        if (!byNumber.has(model.model_number)) byNumber.set(model.model_number, model);
      }
      const availableModels = [...byNumber.values()].sort((a, b) => a.model_number - b.model_number);
      setModels(availableModels);
      if (availableModels.length) setModelId(availableModels[0].id);
      const nextCounts: Record<string, number> = {};
      await Promise.all(availableModels.map(async (model) => {
        const { count } = await supabase!.from('exam_model_questions').select('*', { count: 'exact', head: true }).eq('exam_model_id', model.id);
        nextCounts[model.id] = count ?? 0;
      }));
      if (active) setCounts(nextCounts);
    }
    void load();
    return () => { active = false; };
  }, [slug, postStudyMode, isSingleModel]);

  useEffect(() => {
    setQuestionCount(isFixedCfcGeneral ? 40 : 10);
  }, [slug, isFixedCfcGeneral]);

  const selectedModel = models.find((model) => model.id === modelId);
  const available = counts[modelId] ?? 0;
  const duration = useMemo(() => selectedModel ? Math.ceil(questionCount * Number(selectedModel.minutes_per_question)) : Math.ceil(questionCount * 1.5), [selectedModel, questionCount]);

  async function begin() {
    if (!modelId) return;
    setBusy(true); setError('');
    try {
      const attempt = await startExam(modelId, questionCount);
      navigate(`/simulado/${attempt.attempt_id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível iniciar o simulado.');
    } finally { setBusy(false); }
  }

  if (!subject) return <div className="empty-state">Carregando matéria...</div>;

  return <div className="setup-page">
    <Link to="/" className="back-link"><ArrowLeft size={15} /> VOLTAR AO PAINEL</Link>
    <div className="setup-heading"><span className="section-index">{postStudyMode ? 'REVISÃO APÓS O ESTUDO' : 'CONFIGURAÇÃO / SIMULADO'}</span><h1>{postStudyMode ? 'Simulado da apostila' : subject.title}<span>.</span></h1><p>{postStudyMode ? 'Uma avaliação exclusiva deste material. Faça depois de concluir sua leitura.' : isFixedCfcGeneral ? 'Prova integrada de nível CFC: 40 questões, todas as matérias dos PDFs e duração de 2 horas.' : isCfcSpecial ? 'Questões de referência no padrão da avaliação CFC/AAP, com correção comentada.' : 'Defina o modelo e o tamanho da prova antes de iniciar.'}</p></div>
    {error && <div className="notice notice-error">{error}</div>}
    <div className="setup-layout">
      <div className="setup-main">
        <section className="setup-block"><div className="block-heading"><span>01</span><div><h2>{postStudyMode ? 'Avaliação exclusiva da apostila' : 'Escolha o modelo'}</h2><p>{postStudyMode ? 'Prova fixa de revisão, igual para todos os alunos.' : isGeneralSubject ? 'Cada modelo tem um banco próprio. Nas provas gerais de 10 e 15 questões, a seleção varia e distribui melhor os conteúdos.' : 'Cada modelo possui uma sequência fixa de questões.'}</p></div></div>
          <div className="model-grid">{(postStudyMode ? [90] : isSingleModel ? [1] : [1, 2, 3]).map((number) => {
            const model = models.find((item) => item.model_number === number);
            const active = model?.id === modelId;
            return <button key={number} className={`model-card ${active ? 'selected' : ''} ${!model ? 'disabled' : ''}`} disabled={!model} onClick={() => model && setModelId(model.id)}>
              <span className="model-code">{postStudyMode ? 'PÓS-ESTUDO' : `MODELO 0${number}`}</span><strong>{model ? model.title : 'Em preparação'}</strong><small>{model ? `${counts[model.id] ?? '…'} questões publicadas` : 'Banco de questões não publicado'}</small>{active && <span className="model-check"><Check size={13} /></span>}
            </button>;
          })}</div>
        </section>
        <section className="setup-block"><div className="block-heading"><span>02</span><div><h2>Quantidade de questões</h2><p>Escolha o tamanho da avaliação. Os tamanhos disponíveis dependem do banco publicado neste modelo.</p></div></div>
          <div className="size-grid">{visibleSizes.map((size) => <button key={size} className={`size-option ${questionCount === size ? 'selected' : ''}`} disabled={size > available} onClick={() => setQuestionCount(size)}><strong>{size}</strong><small>QUESTÕES</small>{size > available && <span className="size-lock"><Lock size={11} />{available} disponíveis</span>}</button>)}</div>
          <div className="inline-hint"><FileText size={15} /> {isFixedCfcGeneral ? 'Prova geral CFC: 40 questões correspondem a 120 minutos; os demais tamanhos são calculados conforme o banco publicado.' : isCfcSpecial ? `${available} questões de referência publicadas. Os tamanhos exibidos acompanham o total disponível neste banco.` : `${available} questões publicadas neste modelo. As opções de 10, 15, 20, 30 e 40 questões ficam disponíveis conforme o total do banco.`}</div>
        </section>
      </div>
      <aside className="setup-summary"><span className="section-index">RESUMO DA PROVA</span><h3>Pronto para começar?</h3><div className="summary-row"><span>Matéria</span><strong>{subject.title}</strong></div><div className="summary-row"><span>Modelo</span><strong>{selectedModel ? (postStudyMode ? 'Pós-estudo' : `Modelo 0${selectedModel.model_number}`) : '—'}</strong></div><div className="summary-row"><span>Questões</span><strong>{questionCount}</strong></div><div className="summary-row"><span>{isFixedCfcGeneral ? 'Duração da prova' : 'Tempo estimado'}</span><strong><Clock3 size={14} /> {duration} min</strong></div><div className="summary-rule" /><div className="summary-notice"><ShieldCheck size={17} /><p>{isGeneralSubject ? 'Nas provas gerais de 10 e 15 questões, a seleção varia a cada tentativa e distribui as perguntas entre as áreas do conteúdo. A seleção fica salva para a correção.' : 'A ordem das questões segue a sequência publicada deste modelo.'}</p></div><button className="button button-primary start-button" disabled={!selectedModel || available < questionCount || busy} onClick={() => void begin()}>{busy ? 'PREPARANDO...' : 'INICIAR SIMULADO'}<ArrowRight size={17} /></button><small className="summary-foot">O cronômetro começa após a criação da tentativa. {isGeneralSubject ? 'A revisão exibirá exatamente as questões selecionadas nesta tentativa.' : postStudyMode ? 'Esta avaliação revisa o material selecionado.' : 'A sequência é fixa para todos os alunos que escolhem este modelo.'}</small></aside>
    </div>
  </div>;
}
