export type ReplyBlock = {
  type: "paragraph" | "heading" | "list";
  text: string;
  level?: number;
  marker?: string;
};

// A small display-only subset of Markdown, also applied to saved replies.
export function replyBlocks(message: string): ReplyBlock[] {
  const blocks: ReplyBlock[] = [];
  let paragraph: string[] = [];
  function flush() {
    if (paragraph.length) {
      blocks.push({ type: "paragraph", text: paragraph.join("\n") });
      paragraph = [];
    }
  }

  for (const line of message.replace(/\r\n?/g, "\n").split("\n")) {
    const heading = line.match(/^\s{0,3}(#{1,6})[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/);
    const list = line.match(/^\s*(?:[-*+•]|(\d+)[.)])\s+(.+)$/);
    if (!line.trim()) {
      flush();
    } else if (heading) {
      flush();
      blocks.push({ type: "heading", text: heading[2], level: heading[1].length });
    } else if (list) {
      flush();
      blocks.push({ type: "list", text: list[2], marker: list[1] ? `${list[1]}.` : "•" });
    } else {
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
}
