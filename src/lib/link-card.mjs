// 「@[card](URL)」だけの段落を、OGP 情報つきのリンクカードに変える
const escape = (text) =>
    text.replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

async function fetchOgp(url) {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();

    const meta = {};
    for (const [tag] of html.matchAll(/<meta\s[^>]*>/gi)) {
        const key = tag.match(/(?:property|name)\s*=\s*["']?([^"'\s>]+)/i)?.[1];
        const content = tag.match(/content\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
        if (key && content) meta[key.toLowerCase()] ??= content[1] ?? content[2];
    }
    const image = meta["og:image"]?.replaceAll("&amp;", "&");
    return {
        title: meta["og:title"] || html.match(/<title[^>]*>([^<]*)/i)?.[1].trim(),
        description: meta["og:description"] || meta.description,
        image: image && new URL(image, url).href,
    };
}

export const linkCard = {
    name: "link-card",
    async paragraph(node) {
        const [at, link] = node.children;
        if (
            node.children.length !== 2 ||
            at.type !== "text" ||
            at.value !== "@" ||
            link.type !== "link" ||
            link.children[0]?.value !== "card"
        )
            return;

        const url = link.url;
        let ogp = {};
        try {
            ogp = await fetchOgp(url);
        } catch (error) {
            // 取得に失敗してもビルドは止めず、URL だけのカードにする
            console.warn(`[link-card] ${url}: ${error.message}`);
        }

        const { title, description, image } = ogp;
        return {
            type: "html",
            value: [
                `<a class="link-card" href="${escape(url)}">`,
                `<span class="link-card-text">`,
                `<span class="link-card-title">${escape(title || url)}</span>`,
                description &&
                    `<span class="link-card-description">${escape(description)}</span>`,
                `<span class="link-card-host">${escape(new URL(url).hostname)}</span>`,
                `</span>`,
                image && `<img src="${escape(image)}" alt="" loading="lazy" />`,
                `</a>`,
            ]
                .filter(Boolean)
                .join(""),
        };
    },
};
