import type { ReactNode } from "react";
import "../account/account.css";

export default function LegalLayout({ children }: { children: ReactNode }) {
  return <div className="acct">{children}</div>;
}
