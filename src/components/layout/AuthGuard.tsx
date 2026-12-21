"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Center, Spinner } from "@chakra-ui/react";
import { useAuth } from "@/hooks";

const subscribeToHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

/**
 * Wrap any protected route tree with this. Since the backend has no
 * server-side session to check against, "protected" just means: is there
 * a user object in sessionStorage (read via useAuth's useSyncExternalStore).
 *
 * The server snapshot is always "logged out" (no sessionStorage on the
 * server), so the very first client render after a hard refresh briefly
 * reports isAuthenticated=false too, before React swaps in the real
 * client snapshot. Redirecting off of that first render — as this used
 * to do — could fire router.replace("/login") on an already-logged-in
 * user during a plain page refresh. Gating the redirect on `hasMounted`
 * (using the client snapshot after hydration) defers the decision until
 * we actually know the sessionStorage
 * state, so a refresh no longer bounces a logged-in user back to /login.
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, user } = useAuth();
  const router = useRouter();
  const hasMounted = useSyncExternalStore(subscribeToHydration, clientSnapshot, serverSnapshot);

  useEffect(() => {
    if (hasMounted && !isAuthenticated) {
      router.replace("/login");
    } else if (hasMounted && !user?.selectedCostId) {
      router.replace("/select-cost-center");
    }
  }, [hasMounted, isAuthenticated, user?.selectedCostId, router]);

  if (!hasMounted || !isAuthenticated || !user?.selectedCostId) {
    return (
      <Center minH="100vh">
        <Spinner size="lg" />
      </Center>
    );
  }

  return <>{children}</>;
}
