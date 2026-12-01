import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, ChevronRight, ClipboardList, Search, X } from "lucide-react";
import { supabase } from "../../lib/supabase/client";

type SubjectRow = {
  id: string;
  slug: string;
  title: string;
  track: "CFC" | "AAP" | "CESD" | null;
  sort_order: number | null;
};

const TRACKS = [
  { key: "CFC", title: "CFC", description: "Provas gerais e questões de referência." },
  { key: "AAP", title: "Campo Técnico AAP", description: "Conteúdo técnico, saúde, apoio e especialidades." },
  { key: "CESD", title: "CESD", description: "DICA, higiene, ética e legislação militar." },
] as const;

export default function ExamDrawer() {
  const [open, setOpen] = useState(false);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;
    const loadSubjects = async () => {
      setLoading(true);
      const client = supabase;
      if (!client) {
        if (active) setLoading(false);
        return;
      }
      const { data, error } = await client
        .from("subjects")
        .select("id, slug, title, track, sort_order")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });
      if (active) {
        if (!error && data) setSubjects(data as SubjectRow[]);
        setLoading(false);
      }
    };
    void loadSubjects();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const sections = useMemo(() => TRACKS.map((track) => ({
    ...track,
    subjects: subjects
      .filter((subject) => subject.track === track.key)
      .filter((subject) => subject.title.toLowerCase().includes(search.toLowerCase())),
  })), [subjects, search]);

  return (
    <>
      <button
        className="exam-drawer-trigger"
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <ClipboardList size={17} />
        <span>Provas</span>
      </button>

      {open && (
        <div className="exam-drawer-layer">
          <button
            className="exam-drawer-backdrop"
            type="button"
            aria-label="Fechar menu de provas"
            onClick={() => setOpen(false)}
          />
          <aside className="exam-drawer-panel" role="dialog" aria-modal="true" aria-labelledby="exam-drawer-title">
            <header className="exam-drawer-header">
              <div className="exam-drawer-heading">
                <span className="exam-drawer-icon"><BookOpen size={19} /></span>
                <div>
                  <p className="exam-drawer-eyebrow">Área de treinamento</p>
                  <h2 id="exam-drawer-title">Central de provas</h2>
                  <p>Escolha uma área para abrir seus simulados.</p>
                </div>
              </div>
              <button className="exam-drawer-close" type="button" onClick={() => setOpen(false)} aria-label="Fechar">
                <X size={20} />
              </button>
            </header>

            <label className="exam-drawer-search">
              <Search size={16} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar matéria..."
                aria-label="Buscar matéria"
              />
            </label>

            <div className="exam-drawer-content">
              {loading && <p className="exam-drawer-state">Carregando provas...</p>}
              {!loading && sections.every((section) => section.subjects.length === 0) && (
                <p className="exam-drawer-state">Nenhuma matéria encontrada para essa busca.</p>
              )}
              {!loading && sections.map((section) => section.subjects.length > 0 && (
                <section className="exam-drawer-section" key={section.key}>
                  <div className="exam-drawer-section-head">
                    <div>
                      <h3>{section.title}</h3>
                      <p>{section.description}</p>
                    </div>
                    <span>{section.subjects.length}</span>
                  </div>
                  <div className="exam-drawer-links">
                    {section.subjects.map((subject) => (
                      <Link
                        className="exam-drawer-link"
                        key={subject.id}
                        to={`/materias/${subject.slug}`}
                        onClick={() => setOpen(false)}
                      >
                        <span>{subject.title}</span>
                        <ChevronRight size={16} />
                      </Link>
                    ))}
                  </div>
                </section>
              ))}
            </div>
            <footer className="exam-drawer-footer">
              <span>Selecione uma matéria para ver os modelos e iniciar o simulado.</span>
            </footer>
          </aside>
        </div>
      )}
    </>
  );
}
