import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { Brand } from '../../components/ui/Brand';

export function LoginPage() {
  const { signIn, signUp, user, loading, configured } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { if (!loading && user) navigate('/', { replace: true }); }, [loading, user, navigate]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(''); setMessage(''); setBusy(true);
    try {
      if (mode === 'login') await signIn(email, password);
      else {
        if (name.trim().length < 2) throw new Error('Informe seu nome para aparecer nos rankings.');
        await signUp(name, email, password);
        setMessage('Cadastro enviado. Verifique seu e-mail caso a confirmação esteja habilitada no Supabase.');
        setMode('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível autenticar.');
    } finally { setBusy(false); }
  }

  return <main className="auth-page">
    <section className="auth-visual">
      <div className="auth-visual-noise" />
      <Brand />
      <div className="auth-visual-main">
        <span className="eyebrow"><span className="eyebrow-line" />TREINAMENTO · DISCIPLINA · RESULTADO</span>
        <h1>PREPARE-SE<br />PARA O <em>PRÓXIMO</em><br />DESAFIO.</h1>
        <p>Treine com questões estruturadas a partir do material do CESD. Acompanhe sua evolução e compare resultados com sua turma.</p>
        <div className="auth-visual-stats">
          <div><strong>04</strong><span>MATÉRIAS</span></div><i />
          <div><strong>05</strong><span>FORMATOS</span></div><i />
          <div><strong>24/7</strong><span>ACESSO</span></div>
        </div>
      </div>
      <div className="visual-coordinate">SISTEMA DE PREPARAÇÃO · BRASIL · 2026</div>
    </section>
    <section className="auth-panel">
      <div className="auth-panel-top"><span>ÁREA DO ALUNO</span><span className="secure-label"><ShieldCheck size={14} /> AMBIENTE SEGURO</span></div>
      <div className="auth-form-wrap">
        <div className="auth-form-heading"><span className="section-index">01 / ACESSO</span><h2>{mode === 'login' ? 'Bem-vindo de volta.' : 'Crie seu acesso.'}</h2><p>{mode === 'login' ? 'Entre para continuar sua preparação.' : 'Cadastre-se para acompanhar seus simulados e rankings.'}</p></div>
        {!configured && <div className="notice notice-warning">O Supabase ainda precisa ser configurado no arquivo de ambiente para habilitar o acesso.</div>}
        {error && <div className="notice notice-error">{error}</div>}
        {message && <div className="notice notice-success">{message}</div>}
        <form className="auth-form" onSubmit={submit}>
          {mode === 'register' && <label className="field"><span>NOME DE EXIBIÇÃO</span><div className="input-wrap"><UserRound size={17} /><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Como aparecerá no ranking" required minLength={2} /></div></label>}
          <label className="field"><span>E-MAIL</span><div className="input-wrap"><Mail size={17} /><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="seu.email@exemplo.com" required /></div></label>
          <label className="field"><span>SENHA</span><div className="input-wrap"><LockKeyhole size={17} /><input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="Mínimo de 6 caracteres" required minLength={6} /><button type="button" className="reveal-button" onClick={() => setShowPassword(!showPassword)} aria-label="Mostrar senha">{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></label>
          <button className="button button-primary auth-submit" disabled={!configured || busy}>{busy ? 'AGUARDE...' : mode === 'login' ? 'ENTRAR NA PLATAFORMA' : 'CRIAR CONTA'}<ArrowRight size={17} /></button>
        </form>
        <div className="auth-switch">{mode === 'login' ? 'Ainda não possui acesso?' : 'Já possui uma conta?'} <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setMessage(''); }}>{mode === 'login' ? 'Criar cadastro' : 'Entrar'}</button></div>
        <div className="auth-note"><LockKeyhole size={13} /> Sua sessão permanece ativa neste dispositivo até você sair da conta.</div>
      </div>
      <div className="auth-panel-bottom"><span>SIMULADO-CESD-2026</span><span>FORÇA AÉREA BRASILEIRA · ESTUDO</span></div>
    </section>
  </main>;
}
