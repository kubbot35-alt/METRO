import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './core';
import './index.css';

if (import.meta.env.PROD) {
  const noop = (): void => {};
  console.log = noop;
  console.debug = noop;
  console.info = noop;
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
