import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import { spglslAngleCompile, SpglslAngleCompileError } from "spglsl";

function spglslRawPlugin() {
    return {
        name: "vite-plugin-spglsl-raw",
        async transform(code: string, id: string) {
            if (!/\.(vert|frag|glsl)\?raw$/.test(id)) return null;
            const match = code.match(/^export default (".*");?\s*$/s);
            if (!match) return null;

            const filePath = id.replace(/\?raw$/, "");
            const source = JSON.parse(match[1]) as string;
            const result = await spglslAngleCompile({
                mainFilePath: filePath,
                mainSourceCode: source,
                compileMode: "Optimize",
                minify: true,
                mangle: true,
            });

            if (!result.valid || !result.output) {
                throw new SpglslAngleCompileError(result);
            }

            // spglsl Optimize strips `=0` from for-loop counters, which WebGL 1 (GLSL ES 1.00) rejects
            const output = result.output.replace(/\bfor\(int (\w+);/g, "for(int $1=0;");

            return {
                code: `export default ${JSON.stringify(output)};`,
                map: null,
            };
        },
    };
}

export default defineConfig({
    vite: {
        plugins: [spglslRawPlugin()],
    },
    adapter: cloudflare(),
});
