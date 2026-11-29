import React, { useCallback, useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { PublicLayout } from './components/layout/PublicLayout.tsx';
import { HomePage } from './pages/public/HomePage.tsx';
import { PlatformPage } from './pages/public/PlatformPage.tsx';
import { SolutionsPage } from './pages/public/SolutionsPage.tsx';
import { TechnologyPage } from './pages/public/TechnologyPage.tsx';
import { AboutPage } from './pages/public/AboutPage.tsx';
import { EarlyAccessPage } from './pages/public/EarlyAccessPage.tsx';
import { ContactPage } from './pages/public/ContactPage.tsx';
import { AuthPage } from './pages/auth/AuthPage.tsx';
import { ConsoleLayout } from './pages/console/ConsoleLayout.tsx';
import { AdminConsoleView } from './pages/admin/AdminConsoleView.tsx';

function normalizePath(pathname: string): string {
  if (!pathname || pathname === '') return '/';
  return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
}

function AppRouter() {
  const { user } = useAuth();
  const [path, setPath] = useState<string>(() => normalizePath(window.location.pathname));
  const [inspectedMerchant, setInspectedMerchant] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const navigate = useCallback((target: string) => {
    const clean = normalizePath(target);
    if (window.location.pathname !== clean) {
      window.history.pushState({}, '', clean);
    }
    setPath(clean);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPop = () => setPath(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Console routes (authenticated)
  if (path === '/console') {
    if (!user) {
      return (
        <PublicLayout currentPath="/login" onNavigate={navigate}>
          <AuthPage onNavigate={navigate} />
        </PublicLayout>
      );
    }
    return (
      <ConsoleLayout
        onNavigate={navigate}
        inspectedMerchantId={inspectedMerchant?.id}
        inspectedMerchantName={inspectedMerchant?.name}
      />
    );
  }

  if (path === '/admin') {
    if (!user) {
      return (
        <PublicLayout currentPath="/login" onNavigate={navigate}>
          <AuthPage onNavigate={navigate} />
        </PublicLayout>
      );
    }
    if (!user.isPlatformAdmin) {
      return (
        <ConsoleLayout onNavigate={navigate} />
      );
    }
    return (
      <AdminConsoleView
        onNavigate={navigate}
        onInspectMerchant={(id, name) => {
          setInspectedMerchant({ id, name });
          navigate('/console');
        }}
      />
    );
  }

  return (
    <PublicLayout currentPath={path} onNavigate={navigate}>
      {path === '/' && <HomePage onNavigate={navigate} />}
      {path === '/platform' && <PlatformPage onNavigate={navigate} />}
      {path === '/solutions' && <SolutionsPage onNavigate={navigate} />}
      {path === '/technology' && <TechnologyPage onNavigate={navigate} />}
      {path === '/about' && <AboutPage onNavigate={navigate} />}
      {path === '/early-access' && <EarlyAccessPage onNavigate={navigate} />}
      {path === '/contact' && <ContactPage onNavigate={navigate} />}
      {path === '/login' && <AuthPage onNavigate={navigate} />}
      {![
        '/',
        '/platform',
        '/solutions',
        '/technology',
        '/about',
        '/early-access',
        '/contact',
        '/login',
      ].includes(path) && <HomePage onNavigate={navigate} />}
    </PublicLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
