import { useState, useEffect } from 'react'
import api from '../api'

const EMPTY_FORM = { first_name: '', last_name: '', email: '', phone: '', is_active: true }

export default function Staff() {
  const [staff, setStaff] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState(null)       // null = création, objet = modification
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const load = () => {
    setLoading(true)
    api.get('/staff/').then(r => { setStaff(r.data); setLoading(false) })
  }

  useEffect(() => { load() }, [])

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_FORM)
    setError('')
    setShowModal(true)
  }

  const openEdit = (s) => {
    setEditing(s)
    setForm({ first_name: s.first_name, last_name: s.last_name, email: s.email, phone: s.phone || '', is_active: s.is_active })
    setError('')
    setShowModal(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      if (editing) {
        await api.put(`/staff/${editing.id}/`, form)
        setSuccess('Soignant mis à jour.')
      } else {
        await api.post('/staff/', form)
        setSuccess('Soignant ajouté.')
      }
      setShowModal(false)
      load()
    } catch (err) {
      const data = err.response?.data
      setError(data ? JSON.stringify(data) : 'Erreur inattendue.')
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Supprimer ce soignant ?')) return
    try {
      await api.delete(`/staff/${id}/`)
      setSuccess('Soignant supprimé.')
      load()
    } catch {
      setSuccess('')
      alert('Impossible de supprimer ce soignant.')
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Soignants</h2>
          <p>Liste du personnel soignant enregistré</p>
        </div>
        <button className="btn btn-primary" onClick={openCreate}>+ Ajouter</button>
      </div>

      {success && <div className="alert alert-success">{success}</div>}

      <div className="table-wrap">
        {loading ? (
          <p className="state-msg">Chargement…</p>
        ) : staff.length === 0 ? (
          <p className="state-msg">Aucun soignant enregistré.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Nom</th>
                <th>Email</th>
                <th>Téléphone</th>
                <th>Statut</th>
                <th>Rôles</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {staff.map(s => (
                <tr key={s.id}>
                  <td><strong>{s.first_name} {s.last_name}</strong></td>
                  <td>{s.email}</td>
                  <td>{s.phone || '—'}</td>
                  <td>
                    <span className={`badge ${s.is_active ? 'badge-green' : 'badge-red'}`}>
                      {s.is_active ? 'Actif' : 'Inactif'}
                    </span>
                  </td>
                  <td>
                    {s.roles?.length > 0
                      ? s.roles.map(r => <span key={r.id} className="badge badge-blue" style={{marginRight:4}}>{r.name}</span>)
                      : <span className="badge badge-amber">Aucun rôle</span>}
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
            <h3>{editing ? 'Modifier le soignant' : 'Nouveau soignant'}</h3>
            {error && <div className="alert alert-error">{error}</div>}
            <form onSubmit={handleSubmit}>
              <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 14px'}}>
                <div className="form-group">
                  <label>Prénom</label>
                  <input value={form.first_name} onChange={e => setForm({...form, first_name: e.target.value})} required />
                </div>
                <div className="form-group">
                  <label>Nom</label>
                  <input value={form.last_name} onChange={e => setForm({...form, last_name: e.target.value})} required />
                </div>
              </div>
              <div className="form-group">
                <label>Email</label>
                <input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} required />
              </div>
              <div className="form-group">
                <label>Téléphone</label>
                <input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} />
              </div>
              <div className="form-group">
                <label>Statut</label>
                <select value={form.is_active} onChange={e => setForm({...form, is_active: e.target.value === 'true'})}>
                  <option value="true">Actif</option>
                  <option value="false">Inactif</option>
                </select>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setShowModal(false)}>Annuler</button>
                <button type="submit" className="btn btn-primary">{editing ? 'Enregistrer' : 'Ajouter'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
