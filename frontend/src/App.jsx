import { Routes, Route, NavLink } from 'react-router-dom'
import Staff from './pages/Staff'
import Shifts from './pages/Shifts'
import Assignments from './pages/Assignments'
import Absences from './pages/Absences'
import './App.css'
import Planning from './pages/Planning'
import Preferences from './pages/Preferences'
import Stats from './pages/Stats'

function App() {
  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <span className="sidebar-tag">Hôpital Al Amal</span>
          <h1>Hospi<span>Plan</span></h1>
          <p>Gestion du planning</p>
        </div>
        <nav className="sidebar-nav">
          <NavLink to="/stats" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
  <span className="nav-icon">📊</span> Statistiques
</NavLink>
          <NavLink to="/planning" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
  <span className="nav-icon">⚡</span> Auto-planning
</NavLink>
          <NavLink to="/" end className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            <span className="nav-icon">👥</span> Soignants
          </NavLink>
          <NavLink to="/shifts" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            <span className="nav-icon">🗓️</span> Postes de garde
          </NavLink>
          <NavLink to="/assignments" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            <span className="nav-icon">📋</span> Affectations
          </NavLink>
          <NavLink to="/absences" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            <span className="nav-icon">🏥</span> Absences
          </NavLink>
          <NavLink to="/preferences" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
  <span className="nav-icon">⚙️</span> Préférences
</NavLink>
        </nav>
      </aside>

      <main className="main-content">
        <Routes>
          <Route path="/preferences" element={<Preferences />} />
          <Route path="/planning" element={<Planning />} />
          <Route path="/" element={<Staff />} />
          <Route path="/shifts" element={<Shifts />} />
          <Route path="/assignments" element={<Assignments />} />
          <Route path="/absences" element={<Absences />} />
          <Route path="/stats" element={<Stats />} />
        </Routes>
      </main>
    </div>
  )
}

export default App
