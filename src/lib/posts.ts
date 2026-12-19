import { getCollection } from "astro:content";

// 表示する投稿を新しい順に返す。
// public: false の投稿は本番ビルドから除外し、astro dev では下書き確認のために含める。
export async function getVisiblePosts() {
    const posts = await getCollection(
        "posts",
        ({ data }) => import.meta.env.DEV || data.public,
    );
    return posts.sort(
        (a, b) =>
            (b.data.date ?? "").localeCompare(a.data.date ?? "") ||
            a.id.localeCompare(b.id),
    );
}
