"use client";

import { useEffect } from "react";
import { useAuth } from "@/demo/clerk";

import { setTokenFetcher } from "@/lib/api";

export function ApiTokenProvider(): null {
  const { getToken } = useAuth();

  useEffect(() => {
    setTokenFetcher(getToken);
  }, [getToken]);

  return null;
}
