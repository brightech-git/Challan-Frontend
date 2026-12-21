"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  Box,
  Button,
  Checkbox,
  Field,
  Grid,
  GridItem,
  HStack,
  Input,
  NativeSelect,
  Stack,
  Textarea,
} from "@chakra-ui/react";
import { useForm, Controller, DefaultValues } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FieldConfig, FormValues } from "./types";
import { buildSchema } from "./buildSchema";
import { statusSelectStyle } from "./statusSelectStyle";
import { localDateString } from "@/lib/date";
import { SuggestionInput } from "./SuggestionInput";
import { usePathname } from "next/navigation";
import { masterFieldRules } from "./masterFieldRules";

export interface DynamicFormProps {
  /** Declarative field list — drives both the UI and validation. */
  fields: FieldConfig[];
  /**
   * Existing values when editing; omit/leave undefined for a create form.
   * Accepts any plain entity object (e.g. a Company or MetalMast record) —
   * callers don't need to cast their domain type to FormValues.
   */
  defaultValues?: object | null;
  /** Called with validated values on submit. */
  onSubmit: (values: FormValues) => void | Promise<void>;
  onCancel?: () => void;
  submitLabel?: string;
  /** Stretch the submit button across the form (e.g. sign-in). */
  submitFullWidth?: boolean;
  cancelLabel?: string;
  isSubmitting?: boolean;
  /** Surface a server-side error above the actions row. */
  formError?: string | null;
  /** Number of columns in the layout grid (fields can span via colSpan). Default 2. */
  columns?: 1 | 2 | 3;
  /** "horizontal" puts labels beside the inputs and shows checkboxes as Yes/No. Default "vertical". */
  layout?: "vertical" | "horizontal";
  /** Lets a submit button outside the form use it, with `hideActions`. */
  id?: string;
  hideActions?: boolean;
  labelWidth?: string;
}

/**
 * react-hook-form (and buildSchema's zod string schemas) expect a string
 * or undefined for text-like fields — never null. API records commonly
 * come back with null for an unset optional column (e.g. Company.gstNo),
 * and feeding that straight into `defaultValues`/`reset` leaves it stuck
 * in the form's internal state as null: submitting then fails validation
 * with a confusing "Expected string, received null", and because that
 * field never has a valid string default, RHF can flip it between
 * controlled/uncontrolled across renders — which is what makes fields
 * appear to clear themselves. Coercing null to "" up front (checkboxes
 * excepted, where null is simply falsy/unchecked) avoids all of that.
 */
function sanitizeDefaultValues(
  fields: FieldConfig[],
  values?: object | null
): DefaultValues<FormValues> {
  const source = (values ?? {}) as FormValues;
  const result: FormValues = { ...source };

  for (const field of fields) {
    if (field.type === "date" && !Object.prototype.hasOwnProperty.call(source, field.name)) {
      result[field.name] = localDateString();
    }
    if (field.type !== "checkbox" && result[field.name] == null) {
      result[field.name] = "";
    }
  }

  return result as DefaultValues<FormValues>;
}

/**
 * Schema-driven form: pass a list of field descriptions and get a fully
 * validated Chakra form wired to react-hook-form + zod. Supports text,
 * number, password, email, select, date, checkbox and textarea inputs.
 *
 * Used for every create/edit form in the app (Company, Metal Master,
 * Challan Format, TranWt, Users, Login) so all forms share the same
 * layout, validation, and error/loading behavior.
 */
export function DynamicForm({
  fields: configuredFields,
  defaultValues,
  onSubmit,
  onCancel,
  submitLabel = "Save",
  submitFullWidth = false,
  cancelLabel = "Cancel",
  isSubmitting = false,
  formError,
  columns = 2,
  layout = "vertical",
  id,
  hideActions = false,
  labelWidth = "120px",
}: DynamicFormProps) {
  const pathname = usePathname();
  const fields = masterFieldRules(configuredFields, pathname);
  const [schema] = useState(() => buildSchema(fields));
  const horizontal = layout === "horizontal";

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: sanitizeDefaultValues(fields, defaultValues),
  });

  // Re-initialize the form only when we're handed a genuinely different
  // record to edit — not on every render. Callers commonly pass a fresh
  // fallback object for "create" mode (e.g. `editing ?? { active: true }`),
  // which is a new reference on every render; keying off JSON content
  // instead of reference means typing into the form never gets clobbered
  // by a spurious reset while the dialog is still open.
  const defaultValuesKey = defaultValues ? JSON.stringify(defaultValues) : "";
  const lastResetKey = useRef(defaultValuesKey);

  useEffect(() => {
    if (defaultValuesKey !== lastResetKey.current) {
      lastResetKey.current = defaultValuesKey;
      reset(sanitizeDefaultValues(fields, defaultValues));
    }
  }, [defaultValuesKey, defaultValues, fields, reset]);

  const submissionPending = useRef(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (isSubmitting || submissionPending.current) return;
    submissionPending.current = true;
    try {
      await handleSubmit(async (values) => {
        await onSubmit(values);
      })(event);
    } finally {
      submissionPending.current = false;
    }
  };

  const formRef = useRef<HTMLFormElement>(null);

  // Enter moves to the next field instead of submitting, matching how most
  // desktop data-entry forms behave — the exceptions are: a <textarea>
  // (Enter should insert a newline there) and the *last* focusable field,
  // where Enter still submits the form as usual.
  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== "Enter") return;

    const target = event.target as HTMLElement;
    if (target.tagName === "TEXTAREA") return;
    // A <select>'s native open/close and a submit button's own activation
    // both already do the right thing with Enter — don't intercept those.
    if (target.tagName === "SELECT" || (target as HTMLButtonElement).type === "submit") {
      return;
    }

    const form = formRef.current;
    if (!form) return;

    // Only cycle through actual data-entry controls — not the Cancel/Submit
    // buttons — so Enter on the last field falls through and submits the
    // form (focusing/activating Create) instead of jumping to Cancel.
    const focusable = Array.from(
      form.querySelectorAll<HTMLElement>(
        'input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled)'
      )
    ).filter((el) => el.tabIndex !== -1);

    const currentIndex = focusable.indexOf(target);
    if (currentIndex === -1) return;

    const next = focusable[currentIndex + 1];
    if (next) {
      event.preventDefault();
      next.focus();
      if (next instanceof HTMLInputElement) {
        next.select();
      }
    }
    // No next field: let Enter fall through and submit the form normally.
  };

  return (
    <form id={id} ref={formRef} onSubmit={submit} onKeyDown={handleKeyDown} noValidate autoComplete="off">
      <Stack gap={horizontal ? 3 : 4}>
        <Grid templateColumns={{ base: "minmax(0, 1fr)", md: `repeat(${columns}, 1fr)` }} gap={horizontal ? 2 : 3}>
          {fields.map((field) => {
            const error = errors[field.name]?.message as string | undefined;
            const span = Math.min(field.colSpan ?? 1, columns);

            return (
              <GridItem key={field.name} colSpan={{ base: 1, md: span }}>
                <Field.Root
                  invalid={!!error}
                  required={field.required}
                  disabled={field.disabled}
                  flexDirection={horizontal ? "row" : undefined}
                >
                  {(horizontal || field.type !== "checkbox") && (
                    <Field.Label {...(horizontal && { w: labelWidth, flexShrink: 0, pt: 1.5, fontSize: "13px" })}>
                      {field.label}
                      {field.required && <Field.RequiredIndicator />}
                    </Field.Label>
                  )}

                  <Box flex={horizontal ? 1 : undefined} w="full" minW={0}>
                    {renderControl(field, control, register, horizontal)}

                    {field.helperText && !error && (
                      <Field.HelperText mt={1.5}>{field.helperText}</Field.HelperText>
                    )}
                    <Field.ErrorText mt={1.5}>{error}</Field.ErrorText>
                  </Box>
                </Field.Root>
              </GridItem>
            );
          })}
        </Grid>

        {formError && (
          <Field.Root invalid>
            <Field.ErrorText>{formError}</Field.ErrorText>
          </Field.Root>
        )}

        {!hideActions && (
          <HStack justify="flex-end" gap={3}>
            <Button type="submit" loading={isSubmitting} flex={submitFullWidth ? 1 : undefined}>
              {submitLabel}
            </Button>
            {onCancel && (
              <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>
                {cancelLabel}
              </Button>
            )}
          </HStack>
        )}
      </Stack>
    </form>
  );
}

function renderControl(
  field: FieldConfig,
  control: ReturnType<typeof useForm<FormValues>>["control"],
  register: ReturnType<typeof useForm<FormValues>>["register"],
  horizontal: boolean
) {
  const size = horizontal ? "sm" : undefined;

  switch (field.type) {
    case "select":
      return (
        <NativeSelect.Root size={size}>
          <NativeSelect.Field
            {...register(field.name)}
            placeholder={field.placeholder ?? `Select ${field.label.toLowerCase()}`}
          >
            {field.options?.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </NativeSelect.Field>
          <NativeSelect.Indicator />
        </NativeSelect.Root>
      );

    case "checkbox":
      if (horizontal) {
        const isStatus = field.name === "active";
        return (
          <Controller
            control={control}
            name={field.name}
            render={({ field: { ref, name, value, onChange, onBlur } }) => (
              <NativeSelect.Root size={size}>
                <NativeSelect.Field
                  ref={ref}
                  name={name}
                  value={value ? "Y" : "N"}
                  onChange={(event) => onChange(event.target.value === "Y")}
                  onBlur={onBlur}
                  {...(isStatus && statusSelectStyle(!!value))}
                >
                  <option value="Y">{isStatus ? "Active" : "Yes"}</option>
                  <option value="N">{isStatus ? "Inactive" : "No"}</option>
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            )}
          />
        );
      }
      return (
        <Controller
          control={control}
          name={field.name}
          render={({ field: rhfField }) => (
            <Checkbox.Root
              checked={!!rhfField.value}
              onCheckedChange={(details) => rhfField.onChange(!!details.checked)}
              disabled={field.disabled}
            >
              <Checkbox.HiddenInput onBlur={rhfField.onBlur} />
              <Checkbox.Control />
              <Checkbox.Label>{field.label}</Checkbox.Label>
            </Checkbox.Root>
          )}
        />
      );

    case "textarea":
      return (
        <Textarea
          size={size}
          {...register(field.name)}
          placeholder={field.placeholder}
          rows={4}
          autoComplete="off"
        />
      );

    case "date":
      return <Input size={size} type="date" autoComplete="off" {...register(field.name)} />;

    case "number":
      return (
        <Input
          size={size}
          type="number"
          step="any"
          placeholder={field.placeholder}
          autoComplete="off"
          {...register(field.name)}
        />
      );

    case "password":
      return (
        <Input
          size={size}
          type="password"
          placeholder={field.placeholder}
          // "new-password" stops the browser from suggesting/auto-filling a
          // previously *saved* password into this field. It's the right
          // choice for both create forms and "set a new password" fields;
          // a real sign-in form should pass its own field.schema/autoComplete
          // override if it specifically wants "current-password" behavior.
          autoComplete="new-password"
          {...register(field.name)}
        />
      );

    case "email":
      return (
        <Input
          size={size}
          type="email"
          placeholder={field.placeholder}
          autoComplete="off"
          {...register(field.name)}
        />
      );

    default:
      if (field.suggestions?.length) {
        return <Controller control={control} name={field.name} render={({ field: input }) => (
          <SuggestionInput suggestions={field.suggestions!} value={String(input.value ?? "")}
            onChange={input.onChange} onBlur={input.onBlur} inputRef={input.ref} name={input.name}
            label={field.label} placeholder={field.placeholder} disabled={field.disabled} size={size} maxLength={field.maxLength} />
        )} />;
      }
      return (
        <>
          <Input
            size={size}
            type="text"
            maxLength={field.maxLength}
            inputMode={field.digitsOnly ? "numeric" : undefined}
            onInput={field.digitsOnly || field.uppercase ? (event) => {
              const input = event.currentTarget;
              const start = input.selectionStart, end = input.selectionEnd;
              input.value = field.digitsOnly ? input.value.replace(/\D/g, "") : input.value.toUpperCase();
              if (field.uppercase && start != null && end != null) input.setSelectionRange(start, end);
            } : undefined}
            placeholder={field.placeholder}
            autoComplete="off"
            {...register(field.name)}
          />
        </>
      );
  }
}
