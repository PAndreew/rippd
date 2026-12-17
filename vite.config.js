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
              "snakez/index.html",
            ],
          },
        },
        plugins: [
          {
            name: "lobby-navigation",
            transformIndexHtml(html, { path }) {
              const game = path.split("/")[1];
              const tease = {
                pharaoh: "Bet you forgot where it was already.",
                potholes: "I’ll save you a spot in my rearview.",
                snakez: "Try not to trip over your own tail.",
              }[game];
              if (tease)
                html = html.replace(
                  "</head>",
                  `
                <meta property="og:title" content="${game[0].toUpperCase() + game.slice(1)} · Rippd">
                <meta property="og:description" content="${tease} Play online with friends.">
                <meta property="og:image" content="https://boargames-gamma.vercel.app/invite-${game}.png?v=3">
                <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
                <meta name="twitter:card" content="summary_large_image"></head>`,
                );
              const link = '<a class="lobby-link" href="/">← Lobby</a>';
              if (path.startsWith("/pharaoh/"))
                return html.replace("</nav>", link + "</nav>");
              if (path.startsWith("/potholes/"))
                return html.replace(
                  '<div id="tools">',
                  '<div id="tools">' + link,
                );
              return html;
            },
          },
        ],
      },
);
