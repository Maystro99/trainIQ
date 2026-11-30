import { createContext } from "react";

// Lets a screen keep a single field-instructions popover open at a time and
// close it from any touch on the screen.
export const HintContext = createContext<{
  openId: string | null;
  setOpenId: (id: string | null) => void;
  setFieldFocused?: (focused: boolean) => void;
} | null>(null);
