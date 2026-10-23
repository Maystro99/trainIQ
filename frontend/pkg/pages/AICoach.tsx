import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { APIError } from "../api/general";
import {
  CHAT_MESSAGE_LIMIT,
  CHAT_PAGE_SIZE,
  fetchChatHistory,
  mergeMessages,
  messageLength,
  sendChatMessage,
  validMessage,
  type ChatMessage,
} from "../api/coach";
import BottomBar from "../components/BottomBar";
import CoachReply from "../components/CoachReply";
import Icon, { type IconName } from "../components/Icon";
import { replacePage } from "../global/navigation";
import styles from "../css/AICoach";
import layout from "../css/Layout";
import { colors } from "../css/theme";

const suggestions: { title: string; question: string; icon: IconName }[] = [
  {
    title: "Today's training",
    question: "What should I focus on in my next workout?",
    icon: "workout",
  },
  {
    title: "Nutrition guidance",
    question: "How can I meet my daily protein and calorie targets?",
    icon: "plan",
  },
  {
    title: "My progress",
    question: "Based on my recent logs, how am I progressing toward my goal?",
    icon: "progress",
  },
  {
    title: "Recovery & rest",
    question: "How should I recover between my training days?",
    icon: "coach",
  },
];

type Exchange = { message: string; reply?: string; time: string };

function sessionExpired(reason: unknown) {
  if (reason instanceof APIError && reason.status === 401) {
    replacePage("Login");
    return true;
  }
  return false;
}

function Message({
  sender,
  message,
  time,
  status,
}: {
  sender: ChatMessage["sender"];
  message: string;
  time: string;
  status?: string;
}) {
  const user = sender === "user";
  return (
    <View style={[styles.message, user && styles.userMessage]}>
      <Text style={[styles.sender, user && styles.userSender]}>
        {user ? "YOU" : "TIKO"}
      </Text>
      <View style={[styles.bubble, user && styles.userBubble]}>
        {user ? (
          <Text selectable style={[styles.messageText, styles.userText]}>
            {message}
          </Text>
        ) : (
          <CoachReply message={message} />
        )}
      </View>
      <Text style={[styles.time, user && styles.userSender]}>
        {status ??
          new Date(time).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
      </Text>
    </View>
  );
}

function dateLabel(time: string) {
  return new Date(time).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function AICoach() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [sending, setSending] = useState(false);
  const [exchange, setExchange] = useState<Exchange | null>(null);
  const [error, setError] = useState("");
  const [syncFailed, setSyncFailed] = useState(false);
  const [focused, setFocused] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const mounted = useRef(false);
  const initialized = useRef(false);
  const busy = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const followLatest = useRef(false);
  const keyboardOpening = useRef(false);
  const scrollY = useRef(0);
  const contentHeight = useRef(0);
  const prependPosition = useRef<{ height: number; y: number } | null>(null);
  const requestedAtTop = useRef(false);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setError("");
    try {
      const page = await fetchChatHistory();
      if (!mounted.current) return;
      setMessages((current) => mergeMessages(current, page));
      setExchange(null);
      setSyncFailed(false);
      if (!initialized.current) {
        setHasOlder(page.length === CHAT_PAGE_SIZE);
        followLatest.current = page.length > 0;
      }
      initialized.current = true;
      setReady(true);
    } catch (reason) {
      if (mounted.current && !sessionExpired(reason)) {
        setSyncFailed(true);
        setError(
          "Your conversation couldn't be refreshed. Check your connection and try again.",
        );
      }
    } finally {
      busy.current = false;
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    return () => {
      mounted.current = false;
    };
  }, [refresh]);

  useEffect(() => {
    const showing = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => {
        keyboardOpening.current = true;
        setKeyboardVisible(true);
      },
    );
    const shown = Keyboard.addListener("keyboardDidShow", () => {
      if (followLatest.current && !prependPosition.current)
        scroll.current?.scrollToEnd({ animated: false });
      keyboardOpening.current = false;
    });
    const hiding = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => {
        keyboardOpening.current = false;
        setKeyboardVisible(false);
      },
    );
    return () => {
      showing.remove();
      shown.remove();
      hiding.remove();
    };
  }, []);

  async function loadOlder() {
    if (
      busy.current ||
      !ready ||
      !hasOlder ||
      !messages.length ||
      syncFailed ||
      exchange ||
      keyboardOpening.current ||
      prependPosition.current ||
      requestedAtTop.current
    )
      return;
    requestedAtTop.current = true;
    busy.current = true;
    setLoadingOlder(true);
    setError("");
    followLatest.current = false;
    try {
      const page = await fetchChatHistory(messages[0].id);
      if (!mounted.current) return;
      if (page.length)
        prependPosition.current = {
          height: contentHeight.current,
          y: scrollY.current,
        };
      setMessages((current) => mergeMessages(current, page));
      setHasOlder(page.length === CHAT_PAGE_SIZE);
    } catch (reason) {
      if (mounted.current && !sessionExpired(reason))
        setError(
          "Earlier messages couldn't be loaded. Scroll down slightly, then back to the top to try again.",
        );
    } finally {
      busy.current = false;
      if (mounted.current) setLoadingOlder(false);
    }
  }

  async function send() {
    if (
      busy.current ||
      !ready ||
      exchange ||
      syncFailed ||
      !validMessage(draft)
    )
      return;
    busy.current = true;
    setSending(true);
    setError("");
    followLatest.current = true;
    const message = draft.trim();
    const time = new Date().toISOString();
    setExchange({ message, time });
    setDraft("");
    let needsHistory = true;
    try {
      const reply = await sendChatMessage(message);
      if (!mounted.current) return;
      setExchange({ message, reply, time });
    } catch (reason) {
      if (!mounted.current || sessionExpired(reason)) {
        needsHistory = false;
        return;
      }
      const status = reason instanceof APIError ? reason.status : undefined;
      if (status && [400, 403, 413, 429].includes(status)) {
        needsHistory = false;
        setExchange(null);
        setDraft(message);
        setError(
          status === 429
            ? "Too many messages. Please wait before sending again. TIKO allows up to 30 messages per hour."
            : "Your message wasn't accepted. Check the text and try again.",
        );
      } else {
        setError(
          status === 502 || status === 504
            ? "Your message was saved, but TIKO couldn't reply. You can ask again later; sending again counts as another message."
            : "We couldn't confirm a reply. Check the conversation before sending again, as your message may already be saved.",
        );
      }
    } finally {
      // Reconcile saved IDs even after an uncertain POST. Never retry the POST.
      if (mounted.current && needsHistory) {
        try {
          const page = await fetchChatHistory();
          if (mounted.current) {
            setMessages((current) => mergeMessages(current, page));
            setExchange(null);
            setSyncFailed(false);
          }
        } catch (reason) {
          if (mounted.current && !sessionExpired(reason)) {
            setSyncFailed(true);
            setError(
              "We couldn't sync the saved conversation. Refresh it before sending another message.",
            );
          }
        }
      }
      busy.current = false;
      if (mounted.current) setSending(false);
    }
  }

  const blocked =
    loading || loadingOlder || sending || !ready || syncFailed || !!exchange;
  const count = messageLength(draft);
  const canSend = !blocked && validMessage(draft);
  const empty = ready && !messages.length && !exchange;

  return (
    <KeyboardAvoidingView
      style={layout.screen}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <SafeAreaView edges={["top", "left", "right"]} style={styles.keyboard}>
        <ScrollView
          ref={scroll}
          style={layout.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={100}
          onLayout={() => {
            // Keyboard and composer height changes resize the viewport, not the content.
            if (followLatest.current && !prependPosition.current)
              scroll.current?.scrollToEnd({ animated: false });
          }}
          onScrollBeginDrag={() => {
            keyboardOpening.current = false;
            if (scrollY.current <= 80) {
              requestedAtTop.current = false;
              void loadOlder();
            }
          }}
          onScroll={({
            nativeEvent: { contentOffset, contentSize, layoutMeasurement },
          }) => {
            const movingUp = contentOffset.y < scrollY.current;
            scrollY.current = contentOffset.y;
            if (contentOffset.y > 80) requestedAtTop.current = false;
            if (!keyboardOpening.current)
              followLatest.current =
                contentSize.height - contentOffset.y - layoutMeasurement.height <
                100;
            if (movingUp && contentOffset.y <= 80) void loadOlder();
          }}
          onContentSizeChange={(_, height) => {
            contentHeight.current = height;
            if (prependPosition.current) {
              const previous = prependPosition.current;
              prependPosition.current = null;
              scroll.current?.scrollTo({
                y: previous.y + height - previous.height,
                animated: false,
              });
            } else if (followLatest.current)
              scroll.current?.scrollToEnd({ animated: false });
          }}
        >
          <View style={styles.body}>
            <View style={styles.header}>
              <View style={styles.avatar}>
                <Icon name="coach" />
              </View>
              <View style={styles.headerCopy}>
                <Text accessibilityRole="header" style={styles.title}>
                  TIKO
                </Text>
                <Text style={styles.subtitle}>
                  Your AI fitness coach
                </Text>
              </View>
            </View>

            {loading && !ready ? (
              <View style={layout.centered}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text
                  accessibilityLiveRegion="polite"
                  style={layout.description}
                >
                  Loading your conversation…
                </Text>
              </View>
            ) : null}

            {empty ? (
              <>
                <View style={styles.hero}>
                  <Text style={styles.heroLabel}>
                    GUIDANCE BUILT AROUND YOU
                  </Text>
                  <Text accessibilityRole="header" style={styles.heroTitle}>
                    Your goals. Your pace.{"\n"}Let's figure it out together.
                  </Text>
                  <Text style={styles.heroText}>
                    Ask about your workouts, nutrition, or progress. TIKO
                    uses your profile, plan, and recent logs to help you take
                    the next step.
                  </Text>
                </View>
                <View style={styles.suggestions}>
                  <Text style={layout.sectionTitle}>
                    Where would you like to start?
                  </Text>
                  <View style={styles.suggestionGrid}>
                    {suggestions.map((item) => (
                      <Pressable
                        key={item.title}
                        accessibilityRole="button"
                        accessibilityLabel={item.question}
                        disabled={blocked}
                        accessibilityState={{ disabled: blocked }}
                        onPress={() => {
                          setDraft(item.question);
                          input.current?.focus();
                        }}
                        style={({ pressed }) => [
                          styles.suggestion,
                          pressed && layout.pressed,
                        ]}
                      >
                        <Icon name={item.icon} />
                        <Text style={styles.suggestionTitle}>{item.title}</Text>
                        <Text style={styles.suggestionText}>
                          {item.question}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </>
            ) : null}

            {ready && messages.length > 0 ? (
              <View style={styles.historyLoader}>
                {loadingOlder ? (
                  <>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text
                      accessibilityLiveRegion="polite"
                      style={styles.subtitle}
                    >
                      Loading earlier messages…
                    </Text>
                  </>
                ) : null}
              </View>
            ) : null}

            <View style={styles.thread}>
              {messages.map((item, index) => (
                <Fragment key={item.id}>
                  {index === 0 ||
                  dateLabel(item.created_at) !==
                    dateLabel(messages[index - 1].created_at) ? (
                    <Text style={styles.date}>
                      {dateLabel(item.created_at)}
                    </Text>
                  ) : null}
                  <Message
                    sender={item.sender}
                    message={item.message}
                    time={item.created_at}
                  />
                </Fragment>
              ))}
              {exchange ? (
                <Message
                  sender="user"
                  message={exchange.message}
                  time={exchange.time}
                  status={
                    sending
                      ? "Sending…"
                      : exchange.reply
                        ? "Waiting to sync"
                        : "Delivery unconfirmed"
                  }
                />
              ) : null}
              {exchange?.reply ? (
                <Message
                  sender="assistant"
                  message={exchange.reply}
                  time={exchange.time}
                />
              ) : null}
              {sending && !exchange?.reply ? (
                <View style={styles.thinking}>
                  <ActivityIndicator color={colors.primary} size="small" />
                  <Text
                    accessibilityLiveRegion="polite"
                    style={styles.subtitle}
                  >
                    TIKO is thinking…
                  </Text>
                </View>
              ) : null}
            </View>

            {error ? (
              <View style={styles.banner}>
                <Text
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  style={styles.bannerText}
                >
                  {error}
                </Text>
                {syncFailed || !ready ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={loading || sending}
                    accessibilityState={{ disabled: loading || sending }}
                    onPress={refresh}
                    style={layout.secondaryButton}
                  >
                    <Text style={layout.link}>
                      {loading ? "Refreshing…" : "Refresh conversation"}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        </ScrollView>

        <View style={styles.composerArea}>
          <View style={styles.composerBody}>
            <View style={[styles.composer, focused && styles.composerFocused]}>
              <TextInput
                ref={input}
                accessibilityLabel="Message TIKO"
                accessibilityHint="Ask about your training, nutrition, or progress. Use the send button to submit."
                placeholder="Ask TIKO anything…"
                placeholderTextColor={colors.muted}
                value={draft}
                onChangeText={setDraft}
                onFocus={() => {
                  setFocused(true);
                  followLatest.current = true;
                  scroll.current?.scrollToEnd({ animated: false });
                }}
                onBlur={() => setFocused(false)}
                multiline
                editable={!sending}
                style={styles.input}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Send message"
                accessibilityState={{ disabled: !canSend, busy: sending }}
                disabled={!canSend}
                onPress={send}
                style={({ pressed }) => [
                  styles.send,
                  !canSend && styles.disabled,
                  pressed && layout.pressed,
                ]}
              >
                {sending ? (
                  <ActivityIndicator size="small" color={colors.surface} />
                ) : (
                  <Text style={styles.sendText}>↑</Text>
                )}
              </Pressable>
            </View>
            <View style={styles.composerMeta}>
              <Text style={styles.caption}>
                Based on your plan and recent activity.
              </Text>
              <Text
                accessibilityLabel={`${count} of ${CHAT_MESSAGE_LIMIT} characters`}
                style={[
                  styles.counter,
                  count > CHAT_MESSAGE_LIMIT && layout.error,
                ]}
              >
                {count.toLocaleString()} / 2,000
              </Text>
            </View>
          </View>
        </View>
        {!keyboardVisible ? <BottomBar active="AICoach" /> : null}
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}
