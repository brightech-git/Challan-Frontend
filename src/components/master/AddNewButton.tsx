"use client";

import { Button } from "@chakra-ui/react";
import { LuPlus } from "react-icons/lu";
import { PageActions } from "@/components/layout";

/** "Add New" in the page's title banner. */
export function AddNewButton({ onClick }: { onClick: () => void }) {
  return (
    <PageActions>
      <Button size="sm" onClick={onClick}>
        <LuPlus /> Add New
      </Button>
    </PageActions>
  );
}
