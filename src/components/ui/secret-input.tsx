"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { IconSwap } from "@/components/ui/transitions";

/** Password-style field for provider secrets: never autocompleted, paste allowed, with a reveal toggle. */
export function SecretInput({ revealLabel, ...props }: Omit<ComponentProps<typeof InputGroupInput>, "type"> & {
  revealLabel: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <InputGroup>
      <InputGroupInput {...props} type={visible ? "text" : "password"} autoComplete="off" spellCheck={false}
        autoCapitalize="off" autoCorrect="off" data-1p-ignore data-lpignore="true" />
      <InputGroupAddon>
        <Button type="button" variant="ghost" size="iconSm" className="text-muted-foreground"
          aria-label={(visible ? "Ocultar " : "Mostrar ") + revealLabel} aria-pressed={visible}
          onClick={() => setVisible(value => !value)}>
          <IconSwap showSecond={visible} first={<Eye className="size-4" />} second={<EyeOff className="size-4" />} />
        </Button>
      </InputGroupAddon>
    </InputGroup>
  );
}
