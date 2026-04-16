import { useState, useEffect } from 'react'
import api from '../api'

function fmt(dt) {
  if (!dt) return '—'
  return new Date(dt).toLocaleString('fr-FR', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' })
}

export default function Assignments() {
  const [assignments, setAssignments] = useState([])
  const [staff, setStaff] = useState([])
  const [shifts, setShifts] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ staff: '', shift: '' })
  const [error, setError] = useState('')   // message de contrainte dure
  const [success, setSuccess] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const load = () => {
    setLoading(true)
    Promise.all([
      api.get('/assignments/'),
      api.get('/staff/'),
      api.get('/shifts/'),
    ]).then(([a, s, sh]) => {
      setAssignments(a.data)
      setStaff(s.data)
      setShifts(sh.data)
      setLoading(false)
    })
  }

  useEffect(() => { load() }, [])

  const openCreate = () => {
    setForm({ staff: '', shift: '' })
    setError('')
    setShowModal(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await api.post('/assignments/', form)
      setSuccess('Affectation créée avec succès.')
      setShowModal(false)
      load()
    } catch (err) {
      const data = err.response?.data
      // Le backend renvoie { detail: "..." } avec un 409 en cas de violation
      if (data?.detail) {
        setError(Array.isArray(data.detail) ? data.detail.join('\n') : data.detail)
      } else {
        setError(JSON.stringify(data) || 'Erreur inattendue.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Supprimer cette affectation ?')) return
    try {
      await api.delete(`/assignments/${id}/`)
      setSuccess('Affectation supprimée.')
      load()
    } catch (err) {
      const data = err.response?.data
      // La suppression peut aussi déclencher RULE_MIN_STAFF
      alert(data?.detail || 'Impossible de supprimer cette affectation.')
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Affectations</h2>
          <p>Lier un soignant à un poste de garde (contraintes dures vérifiées)</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>+ Nouvelle affectation</button>
      </div>

      {success && <div className="alert alert-success">{success}</div>}

      <div className="table-wrap">
        {loading ? (
          <p className="state-msg">Chargement…</p>
        ) : assignments.length === 0 ? (
          <p className="state-msg">Aucune affectation enregistrée.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Soignant</th>
                <th>Unité · Type</th>
                <th>Début</th>
                <th>Fin</th>
                <th>Affecté le</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map(a => (
                <tr key={a.id}>
                  <td><strong>{a.staff_name}</strong></td>
                  <td>
                    <span className="badge badge-blue" style={{marginRight:4}}>{a.shift_info?.care_unit}</span>
                    <span className="badge badge-amber">{a.shift_info?.type}</span>
                  </td>
                  <td>{fmt(a.shift_info?.start)}</td>
                  <td>{fmt(a.shift_info?.end)}</td>
                  <td style={{color:'var(--grey-500)', fontSize:12.5}}>{fmt(a.assigned_at)}</td>
                  <td>
                    <button className="btn btn-danger" onClick={() => handleDelete(a.id)}>Supprimer</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>Nouvelle affectation</h3>

            {/* Bandeau d'erreur de contrainte dure — bien visible */}
            {error && (
              <div className="alert alert-error" style={{whiteSpace:'pre-line'}}>
                <strong>⚠️ Contrainte violée</strong><br/>{error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Soignant</label>
                <select value={form.staff} onChange={e => setForm({...form, staff: e.target.value})} required>
                  <option value="">— Sélectionner un soignant —</option>
                  {staff.filter(s => s.is_active).map(s => (
                    <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Poste de garde</label>
                <select value={form.shift} onChange={e => setForm({...form, shift: e.target.value})} required>
                  <option value="">— Sélectionner un poste —</option>
                  {shifts.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.care_unit_name} · {s.shift_type_name} · {fmt(s.start_datetime)}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{
                background:'var(--blue-pale)',
                border:'1px solid var(--blue-light)',
                borderRadius:8,
                padding:'10px 14px',
                fontSize:12.5,
                color:'var(--blue)',
                marginBottom:14
              }}>
                ℹ️ Le backend vérifie automatiquement toutes les contraintes dures : chevauchement de créneaux,
                certifications requises, repos après garde de nuit, contrat, absences déclarées, quota d'heures.
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Annuler</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Vérification…' : 'Affecter'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
