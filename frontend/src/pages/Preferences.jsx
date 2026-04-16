import { useState, useEffect } from 'react'
import api from '../api'

export default function Preferences() {
  const [staff, setStaff]           = useState([])
  const [staffId, setStaffId]       = useState('')
  const [preferences, setPrefs]     = useState([])
  const [form, setForm]             = useState({
    description: '', is_hard_constraint: false,
    start_date: '', end_date: ''
  })
  const [loading, setLoading]       = useState(false)
  const [error, setError]           = useState('')
  const [success, setSuccess]       = useState('')

  // Charger la liste des soignants
  useEffect(() => {
    api.get('/staff/').then(r => setStaff(r.data))
  }, [])

  // Charger les préférences du soignant sélectionné
  useEffect(() => {
    if (!staffId) { setPrefs([]); return }
    api.get(`/preferences/?staff=${staffId}`).then(r => setPrefs(r.data))
  }, [staffId])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(''); setSuccess('')
    if (!staffId) { setError('Sélectionne un soignant.'); return }

    try {
      const payload = {
        staff: parseInt(staffId),
        description: form.description,
        is_hard_constraint: form.is_hard_constraint,
        ...(form.start_date && { start_date: form.start_date }),
        ...(form.end_date   && { end_date:   form.end_date }),
      }
      const res = await api.post('/preferences/', payload)
      setPrefs(prev => [...prev, res.data])
      setForm({ description: '', is_hard_constraint: false, start_date: '', end_date: '' })
      setSuccess('Préférence ajoutée.')
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur lors de l\'ajout.')
    }
  }

  const handleDelete = async (id) => {
    try {
      await api.delete(`/preferences/${id}/`)
      setPrefs(prev => prev.filter(p => p.id !== id))
    } catch {
      alert('Impossible de supprimer cette préférence.')
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Préférences des soignants</h2>
          <p>Contraintes molles prises en compte lors de la génération du planning</p>
        </div>
      </div>

      {/* Sélecteur de soignant + formulaire */}
      <div className="score-card">
        <div className="form-group" style={{maxWidth:320, marginBottom:20}}>
          <label>Soignant</label>
          <select value={staffId} onChange={e => setStaffId(e.target.value)}>
            <option value="">— Choisir un soignant —</option>
            {staff.map(s => (
              <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
            ))}
          </select>
        </div>

        {staffId && (
          <form onSubmit={handleSubmit}>
            <h4 style={{fontSize:13, fontWeight:600, color:'var(--grey-500)',
                        textTransform:'uppercase', letterSpacing:'.05em', marginBottom:14}}>
              Ajouter une préférence
            </h4>

            {error   && <div className="alert alert-error">{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            <div className="form-group">
              <label>Description</label>
              <input
                type="text"
                placeholder='Ex : "refuse les nuits", "préfère les matins", "pas de week-end"'
                value={form.description}
                onChange={e => setForm({...form, description: e.target.value})}
                required
              />
            </div>

            <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 16px'}}>
              <div className="form-group">
                <label>Valide à partir du (optionnel)</label>
                <input type="date" value={form.start_date}
                  onChange={e => setForm({...form, start_date: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Valide jusqu'au (optionnel)</label>
                <input type="date" value={form.end_date}
                  onChange={e => setForm({...form, end_date: e.target.value})} />
              </div>
            </div>

            <label style={{display:'flex', alignItems:'center', gap:8, marginBottom:14, cursor:'pointer'}}>
              <input
                type="checkbox"
                checked={form.is_hard_constraint}
                onChange={e => setForm({...form, is_hard_constraint: e.target.checked})}
              />
              <span style={{fontSize:13.5, color:'var(--grey-700)'}}>
                Contrainte dure{' '}
                <span style={{color:'var(--grey-500)', fontSize:12}}>
                  (bloquera l'affectation — à utiliser avec prudence)
                </span>
              </span>
            </label>

            <button type="submit" className="btn btn-primary" disabled={loading}>
              + Ajouter la préférence
            </button>
          </form>
        )}
      </div>

      {/* Liste des préférences */}
      {preferences.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Description</th>
                <th>Type</th>
                <th>Période</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {preferences.map(p => (
                <tr key={p.id}>
                  <td>{p.description}</td>
                  <td>
                    <span className={`badge ${p.is_hard_constraint ? 'badge-red' : 'badge-amber'}`}>
                      {p.is_hard_constraint ? 'Dure' : 'Molle'}
                    </span>
                  </td>
                  <td style={{fontSize:12, color:'var(--grey-500)'}}>
                    {p.start_date || '—'} → {p.end_date || '∞'}
                  </td>
                  <td>
                    <button className="btn btn-danger" onClick={() => handleDelete(p.id)}>
                      Supprimer
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {staffId && preferences.length === 0 && (
        <p className="state-msg">Aucune préférence déclarée pour ce soignant.</p>
      )}
    </>
  )
}