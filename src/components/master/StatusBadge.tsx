import { Badge } from "@chakra-ui/react";

export function StatusBadge({ active }: { active?: boolean | null }) {
  return <Badge colorPalette={active ? "green" : "red"}>{active ? "Active" : "Inactive"}</Badge>;
}
