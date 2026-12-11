import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import 'mapbox-gl/dist/mapbox-gl.css';
import './styles/fonts.css';
import './styles/theme.css';
import './styles/global.css';
import { store } from './store';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>,
);
