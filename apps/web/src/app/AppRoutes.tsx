import { Route, Routes } from 'react-router-dom';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="*" element={<p className="p-8">Eventline</p>} />
    </Routes>
  );
}
