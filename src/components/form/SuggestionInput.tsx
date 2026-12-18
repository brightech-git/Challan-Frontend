"use client";

import { useMemo, useState, type Ref } from "react";
import { Combobox, Text, createListCollection } from "@chakra-ui/react";

/** A styled, searchable suggestion list that still accepts a new name. */
export function SuggestionInput({ suggestions, value, onChange, onBlur, inputRef, name, label, placeholder, disabled, size, maxLength }: {
  suggestions: string[];
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  inputRef: Ref<HTMLInputElement>;
  name: string;
  label: string;
  placeholder?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  maxLength?: number;
}) {
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const collection = useMemo(() => createListCollection({
    items: [...new Set(suggestions)].filter((item) => !query || item.toLowerCase().includes(query.toLowerCase())),
  }), [suggestions, query]);

  return (
    <Combobox.Root size={size} width="full" collection={collection} value={value ? [value] : []}
      inputValue={query ?? value} disabled={disabled} allowCustomValue openOnClick
      positioning={{ strategy: "fixed", sameWidth: true, placement: "bottom-start", gutter: 3, hideWhenDetached: true }}
      onOpenChange={({ open: next }) => { setOpen(next); if (!next) setQuery(null); }}
      onInputValueChange={({ inputValue, reason }) => {
        if (reason === "input-change" || reason === "clear-trigger") {
          setQuery(inputValue); onChange(inputValue);
        }
      }}
      onValueChange={({ value: next }) => { onChange(next[0] ?? ""); setQuery(null); }}
      onKeyDown={(event) => { if (open && event.key === "Enter") event.stopPropagation(); }}>
      <Combobox.Control>
        <Combobox.Input ref={inputRef} name={name} aria-label={label} placeholder={placeholder}
          onBlur={onBlur} autoComplete="off" pe={8} maxLength={maxLength} />
        <Combobox.IndicatorGroup><Combobox.Trigger aria-label={`Show ${label.toLowerCase()} suggestions`} /></Combobox.IndicatorGroup>
      </Combobox.Control>
      <Combobox.Positioner zIndex="popover">
        <Combobox.Content p={1} maxH="270px" overflowY="auto" borderWidth="1px" borderColor="border.emphasized"
          borderRadius="md" bg="bg.panel" boxShadow="md" width="full" minW="0">
          {collection.items.map((item) => (
            <Combobox.Item key={item} item={item} px={2} py={1.5} minH="28px" fontSize="xs"
              borderRadius="sm" cursor="pointer" _highlighted={{ bg: "brand.subtle", color: "brand.fg" }}>
              <Combobox.ItemText whiteSpace="normal" overflowWrap="anywhere" flex={1}>{item}</Combobox.ItemText>
              <Combobox.ItemIndicator color="brand.fg" flexShrink={0} />
            </Combobox.Item>
          ))}
          {!collection.items.length && <Text px={2} py={2} fontSize="xs" color="fg.muted">No matches. You can use the entered name.</Text>}
        </Combobox.Content>
      </Combobox.Positioner>
    </Combobox.Root>
  );
}
