import { useState, useEffect } from 'react'
import api from '../api'

function fmt(dt) {
  if (!dt) return '—'
  return new Date(dt).toLocaleString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  })
}

export default function Planning() {
  const [form, setForm]           = useState({ date_debut: '', date_fin: '', service_id: '', optimiser: false })
  const [services, setServices]   = useState([])
  const [generating, setGenerating] = useState(false)
  const [resultat, setResultat]   = useState(null)
  const [affectations, setAffectations] = useState([])
  const [error, setError]         = useState('')

  useEffect(() => {
    api.get('/services/').then(r => setServices(r.data))
  }, [])

  const chargerAffectations = async (ids) => {
    const responses = await Promise.all(ids.map(id => api.get(`/assignments/${id}/`)))
    setAffectations(responses.map(r => r.data))
  }

  const handleGenerate = async (e) => {
    e.preventDefault()
    setError('')
    setResultat(null)
    setAffectations([])
    setGenerating(true)

    try {
      const payload = { date_debut: form.date_debut, date_fin: form.date_fin, optimiser: form.optimiser }
      if (form.service_id) payload.service_id = form.service_id

      const response = await api.post('/plannings/generate/', payload)
      setResultat(response.data)
      if (response.data.affectations_creees.length > 0) {
        await chargerAffectations(response.data.affectations_creees)
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur lors de la génération.')
    } finally {
      setGenerating(false)
    }
  }

  const handleDelete = async (id) => {
    try {
      await api.delete(`/assignments/${id}/`)
      setAffectations(prev => prev.filter(a => a.id !== id))
      setResultat(prev => ({
        ...prev,
        affectations_creees: prev.affectations_creees.filter(aid => aid !== id)
      }))
    } catch (err) {
      alert(err.response?.data?.detail || 'Impossible de retirer cette affectation.')
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Auto-planning</h2>
          <p>Génération automatique d'un planning admissible et optimisé</p>
        </div>
      </div>

      {/* ── Formulaire ── */}
      <div className="score-card">
        <h3 style={{fontSize:15, fontWeight:700, color:'var(--navy)', marginBottom:18}}>
          Paramètres de génération
        </h3>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleGenerate}>
          <div style={{display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'0 16px'}}>
            <div className="form-group">
              <label>Date de début</label>
              <input
                type="date"
                value={form.date_debut}
                onChange={e => setForm({...form, date_debut: e.target.value})}
                required
              />
            </div>
            <div className="form-group">
              <label>Date de fin</label>
              <input
                type="date"
                value={form.date_fin}
                onChange={e => setForm({...form, date_fin: e.target.value})}
                required
              />
            </div>
            <div className="form-group">
              <label>Service (optionnel)</label>
              <select
                value={form.service_id}
                onChange={e => setForm({...form, service_id: e.target.value})}
              >
                <option value="">Tous les services</option>
                {services.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>

          <label style={{display:'flex', alignItems:'center', gap:8, marginBottom:14, cursor:'pointer'}}>
            <input
              type="checkbox"
              checked={form.optimiser}
              onChange={e => setForm({...form, optimiser: e.target.checked})}
            />
            <span style={{fontSize:13.5, color:'var(--grey-700)'}}>
              Optimiser après génération <span style={{color:'var(--grey-500)', fontSize:12}}>(améliore le score, un peu plus lent)</span>
            </span>
          </label>

          <div style={{
            background:'var(--blue-pale)', border:'1px solid var(--blue-light)',
            borderRadius:8, padding:'10px 14px', fontSize:12.5,
            color:'var(--blue)', marginBottom:16
          }}>
            ℹ️ L'algorithme vérifie toutes les contraintes dures avant chaque affectation.
            Les créneaux impossibles à couvrir légalement seront signalés.
          </div>

          <button type="submit" className="btn btn-primary" disabled={generating}>
            {generating ? '⏳ Génération en cours…' : '⚡ Générer le planning'}
          </button>
        </form>
      </div>

      {/* ── Score et résultat ── */}
      {resultat && (
        <div className="score-card">
          <div className="alert alert-success">{resultat.message}</div>

          {resultat.creneaux_non_pourvus.length > 0 && (
            <div className="alert alert-error">
              ⚠️ {resultat.creneaux_non_pourvus.length} créneau(x) n'ont pas pu
              être pourvus faute de soignants disponibles.
            </div>
          )}

          <div className="score-total">
            <span className="score-label">Score de pénalité</span>
            <span className={`score-value ${resultat.score.score_total === 0 ? 'score-parfait' : ''}`}>
              {resultat.score.score_total}
            </span>
            <span className="score-hint">
              {resultat.score.score_total === 0
                ? '✅ Planning optimal — aucune contrainte molle violée'
                : 'Plus le score est bas, meilleur est le planning'}
            </span>
          </div>

          {Object.keys(resultat.score.detail).length > 0 && (
            <div className="score-detail">
              <h4>Détail des pénalités</h4>
              {Object.entries(resultat.score.detail).map(([cle, valeur]) => (
                <div key={cle} className="score-row">
                  <span className="score-cle">{cle.replace(/_/g, ' ')}</span>
                  <span className="badge badge-amber">{valeur} violation(s)</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Planning généré — tableau éditable ── */}
      {affectations.length > 0 && (
        <div className="table-wrap">
          <div style={{
            padding:'14px 16px',
            borderBottom:'1px solid var(--grey-300)',
            display:'flex', justifyContent:'space-between', alignItems:'center'
          }}>
            <strong>Planning généré — {affectations.length} affectation(s)</strong>
            <span style={{fontSize:12, color:'var(--grey-500)'}}>
              Tu peux retirer des affectations manuellement (contraintes dures toujours actives)
            </span>
          </div>
          <table>
            <thead>
              <tr>
                <th>Soignant</th>
                <th>Unité · Type</th>
                <th>Début</th>
                <th>Fin</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {affectations.map(a => (
                <tr key={a.id}>
                  <td><strong>{a.staff_name}</strong></td>
                  <td>
                    <span className="badge badge-blue" style={{marginRight:4}}>
                      {a.shift_info?.care_unit}
                    </span>
                    <span className="badge badge-amber">{a.shift_info?.type}</span>
                  </td>
                  <td>{fmt(a.shift_info?.start)}</td>
                  <td>{fmt(a.shift_info?.end)}</td>
                  <td>
                    <button className="btn btn-danger" onClick={() => handleDelete(a.id)}>
                      Retirer
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}