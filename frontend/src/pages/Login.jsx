import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { saveSession } from '../auth';

function Login() {
  const [nom, setNom] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/auth/login', { nom, password });
      saveSession(res.data);
      navigate(`/${res.data.role}`);
    } catch (err) {
      const msg = err.response?.data?.detail || 'Erreur de connexion';
      setError(msg);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h2>Connexion MiniRH</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Nom d'utilisateur</label>
            <input
              type="text"
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              required
              autoFocus
            />
          </div>
          <div className="form-group">
            <label>Mot de passe</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error && <p className="error-msg">{error}</p>}
          <button type="submit" className="btn btn-primary btn-block">
            Se connecter
          </button>
        </form>
      </div>
    </div>
  );
}

export default Login;