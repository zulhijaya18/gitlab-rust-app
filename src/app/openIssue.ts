// Buka detail issue dari mana saja (mis. link di Markdown) tanpa meneruskan `navigate`.

import { createContext, useContext } from "react";

export type OpenIssue = (projectPath: string, iid: number) => void;

export const OpenIssueContext = createContext<OpenIssue | null>(null);

export const useOpenIssue = () => useContext(OpenIssueContext);
