import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ProflowProvider } from './context/ProflowContext';

export default function App() {
  return (
    <ErrorBoundary>
      <ProflowProvider>
        <AppShell />
      </ProflowProvider>
    </ErrorBoundary>
  );
}
