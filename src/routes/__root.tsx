import { BootBrand } from "../game/PrototypeCredit";
import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import appCss from "../styles.css?url";
import { TITLE_AUDIO_BOOT_SCRIPT } from "../game/titleAudioBoot";

const APP_NAME = "SEVER";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" },
      { title: APP_NAME },
      { name: "theme-color", content: "#07080a" },
      { name: "description", content: "Third-person robot melee. Tear their limbs off." },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/__grok/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/__grok/icon-180.png" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=Oxanium:wght@500;600;700&display=swap",
      },
    ],
  }),
  component: () => (
    <html lang="en" className="antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TITLE_AUDIO_BOOT_SCRIPT }} />
        <HeadContent />
      </head>
      <body className="bg-bg text-fg">
        <div id="sever-boot">
          <BootBrand />
          <div id="sever-boot-progress" className="sever-boot-track" role="progressbar" aria-label="Game preparation" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
            <i id="sever-boot-fill" className="sever-boot-fill" />
          </div>
          <p id="sever-boot-stage" className="sever-boot-stage" role="status">Preparing game</p>
        </div>
        <PreviewHostBridge />
        <AuthProvider>
          <Outlet />
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});
