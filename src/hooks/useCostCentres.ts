"use client";

import { useQuery } from "@tanstack/react-query";
import { financeMasterService } from "@/services/financeMasterService";
import { useAuth } from "./useAuth";

export function useCostCentres(includeInactive = false) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["financeMaster", "cost", user?.userId],
    queryFn: () => financeMasterService.list("cost"),
    select: (data) => includeInactive ? data : data.filter((row) => row.active === "Y"),
    enabled: !!user,
  });
}
