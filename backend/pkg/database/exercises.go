package database

import (
	"database/sql"
	_ "embed"
	"fmt"
	"strings"
)

type Exercise struct {
	Name, MuscleGroup, Equipment, Difficulty, ExerciseType, Instructions, VideoURL string
}

type exerciseGroup struct {
	muscle, equipment, difficulty, names string
}

//go:embed exercise_videos.tsv
var exerciseVideoData string

var exerciseVideoIDs = func() map[string]string {
	ids := make(map[string]string, 200)
	for _, row := range strings.Split(strings.TrimSpace(exerciseVideoData), "\n") {
		parts := strings.SplitN(row, "\t", 2)
		if len(parts) == 2 {
			ids[parts[0]] = parts[1]
		}
	}
	return ids
}()

func makeExercises(kind string, groups []exerciseGroup) []Exercise {
	var result []Exercise
	for _, group := range groups {
		for _, name := range strings.Split(group.names, ",") {
			name = strings.TrimSpace(name)
			result = append(result, Exercise{
				Name: name, MuscleGroup: group.muscle, Equipment: group.equipment,
				Difficulty: group.difficulty, ExerciseType: kind,
				Instructions: "Perform the " + name + " with a controlled range of motion. Keep your core braced, avoid momentum, and stop if you feel joint pain.",
				VideoURL:     exerciseVideoURL(name),
			})
		}
	}
	return result
}

// A normal watch URL works when opened directly. YouTube embed URLs require an
// enclosing page that supplies a Referer and show error 153 in the address bar.
func exerciseVideoURL(name string) string {
	return "https://www.youtube.com/watch?v=" + exerciseVideoIDs[name]
}

var gymExercises = makeExercises("gym", []exerciseGroup{
	{"Quadriceps", "Barbell, dumbbell, or machine", "Intermediate", "Barbell Back Squat,Barbell Front Squat,Hack Squat,Leg Press,Leg Extension,Smith Machine Squat,Bulgarian Split Squat,Dumbbell Walking Lunge,Dumbbell Step-Up"},
	{"Hamstrings", "Barbell or machine", "Intermediate", "Romanian Deadlift,Stiff-Leg Deadlift,Lying Leg Curl,Seated Leg Curl,Nordic Hamstring Curl"},
	{"Glutes", "Barbell or cable", "Intermediate", "Barbell Hip Thrust,Cable Pull-Through,Cable Glute Kickback,Sumo Deadlift"},
	{"Hip Abductors", "Machine", "Beginner", "Hip Abduction Machine"},
	{"Hip Adductors", "Machine", "Beginner", "Hip Adduction Machine"},
	{"Calves", "Machine", "Beginner", "Standing Calf Raise,Seated Calf Raise,Leg Press Calf Raise"},
	{"Lower Back", "Barbell or Roman chair", "Intermediate", "Barbell Good Morning,45-Degree Back Extension"},
	{"Chest", "Barbell, dumbbell, cable, or machine", "Intermediate", "Barbell Bench Press,Incline Barbell Bench Press,Decline Barbell Bench Press,Flat Dumbbell Bench Press,Incline Dumbbell Press,Decline Dumbbell Press,Machine Chest Press,Smith Machine Bench Press,Cable Chest Fly,Low-to-High Cable Fly,High-to-Low Cable Fly,Pec Deck Fly,Weighted Chest Dip,Dumbbell Pullover,Plate Squeeze Press"},
	{"Back and Lats", "Barbell, dumbbell, cable, or machine", "Intermediate", "Conventional Deadlift,Pull-Up,Chin-Up,Wide-Grip Lat Pulldown,Close-Grip Lat Pulldown,Straight-Arm Pulldown,Bent-Over Barbell Row,Pendlay Row,T-Bar Row,Seated Cable Row,Single-Arm Dumbbell Row,Chest-Supported Dumbbell Row,Machine High Row,Machine Low Row,Barbell Shrug,Dumbbell Shrug,Rack Pull,Cable Face Pull"},
	{"Shoulders", "Barbell, dumbbell, cable, or machine", "Intermediate", "Barbell Overhead Press,Seated Dumbbell Shoulder Press,Arnold Press,Machine Shoulder Press,Dumbbell Lateral Raise,Cable Lateral Raise,Machine Lateral Raise,Dumbbell Front Raise,Reverse Pec Deck,Cable Rear Delt Fly,Upright Row,Bradford Press"},
	{"Biceps", "Barbell, dumbbell, or cable", "Beginner", "Barbell Curl,EZ-Bar Curl,Incline Dumbbell Curl,Hammer Curl,Preacher Curl,Cable Curl,Concentration Curl"},
	{"Triceps", "Barbell, dumbbell, or cable", "Beginner", "Close-Grip Bench Press,EZ-Bar Skull Crusher,Cable Triceps Pushdown,Rope Triceps Pushdown,Overhead Cable Triceps Extension,Single-Arm Cable Pushdown,Seated Dumbbell Triceps Extension"},
	{"Forearms", "Barbell or dumbbell", "Beginner", "Barbell Wrist Curl,Reverse Barbell Wrist Curl,Farmer's Carry"},
	{"Core", "Cable, bar, or bench", "Intermediate", "Cable Crunch,Hanging Leg Raise,Hanging Knee Raise,Ab Wheel Rollout,Decline Sit-Up,Cable Wood Chop,Pallof Press,Weighted Russian Twist"},
	{"Full Body", "Barbell, kettlebell, sled, or cardio equipment", "Intermediate", "Kettlebell Swing,Barbell Clean and Press,Sled Push,Battle Rope Waves,Rowing Machine Sprint"},
})

var homeExercises = makeExercises("home", []exerciseGroup{
	{"Quadriceps", "Bodyweight or chair", "Beginner", "Bodyweight Squat,Narrow-Stance Squat,Pulse Squat,Squat Jump,Wall Sit,Reverse Lunge,Forward Lunge,Split Squat,Home Bulgarian Split Squat,Chair Step-Up,Single-Leg Sit-to-Stand,Assisted Pistol Squat"},
	{"Hip Adductors", "Bodyweight", "Beginner", "Sumo Bodyweight Squat,Lateral Lunge"},
	{"Hamstrings", "Bodyweight, towel, or resistance band", "Beginner", "Bodyweight Good Morning,Towel Hamstring Curl,Single-Leg Romanian Deadlift,Inchworm,Resistance Band Good Morning"},
	{"Glutes", "Bodyweight or resistance band", "Beginner", "Glute Bridge,Single-Leg Glute Bridge,Feet-Elevated Glute Bridge,Frog Pump,Donkey Kick,Curtsy Lunge"},
	{"Hip Abductors", "Bodyweight or resistance band", "Beginner", "Fire Hydrant,Side-Lying Leg Raise,Clamshell,Banded Lateral Walk"},
	{"Calves", "Bodyweight", "Beginner", "Standing Single-Leg Calf Raise,Bent-Knee Calf Raise"},
	{"Chest", "Bodyweight, band, or dumbbell", "Intermediate", "Standard Push-Up,Knee Push-Up,Incline Push-Up,Decline Push-Up,Wide Push-Up,Diamond Push-Up,Staggered Push-Up,Archer Push-Up,Pseudo Planche Push-Up,Explosive Push-Up,One-Arm Incline Push-Up,Resistance Band Chest Press,Resistance Band Chest Fly,Dumbbell Floor Press,Dumbbell Floor Fly"},
	{"Back and Lats", "Bodyweight, resistance band, or household support", "Beginner", "Resistance Band Row,Seated Resistance Band Row,Single-Arm Band Row,Resistance Band Lat Pulldown,Resistance Band Pullover,Doorway Row,Table Inverted Row,Towel Door Row,Back Widow,Prone Y Raise,Prone T Raise,Superman,Bird Dog,Band Pull-Apart,Reverse Snow Angel"},
	{"Shoulders", "Bodyweight, dumbbell, or resistance band", "Intermediate", "Pike Push-Up,Elevated Pike Push-Up,Wall Handstand Hold,Wall Handstand Push-Up,Dumbbell Overhead Press,Home Dumbbell Lateral Raise,Resistance Band Lateral Raise,Resistance Band Face Pull,Arm Circles,Plank Shoulder Tap"},
	{"Biceps", "Resistance band or household weight", "Beginner", "Resistance Band Biceps Curl,Home Dumbbell Biceps Curl,Home Dumbbell Hammer Curl,Towel Isometric Curl,Backpack Curl"},
	{"Triceps", "Bodyweight, band, or dumbbell", "Beginner", "Chair Triceps Dip,Bodyweight Triceps Extension,Resistance Band Triceps Pushdown,Resistance Band Overhead Extension,Dumbbell Triceps Kickback"},
	{"Forearms", "Towel or household weight", "Beginner", "Backpack Wrist Curl,Towel Grip Hold"},
	{"Core", "Bodyweight", "Beginner", "Forearm Plank,High Plank,Side Plank,Dead Bug,Hollow Body Hold,Bicycle Crunch,Reverse Crunch,V-Up,Flutter Kick,Heel Touch,Bird Dog Crunch,Plank Hip Dip"},
	{"Full Body", "Bodyweight", "Intermediate", "Mountain Climber,Burpee,Bear Crawl,Crab Walk,Jumping Jack"},
})

var cardioExercises = []Exercise{
	{Name: "Treadmill Walking", MuscleGroup: "Cardio", Equipment: "Treadmill", Difficulty: "Beginner", ExerciseType: "gym", Instructions: "Walk on the treadmill for the prescribed minutes."},
	{Name: "Walking in Place", MuscleGroup: "Cardio", Equipment: "None", Difficulty: "Beginner", ExerciseType: "home", Instructions: "Walk in place for the prescribed minutes."},
}

var exerciseCatalog = append(append(append([]Exercise{}, gymExercises...), homeExercises...), cardioExercises...)

// EnsureExercises inserts missing catalog rows and repairs blank or soft-deleted
// rows. Existing non-empty user-maintained details are preserved.
func EnsureExercises() (added, repaired int, err error) {
	if MySQL == nil {
		return 0, 0, fmt.Errorf("MySQL is not initialized")
	}
	if err = ensureMySQLExerciseTypeColumn(); err != nil {
		return 0, 0, err
	}
	tx, err := MySQL.Begin()
	if err != nil {
		return 0, 0, fmt.Errorf("begin exercise seed transaction: %w", err)
	}
	defer func() {
		if err != nil {
			_ = tx.Rollback()
		}
	}()
	for _, exercise := range exerciseCatalog {
		var id int64
		lookupErr := tx.QueryRow("SELECT id FROM fitness_app.exercises WHERE name=? LIMIT 1", exercise.Name).Scan(&id)
		switch lookupErr {
		case nil:
			result, updateErr := tx.Exec(`UPDATE fitness_app.exercises SET
				muscle_group=COALESCE(NULLIF(TRIM(muscle_group),''),?),
				equipment=COALESCE(NULLIF(TRIM(equipment),''),?),
				difficulty=COALESCE(NULLIF(TRIM(difficulty),''),?), exercise_type=?,
				instructions=COALESCE(NULLIF(TRIM(instructions),''),?), video_url=?, is_deleted=0 WHERE id=?`,
				exercise.MuscleGroup, exercise.Equipment, exercise.Difficulty, exercise.ExerciseType,
				exercise.Instructions, exercise.VideoURL, id)
			if updateErr != nil {
				err = fmt.Errorf("repair exercise %q: %w", exercise.Name, updateErr)
				return 0, 0, err
			}
			if changed, rowsErr := result.RowsAffected(); rowsErr == nil && changed > 0 {
				repaired++
			}
		case sql.ErrNoRows:
			_, insertErr := tx.Exec(`INSERT INTO fitness_app.exercises
				(name,muscle_group,equipment,difficulty,exercise_type,instructions,video_url,sync_version,is_deleted)
				VALUES (?,?,?,?,?,?,?,1,0)`, exercise.Name, exercise.MuscleGroup, exercise.Equipment,
				exercise.Difficulty, exercise.ExerciseType, exercise.Instructions, exercise.VideoURL)
			if insertErr != nil {
				err = fmt.Errorf("insert exercise %q: %w", exercise.Name, insertErr)
				return 0, 0, err
			}
			added++
		default:
			err = fmt.Errorf("find exercise %q: %w", exercise.Name, lookupErr)
			return 0, 0, err
		}
	}
	if err = tx.Commit(); err != nil {
		return 0, 0, fmt.Errorf("commit exercise seed transaction: %w", err)
	}
	return added, repaired, nil
}

func ensureMySQLExerciseTypeColumn() error {
	var count int
	err := MySQL.QueryRow(`SELECT COUNT(*) FROM information_schema.columns
		WHERE table_schema='fitness_app' AND table_name='exercises' AND column_name='exercise_type'`).Scan(&count)
	if err != nil {
		return fmt.Errorf("check exercise_type column: %w", err)
	}
	if count == 0 {
		_, err = MySQL.Exec(`ALTER TABLE fitness_app.exercises ADD COLUMN exercise_type VARCHAR(20) NOT NULL DEFAULT 'gym' AFTER difficulty`)
		if err != nil {
			return fmt.Errorf("add exercise_type column: %w", err)
		}
	}
	return nil
}
