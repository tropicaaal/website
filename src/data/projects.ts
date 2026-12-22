export interface ProjectLink {
    label: string;
    href: string;
}

export interface Project {
    title: string;
    description: string;
    links: ProjectLink[];
}

export const projects: Project[] = [
    {
        title: "vexide",
        description:
            "Open-source embedded Rust async runtime, hardware abstraction layer, and toolchain for authoring user programs on the VEX V5 brain.",
        links: [
            { label: "website", href: "https://vexide.dev/" },
            { label: "github", href: "https://github.com/vexide/vexide/" },
            { label: "crates.io", href: "https://crates.io/crates/vexide/" },
        ],
    },
    {
        title: "kirin",
        description:
            "A modern interactive static analysis workbench built on the Kuna research decompiler for reverse-engineering and malware analysis.",
        links: [
            { label: "website", href: "https://kirin.tropical.sh/" },
            { label: "github", href: "https://github.com/kirin-re/kirin/" },
        ],
    },
    {
        title: "vanda",
        description:
            "Tiny ARM32 linux kernel bootloader written in Rust that runs as position-independent shellcode.",
        links: [{ label: "github", href: "https://github.com/tropicaaal/vanda/" }],
    },
    {
        title: "BetterDiscord Installer & Website",
        description:
            "Third-party modification for the Discord instant messaging platform with over 35 million downloads.",
        links: [
            { label: "website", href: "https://betterdiscord.app/" },
            { label: "github (client)", href: "https://github.com/BetterDiscord/BetterDiscord/" },
            { label: "github (installer)", href: "https://github.com/BetterDiscord/Installer/" },
        ],
    },
    {
        title: "evian",
        description:
            "Extensible command-based controls library for autonomous wheeled robots written using vexide.",
        links: [
            { label: "website", href: "https://evian.vexide.dev/" },
            { label: "github", href: "https://github.com/vexide/evian/" },
        ],
    },
    {
        title: "erebus",
        description:
            "Theme engine for pre-compiled GPUI applications that works by hooking low-level graphics APIs.",
        links: [{ label: "github", href: "https://github.com/tropicaaal/erebus/" }],
    },
    {
        title: "portable-lce",
        description:
            "A source port of Minecraft: Legacy Console Edition TU19 to modern platforms and graphics APIs that it really wasn't intended to run on.",
        links: [{ label: "github", href: "https://github.com/portable-lce/portable-lce/" }],
    },
    {
        title: "vex-serial",
        description:
            "Rust implementation of the serial communications protocol used by VEX V5 devices over USB and Bluetooth.",
        links: [
            { label: "github", href: "https://github.com/vexide/vex-serial/" },
            { label: "crates.io", href: "https://crates.io/vex-v5-serial/" },
        ],
    },
    {
        title: "fluent-svelte",
        description:
            "Implementation of Microsoft's Fluent Design System Components in Svelte and TypeScript. Includes fully accessible, documented, and SSR-ready components.",
        links: [
            { label: "website", href: "https://fluent-svelte.vercel.app/" },
            { label: "github", href: "https://github.com/tropicaaal/fluent-svelte/" },
        ],
    },
    {
        title: "files.community",
        description:
            "Website I helped make for Files — a third party file manager app for windows with a modern design.",
        links: [
            { label: "website", href: "https://files.community/" },
            { label: "github", href: "https://github.com/files-community/website/" },
        ],
    },
];

export const socials = [
    { label: "Discord", href: "https://discord.com/users/254362351170617345", title: "Discord Profile" },
    { label: "GitHub", href: "https://github.com/tropicaaal/", title: "GitHub Profile" },
    { label: "Twitter", href: "https://twitter.com/tropix126/", title: "Twitter Profile" },
];
