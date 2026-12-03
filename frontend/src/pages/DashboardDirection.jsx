import React, { useState, useEffect } from 'react';
import api from '../api';
import { getSession } from '../auth';
import PlanningView from './PlanningView';

function DashboardDirection() {
  const [leaves, setLeaves] = useState([]);
  const [users, setUsers] = useState([]);
  const [filterStatus, setFilterStatus] = useState('');
  const [filterUser, setFilterUser] = useState('');
  const [form, setForm] = useState({
    user_id: '',
    date_debut: '',
    date_fin: '',
    type_conge: 'annuel',
    motif: '',
    statut: 'valide',
  });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [tab, setTab] = useState('leaves');
  const session = getSession();

  const loadData = async () => {
    try {
      const [usersRes, leavesRes] = await Promise.all([
        api.get('/users'),
        api.get('/leaves'),
      ]);
      setUsers(usersRes.data);
      setLeaves(leavesRes.data);
    } catch (err) {
      setError('Erreur de chargement');
    }
  };

  useEffect(() => { loadData(); }, []);

  const handleValidate = async (id) => {
    try {
      await api.patch(`/leaves/${id}/validate`);
      setMsg('Congé validé');
      loadData();
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur');
    }
  };

  const handleReject = async (id) => {
    const commentaire = prompt('Commentaire obligatoire pour le refus :');
    if (!commentaire || !commentaire.trim()) {
      setError('Le commentaire est obligatoire');
      return;
    }
    try {
      await api.patch(`/leaves/${id}/reject`, { commentaire: commentaire.trim() });
      setMsg('Congé refusé');
      loadData();
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur');
    }
  };

  const handleDeleteLeave = async (id) => {
    if (!window.confirm('Supprimer définitivement ce congé ?')) return;
    setMsg('');
    setError('');
    try {
      await api.delete(`/leaves/${id}`);
      setMsg('Congé supprimé');
      loadData();
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur lors de la suppression');
    }
  };

  const handleCreateForUser = async (e) => {
    e.preventDefault();
    setMsg('');
    setError('');
    if (!form.user_id) {
      setError('Veuillez sélectionner un utilisateur');
      return;
    }
    try {
      await api.post('/leaves/for-user', form);
      setForm({ user_id: '', date_debut: '', date_fin: '', type_conge: 'annuel', motif: '', statut: 'valide' });
      setMsg('Congé créé pour l\'utilisateur');
      loadData();
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur lors de la création');
    }
  };

  const filteredLeaves = leaves.filter((lv) => {
    if (filterStatus && lv.statut !== filterStatus) return false;
    if (filterUser && lv.user_id !== parseInt(filterUser)) return false;
    return true;
  });

  const pendingLeaves = leaves.filter((lv) => lv.statut === 'en_attente');
  const activeUsers = users.filter((u) => u.actif);

  const badgeClass = (statut) => {
    if (statut === 'valide') return 'badge-ok';
    if (statut === 'refuse') return 'badge-ko';
    return 'badge-pending';
  };

  return (
    <div>
      <h2>Tableau de bord {session.role === 'admin' ? 'Administrateur' : 'Direction'}</h2>

      {msg && <p className="success-msg">{msg}</p>}
      {error && <p className="error-msg">{error}</p>}

      {msg && <p className="success-msg">{msg}</p>}
      {error && <p className="error-msg">{error}</p>}

      <div className="tabs" style={{ marginTop: 0 }}>
        <button className={`tab ${tab === 'leaves' ? 'active' : ''}`} onClick={() => setTab('leaves')}>
          Congés
        </button>
        <button className={`tab ${tab === 'planning' ? 'active' : ''}`} onClick={() => setTab('planning')}>
          Planning
        </button>
      </div>

      {tab === 'leaves' && (<>
      {pendingLeaves.length > 0 && (
        <div className="section">
          <h3>Demandes en attente ({pendingLeaves.length})</h3>
          <table className="table">
            <thead>
              <tr>
                <th>Employé</th>
                <th>Dates</th>
                <th>Type</th>
                <th>Motif</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pendingLeaves.map((lv) => (
                <tr key={lv.id}>
                  <td>{lv.user_nom}</td>
                  <td>{lv.date_debut} → {lv.date_fin}</td>
                  <td>{lv.type_conge}</td>
                  <td>{lv.motif || '-'}</td>
                  <td className="actions">
                    <button className="btn btn-sm btn-ok" onClick={() => handleValidate(lv.id)}>Valider</button>
                    <button className="btn btn-sm btn-ko" onClick={() => handleReject(lv.id)}>Refuser</button>
                    <button className="btn btn-sm" onClick={() => handleDeleteLeave(lv.id)}>Suppr.</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="section">
        <h3>Créer un congé pour un personnel</h3>
        <form onSubmit={handleCreateForUser} className="leave-form">
          <div className="form-row">
            <div className="form-group">
              <label>Employé</label>
              <select value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })} required>
                <option value="">Sélectionner...</option>
                {activeUsers.map((u) => (
                  <option key={u.id} value={u.id}>{u.nom} ({u.role})</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Date début</label>
              <input type="date" value={form.date_debut} onChange={(e) => setForm({ ...form, date_debut: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Date fin</label>
              <input type="date" value={form.date_fin} onChange={(e) => setForm({ ...form, date_fin: e.target.value })} required />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Type</label>
              <select value={form.type_conge} onChange={(e) => setForm({ ...form, type_conge: e.target.value })}>
                <option value="annuel">Annuel</option>
                <option value="maladie">Maladie</option>
                <option value="sans solde">Sans solde</option>
              </select>
            </div>
            <div className="form-group">
              <label>Statut initial</label>
              <select value={form.statut} onChange={(e) => setForm({ ...form, statut: e.target.value })}>
                <option value="valide">Validé</option>
                <option value="en_attente">En attente</option>
              </select>
            </div>
            <div className="form-group">
              <label>Motif (optionnel)</label>
              <input type="text" value={form.motif} onChange={(e) => setForm({ ...form, motif: e.target.value })} />
            </div>
          </div>
          <button type="submit" className="btn btn-primary">Créer le congé</button>
        </form>
      </div>

      <div className="section">
        <h3>Tous les congés</h3>
        <div className="filters">
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">Tous statuts</option>
            <option value="en_attente">En attente</option>
            <option value="valide">Validé</option>
            <option value="refuse">Refusé</option>
          </select>
          <select value={filterUser} onChange={(e) => setFilterUser(e.target.value)}>
            <option value="">Tous utilisateurs</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.nom}</option>
            ))}
          </select>
        </div>
        {filteredLeaves.length === 0 ? (
          <p className="empty">Aucun congé trouvé</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Employé</th>
                <th>Créé par</th>
                <th>Dates</th>
                <th>Type</th>
                <th>Statut</th>
                <th>Commentaire</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredLeaves.map((lv) => (
                <tr key={lv.id}>
                  <td>{lv.user_nom}</td>
                  <td>{lv.created_by_nom}</td>
                  <td>{lv.date_debut} → {lv.date_fin}</td>
                  <td>{lv.type_conge}</td>
                  <td><span className={`badge ${badgeClass(lv.statut)}`}>{lv.statut}</span></td>
                  <td>{lv.commentaire_direction || '-'}</td>
                  <td>
                    <button className="btn btn-sm" onClick={() => handleDeleteLeave(lv.id)}>Suppr.</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      </>)}
      {tab === 'planning' && <div className="section"><PlanningView /></div>}
    </div>
  );
}

export default DashboardDirection;