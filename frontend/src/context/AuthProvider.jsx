import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest, authApi } from "../services/api";
import { AuthContext } from "./session";
import { readSessionToken, saveSessionToken } from "./sessionStorage";

const rejectedTokenCodes = new Set([
  "INVALID_TOKEN", "TOKEN_EXPIRED", "SESSION_REVOKED", "USER_NOT_FOUND", "INVALID_USER_ROLE",
  "INVALID_AUTHORIZATION", "TOKEN_REQUIRED",
]);

function isRejectedToken(error) {
  return error.status === 401 && rejectedTokenCodes.has(error.code);
}

function authenticatedUser(user) {
  if (!["MANAGER", "STAFF"].includes(user?.role)) {
    throw new Error("Unable to verify your account role. Try again or sign out.");
  }
  return user;
}

export default function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [restoration, setRestoration] = useState(() => {
    const token = readSessionToken();
    return token ? { token, error: null } : null;
  });
  const [pending, setPending] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [signInNotice, setSignInNotice] = useState(null);
  const generation = useRef(0);
  const logout = useCallback(() => {
    generation.current += 1;
    saveSessionToken(null);
    setRestoration(null);
    setSession(null);
    setPending(false);
    setInitializing(false);
    setSignInNotice(null);
  }, []);
  useEffect(() => {
    if (!restoration || restoration.error) return;
    const { token } = restoration;
    const attempt = generation.current;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]);
    const active = () => !controller.signal.aborted && generation.current === attempt;

    authApi.getProfile(token, signal).then(({ user }) => {
      if (!active()) return;
      setSession({ token, user: authenticatedUser(user) });
      setRestoration(null);
    }).catch(error => {
      if (!active()) return;
      if (isRejectedToken(error)) logout();
      else setRestoration({ token, error });
    });

    return () => controller.abort();
  }, [restoration, logout]);

  const retryRestoration = () => {
    setRestoration(current => current?.error ? { ...current, error: null } : current);
  };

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
      if (generation.current === attempt) {
        const profile = authenticatedUser(user);
        saveSessionToken(token);
        setSession({ token, user: profile });
      }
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
      if (isRejectedToken(error) && generation.current === attempt) logout();
      throw error;
    }
  }, [session, logout]);

  const updateProfile = async body => {
    const attempt = generation.current;
    const { user } = await request("/api/auth/me", { method: "PATCH", body });
    if (generation.current === attempt) setSession(current => current && { ...current, user });
  };

  return <AuthContext.Provider value={{ user: session?.user, token: session?.token, pending, initializing, restoration, retryRestoration, login, logout, request, updateProfile, signInNotice, finishPasswordChange }}>
    {children}
  </AuthContext.Provider>;
}
