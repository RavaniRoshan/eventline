import { BrowserRouter } from 'react-router-dom';

import { AppRoutes } from './AppRoutes.js';
import { Providers } from './providers.js';
import { AuthProvider } from '../features/auth/AuthContext.js';

export function App() {
  return (
    <Providers>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </Providers>
  );
}
