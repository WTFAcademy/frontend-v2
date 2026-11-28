"use client";

import React, { useMemo, useState, useCallback } from "react";
import { useCookieState } from "ahooks";
import { loginWithGithubApi } from "../api/use-auth-api";
import { githubPopup } from "../github-popup";
import { isAxiosError } from "axios";
import { LOCAL_STORAGE_TOKEN_KEY } from "../constants";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getUserApi } from "../api/use-user-api";
import { TAuthUser } from "../type";
import { useDisconnect } from "@reown/appkit/react";

type TProps = {
  children: React.ReactNode;
  initiallySignedIn: boolean;
};

type TAuthContext = {
  readerSession: string;
  isPendingAuthUser: boolean;
  isLogin: boolean;
  isRegistering: boolean;
  setIsRegistering: (register: boolean) => void;
  authUser: TAuthUser | null;
  signInWithGithub: () => Promise<any>;
  setToken: (value?: string) => void;
  refetchAuthUser: () => void;
  logout: () => void;
};

export const AuthContext = React.createContext<TAuthContext>(
  {} as TAuthContext,
);

export const AuthProvider = ({ children, initiallySignedIn }: TProps) => {
  const [isRegistering, setIsRegistering] = useState(false);
  const [token, writeToken] = useCookieState(LOCAL_STORAGE_TOKEN_KEY, {
    defaultValue: undefined,
    sameSite: "strict",
    secure:
      typeof window !== "undefined" && window.location.protocol === "https:",
  });
  const { disconnect } = useDisconnect();
  const cache = useQueryClient();
  const [mounted, setMounted] = useState(false);
  const [sessionId, setSessionId] = useState("initial");
  const popupAttempt = React.useRef<AbortController>();
  React.useEffect(() => {
    setMounted(true);
    return () => popupAttempt.current?.abort();
  }, []);
  const setToken = useCallback(
    (value?: string) => {
      cache.clear();
      writeToken(value);
      setSessionId(crypto.randomUUID());
    },
    [cache, writeToken],
  );
  const isLogin = mounted ? !!token : initiallySignedIn;
  const readerSession = isLogin ? sessionId : "guest";
  const {
    data: authUser,
    isPending: isPendingAuthUser,
    refetch: refetchAuthUser,
  } = useQuery({
    queryKey: ["authUser", readerSession],
    enabled: mounted && !!token,
    queryFn: async ({ signal }) => {
      try {
        const result = await getUserApi(signal);
        if (result.code === 0) return result.data;
        const invalid =
          result.code === 401 ||
          /not logged in|token (?:is )?(?:expired|malformed|invalid)|invalid token|unauthorized/i.test(
            result.msg,
          );
        if (invalid && !signal.aborted) setToken(undefined);
        throw new Error(result.msg);
      } catch (error) {
        if (
          !signal.aborted &&
          isAxiosError(error) &&
          error.response?.status === 401
        )
          setToken(undefined);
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
      if (attempt.signal.aborted || result.code !== 0 || !result.data?.token)
        throw new Error(result.msg || "GitHub sign-in failed");
      return result;
    } finally {
      if (popupAttempt.current === attempt) popupAttempt.current = undefined;
    }
  }, []);
  const logout = useCallback(() => {
    popupAttempt.current?.abort();
    setToken(undefined);
    void disconnect();
    window.location.reload();
  }, [disconnect, setToken]);
  const state = useMemo(
    () => ({
      readerSession,
      authUser: authUser ?? null,
      isRegistering,
      signInWithGithub,
      setIsRegistering,
      setToken,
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
      setToken,
      isLogin,
      isPendingAuthUser,
      refetchAuthUser,
      logout,
    ],
  );

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
};

export default AuthProvider;
