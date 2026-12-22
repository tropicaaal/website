import { defineConfig } from "cf/config";

export default defineConfig({
    worker: {
        name: "website",
        compatibilityDate: "2026-12-16",
        compatibilityFlags: ["global_fetch_strictly_public"],
        observability: {
            enabled: true,
            logs: {
                enabled: true,
            },
            traces: {
                enabled: true,
                headSamplingRate: 0.05,
            },
        },
    },
});
