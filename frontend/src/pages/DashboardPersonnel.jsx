import React, { useState, useEffect } from 'react';
import api from '../api';
import { getSession } from '../auth';

function DashboardPersonnel() {
  const [balance, setBalance] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [form, setForm] = useState({
    date_debut: '',
    date_fin: '',
    type_conge: 'annuel',
    motif: '',
  });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const session = getSession();

  const loadData = async () => {
    try {
      const [balRes, leavesRes] = await Promise.all([
        api.get(`/leaves/balance/${session.user_id}`),
        api.get('/leaves'),
      ]);
      setBalance(balRes.data);
      setLeaves(leavesRes.data);
    } catch (err) {
      setError('Erreur lors du chargement des données');
    }
  };

  useEffect(() => { loadData(); }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      await api.post('/leaves', form);
      setForm({ date_debut: '', date_fin: '', type_conge: 'annuel', motif: '' });
      setMsg('Demande de congé envoyée');
      loadData();
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur lors de la création');
    }
  };

  const badgeClass = (statut) => {
    if (statut === 'valide') return 'badge-ok';
    if (statut === 'refuse') return 'badge-ko';
    return 'badge-pending';
  };

  return (
    <div>
      <h2>Mon espace personnel</h2>

      {balance && (
        <div className="balance-cards">
          <div className="balance-card">
            <span className="balance-label">Jours annuels</span>
            <span className="balance-value">{balance.jours_annuels}</span>
          </div>
          <div className="balance-card">
            <span className="balance-label">Utilisés</span>
            <span className="balance-value">{balance.jours_utilises}</span>
          </div>
          <div className="balance-card">
            <span className="balance-label">Restants</span>
            <span className="balance-value">{balance.jours_restants}</span>
          </div>
        </div>
      )}

      {msg && <p className="success-msg">{msg}</p>}
      {error && <p className="error-msg">{error}</p>}

      <div className="section">
        <h3>Nouvelle demande de congé</h3>
        <form onSubmit={handleSubmit} className="leave-form">
          <div className="form-row">
            <div className="form-group">
              <label>Date début</label>
              <input type="date" value={form.date_debut} onChange={(e) => setForm({ ...form, date_debut: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Date fin</label>
              <input type="date" value={form.date_fin} onChange={(e) => setForm({ ...form, date_fin: e.target.value })} required />
            </div>
            <div className="form-group">
              <label>Type</label>
              <select value={form.type_conge} onChange={(e) => setForm({ ...form, type_conge: e.target.value })}>
                <option value="annuel">Annuel</option>
                <option value="maladie">Maladie</option>
                <option value="sans solde">Sans solde</option>
              </select>
            </div>
          </div>
          <div className="form-group">
            <label>Motif (optionnel)</label>
            <textarea value={form.motif} onChange={(e) => setForm({ ...form, motif: e.target.value })} rows={2} />
          </div>
          <button type="submit" className="btn btn-primary">Envoyer la demande</button>
        </form>
      </div>

      <div className="section">
        <h3>Mes congés</h3>
        {leaves.length === 0 ? (
          <p className="empty">Aucun congé pour le moment</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Dates</th>
                <th>Type</th>
                <th>Motif</th>
                <th>Statut</th>
                <th>Commentaire</th>
              </tr>
            </thead>
            <tbody>
              {leaves.map((lv) => (
                <tr key={lv.id}>
                  <td>{lv.date_debut} → {lv.date_fin}</td>
                  <td>{lv.type_conge}</td>
                  <td>{lv.motif || '-'}</td>
                  <td><span className={`badge ${badgeClass(lv.statut)}`}>{lv.statut}</span></td>
                  <td>{lv.commentaire_direction || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default DashboardPersonnel;