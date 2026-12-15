import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
export default defineConfig({
  plugins: [
    viteSingleFile(),
    {
      name: "include-font-license",
      transformIndexHtml(html) {
        const license = readFileSync(
          new URL("./FONT-LICENSE.txt", import.meta.url),
          "utf8",
        );
        return html.replace("</body>", `<!--\n${license}\n-->\n</body>`);
      },
    },
  ],
  build: { target: "es2022" },
});
