import ExamDrawer from "@/components/layout/ExamDrawer";
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BookOpenCheck, LogOut, Moon, RadioTower, Shield, Sun, UserRound } from 'lucide-react';
import { useAuth } from '../../features/auth/AuthProvider';
import { usePresence } from '../../features/presence/usePresence';
import { Brand } from '../ui/Brand';

type Theme = 'light' | 'dark';

function readTheme(): Theme {
  try {
    return localStorage.getItem('cesd-theme') === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function AppShell() {
  const { user, displayName, signOut } = useAuth();
  const online = usePresence(user?.id, displayName);
  const navigate = useNavigate();
  const [theme, setTheme] = useState<Theme>(readTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('cesd-theme', theme); } catch { /* preferência opcional */ }
  }, [theme]);

  async function handleSignOut() {
    await signOut();
    navigate('/entrar');
  }

  return <div className="app-frame">
      <ExamDrawer />
    <aside className="sidebar">
      <Brand />
      <div className="sidebar-rule" />
      <span className="nav-caption">NAVEGAÇÃO</span>
      <nav className="main-nav" aria-label="Navegação principal">
        <NavLink to="/" end><BookOpenCheck size={18} />Painel inicial</NavLink>
        <a href="#materias" onClick={(event) => { event.preventDefault(); navigate('/'); window.setTimeout(() => document.getElementById('materias')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0); }}><Shield size={18} />Matérias</a>
      </nav>
      <div className="sidebar-bottom">
        <div className="online-pill"><i />{online.length} {online.length === 1 ? 'aluno conectado' : 'alunos conectados'}</div>
        <div className="sidebar-profile">
          <div className="avatar"><UserRound size={18} /></div>
          <div className="profile-copy"><strong>{displayName || 'Aluno'}</strong><small>CONTA AUTENTICADA</small></div>
          <button className="icon-button" title="Sair da conta" aria-label="Sair da conta" onClick={() => void handleSignOut()}><LogOut size={17} /></button>
        </div>
        <small className="sidebar-version">SIMULADO CESD · 2026</small>
      </div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div className="topbar-kicker"><span className="live-dot" />ÁREA DE ESTUDOS</div>
        <div className="topbar-right">
          <span className="topbar-online"><RadioTower size={15} /> {online.length} conectados</span>
          <span className="topbar-separator" />
          <span className="topbar-user">{displayName || 'Aluno'}</span>
          <button
            className="theme-toggle"
            type="button"
            onClick={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}
            aria-label={theme === 'light' ? 'Ativar tema escuro' : 'Ativar tema claro'}
            title={theme === 'light' ? 'Ativar tema escuro' : 'Ativar tema claro'}
          >
            {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
            <span>{theme === 'light' ? 'Escuro' : 'Claro'}</span>
          </button>
          <button className="mobile-logout" type="button" title="Sair da conta" aria-label="Sair da conta" onClick={() => void handleSignOut()}><LogOut size={17} /></button>
        </div>
      </header>
      <div className="page-content"><Outlet context={{ online }} /></div>
      <footer className="site-footer"><span>SIMULADO CESD 2026</span><span>Material de estudo e revisão</span></footer>
    </main>
  </div>;
}
