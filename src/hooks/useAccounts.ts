"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { accountDetailsService, vendorPaymentService } from "@/services";
import { getErrorMessage, toast } from "@/lib/toast";
import type {
  AccountDetails,
  AccountDetailsInput,
  AccountKind,
  VendorPaymentFilters,
  VendorPaymentInput,
} from "@/types";

export function useAccountDetails(kind: AccountKind, search?: string) {
  return useQuery({
    queryKey: ["accountDetails", kind, { search }],
    queryFn: () => accountDetailsService.getAll(kind, search),
  });
}

export function useSaveAccountDetails(kind: AccountKind) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ editing, input }: { editing?: AccountDetails; input: AccountDetailsInput }) =>
      editing
        ? accountDetailsService.update(kind, editing, input)
        : accountDetailsService.create(kind, input),
    onSuccess: (_, { editing, input }) => {
      queryClient.invalidateQueries({ queryKey: ["accountDetails", kind] });
      toast.success(editing ? "Account updated" : "Account added", input.partyName);
    },
    onError: (error) => {
      toast.error("Couldn't save account", getErrorMessage(error));
    },
  });
}

export function useDeleteAccountDetails(kind: AccountKind) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sno: number) => accountDetailsService.remove(kind, sno),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accountDetails", kind] });
      toast.success("Account deleted");
    },
    onError: (error) => {
      toast.error("Couldn't delete account", getErrorMessage(error));
    },
  });
}

export function useVendorPayments(filters: VendorPaymentFilters) {
  return useQuery({
    queryKey: ["vendorPayments", filters],
    queryFn: () => vendorPaymentService.getAll(filters),
    placeholderData: keepPreviousData,
  });
}

export function useSaveVendorPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sno, input }: { sno?: number; input: VendorPaymentInput }) =>
      sno == null ? vendorPaymentService.create(input) : vendorPaymentService.update(sno, input),
    onSuccess: (_, { sno }) => {
      queryClient.invalidateQueries({ queryKey: ["vendorPayments"] });
      toast.success(sno == null ? "Payment added" : "Payment updated");
    },
    onError: (error) => {
      toast.error("Couldn't save payment", getErrorMessage(error));
    },
  });
}

export function useDeleteVendorPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sno: number) => vendorPaymentService.remove(sno),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vendorPayments"] });
      toast.success("Payment deleted");
    },
    onError: (error) => {
      toast.error("Couldn't delete payment", getErrorMessage(error));
    },
  });
}
