import AuthProvider from './context/AuthProvider';
import { useAuth } from './context/authContext';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';

function Root() {
  const { user, status } = useAuth();
  if (status === 'checking') return <p className="empty">Loading...</p>;
  return user ? <Dashboard /> : <AuthPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <Root />
    </AuthProvider>
  );
}
