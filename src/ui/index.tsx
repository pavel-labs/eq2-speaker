import { createRoot } from 'react-dom/client';
import { api } from './api';
import { App } from './App';

async function render() {
  const { settings, status } = await api.init();
  const root = createRoot(document.getElementById('root')!);
  root.render(<App initialSettings={settings} initialStatus={status} />);
}

render();
