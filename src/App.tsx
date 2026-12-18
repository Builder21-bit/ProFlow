import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProflowLogo } from './components/ProflowLogo';
import { SignInView } from './components/SignInView';
import { ProflowProvider, useProflow } from './context/ProflowContext';

function ProflowRoot() {
  const { authReady, dataReady, user } = useProflow();

  if (!authReady || (user && !dataReady)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg)] px-4">
        <ProflowLogo size="lg" />
        <p className="mt-4 text-xs text-[var(--mute)]">
          Loading workspace...
        </p>
      </div>
    );
  }

  if (!user) {
    return <SignInView />;
  }

  return <AppShell />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ProflowProvider>
        <ProflowRoot />
      </ProflowProvider>
    </ErrorBoundary>
  );
}
