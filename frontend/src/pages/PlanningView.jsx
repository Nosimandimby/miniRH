import React, { useState, useEffect } from 'react';
import api from '../api';

const COLORS = {
  annuel: { bg: '#3b82f6', border: '#2563eb' },
  maladie: { bg: '#ef4444', border: '#dc2626' },
  'sans solde': { bg: '#f59e0b', border: '#d97706' },
};

const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const DAY_HEADER = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

function PlanningView() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [todayCol, setTodayCol] = useState(-1);

  useEffect(() => {
    api.get('/leaves/timeline')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.detail || 'Erreur chargement planning'));
  }, []);

  if (error) return <p className="error-msg">{error}</p>;
  if (!data) return <p className="empty">Chargement du planning…</p>;
  if (data.users.length === 0) return <p className="empty">Aucun congé à afficher</p>;

  const dateMin = new Date(data.date_min + 'T12:00:00');
  const dateMax = new Date(data.date_max + 'T12:00:00');
  const today = new Date();
  today.setHours(12, 0, 0, 0);

  const totalDays = Math.ceil((dateMax - dateMin) / (1000 * 60 * 60 * 24));
  const CELL = 26;

  // Build days array
  const days = [];
  for (let d = 0; d < totalDays; d++) {
    const dt = new Date(dateMin);
    dt.setDate(dt.getDate() + d);
    days.push({
      day: dt.getDate(),
      month: dt.getMonth(),
      year: dt.getFullYear(),
      dow: dt.getDay(),
      isWeekend: dt.getDay() === 0 || dt.getDay() === 6,
      isToday: dt.toDateString() === today.toDateString(),
    });
  }

  // Month segments
  const months = [];
  let mStart = -1;
  for (let d = 0; d < days.length; d++) {
    if (d === 0 || days[d].month !== days[d - 1].month || days[d].year !== days[d - 1].year) {
      if (mStart >= 0) {
        months.push({ label: `${MONTHS[days[mStart].month]} ${days[mStart].year}`, start: mStart, end: d, days: d - mStart });
      }
      mStart = d;
    }
  }
  if (mStart >= 0) {
    months.push({ label: `${MONTHS[days[mStart].month]} ${days[mStart].year}`, start: mStart, end: days.length, days: days.length - mStart });
  }

  // Find today column
  const tCol = days.findIndex((d) => d.isToday);

  // Build leaves lookup per user: array of day indices covered by leave
  function getLeaveDays(user) {
    const covered = {};
    user.leaves.forEach((lv) => {
      const start = Math.max(0, Math.ceil((new Date(lv.date_debut + 'T12:00:00') - dateMin) / (1000 * 60 * 60 * 24)));
      const end = Math.min(totalDays, Math.ceil((new Date(lv.date_fin + 'T12:00:00') - dateMin) / (1000 * 60 * 60 * 24)));
      const color = COLORS[lv.type_conge] || { bg: '#6b7280', border: '#4b5563' };
      const opacity = lv.statut === 'valide' ? 1 : lv.statut === 'en_attente' ? 0.55 : 0.3;
      for (let d = start; d < end; d++) {
        if (!covered[d] || lv.statut === 'valide') {
          covered[d] = { color: color.bg, border: color.border, opacity, type: lv.type_conge, statut: lv.statut, id: lv.id };
        }
      }
    });
    return covered;
  }

  const userLeaveDays = data.users.map((u) => ({ user: u, days: getLeaveDays(u) }));

  const gridWidth = totalDays * CELL;

  return (
    <div className="planning-container">
      <div className="planning-header">
        <h3>Planning des congés</h3>
        <div className="planning-legend">
          <span><span className="legend-dot" style={{ background: COLORS.annuel.bg }} /> Annuel</span>
          <span><span className="legend-dot" style={{ background: COLORS.maladie.bg }} /> Maladie</span>
          <span><span className="legend-dot" style={{ background: COLORS['sans solde'].bg }} /> Sans solde</span>
          <span><span className="legend-square" style={{ background: '#f4f6f8', border: '1px solid #d1d5db' }} /> WE</span>
          <span><span className="legend-square pending-square" /> En attente</span>
        </div>
      </div>

      <div className="planning-scroll">
        <div className="pgrid" style={{ minWidth: gridWidth + 180 }}>

          {/* ── ROW 1: Mois ── */}
          <div className="pgrid-row header-row">
            <div className="pgrid-label"></div>
            {months.map((m) => (
              <div
                key={`m-${m.label}`}
                className="pgrid-month"
                style={{ left: m.start * CELL, width: m.days * CELL }}
              >
                {m.label}
              </div>
            ))}
          </div>

          {/* ── ROW 2: Jours du mois ── */}
          <div className="pgrid-row header-row">
            <div className="pgrid-label"></div>
            <div className="pgrid-day-numbers" style={{ width: gridWidth }}>
              {days.map((d, i) => (
                <div
                  key={`dn-${i}`}
                  className={`pgrid-day-num${d.isToday ? ' today' : ''}${d.dow === 0 || d.dow === 6 ? ' weekend' : ''}`}
                  style={{ left: i * CELL }}
                >
                  {d.day}
                </div>
              ))}
            </div>
          </div>

          {/* ── ROWS: Utilisateurs ── */}
          {userLeaveDays.map(({ user, days: lDays }, ui) => (
            <div key={user.id} className="pgrid-row">
              <div className="pgrid-label">{user.nom}</div>
              <div className="pgrid-cells" style={{ width: gridWidth, height: CELL }}>
                {/* Grille de fond */}
                {days.map((d, i) => (
                  <div
                    key={`c-${ui}-${i}`}
                    className={`pgrid-cell${d.isWeekend ? ' weekend' : ''}${d.isToday ? ' today' : ''}`}
                    style={{ left: i * CELL }}
                  />
                ))}
                {/* Congés (pastilles) */}
                {Object.keys(lDays).map((di) => {
                  const info = lDays[di];
                  const idx = parseInt(di);
                  return (
                    <div
                      key={`lv-${user.id}-${info.id}`}
                      className="pgrid-leave"
                      style={{
                        left: idx * CELL,
                        background: info.color,
                        opacity: info.opacity,
                        borderColor: info.border,
                      }}
                      title={`${user.nom}\n${info.type} (${info.statut})\n${days[idx].day}/${days[idx].month + 1}/${days[idx].year}`}
                    />
                  );
                })}
              </div>
            </div>
          ))}

          {/* ── Légende sous le tableau ── */}
          <div className="pgrid-row legend-row" style={{ border: 'none' }}>
            <div className="pgrid-label"></div>
            <div className="pgrid-cells" style={{ width: gridWidth, height: 26 }}>
              <div className="pgrid-cell" style={{ left: 0, background: COLORS.annuel.bg, opacity: 1 }} />
              <span className="pgrid-inline-label" style={{ left: 28 }}>Validé</span>
              <div className="pgrid-cell" style={{ left: 100, background: COLORS.annuel.bg, opacity: 0.55 }} />
              <span className="pgrid-inline-label" style={{ left: 128 }}>En attente</span>
            </div>
          </div>
        </div>
      </div>

      <p className="planning-info">
        Période : {data.date_min} → {data.date_max} | 
        <span className="badge badge-ok">Validé</span>{' '}
        <span className="badge badge-pending">En attente</span>
      </p>
    </div>
  );
}

export default PlanningView;