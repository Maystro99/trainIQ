package helpers

import (
	"TrainIQ/pkg/global"
	"fmt"
)

// WorkoutExerciseGroups defines one exercise slot per listed muscle group.
// Repeated groups select different exercises from that group.
func WorkoutExerciseGroups(focus string) ([]string, error) {
	chest, back, shoulders := global.MuscleGroupChest, global.MuscleGroupBackAndLats, global.MuscleGroupShoulders
	quads, hamstrings, glutes := global.MuscleGroupQuadriceps, global.MuscleGroupHamstrings, global.MuscleGroupGlutes
	biceps, triceps, core := global.MuscleGroupBiceps, global.MuscleGroupTriceps, global.MuscleGroupCore
	switch focus {
	case "rest":
		return nil, nil
	case "full_body":
		return []string{quads, hamstrings, chest, back, shoulders, core}, nil
	case "upper":
		return []string{chest, back, shoulders, biceps, triceps}, nil
	case "lower", "legs":
		return []string{quads, hamstrings, glutes, global.MuscleGroupCalves, core}, nil
	case "push":
		return []string{chest, chest, shoulders, triceps}, nil
	case "pull":
		return []string{back, back, biceps, global.MuscleGroupForearms}, nil
	case "chest":
		return []string{chest, chest, chest}, nil
	case "back":
		return []string{back, back, back}, nil
	case "shoulders":
		return []string{shoulders, shoulders, shoulders}, nil
	case "biceps":
		return []string{biceps, biceps, biceps}, nil
	case "triceps":
		return []string{triceps, triceps, triceps}, nil
	case "core":
		return []string{core, core, core}, nil
	default:
		return nil, fmt.Errorf("unsupported exercise focus %q", focus)
	}
}
