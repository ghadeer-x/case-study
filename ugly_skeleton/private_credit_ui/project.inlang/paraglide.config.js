export default {
    emitReadme: false,
    emitTsDeclarations: true,
    outputStructure: "message-modules",
    // Every message call names its locale, which the host passes in. Nothing reads an ambient locale.
    strategy: ["baseLocale"],
};
