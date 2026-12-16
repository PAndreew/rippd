import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// Keep the downloadable Pharaoh edition independent from the multi-page site.
export default defineConfig(({ mode }) =>
  mode === "standalone"
    ? {
        plugins: [viteSingleFile()],
        build: {
          outDir: "dist/standalone",
          rollupOptions: { input: "pharaoh/index.html" },
        },
      }
    : {
        build: {
          target: "es2022",
          rollupOptions: {
            input: [
              "index.html",
              "pharaoh/index.html",
              "potholes/index.html",
              "afterglow/index.html",
            ],
          },
        },
        plugins: [
          {
            name: "lobby-navigation",
            transformIndexHtml(html, { path }) {
              const link = '<a class="lobby-link" href="/">← Lobby</a>';
              if (path.startsWith("/pharaoh/"))
                return html.replace("</nav>", link + "</nav>");
              if (path.startsWith("/potholes/"))
                return html.replace(
                  '<div id="tools">',
                  '<div id="tools">' + link,
                );
            },
          },
        ],
      },
);
