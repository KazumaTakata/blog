import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const posts = defineCollection({
    loader: glob({ pattern: "*.md", base: "./src/content/posts" }),
    schema: z.object({
        title: z.string(),
        author: z.string(),
        date: z
            .string()
            .regex(/^\d{4}-\d{2}-\d{2}$/)
            .optional(),
        // 書き忘れに気づけるように必須にしている（ないとビルドエラー）
        public: z.boolean(),
    }),
});

export const collections = { posts };
