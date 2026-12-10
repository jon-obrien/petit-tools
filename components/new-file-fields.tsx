"use client";

import { useState } from "react";
import { Checkbox } from "@/components/checkbox";
import { ItemList } from "@/components/item-list";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PTC_NAME_LENGTH } from "@/lib/ptc/file";

// The form fields of the new file dialog. Templates are the system files of the chosen type.
// Picking a template fills in its name, and the user can still change it.
export function NewFileFields({ templates }: { templates: string[] }) {
  const [name, setName] = useState("");
  const [fromTemplate, setFromTemplate] = useState(false);
  const [template, setTemplate] = useState<string | null>(null);
  const hasTemplates = templates.length > 0;

  function chooseTemplate(key: string) {
    setTemplate(key);
    setName(key);
  }

  function setTemplateMode(checked: boolean) {
    setFromTemplate(checked);
    if (checked && !template && templates[0]) chooseTemplate(templates[0]);
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="file-name">Name</Label>
        <Input
          id="file-name"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoFocus
          maxLength={PTC_NAME_LENGTH}
          className="font-mono"
        />
      </div>
      <div className="flex items-center gap-3">
        <Checkbox id="from-template" checked={fromTemplate} disabled={!hasTemplates} onChangeAction={setTemplateMode} />
        <Label htmlFor="from-template" className="text-sm font-normal">
          From template
        </Label>
      </div>
      {!hasTemplates && <p className="text-sm text-muted-foreground">No templates for this file type.</p>}
      {fromTemplate && (
        <ItemList
          items={templates.map((key) => ({ id: key, label: `${key}.PTC` }))}
          selected={template}
          onSelectAction={chooseTemplate}
          className="max-h-48 overflow-y-auto border p-2 pr-4 font-mono text-sm"
        />
      )}
      <input type="hidden" name="template" value={fromTemplate && template ? template : ""} />
    </div>
  );
}
