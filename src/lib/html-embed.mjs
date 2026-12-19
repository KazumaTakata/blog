// Zenn の ```html-embed ブロックを、コードではなく HTML としてそのまま表示する
export const htmlEmbed = {
    name: "html-embed",
    code(node) {
        if (node.lang !== "html-embed") return;
        return {
            type: "html",
            value: `<div class="html-embed">${node.value}</div>`,
        };
    },
};
