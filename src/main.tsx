import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {EvaluationProvider} from './context/EvaluationContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <EvaluationProvider>
    <App />
  </EvaluationProvider>
);
