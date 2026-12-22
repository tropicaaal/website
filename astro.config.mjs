import { defineConfig } from "astro/config";

function minifyGlsl(source) {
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
        transform(code, id) {
            if (!/\.(vert|frag|glsl)\?raw$/.test(id)) return null;
            const match = code.match(/^export default (".*");?\s*$/s);
            if (!match) return null;
            const source = JSON.parse(match[1]);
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
});
