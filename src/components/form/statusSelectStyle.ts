/** Tints an Active/Inactive select green or red. */
export const statusSelectStyle = (active: boolean) => ({
  bg: active ? "green.subtle" : "red.subtle",
  color: active ? "green.fg" : "red.fg",
  fontWeight: "medium",
});
