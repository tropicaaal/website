import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";

function minifyGlsl(source: string): string {
    return source
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/[^\n]*/g, "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => (line.startsWith("#") ? `${line}\n` : line.replace(/\s+/g, " ")))
        .join("\n")
        .replace(/\s*([=*/<>!&|?:;,(){}])\s*/g, "$1")
        .replace(/([^+\s])\s*\+\s*([^+\s])/g, "$1+$2")
        .replace(/([^-\s])\s*-\s*([^-\s])/g, "$1-$2")
        .trim();
}

function glslMinifyPlugin() {
    return {
        name: "vite-plugin-glsl-minify",
        transform(code: string, id: string) {
            if (!/\.(vert|frag|glsl)\?raw$/.test(id)) return null;
            const match = code.match(/^export default (".*");?\s*$/s);
            if (!match) return null;
            const source = JSON.parse(match[1]) as string;
            return {
                code: `export default ${JSON.stringify(minifyGlsl(source))};`,
                map: null,
            };
        },
    };
}

export default defineConfig({
    vite: {
        plugins: [glslMinifyPlugin()],
    },
    adapter: cloudflare(),
});
