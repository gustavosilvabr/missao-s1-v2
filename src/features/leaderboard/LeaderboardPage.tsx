import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Medal, Trophy } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { useAuth } from '../auth/AuthProvider';
import { loadSubjectLeaderboard } from './leaderboard.service';
import type { Subject } from '../../types/app';

export function LeaderboardPage() {
  const { slug = '' } = useParams();
  const { user } = useAuth();
  const [subject, setSubject] = useState<Subject | null>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) return;
      const { data } = await supabase.from('subjects').select('*').eq('slug', slug).single();
      if (!active) return;
      if (data) setSubject(data as Subject);
      try { const result = await loadSubjectLeaderboard(slug); if (active) setRows(result as any[]); }
      catch (err) { setError(err instanceof Error ? err.message : 'Falha ao carregar ranking.'); }
      finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [slug]);

  return <div className="leaderboard-page"><Link to="/" className="back-link"><ArrowLeft size={15} /> VOLTAR AO PAINEL</Link><div className="setup-heading"><span className="section-index">RANKING / MATÉRIA</span><h1>{subject?.title ?? 'Ranking'}<span>.</span></h1><p>Classificação por acertos acumulados nas tentativas finalizadas.</p></div><div className="ranking-table-card"><div className="ranking-table-heading"><div><Trophy size={20} /><strong>CLASSIFICAÇÃO GERAL</strong></div><span>ATUALIZADO EM TEMPO REAL AO ABRIR</span></div>{loading ? <div className="empty-state">Carregando ranking...</div> : error ? <div className="empty-state">{error}</div> : rows.length === 0 ? <div className="empty-state">Nenhum simulado concluído nesta matéria ainda.</div> : <div className="ranking-table"><div className="ranking-table-head"><span>POSIÇÃO</span><span>PARTICIPANTE</span><span>ACERTOS</span><span>QUESTÕES</span><span>APROVEITAMENTO</span></div>{rows.map((row, index) => <div className="ranking-table-row" key={`${row.display_name}-${index}`}><span className={`rank-badge ${row.position <= 3 ? 'top-rank' : ''}`}>{String(row.position).padStart(2, '0')}</span><strong>{row.display_name}{row.user_id === user?.id ? ' (você)' : ''}</strong><b>{row.total_correct}</b><span>{row.total_questions}</span><span>{Number(row.accuracy_percent).toFixed(1)}%</span></div>)}</div>}</div><div className="ranking-footnote"><Medal size={15} /> O ranking acumula todos os acertos registrados para cada participante nesta matéria. Tentativas abandonadas não entram na classificação.</div></div>;
}
