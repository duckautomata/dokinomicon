// oxlint-disable no-console
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import fs from "fs";
import path from "path";
import { resolveSite } from "./sites.config.js";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
    const buildTime = new Date().getTime();
    const env = loadEnv(mode, process.cwd());
    // One build per site. `npm run build` builds them all (scripts/sites.mjs).
    const site = resolveSite(process.env.VITE_SITE);
    const outDir = `dist/${site.slug}`; // should be the same as base

    return {
        plugins: [
            react(),
            {
                name: "generate-version-json",
                writeBundle(options) {
                    const versionFilePath = path.resolve(options.dir || outDir, "version.json");
                    fs.writeFileSync(versionFilePath, JSON.stringify({ buildTime }));
                    console.log(`\nGenerated version.json with buildTime: ${buildTime}`);
                },
            },
        ],
        base: `/${site.slug}/`,
        publicDir: `public/${site.id}`,
        define: {
            __BUILD_TIME__: buildTime,
            // Also fills the matching %TOKENS% in index.html.
            "import.meta.env.VITE_SITE": JSON.stringify(site.id),
            "import.meta.env.VITE_PAGE_TITLE": JSON.stringify(`${site.title}${env.VITE_TITLE_SUFFIX ?? ""}`),
            "import.meta.env.VITE_SITE_DESCRIPTION": JSON.stringify(site.description),
            "import.meta.env.VITE_SITE_THEME_COLOR": JSON.stringify(site.themeColor),
        },
        server: {
            port: 5173,
            open: false,
        },
        build: {
            emptyOutDir: true,
            manifest: false,
            target: "esnext",
            outDir,
            rolldownOptions: {
                output: {
                    codeSplitting: {
                        // Libraries needed on first load. "$initial" keeps the ones only the lazy-loaded pages
                        // and menus use out of these chunks. React is apart so updating MUI doesn't make
                        // visitors download it again.
                        groups: [
                            {
                                name: "react",
                                test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
                                tags: ["$initial"],
                                priority: 1,
                            },
                            { name: "vendor", test: /node_modules/, tags: ["$initial"] },
                        ],
                    },
                },
            },
        },
        test: {
            globals: true,
            environment: "jsdom",
            setupFiles: ["./src/setupTests.js"],
        },
    };
});
