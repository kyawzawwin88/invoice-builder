"use client";

import { useMessages } from "./i18n/client";
import { DROPZONE_MESSAGES } from "./messages/dropzone";
import { useId } from "react";
import { useDropzone, type Accept, type FileRejection } from "react-dropzone";
import { GlassSurface } from "./glass-surface";

export type DropzoneRejection = "file-invalid-type" | "file-too-large" | "too-many-files";

export interface GlassDropzoneProps {
  /** Form field name the chosen file is submitted under. */
  name: string;
  /** Visible label; it names the drop zone for assistive technology. */
  label: string;
  accept: Accept;
  /** Largest file in bytes. */
  maxSize: number;
  /** Message per rejection reason, shown in an alert. */
  messages: Record<DropzoneRejection, string>;
  /** Id of the element that describes the file requirements. */
  describedBy?: string;
  /** Called after each drop or pick with whether the file was rejected. */
  onRejectionChange?: (rejected: boolean) => void;
}

/** Puts the file (or nothing) in the form field so the form submits what the drop zone shows. */
function fillInput(input: HTMLInputElement, file: File | undefined) {
  const transfer = new DataTransfer();
  if (file) transfer.items.add(file);
  input.files = transfer.files;
}

/** First rejection reason of the dropped files, or `undefined` when none was rejected. */
function reasonOf(rejections: readonly FileRejection[]) {
  return rejections[0]?.errors[0]?.code as DropzoneRejection | undefined;
}

/**
 * Liquid glass drop zone for one file: drag and drop, or click or press Enter or Space to pick.
 * The chosen file is placed in a real file input named `name`, so a surrounding form submits it.
 * A rejected file is cleared from that input and reported in an alert.
 */
export function GlassDropzone({
  name,
  label,
  accept,
  maxSize,
  messages,
  describedBy,
  onRejectionChange,
}: Readonly<GlassDropzoneProps>) {
  const t = useMessages(DROPZONE_MESSAGES);
  const labelId = useId();
  const { getRootProps, getInputProps, inputRef, acceptedFiles, fileRejections, isDragActive } = useDropzone({
    accept,
    maxSize,
    multiple: false,
    onDrop: (accepted, rejected) => {
      // A drop with any rejected file (for example two files) submits nothing.
      fillInput(inputRef.current, rejected.length > 0 ? undefined : accepted[0]);
      onRejectionChange?.(rejected.length > 0);
    },
  });
  const reason = reasonOf(fileRejections);
  const file = reason ? undefined : acceptedFiles[0];

  return (
    <div>
      <div
        {...getRootProps({
          role: "button",
          className: "ib-glass-dropzone",
          "data-drag-active": isDragActive || undefined,
          "aria-labelledby": labelId,
          "aria-describedby": describedBy,
          "aria-invalid": reason ? true : undefined,
        })}
      >
        <GlassSurface radius={16} specular={0} contentClassName="ib-glass-dropzone__content">
          <span id={labelId} className="ib-glass-dropzone__label">
            {label}
          </span>
          <span className="ib-glass-dropzone__hint">{t("hint")}</span>
          <span className="ib-glass-dropzone__file">{file ? file.name : t("empty")}</span>
        </GlassSurface>
        <input {...getInputProps({ name, "aria-hidden": true })} />
      </div>
      {reason ? <p role="alert">{messages[reason]}</p> : null}
    </div>
  );
}
