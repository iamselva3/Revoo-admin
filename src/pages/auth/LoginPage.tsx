import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { LockKeyhole, Mail, AlertCircle, ArrowRight, ShieldCheck, Eye, EyeOff, Check, ArrowUpRight } from 'lucide-react';
import { apiClient } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { ThemeToggle } from '../../components/common/ThemeToggle';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid work email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});
type LoginFormValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors } } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: 'admin@genie.com', password: '' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiClient.post('/auth/admin/login', values);
      const { tokens, admin } = res.data.data;
      login(tokens.accessToken, tokens.refreshToken, admin);
      navigate('/');
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Authentication failed. Please verify credentials.');
    } finally { setIsLoading(false); }
  };

  return (
    <div className="login-shell">
      <aside className="login-story">
        <a href="/login" className="flex items-center gap-3" aria-label="Genie admin"><img src="/genie_emblem.png" alt="" className="h-9 w-9 object-contain" /><span className="text-2xl font-semibold tracking-tight text-white">Genie<span className="text-[#e8c58d]">.</span></span></a>
        <div className="login-story-copy">
          <span className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-[10px] tracking-wide text-[#c8ced8]"><span className="h-1.5 w-1.5 rounded-full bg-[#e8c58d]" /> The operations workspace</span>
          <h1>Good operations.<br /><span>Great experiences.</span></h1>
          <p>A considered workspace for the people behind every buyback. Bring your team, devices, and decisions together.</p>
          <div className="mt-10 space-y-4">
            {['One view of your entire buyback journey', 'Precise pricing. Confident decisions.', 'Your team, working in sync'].map((text) => <div key={text} className="flex items-center gap-3 text-xs text-[#c0c8d5]"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#e8c58d12] text-[#e8c58d]"><Check className="h-3 w-3" /></span>{text}</div>)}
          </div>
        </div>
        <p className="flex items-center gap-2 text-[10px] text-[#7c879a]">Genie operations console <ArrowUpRight className="h-3 w-3" /></p>
      </aside>
      <main className="login-main">
        <div className="absolute right-6 top-6"><ThemeToggle /></div>
        <div className="login-form-wrap">
          <div className="mb-10 flex items-center gap-2 lg:hidden"><img src="/genie_emblem.png" alt="" className="h-8 w-8 object-contain" /><span className="text-xl font-semibold text-slate-900">Genie.</span></div>
          <p className="eyebrow mb-3">Welcome to your workspace</p>
          <h2 className="text-[30px] font-semibold tracking-[-.04em] text-slate-900">A fresh start. Sign in.</h2>
          <p className="mt-3 text-xs leading-6 text-slate-500">Enter your work credentials to access the operations console.</p>
          <form onSubmit={handleSubmit(onSubmit)} className="mt-9 space-y-5">
            {errorMsg && <div role="alert" className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{errorMsg}</div>}
            <div>
              <label htmlFor="email" className="mb-2 block text-xs font-medium text-slate-700">Work email</label>
              <div className="relative"><Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" /><input id="email" type="email" autoComplete="username" {...register('email')} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'email-error' : undefined} className="login-input" placeholder="you@company.com" /></div>
              {errors.email && <p id="email-error" className="mt-2 text-xs text-rose-600">{errors.email.message}</p>}
            </div>
            <div>
              <label htmlFor="password" className="mb-2 block text-xs font-medium text-slate-700">Password</label>
              <div className="relative"><LockKeyhole className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" /><input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" {...register('password')} aria-invalid={!!errors.password} aria-describedby={errors.password ? 'password-error' : undefined} className="login-input pr-12" placeholder="Enter your password" /><button type="button" className="absolute right-3 top-3 rounded p-0.5 text-slate-400" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>
              {errors.password && <p id="password-error" className="mt-2 text-xs text-rose-600">{errors.password.message}</p>}
            </div>
            <button type="submit" disabled={isLoading} className="login-submit">{isLoading ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> Signing in...</> : <>Sign in to workspace <ArrowRight className="h-4 w-4" /></>}</button>
          </form>
          <p className="mt-7 flex items-center justify-center gap-2 text-[10px] text-slate-400"><ShieldCheck className="h-3.5 w-3.5" /> Restricted to authorised team members</p>
        </div>
        <p className="login-copyright">Genie. A better way to buy back.</p>
      </main>
    </div>
  );
};
