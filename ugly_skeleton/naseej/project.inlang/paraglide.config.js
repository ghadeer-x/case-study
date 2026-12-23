export default {
    emitReadme: false,
    emitTsDeclarations: true,
    outputStructure: "message-modules",
    // The host app gives the locale through bindLocale. If it gives none, use English.
    strategy: ["custom-host", "baseLocale"],
};
