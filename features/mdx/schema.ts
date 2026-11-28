import { defaultSchema } from "rehype-sanitize";

export const markdownSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    code: [["className", /^language-/, "math-inline", "math-display"]],
  },
};
