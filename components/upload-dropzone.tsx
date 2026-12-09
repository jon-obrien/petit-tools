"use client";

import { Upload } from "lucide-react";
import { FileDropzone } from "@/components/file-dropzone";

export function UploadDropzone({
  id,
  accept,
  multiple,
  onFilesAction,
  title,
  hint,
}: {
  id?: string;
  accept?: string;
  multiple?: boolean;
  onFilesAction: (files: File[]) => void;
  title: string;
  hint: string;
}) {
  return (
    <FileDropzone id={id} accept={accept} multiple={multiple} onFilesAction={onFilesAction}>
      <Upload className="size-5 text-muted-foreground" />
      <p className="text-sm font-medium">{title}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </FileDropzone>
  );
}
