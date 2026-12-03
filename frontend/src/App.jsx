import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom';
import { getSession, clearSession } from './auth';
import PrivateRoute from './components/PrivateRoute';
import Login from './pages/Login';
import DashboardPersonnel from './pages/DashboardPersonnel';
import DashboardDirection from './pages/DashboardDirection';
import DashboardAdmin from './pages/DashboardAdmin';

function Header() {
  const session = getSession();
  const navigate = useNavigate();

  const handleLogout = () => {
    clearSession();
    navigate('/login');
  };

  if (!session) return null;

  const linkMap = {
    personnel: '/personnel',
    direction: '/direction',
    admin: '/admin',
  };

  return (
    <header className="app-header">
      <div className="header-left">
        <h1 className="app-title">MiniRH</h1>
        <nav>
          <Link to={linkMap[session.role] || '/personnel'}>
            Tableau de bord
          </Link>
        </nav>
      </div>
      <div className="header-right">
        <span className="header-user">{session.nom} ({session.role})</span>
        <button className="btn btn-logout" onClick={handleLogout}>
          Déconnexion
        </button>
      </div>
    </header>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Header />
      <main className="app-main">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/personnel" element={
            <PrivateRoute allowedRoles={['personnel', 'direction', 'admin']}>
              <DashboardPersonnel />
            </PrivateRoute>
          } />
          <Route path="/direction" element={
            <PrivateRoute allowedRoles={['direction', 'admin']}>
              <DashboardDirection />
            </PrivateRoute>
          } />
          <Route path="/admin" element={
            <PrivateRoute allowedRoles={['admin']}>
              <DashboardAdmin />
            </PrivateRoute>
          } />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

export default App;