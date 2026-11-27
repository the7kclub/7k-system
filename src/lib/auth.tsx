import {createContext, useContext, type ReactNode} from "react";
import {useQuery, useQueryClient} from "@tanstack/react-query";
import {useNavigate} from "@tanstack/react-router";
import * as api from "../server/auth";
import type {User} from "../server/types";

interface Auth {
  user     : User | null;
  loading  : boolean;
  login    : (email: string, password: string, remember?: boolean, linkGoogle?: boolean, linkApple?: boolean) => Promise<void>;
  register : (email: string, password: string, name: string, options?: {remember?: boolean; linkStrava?: boolean; linkGoogle?: boolean; linkApple?: boolean}) => Promise<void>;
  logout   : () => Promise<void>;
}

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({children}: {children: ReactNode}) {
  const cache = useQueryClient();
  const query = useQuery({
    queryKey : ["me"],
    queryFn  : () => api.me(),
    retry    : false,
  });
  // A different person: nothing the last one loaded may stay on screen.
  const become = (user: User | null) => {
    cache.removeQueries({predicate: (q) => q.queryKey[0] !== "me"});
    cache.setQueryData(["me"], user);
  };
  const value: Auth = {
    user     : query.data ?? null,
    loading  : query.isPending,
    login    : async (email, password, remember = true, linkGoogle = false, linkApple = false) =>
      become(await api.login({data: {email, password, remember, linkGoogle, linkApple}})),
    register : async (email, password, name, options) =>
      become(await api.register({data: {email, password, name, remember: options?.remember ?? true, linkStrava: options?.linkStrava, linkGoogle: options?.linkGoogle, linkApple: options?.linkApple}})),
    logout   : async () => {
      await api.logout();
      become(null);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth outside AuthProvider");
  return auth;
}

/** For an action that needs an account: `if (!gate()) return;` sends a guest
 *  to sign in and brings them back to the page they were on. */
export function useLoginGate(): () => boolean {
  const {user}   = useAuth();
  const navigate = useNavigate();
  return () => {
    if (user) return true;
    void navigate({to: "/login", search: {next: window.location.pathname + window.location.search}});
    return false;
  };
}
