import { Outlet, useNavigate, useLocation } from 'react-router';
import { useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { supabase } from './services/supabase';

export function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [userName, setUserName] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setUserName(session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'Explorer');
        if (location.pathname === '/onboarding') navigate('/');
      } else {
        if (location.pathname !== '/onboarding') navigate('/onboarding');
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setUserName(session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'Explorer');
        if (location.pathname === '/onboarding') navigate('/');
      } else {
        setUserName('');
        if (location.pathname !== '/onboarding') navigate('/onboarding');
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate, location.pathname]);

  if (loading) {
    return <div className="flex h-screen items-center justify-center bg-slate-50"><div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-sky-500"></div></div>;
  }

  if (location.pathname === '/onboarding') {
    return <Outlet />;
  }

  return (
    <div className="flex h-screen overflow-hidden flex-col bg-[radial-gradient(circle_at_top,_rgba(205,223,255,0.9),_transparent_36%),linear-gradient(180deg,_#f6f7fb_0%,_#eef2f7_100%)] text-[var(--foreground)] dark:bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.1),_transparent_36%),linear-gradient(180deg,_var(--background)_0%,_var(--sidebar-accent)_100%)]">
      <Navbar userName={userName} />
      <div className="flex-1 overflow-hidden w-full max-w-[1600px] mx-auto transition-colors">
        <Outlet />
      </div>
    </div>
  );
}
