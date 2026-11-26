import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { APIError } from "../api/general";
import {
  catalogPageSize,
  fetchCatalogPage,
  muscleGroups,
  places,
  type Place,
} from "../api/exercises";
import { readable, type CatalogExercise } from "../global/home";
import { replacePage } from "../global/navigation";
import ActionButton from "./ActionButton";
import styles from "../css/WorkoutDetails";
import lib from "../css/ExerciseLibrary";
import layout from "../css/Layout";
import { colors } from "../css/theme";

export default function ExerciseBrowser({
  onSelect,
}: {
  onSelect: (exercise: CatalogExercise) => void;
}) {
  const [muscle, setMuscle] = useState("Chest");
  const [place, setPlace] = useState<Place>("");
  const [items, setItems] = useState<CatalogExercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [more, setMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const generation = useRef(0);
  const pending = useRef(false);

  useEffect(() => {
    const current = ++generation.current;
    pending.current = true;
    setItems([]);
    setLoading(true);
    setError(false);
    setMore(false);
    fetchCatalogPage(muscle, 0, place)
      .then((page) => {
        if (generation.current !== current) return;
        setItems(page);
        setMore(page.length === catalogPageSize);
      })
      .catch((reason) => {
        if (generation.current !== current) return;
        if (reason instanceof APIError && reason.status === 401)
          replacePage("Login");
        else setError(true);
      })
      .finally(() => {
        if (generation.current === current) {
          pending.current = false;
          setLoading(false);
        }
      });
    return () => {
      generation.current++;
    };
  }, [muscle, place, attempt]);

  const needle = query.trim().toLowerCase();
  const visible = needle
    ? items.filter((item) => item.Name.toLowerCase().includes(needle))
    : items;

  async function loadMore() {
    if (pending.current || !more || !items.length) return;
    pending.current = true;
    setLoading(true);
    setError(false);
    const current = generation.current;
    const after = items[items.length - 1].ID;
    try {
      const page = await fetchCatalogPage(muscle, after, place);
      if (generation.current !== current) return;
      if (page.some((item) => item.ID <= after))
        throw new Error("Invalid exercise page");
      setItems((previous) =>
        Array.from(
          new Map(
            [...previous, ...page].map((item) => [item.ID, item]),
          ).values(),
        ),
      );
      setMore(page.length === catalogPageSize);
    } catch (reason) {
      if (generation.current === current) {
        if (reason instanceof APIError && reason.status === 401)
          replacePage("Login");
        else setError(true);
      }
    } finally {
      if (generation.current === current) {
        pending.current = false;
        setLoading(false);
      }
    }
  }

  return (
    <>
      <Text style={lib.count}>Where do you train?</Text>
      <View
        accessibilityRole="tablist"
        accessibilityLabel="Training place"
        style={lib.segment}
      >
        {places.map((option) => (
          <Pressable
            key={option.value || "all"}
            accessibilityRole="tab"
            accessibilityLabel={`${option.label} exercises`}
            accessibilityState={{ selected: option.value === place }}
            onPress={() => {
              setPlace(option.value);
              setQuery("");
            }}
            style={[
              lib.segmentItem,
              option.value === place && lib.segmentActive,
            ]}
          >
            <Text
              style={[
                lib.segmentText,
                option.value === place && lib.segmentActiveText,
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={[lib.searchWrap, searching && lib.searchFocused]}>
        <Text style={lib.searchIcon}>⌕</Text>
        <TextInput
          accessibilityLabel="Filter loaded exercises"
          value={query}
          onChangeText={setQuery}
          onFocus={() => setSearching(true)}
          onBlur={() => setSearching(false)}
          placeholder={`Search ${muscle.toLowerCase()} exercises`}
          placeholderTextColor={colors.muted}
          autoCorrect={false}
          returnKeyType="search"
          style={lib.searchInput}
        />
        {query ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={() => setQuery("")}
            style={lib.clear}
          >
            <Text style={lib.clearText}>×</Text>
          </Pressable>
        ) : null}
      </View>
      <Text style={lib.count}>Choose a muscle group</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={lib.chipsContent}
        accessibilityLabel="Muscle groups"
      >
        {muscleGroups.map((group) => (
          <Pressable
            key={group}
            accessibilityRole="button"
            accessibilityState={{ selected: group === muscle }}
            onPress={() => {
              setMuscle(group);
              setQuery("");
            }}
            style={[lib.chip, group === muscle && lib.chipSelected]}
          >
            <Text
              style={[lib.chipText, group === muscle && lib.chipSelectedText]}
            >
              {group}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {items.length > 0 ? (
        <Text style={lib.count}>
          {needle
            ? `${visible.length} of ${items.length} loaded`
            : `${items.length}${more ? "+" : ""} ${place ? `${place} ` : ""}${muscle.toLowerCase()} exercises`}
        </Text>
      ) : null}
      {loading && !items.length ? (
        <ActivityIndicator
          accessibilityLabel="Loading exercise library"
          color={colors.primary}
          style={lib.loading}
        />
      ) : null}
      {error ? (
        <View style={lib.empty}>
          <Text accessibilityRole="alert" style={lib.emptyTitle}>
            The exercises couldn't be loaded.
          </Text>
          <ActionButton
            title="Try again"
            disabled={loading}
            onPress={() =>
              items.length ? void loadMore() : setAttempt((value) => value + 1)
            }
            secondary
          />
        </View>
      ) : null}
      {!loading && !error && !items.length ? (
        <View style={lib.empty}>
          <Text style={lib.emptyTitle}>Nothing here yet</Text>
          <Text style={lib.emptyText}>
            No exercises are available for this muscle group yet.
          </Text>
        </View>
      ) : null}
      {!loading && !error && items.length > 0 && !visible.length ? (
        <View style={lib.empty}>
          <Text style={lib.emptyTitle}>No matches</Text>
          <Text style={lib.emptyText}>
            No matches in loaded exercises.{" "}
            {more ? "Load more to search further." : ""}
          </Text>
        </View>
      ) : null}
      {visible.map((exercise) => {
        const tags = [
          exercise.Equipment ? readable(exercise.Equipment) : "",
          exercise.ExerciseType ? readable(exercise.ExerciseType) : "",
        ].filter(Boolean);
        return (
          <Pressable
            key={exercise.ID}
            accessibilityRole="button"
            accessibilityLabel={`View ${exercise.Name}`}
            onPress={() => onSelect(exercise)}
            style={({ pressed }) => [lib.card, pressed && layout.pressed]}
          >
            <View style={lib.badge}>
              <Text style={lib.badgeText}>
                {exercise.Name.charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={lib.copy}>
              <Text style={lib.name}>{exercise.Name}</Text>
              {tags.length || exercise.Difficulty ? (
                <View style={lib.pills}>
                  {tags.map((tag) => (
                    <View key={tag} style={lib.pill}>
                      <Text style={lib.pillText}>{tag}</Text>
                    </View>
                  ))}
                  {exercise.Difficulty ? (
                    <View
                      style={[
                        lib.pill,
                        { backgroundColor: difficulty(exercise.Difficulty).bg },
                      ]}
                    >
                      <Text
                        style={[
                          lib.pillText,
                          { color: difficulty(exercise.Difficulty).fg },
                        ]}
                      >
                        {exercise.Difficulty}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
            <Text style={lib.chevron}>›</Text>
          </Pressable>
        );
      })}
      {more ? (
        <ActionButton
          title="Load more exercises"
          onPress={loadMore}
          busy={loading}
          secondary
        />
      ) : null}
    </>
  );
}

// Colour-code difficulty so the level reads at a glance.
function difficulty(level: string) {
  const value = level.toLowerCase();
  if (value.includes("begin")) return { bg: "#dcfce7", fg: "#166534" };
  if (value.includes("adv")) return { bg: "#fee2e2", fg: "#b91c1c" };
  return { bg: "#fef3c7", fg: "#92400e" };
}
