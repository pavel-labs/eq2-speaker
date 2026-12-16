import { createRoot } from 'react-dom/client';
import { api } from './api';
import { App } from './App';

async function render() {
  const info = await api.init();
  const root = createRoot(document.getElementById('root')!);
  root.render(<App info={info} />);
}

render();
