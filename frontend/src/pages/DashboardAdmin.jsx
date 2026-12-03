import React, { useState, useEffect } from 'react';
import api from '../api';
import { getSession } from '../auth';
import DashboardDirection from './DashboardDirection';
import PlanningView from './PlanningView';

function DashboardAdmin() {
  const [tab, setTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [createForm, setCreateForm] = useState({
    nom: '', email: '', password: '', role: 'personnel',
  });
  const [editMode, setEditMode] = useState({});
  const [editData, setEditData] = useState({});
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const session = getSession();

  const loadUsers = async () => {
    try {
      const res = await api.get('/users');
      setUsers(res.data);
    } catch (err) {
      setError('Erreur chargement utilisateurs');
    }
  };

  const loadLeaves = async () => {
    try {
      const res = await api.get('/leaves');
      setLeaves(res.data);
    } catch (err) {
      setError('Erreur chargement congés');
    }
  };

  useEffect(() => {
    loadUsers();
    loadLeaves();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      const payload = { ...createForm, email: createForm.email || undefined };
      await api.post('/users', payload);
      setCreateForm({ nom: '', email: '', password: '', role: 'personnel' });
      setMsg('Utilisateur créé');
      loadUsers();
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur création');
    }
  };

  const toggleEdit = (user) => {
    setEditMode({ ...editMode, [user.id]: !editMode[user.id] });
    setEditData({ ...editData, [user.id]: { nom: user.nom, email: user.email || '', role: user.role } });
  };

  const handleEditSave = async (userId) => {
    setMsg('');
    setError('');
    try {
      const data = { ...editData[userId], email: editData[userId]?.email || undefined };
      await api.patch(`/users/${userId}`, data);
      setEditMode({ ...editMode, [userId]: false });
      setMsg('Utilisateur mis à jour');
      loadUsers();
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur modification');
    }
  };

  const handleDeactivate = async (userId) => {
    if (!window.confirm('Supprimer définitivement cet utilisateur et tous ses congés ?')) return;
    setMsg('');
    setError('');
    try {
      await api.delete(`/users/${userId}`);
      setMsg('Utilisateur supprimé définitivement');
      loadUsers();
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur désactivation');
    }
  };

  const badgeClass = (statut) => {
    if (statut === 'valide') return 'badge-ok';
    if (statut === 'refuse') return 'badge-ko';
    return 'badge-pending';
  };

  return (
    <div>
      <h2>Administration</h2>

      {msg && <p className="success-msg">{msg}</p>}
      {error && <p className="error-msg">{error}</p>}

      <div className="tabs">
        <button className={`tab ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>
          Utilisateurs ({users.length})
        </button>
        <button className={`tab ${tab === 'leaves' ? 'active' : ''}`} onClick={() => setTab('leaves')}>
          Congés ({leaves.length})
        </button>
        <button className={`tab ${tab === 'planning' ? 'active' : ''}`} onClick={() => setTab('planning')}>
          Planning
        </button>
      </div>

      {tab === 'users' && (
        <div>
          <div className="section">
            <h3>Créer un utilisateur</h3>
            <form onSubmit={handleCreate} className="user-form">
              <div className="form-row">
                <div className="form-group">
                  <label>Nom *</label>
                  <input type="text" value={createForm.nom} onChange={(e) => setCreateForm({ ...createForm, nom: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Email (facultatif)</label>
                  <input type="email" value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} />
                </div>
                <div className="form-group">
                  <label>Mot de passe *</label>
                  <input type="password" value={createForm.password} onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Rôle</label>
                  <select value={createForm.role} onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}>
                    <option value="personnel">Personnel</option>
                    <option value="direction">Direction</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>
              <button type="submit" className="btn btn-primary">Créer</button>
            </form>
          </div>

          <div className="section">
            <h3>Liste des utilisateurs</h3>
            <table className="table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nom</th>
                  <th>Email</th>
                  <th>Rôle</th>
                  <th>Actif</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>{u.id}</td>
                    <td>
                      {editMode[u.id] ? (
                        <input
                          type="text"
                          value={editData[u.id]?.nom || ''}
                          onChange={(e) => setEditData({ ...editData, [u.id]: { ...editData[u.id], nom: e.target.value } })}
                        />
                      ) : u.nom}
                    </td>
                    <td>
                      {editMode[u.id] ? (
                        <input
                          type="email"
                          value={editData[u.id]?.email || ''}
                          onChange={(e) => setEditData({ ...editData, [u.id]: { ...editData[u.id], email: e.target.value } })}
                        />
                      ) : (u.email || '-')}
                    </td>
                    <td>
                      {editMode[u.id] ? (
                        <select
                          value={editData[u.id]?.role || 'personnel'}
                          onChange={(e) => setEditData({ ...editData, [u.id]: { ...editData[u.id], role: e.target.value } })}
                        >
                          <option value="personnel">Personnel</option>
                          <option value="direction">Direction</option>
                          <option value="admin">Admin</option>
                        </select>
                      ) : u.role}
                    </td>
                    <td>{u.actif ? 'Oui' : 'Non'}</td>
                    <td className="actions">
                      {editMode[u.id] ? (
                        <>
                          <button className="btn btn-sm btn-ok" onClick={() => handleEditSave(u.id)}>Sauver</button>
                          <button className="btn btn-sm" onClick={() => toggleEdit(u)}>Annuler</button>
                        </>
                      ) : (
                        <button className="btn btn-sm" onClick={() => toggleEdit(u)}>Modifier</button>
                      )}
                      {u.actif && u.id !== session.user_id && (
                        <button className="btn btn-sm btn-ko" onClick={() => handleDeactivate(u.id)}>
                          Supprimer
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'leaves' && <DashboardDirection />}
      {tab === 'planning' && <PlanningView />}
    </div>
  );
}

export default DashboardAdmin;