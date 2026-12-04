import { defineMcp } from "managed-deepagents";

// A deployment that sets TOOL_GATEWAY_KIT_URL reaches the docs tools through that workspace's Tool Gateway,
// which applies its policies to every call. The kit lists the two read-only tools.
const kitUrl = process.env.TOOL_GATEWAY_KIT_URL?.trim();

export const mcp = defineMcp({
  servers: {
    langchainDocs: kitUrl
      ? { transport: "http", url: kitUrl, auth: "langsmith" }
      : {
          transport: "http",
          url: "https://docs.langchain.com/mcp",
          // The server also offers submit_feedback, which writes to the docs team. Keep it read-only.
          includeTools: ["search_docs_by_lang_chain", "query_docs_filesystem_docs_by_lang_chain"],
        },
  },
});
