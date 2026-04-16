import { useState, useEffect } from 'react'
import api from '../api'

const EMPTY_FORM = {
  care_unit: '',
  shift_type: '',
  start_datetime: '',
  end_datetime: '',
  min_staff: 1,
  max_staff: 5,
}

function fmt(dt) {
  if (!dt) return '—'
  return new Date(dt).toLocaleString('fr-FR', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' })
}

export default function Shifts() {
  const [shifts, setShifts] = useState([])
  const [careUnits, setCareUnits] = useState([])
  const [shiftTypes, setShiftTypes] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const load = () => {
    setLoading(true)
    Promise.all([
      api.get('/shifts/'),
      api.get('/care-units/'),
      api.get('/shift-types/'),
    ]).then(([s, u, t]) => {
      setShifts(s.data)
      setCareUnits(u.data)
      setShiftTypes(t.data)
      setLoading(false)
    })
  }

  useEffect(() => { load() }, [])

  const toInputDt = (dt) => dt ? dt.slice(0,16) : ''

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setError('')
    setShowModal(true)
  }

  const openEdit = (s) => {
    setEditing(s)
    setForm({
      care_unit: s.care_unit,
      shift_type: s.shift_type,
      start_datetime: toInputDt(s.start_datetime),
      end_datetime: toInputDt(s.end_datetime),
      min_staff: s.min_staff,
      max_staff: s.max_staff,
    })
    setError('')
    setShowModal(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      if (editing) {
        await api.put(`/shifts/${editing.id}/`, form)
        setSuccess('Poste mis à jour.')
      } else {
        await api.post('/shifts/', form)
        setSuccess('Poste créé.')
      }
      setShowModal(false)
      load()
    } catch (err) {
      const data = err.response?.data
      setError(data ? JSON.stringify(data) : 'Erreur inattendue.')
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Supprimer ce poste de garde ?')) return
    try {
      await api.delete(`/shifts/${id}/`)
      setSuccess('Poste supprimé.')
      load()
    } catch {
      alert('Impossible de supprimer ce poste (des affectations existent peut-être).')
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Postes de garde</h2>
          <p>Créneaux planifiés par unité de soins</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>+ Créer un poste</button>
      </div>

      {success && <div className="alert alert-success">{success}</div>}

      <div className="table-wrap">
        {loading ? (
          <p className="state-msg">Chargement…</p>
        ) : shifts.length === 0 ? (
          <p className="state-msg">Aucun poste de garde enregistré.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Unité de soins</th>
                <th>Type de garde</th>
                <th>Début</th>
                <th>Fin</th>
                <th>Personnel requis</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {shifts.map(s => (
                <tr key={s.id}>
                  <td><strong>{s.care_unit_name}</strong></td>
                  <td>
                    <span className="badge badge-blue">{s.shift_type_name}</span>
                  </td>
                  <td>{fmt(s.start_datetime)}</td>
                  <td>{fmt(s.end_datetime)}</td>
                  <td>
                    <span className="badge badge-amber">min {s.min_staff}</span>
                    {' · '}
                    <span className="badge badge-green">max {s.max_staff}</span>
                  </td>
                  <td>
                    <button className="btn btn-ghost" style={{marginRight:6}} onClick={() => openEdit(s)}>Modifier</button>
                    <button className="btn btn-danger" onClick={() => handleDelete(s.id)}>Supprimer</button>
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
            <h3>{editing ? 'Modifier le poste' : 'Nouveau poste de garde'}</h3>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Unité de soins</label>
                <select value={form.care_unit} onChange={e => setForm({...form, care_unit: e.target.value})} required>
                  <option value="">— Sélectionner —</option>
                  {careUnits.map(u => <option key={u.id} value={u.id}>{u.service_name} · {u.name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label>Type de garde</label>
                <select value={form.shift_type} onChange={e => setForm({...form, shift_type: e.target.value})} required>
                  <option value="">— Sélectionner —</option>
                  {shiftTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 14px'}}>
                <div className="form-group">
                  <label>Début</label>
                  <input type="datetime-local" value={form.start_datetime} onChange={e => setForm({...form, start_datetime: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Fin</label>
                  <input type="datetime-local" value={form.end_datetime} onChange={e => setForm({...form, end_datetime: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Min. personnel</label>
                  <input type="number" min="1" value={form.min_staff} onChange={e => setForm({...form, min_staff: parseInt(e.target.value)})} required />
                </div>
                <div className="form-group">
                  <label>Max. personnel</label>
                  <input type="number" min="1" value={form.max_staff} onChange={e => setForm({...form, max_staff: parseInt(e.target.value)})} required />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Annuler</button>
                <button type="submit" className="btn btn-primary">{editing ? 'Enregistrer' : 'Créer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
