import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Navigate } from 'react-router-dom';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './firebase';
import Dashboard from './pages/Dashboard';
import CandidatePortal from './pages/CandidatePortal';
import Login from './pages/Login';
import { Bell, User } from 'lucide-react';
import './index.css';

function App() {
  const [user, setUser] = useState<any>(null);
  const [role, setRole] = useState<string | null>(localStorage.getItem('userRole'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (role) {
      localStorage.setItem('userRole', role);
    } else {
      localStorage.removeItem('userRole');
    }
  }, [role]);

  const handleLogout = async () => {
    await signOut(auth);
    setRole(null);
  };

  if (loading) {
    return <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', color: 'var(--text-primary)' }}>Loading...</div>;
  }

  return (
    <Router>
      {/* Background Effect */}
      <div className="bg-orb bg-orb-1"></div>
      <div className="bg-orb bg-orb-2"></div>

      {/* Navigation */}
      <nav className="glass-panel app-nav">
        <div className="app-nav-brand">
          <div style={{ width: '30px', height: '30px', background: 'var(--accent-gradient)', borderRadius: '8px' }}></div>
          <h2 className="app-nav-title" style={{ margin: 0 }}>AI-Powered Recruitment Platform<span style={{ color: 'var(--accent-primary)' }}>.ai</span></h2>
        </div>
        <div className="app-nav-actions">
          {user ? (
            <>
              {role === 'hr' && <Link to="/" className="btn btn-secondary">HR Dashboard</Link>}
              {role === 'candidate' && <Link to="/candidate" className="btn btn-primary">Candidate Portal</Link>}

              <div style={{ position: 'relative', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '36px', height: '36px', borderRadius: '50%', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                <Bell size={18} color="var(--text-muted)" />
                <span style={{ position: 'absolute', top: '-2px', right: '-2px', width: '10px', height: '10px', background: 'var(--error)', borderRadius: '50%', border: '2px solid var(--bg-primary)' }}></span>
              </div>

              <div className="app-nav-profile" style={{ background: 'var(--bg-secondary)', borderRadius: '2rem', border: '1px solid var(--border-color)' }}>
                <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'var(--bg-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <User size={16} color="var(--accent-primary)" />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '0.875rem', fontWeight: '500', lineHeight: '1' }}>{user.displayName || "Profile"}</span>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{user.email}</span>
                </div>
              </div>

              <button onClick={handleLogout} className="btn" style={{ background: 'transparent', border: '1px solid var(--border-color)', padding: '0.5rem 1rem' }}>Logout</button>
            </>
          ) : (
            <Link to="/login" className="btn btn-primary">Sign In</Link>
          )}
        </div>
      </nav>

      {/* Main Content */}
      <main className="container animate-fade-in" style={{ paddingBottom: '3rem' }}>
        <Routes>
          <Route path="/login" element={!user ? <Login setRole={setRole} /> : <Navigate to={role === 'hr' ? '/' : '/candidate'} />} />
          <Route path="/" element={user && role === 'hr' ? <Dashboard /> : <Navigate to="/login" />} />
          <Route path="/candidate" element={user && role === 'candidate' ? <CandidatePortal /> : <Navigate to="/login" />} />
        </Routes>
      </main>
    </Router>
  );
}

export default App;
