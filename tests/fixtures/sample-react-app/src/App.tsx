import React from 'react';
import { Button } from './components/Button.jsx';
import { useAuth } from './hooks/useAuth.js';

export function App() {
  const { user, login, logout } = useAuth();

  return (
    <div>
      <h1>Dashboard</h1>
      {user ? (
        <Button label="Logout" onClick={logout} />
      ) : (
        <Button label="Login" onClick={() => login('admin@example.com')} />
      )}
    </div>
  );
}
