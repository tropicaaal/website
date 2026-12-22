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
                compileMode: "Validate",
                minify: true,
                mangle: false,
            });

            if (!result.valid || !result.output) {
                throw new SpglslAngleCompileError(result);
            }

            return {
                code: `export default ${JSON.stringify(result.output)};`,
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
