import { ShieldCheck } from 'lucide-react';
export function Brand({ compact = false }: { compact?: boolean }) {
  return <div className={`brand ${compact ? 'brand-compact' : ''}`}>
    <span className="brand-mark"><ShieldCheck size={compact ? 19 : 23} strokeWidth={1.8} /></span>
    <span className="brand-copy"><strong>SIMULADO<span>CESD</span></strong><small>PREPARAÇÃO OPERACIONAL · 2026</small></span>
  </div>;
}
