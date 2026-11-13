"use client";

import { useState } from "react";

import { PRIMARY_LANGUAGE_OPTIONS } from "@/lib/primary-languages";
import type { BrandIdentityConfig } from "@/lib/configuration-types";
import { validateRequiredBrandField } from "@/lib/outreach-config";
import { getRooftopLabel, isRooftop } from "@/lib/rooftops";
import { useConfigurationStore } from "@/store/useConfigurationStore";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const EMPTY_BRAND_IDENTITY: BrandIdentityConfig = {
  displayName: "",
  messageSignature: "",
  storeAddress: "",
  primaryLanguage: "English",
  assistantName: "",
};

type BrandTextFieldKey = "displayName" | "messageSignature" | "storeAddress";

interface FirstContactFieldsProps {
  locked: boolean;
  rooftopId: string | null;
}

export function FirstContactFields({
  locked,
  rooftopId,
}: Readonly<FirstContactFieldsProps>): React.JSX.Element {
  const brandIdentityByRooftop = useConfigurationStore(
    (state) => state.brandIdentityByRooftop,
  );
  const smsFromByRooftop = useConfigurationStore(
    (state) => state.smsFromByRooftop,
  );
  const setSelectedBrandIdentityRooftopId = useConfigurationStore(
    (state) => state.setSelectedBrandIdentityRooftopId,
  );
  const setBrandIdentity = useConfigurationStore(
    (state) => state.setBrandIdentity,
  );
  const [touchedFields, setTouchedFields] = useState<
    Partial<Record<BrandTextFieldKey, boolean>>
  >({});

  const brandIdentity =
    rooftopId === null
      ? EMPTY_BRAND_IDENTITY
      : (brandIdentityByRooftop[rooftopId] ?? EMPTY_BRAND_IDENTITY);

  const selectedSmsFrom =
    rooftopId !== null && isRooftop(rooftopId)
      ? (smsFromByRooftop[rooftopId] ?? null)
      : null;
  const selectedRooftopLabel =
    rooftopId !== null && isRooftop(rooftopId)
      ? getRooftopLabel(rooftopId)
      : null;

  const updateBrandIdentity = (updates: Partial<BrandIdentityConfig>): void => {
    if (rooftopId === null) {
      return;
    }

    setSelectedBrandIdentityRooftopId(rooftopId);
    setBrandIdentity(updates);
  };

  const markTouched = (key: BrandTextFieldKey): void => {
    setTouchedFields((previous) =>
      previous[key] ? previous : { ...previous, [key]: true },
    );
  };

  const showBrandError = (
    key: BrandTextFieldKey,
    label: string,
  ): string | null => {
    if (!touchedFields[key] || rooftopId === null) {
      return null;
    }

    return validateRequiredBrandField(brandIdentity[key], label);
  };

  const displayNameError = showBrandError("displayName", "Display name");
  const messageSignatureError = showBrandError(
    "messageSignature",
    "Message signature",
  );
  const storeAddressError = showBrandError("storeAddress", "Store address");

  return (
    <div className="flex flex-col gap-6">
      {locked ? (
        <FieldDescription className="text-xs">
          Select a rooftop from the page header to edit this step.
        </FieldDescription>
      ) : null}

      <section className="flex flex-col gap-3">
        <div>
          <p className="type-nav text-foreground">Brand identity</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            How Motiv.OS identifies itself in outreach messages
          </p>
        </div>

        <div
          className={cn(
            "grid grid-cols-1 gap-6 sm:grid-cols-2",
            locked && "opacity-60",
          )}
          aria-disabled={locked}
        >
          <Field data-invalid={displayNameError !== null}>
            <FieldLabel htmlFor="first-contact-display-name">
              Display name
            </FieldLabel>
            <Input
              id="first-contact-display-name"
              disabled={locked}
              aria-invalid={displayNameError !== null}
              value={brandIdentity.displayName}
              onChange={(event) => {
                markTouched("displayName");
                updateBrandIdentity({ displayName: event.target.value });
              }}
              placeholder="Dealership display name"
            />
            <FieldError>{displayNameError}</FieldError>
          </Field>

          <Field data-invalid={messageSignatureError !== null}>
            <FieldLabel htmlFor="first-contact-message-signature">
              Message signature
            </FieldLabel>
            <Input
              id="first-contact-message-signature"
              disabled={locked}
              aria-invalid={messageSignatureError !== null}
              value={brandIdentity.messageSignature}
              onChange={(event) => {
                markTouched("messageSignature");
                updateBrandIdentity({ messageSignature: event.target.value });
              }}
              placeholder="Signature appended to outbound messages"
            />
            <FieldError>{messageSignatureError}</FieldError>
          </Field>

          <Field data-invalid={storeAddressError !== null}>
            <FieldLabel htmlFor="first-contact-store-address">
              Store address
            </FieldLabel>
            <Input
              id="first-contact-store-address"
              disabled={locked}
              aria-invalid={storeAddressError !== null}
              value={brandIdentity.storeAddress}
              onChange={(event) => {
                markTouched("storeAddress");
                updateBrandIdentity({ storeAddress: event.target.value });
              }}
              placeholder="Physical store address"
            />
            <FieldError>{storeAddressError}</FieldError>
          </Field>

          <Field>
            <FieldLabel htmlFor="first-contact-primary-language">
              Primary language
            </FieldLabel>
            <Select
              disabled={locked}
              value={brandIdentity.primaryLanguage}
              onValueChange={(value) => {
                const language = PRIMARY_LANGUAGE_OPTIONS.find(
                  (option) => option === value,
                );
                if (language !== undefined) {
                  updateBrandIdentity({ primaryLanguage: language });
                }
              }}
            >
              <SelectTrigger id="first-contact-primary-language" className="w-full">
                <SelectValue placeholder="Select a language" />
              </SelectTrigger>
              <SelectContent>
                {PRIMARY_LANGUAGE_OPTIONS.map((language) => (
                  <SelectItem key={language} value={language}>
                    {language}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <p className="type-nav text-foreground">Twilio / SMS</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Long-code for the selected store
          </p>
        </div>

        {selectedRooftopLabel === null ? (
          <p className="text-sm text-muted-foreground">
            Select a rooftop from the page header to view its SMS number.
          </p>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="type-nav text-foreground">{selectedRooftopLabel}</h3>
              <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                {selectedSmsFrom ?? "Loading…"}
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
