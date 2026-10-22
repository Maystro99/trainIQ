import { Text, View } from "react-native";
import { replyBlocks } from "../global/coach";
import styles from "../css/AICoach";

function inlineText(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <Text key={index} style={styles.bold}>{part.slice(2, -2)}</Text>
    ) : part,
  );
}

export default function CoachReply({ message }: { message: string }) {
  return (
    <View style={styles.reply}>
      {replyBlocks(message).map((block, index) => {
        const text = (
          <Text
            key={index}
            selectable
            accessibilityRole={block.type === "heading" ? "header" : undefined}
            style={[
              styles.messageText,
              block.type === "heading" && styles.replyHeading,
              block.type === "heading" && (block.level ?? 2) <= 2 && styles.replyTitle,
              block.type === "list" && styles.replyListText,
            ]}
          >
            {inlineText(block.text)}
          </Text>
        );
        return block.type === "list" ? (
          <View key={index} style={styles.replyListItem}>
            <Text style={styles.messageText}>{block.marker}</Text>
            {text}
          </View>
        ) : text;
      })}
    </View>
  );
}
