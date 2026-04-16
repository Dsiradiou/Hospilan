import { useState, useEffect } from 'react'
import api from '../api'

const EMPTY_FORM = {
  staff: '',
  absence_type: '',
  start_date: '',
  expected_end_date: '',
  is_planned: true,
}

export default function Absences() {
  const [absences, setAbsences] = useState([])
  const [staff, setStaff] = useState([])
  const [absenceTypes, setAbsenceTypes] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [filterStaff, setFilterStaff] = useState('')

  const load = () => {
    setLoading(true)
    const url = filterStaff ? `/absences/?staff=${filterStaff}` : '/absences/'
    Promise.all([
      api.get(url),
      api.get('/staff/'),
      api.get('/absence-types/'),
    ]).then(([a, s, t]) => {
      setAbsences(a.data)
      setStaff(s.data)
      setAbsenceTypes(t.data)
      setLoading(false)
    })
  }

  useEffect(() => { load() }, [filterStaff])

  const openCreate = () => {
    setForm(EMPTY_FORM)
    setError('')
    setShowModal(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await api.post('/absences/', form)
      setSuccess('Absence déclarée.')
      setShowModal(false)
      load()
    } catch (err) {
      const data = err.response?.data
      setError(data ? JSON.stringify(data) : 'Erreur inattendue.')
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Supprimer cette absence ?')) return
    try {
      await api.delete(`/absences/${id}/`)
      setSuccess('Absence supprimée.')
      load()
    } catch {
      alert('Impossible de supprimer cette absence.')
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Absences</h2>
          <p>Déclaration et suivi des indisponibilités du personnel</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>+ Déclarer une absence</button>
      </div>

      {success && <div className="alert alert-success">{success}</div>}

      {/* Filtre par soignant */}
      <div style={{marginBottom:20, display:'flex', gap:12, alignItems:'center'}}>
        <label style={{fontSize:13, fontWeight:600, color:'var(--grey-700)'}}>Filtrer par soignant :</label>
        <select
          value={filterStaff}
          onChange={e => setFilterStaff(e.target.value)}
          style={{padding:'7px 12px', border:'1px solid var(--grey-300)', borderRadius:8, fontSize:13.5}}
        >
          <option value="">Tous</option>
          {staff.map(s => <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>)}
        </select>
      </div>

      <div className="table-wrap">
        {loading ? (
          <p className="state-msg">Chargement…</p>
        ) : absences.length === 0 ? (
          <p className="state-msg">Aucune absence enregistrée.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Soignant</th>
                <th>Type</th>
                <th>Début</th>
                <th>Fin prévue</th>
                <th>Nature</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {absences.map(a => (
                <tr key={a.id}>
                  <td><strong>{a.staff_name}</strong></td>
                  <td><span className="badge badge-amber">{a.absence_type_name}</span></td>
                  <td>{a.start_date}</td>
                  <td>{a.expected_end_date}</td>
                  <td>
                    <span className={`badge ${a.is_planned ? 'badge-blue' : 'badge-red'}`}>
                      {a.is_planned ? 'Planifiée' : 'Imprévue'}
                    </span>
                  </td>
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
            <h3>Déclarer une absence</h3>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Soignant</label>
                <select value={form.staff} onChange={e => setForm({...form, staff: e.target.value})} required>
                  <option value="">— Sélectionner —</option>
                  {staff.map(s => <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Type d'absence</label>
                <select value={form.absence_type} onChange={e => setForm({...form, absence_type: e.target.value})} required>
                  <option value="">— Sélectionner —</option>
                  {absenceTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 14px'}}>
                <div className="form-group">
                  <label>Date de début</label>
                  <input type="date" value={form.start_date} onChange={e => setForm({...form, start_date: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Fin prévue</label>
                  <input type="date" value={form.expected_end_date} onChange={e => setForm({...form, expected_end_date: e.target.value})} required />
                </div>
              </div>
              <div className="form-group">
                <label>Nature</label>
                <select value={form.is_planned} onChange={e => setForm({...form, is_planned: e.target.value === 'true'})}>
                  <option value="true">Planifiée (congés, formation…)</option>
                  <option value="false">Imprévue (maladie, accident…)</option>
                </select>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Annuler</button>
                <button type="submit" className="btn btn-primary">Déclarer</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
