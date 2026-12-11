import { BrowserRouter } from 'react-router-dom';

import { AppRoutes } from './AppRoutes.js';
import { Providers } from './providers.js';

export function App() {
  return (
    <Providers>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </Providers>
  );
}
