export interface User {
  id: string;
  email: string;
}

export function useAuth() {
  let currentUser: User | null = null;

  const login = (email: string) => {
    currentUser = { id: '1', email };
  };

  const logout = () => {
    currentUser = null;
  };

  return { user: currentUser, login, logout };
}
