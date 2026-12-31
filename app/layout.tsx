import { headers } from "next/headers";
import "@fontsource-variable/inter";
import "./style.css";
import "./landing.css";
import "./workspace.css";
import "./account.css";
export const metadata = {
  title: "ScopeSignal · Project briefs",
  description: "From vague request to verified project scope.",
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{
            __html: `try{const m=localStorage.getItem("scope-motion");if(m==="on"||m==="off")document.documentElement.dataset.motion=m}catch{};try{document.documentElement.dataset.theme=localStorage.getItem("scope-theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")}catch{}`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
