import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BookOpenCheck, LogOut, RadioTower, Shield, UserRound } from 'lucide-react';
import { useAuth } from '../../features/auth/AuthProvider';
import { usePresence } from '../../features/presence/usePresence';
import { Brand } from '../ui/Brand';

export function AppShell() {
  const { user, displayName, signOut } = useAuth();
  const online = usePresence(user?.id, displayName);
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    navigate('/entrar');
  }

  return <div className="app-frame">
    <aside className="sidebar">
      <Brand />
      <div className="sidebar-rule" />
      <span className="nav-caption">PLATAFORMA</span>
      <nav className="main-nav">
        <NavLink to="/" end><BookOpenCheck size={17} />Painel inicial</NavLink>
        <a href="#materias" onClick={(event) => { event.preventDefault(); navigate('/'); document.getElementById('materias')?.scrollIntoView({ behavior: 'smooth' }); }}><Shield size={17} />Matérias</a>
      </nav>
      <div className="sidebar-bottom">
        <div className="online-pill"><i />{online.length} {online.length === 1 ? 'militar online' : 'militares online'}</div>
        <div className="sidebar-profile">
          <div className="avatar"><UserRound size={17} /></div>
          <div className="profile-copy"><strong>{displayName || 'Aluno'}</strong><small>ACESSO AUTENTICADO</small></div>
          <button className="icon-button" title="Sair" onClick={() => void handleSignOut()}><LogOut size={16} /></button>
        </div>
        <small className="sidebar-version">SIMULADO CESD · BUILD 2026.01</small>
      </div>
    </aside>
    <main className="main-area">
      <header className="topbar">
        <div className="topbar-kicker"><span className="live-dot" />AMBIENTE DE TREINAMENTO</div>
        <div className="topbar-right"><span><RadioTower size={14} /> {online.length} conectados</span><span className="topbar-separator" /><span className="topbar-user">{displayName}</span></div>
      </header>
      <div className="page-content"><Outlet context={{ online }} /></div>
      <footer className="site-footer">DESENVOLVIDO POR <strong>GUSTAVO PEREIRA DA SILVA</strong> · SOLDADO DA FORÇA AÉREA BRASILEIRA · PROGRAMADOR FULL-STACK</footer>
    </main>
  </div>;
}
