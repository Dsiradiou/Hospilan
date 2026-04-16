import { useState } from 'react'
import api from '../api'

// Barre de progression visuelle
function Barre({ valeur, max, couleur = '#1A5FA8' }) {
  const pct = max > 0 ? Math.round((valeur / max) * 100) : 0
  return (
    <div style={{ background: 'var(--grey-200)', borderRadius: 6, height: 8, width: '100%' }}>
      <div style={{
        width: `${pct}%`, height: '100%',
        background: couleur, borderRadius: 6,
        transition: 'width .4s ease'
      }} />
    </div>
  )
}

export default function Stats() {
  const [form, setForm]     = useState({ date_debut: '', date_fin: '' })
  const [data, setData]     = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError]   = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(''); setData(null); setLoading(true)
    try {
      const res = await api.get(
        `/stats/?date_debut=${form.date_debut}&date_fin=${form.date_fin}`
      )
      setData(res.data)
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur lors du chargement.')
    } finally {
      setLoading(false)
    }
  }

  const maxGardes = data
    ? Math.max(...data.charge_par_soignant.map(c => c.nb_gardes), 1)
    : 1

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Statistiques</h2>
          <p>Vue d'ensemble du planning sur une période</p>
        </div>
      </div>

      {/* Formulaire de période */}
      <div className="score-card">
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}
          style={{ display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="form-group" style={{ margin: 0 }}>
            <label>Date de début</label>
            <input type="date" value={form.date_debut} required
              onChange={e => setForm({ ...form, date_debut: e.target.value })} />
          </div>
          <div className="form-group" style={{ margin: 0 }}>
            <label>Date de fin</label>
            <input type="date" value={form.date_fin} required
              onChange={e => setForm({ ...form, date_fin: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? '⏳ Chargement…' : '📊 Analyser'}
          </button>
        </form>
      </div>

      {data && (
        <>
          {/* ── KPIs ── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 24 }}>

            <div className="score-card" style={{ marginBottom: 0, textAlign: 'center' }}>
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase',
                            letterSpacing: '.06em', color: 'var(--grey-500)', marginBottom: 8 }}>
                Taux de couverture
              </div>
              <div style={{ fontSize: 36, fontWeight: 800,
                            color: data.creneaux.taux >= 80 ? 'var(--green)' : 'var(--amber)' }}>
                {data.creneaux.taux}%
              </div>
              <div style={{ fontSize: 12, color: 'var(--grey-500)', marginTop: 4 }}>
                {data.creneaux.couverts} / {data.creneaux.total} créneaux couverts
              </div>
            </div>

            <div className="score-card" style={{ marginBottom: 0, textAlign: 'center' }}>
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase',
                            letterSpacing: '.06em', color: 'var(--grey-500)', marginBottom: 8 }}>
                Score de pénalité
              </div>
              <div style={{ fontSize: 36, fontWeight: 800,
                            color: data.score.score_total === 0 ? 'var(--green)' : 'var(--amber)' }}>
                {data.score.score_total}
              </div>
              <div style={{ fontSize: 12, color: 'var(--grey-500)', marginTop: 4 }}>
                {data.score.score_total === 0 ? 'Planning optimal ✅' : 'contraintes molles violées'}
              </div>
            </div>

            <div className="score-card" style={{ marginBottom: 0, textAlign: 'center' }}>
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase',
                            letterSpacing: '.06em', color: 'var(--grey-500)', marginBottom: 8 }}>
                Créneaux sous-couverts
              </div>
              <div style={{ fontSize: 36, fontWeight: 800,
                            color: data.creneaux.sous_couverts.length === 0 ? 'var(--green)' : 'var(--red)' }}>
                {data.creneaux.sous_couverts.length}
              </div>
              <div style={{ fontSize: 12, color: 'var(--grey-500)', marginTop: 4 }}>
                {data.creneaux.sous_couverts.length === 0 ? 'Tous les créneaux pourvus ✅' : 'créneaux à risque'}
              </div>
            </div>
          </div>

          {/* ── Charge par soignant ── */}
          {data.charge_par_soignant.length > 0 && (
            <div className="score-card">
              <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--navy)', marginBottom: 18 }}>
                Charge par soignant
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {data.charge_par_soignant.map(c => (
                  <div key={c.staff_id}
                    style={{ display: 'grid', gridTemplateColumns: '180px 1fr 48px', alignItems: 'center', gap: 12 }}>
                    <span style={{ fontSize: 13.5, color: 'var(--grey-700)', fontWeight: 500 }}>{c.nom}</span>
                    <Barre valeur={c.nb_gardes} max={maxGardes} />
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--blue)', textAlign: 'right' }}>
                      {c.nb_gardes}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Créneaux sous-couverts ── */}
          {data.creneaux.sous_couverts.length > 0 && (
            <div className="table-wrap">
              <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--grey-300)',
                            fontWeight: 600, fontSize: 13.5, color: 'var(--red)' }}>
                ⚠️ Créneaux sous-couverts ({data.creneaux.sous_couverts.length})
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Unité de soins</th>
                    <th>Min. requis</th>
                    <th>Affectés</th>
                    <th>Manquants</th>
                  </tr>
                </thead>
                <tbody>
                  {data.creneaux.sous_couverts.map(c => (
                    <tr key={c.shift_id}>
                      <td>{new Date(c.date).toLocaleDateString('fr-FR')}</td>
                      <td>{c.care_unit}</td>
                      <td>{c.min_staff}</td>
                      <td>{c.affectes}</td>
                      <td><span className="badge badge-red">{c.manquants} manquant(s)</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {!data && !loading && (
        <p className="state-msg">Sélectionne une période pour afficher les statistiques.</p>
      )}
    </>
  )
}