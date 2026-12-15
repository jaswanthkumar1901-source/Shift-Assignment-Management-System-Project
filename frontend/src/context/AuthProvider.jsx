import { useCallback, useRef, useState } from "react";
import { apiRequest, authApi } from "../services/api";
import { AuthContext } from "./session";

export default function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [pending, setPending] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [signInNotice, setSignInNotice] = useState(null);
  const generation = useRef(0);
  const logout = useCallback(() => {
    generation.current += 1;
    setSession(null);
    setPending(false);
    setInitializing(false);
    setSignInNotice(null);
  }, []);
  const finishPasswordChange = useCallback(() => {
    logout();
    setSignInNotice("Password changed. Sign in with your new password.");
  }, [logout]);
  const login = async (email, password) => {
    const attempt = ++generation.current;
    setPending(true);
    setSignInNotice(null);
    try {
      const { token } = await authApi.login(email, password);
      if (!token) throw new Error("The server did not return a sign-in token.");
      if (generation.current !== attempt) return;
      setInitializing(true);
      const { user } = await authApi.getProfile(token);
      if (!["MANAGER", "STAFF"].includes(user?.role)) throw new Error("This account role is unsupported.");
      if (generation.current === attempt) setSession({ token, user });
    } finally {
      if (generation.current === attempt) {
        setPending(false);
        setInitializing(false);
      }
    }
  };
  const request = useCallback(async (endpoint, options) => {
    const attempt = generation.current;
    try {
      return await apiRequest(endpoint, { ...options, token: session?.token });
    } catch (error) {
      if (error.status === 401 && generation.current === attempt) logout();
      throw error;
    }
  }, [session, logout]);

  const updateProfile = async body => {
    const attempt = generation.current;
    const { user } = await request("/api/auth/me", { method: "PATCH", body });
    if (generation.current === attempt) setSession(current => current && { ...current, user });
  };

  return <AuthContext.Provider value={{ user: session?.user, token: session?.token, pending, initializing, login, logout, request, updateProfile, signInNotice, finishPasswordChange }}>
    {children}
  </AuthContext.Provider>;
}
