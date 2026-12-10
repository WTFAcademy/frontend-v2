"use client";

import React, { useMemo, useState, useCallback } from "react";
import request, { type TResponse } from "@/lib/request";
import { toast } from "sonner";
import { loginWithGithubApi, type BrowserSession } from "../api/use-auth-api";
import { githubPopup } from "../github-popup";
import { isAxiosError } from "axios";


import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getUserApi } from "../api/use-user-api";
import { TAuthUser } from "../type";
import { hasWalletConnection } from "../wallet-cookie";

type TProps = {
  children: React.ReactNode;
  initialSession: string;
};

type TAuthContext = {
  readerSession: string;
  isPendingAuthUser: boolean;
  isLogin: boolean;
  isRegistering: boolean;
  setIsRegistering: (register: boolean) => void;
  authUser: TAuthUser | null;
  signInWithGithub: () => Promise<TResponse<BrowserSession>>;
  acceptSession: (session: string) => void;
  refetchAuthUser: () => void;
  logout: () => void;
};

export const AuthContext = React.createContext<TAuthContext>(
  {} as TAuthContext,
);

export const AuthProvider = ({ children, initialSession }: TProps) => {
  const [isRegistering, setIsRegistering] = useState(false);
  const cache = useQueryClient();
  const [mounted, setMounted] = useState(false);
  const [session, setSession] = useState(initialSession);
  const popupAttempt = React.useRef<AbortController>();
  React.useEffect(() => {
    setMounted(true);
    const sync = (event: StorageEvent) => {
      if (event.key === "academy.session.changed") window.location.reload();
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", restore);
    return () => {
      popupAttempt.current?.abort();
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  const acceptSession = useCallback((value: string) => {
    document.documentElement.dataset.academySession = value;
    cache.clear();
    setSession(value);
    try { localStorage.setItem("academy.session.changed", crypto.randomUUID()); } catch { /* Storage may be disabled. */ }
  }, [cache]);
  const endSession = useCallback(async (id: string) => {
    await request.post("/session/logout", null, { headers: { "X-Academy-Session": id } });
    // A different tab may have signed in while our logout response was in flight.
    // Read the resulting cookie jar before clearing client state or disconnecting a wallet.
    let current = "";
    try {
      const result = await request.get<TResponse<BrowserSession>>("/session/current");
      current = result.data.data.session;
    } catch (error) {
      // During frontend-first rollout the previous adapter has no current-session endpoint.
      if (!isAxiosError(error) || error.response?.status !== 404 || id.startsWith("s2.")) throw error;
    }
    if (document.documentElement.dataset.academySession === id) acceptSession(current);
    return !current && !document.documentElement.dataset.academySession;
  }, [acceptSession]);
  const isLogin = Boolean(session);
  const readerSession = session || "guest";
  const {
    data: authUser,
    isPending: isPendingAuthUser,
    refetch: refetchAuthUser,
  } = useQuery({
    queryKey: ["authUser", readerSession],
    enabled: mounted && isLogin,
    queryFn: async ({ signal }) => {
      try {
        const result = await getUserApi(signal);
        if (result.code === 0) return result.data;
        const invalid =
          result.code === 401 ||
          /not logged in|token (?:is )?(?:expired|malformed|invalid)|invalid token|unauthorized/i.test(
            result.msg,
          );
        if (invalid && !signal.aborted) await endSession(session);
        throw new Error(result.msg);
      } catch (error) {
        if (
          !signal.aborted &&
          isAxiosError(error) &&
          error.response?.status === 401
        )
          await endSession(session);
        throw error;
      }
    },
  });
  const signInWithGithub = useCallback(async () => {
    popupAttempt.current?.abort();
    const attempt = new AbortController();
    popupAttempt.current = attempt;
    try {
      const code = await githubPopup(attempt.signal);
      const result = await loginWithGithubApi(code, attempt.signal);
      if (attempt.signal.aborted || result.code !== 0 || !result.data?.session)
        throw new Error(result.msg || "GitHub sign-in failed");
      return result;
    } finally {
      if (popupAttempt.current === attempt) popupAttempt.current = undefined;
    }
  }, []);
  const logout = useCallback(async () => {
    popupAttempt.current?.abort();
    try {
      const signedOut = await endSession(session);
      // Load the wallet stack only when there is a connection to end.
      if (signedOut && hasWalletConnection(document.cookie))
        await import("./wagmi-context")
          .then(({ disconnectWallet }) => disconnectWallet())
          .catch(() => undefined);
      window.location.reload();
    } catch {
      toast.error(document.documentElement.lang === "zh" ? "退出失败，请重试" : "Could not sign out. Please retry.");
    }
  }, [endSession, session]);
  const state = useMemo(
    () => ({
      readerSession,
      authUser: authUser ?? null,
      isRegistering,
      signInWithGithub,
      setIsRegistering,
      acceptSession,
      isLogin,
      isPendingAuthUser,
      refetchAuthUser,
      logout,
    }),
    [
      readerSession,
      authUser,
      isRegistering,
      signInWithGithub,
      setIsRegistering,
      acceptSession,
      isLogin,
      isPendingAuthUser,
      refetchAuthUser,
      logout,
    ],
  );

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
