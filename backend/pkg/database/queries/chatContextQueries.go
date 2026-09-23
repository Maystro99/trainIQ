package queries

import (
	"TrainIQ/pkg/database"
	"context"
)

// Explicit field allowlists exclude credentials, email, sessions, and other users.
// Each section is bounded, newest first, so history cannot grow the prompt forever.
var fitnessContextQueries = []struct{ name, query string }{
	{
		name: "profile",
		query: `
			SELECT u.username, p.age, p.gender, p.height_cm, p.weight_kg, p.body_fat, p.target_weight_kg, p.goal, p.activity_level, p.training_days_per_week, p.place
			FROM fitness_app.users u
			LEFT JOIN fitness_app.user_profiles p ON p.user_id=u.id AND p.is_deleted=0
			WHERE u.id=? AND u.is_deleted=0
		`,
	},
	{
		name: "nutrition_plans",
		query: `
			SELECT id, daily_calories, protein_g, carbs_g, fats_g, plan_status, created_at
			FROM fitness_app.plans
			WHERE user_id=? AND is_deleted=0
			ORDER BY id DESC
			LIMIT 10
		`,
	},
	{
		name: "workout_plans",
		query: `
			SELECT id, type, goal, days_per_week, created_at
			FROM fitness_app.workout_plans
			WHERE user_id=? AND is_deleted=0
			ORDER BY id DESC
			LIMIT 10
		`,
	},
	{
		name: "workout_days",
		query: `
			SELECT d.id, d.workout_plan_id, d.day_name, d.focus_area
			FROM fitness_app.workout_days d
			JOIN fitness_app.workout_plans p ON p.id=d.workout_plan_id AND p.user_id=d.user_id AND p.is_deleted=0
			WHERE d.user_id=? AND d.is_deleted=0
			ORDER BY d.id DESC
			LIMIT 70
		`,
	},
	{
		name: "scheduled_exercises",
		query: `
			SELECT d.id AS workout_day_id, x.exercise_id, e.name, e.muscle_group, e.equipment, e.difficulty, LEFT(e.instructions,1000) AS instructions, x.sets_count, x.reps_text, x.rest_seconds, x.exercise_order, x.minutes
			FROM fitness_app.workout_day_exercises x
			JOIN fitness_app.workout_days d ON d.id=x.workout_day_id
			JOIN fitness_app.workout_plans p ON p.id=d.workout_plan_id AND p.user_id=d.user_id
			JOIN fitness_app.exercises e ON e.id=x.exercise_id
			WHERE d.user_id=? AND d.is_deleted=0 AND p.is_deleted=0 AND x.is_deleted=0 AND e.is_deleted=0
			ORDER BY d.id DESC, x.exercise_order, x.id
			LIMIT 300
		`,
	},
	{
		name: "weight_logs",
		query: `
			SELECT weight_kg, log_date, LEFT(note,1000) AS note
			FROM fitness_app.weight_logs
			WHERE user_id=? AND is_deleted=0
			ORDER BY log_date DESC, id DESC
			LIMIT 30
		`,
	},
	{
		name: "workout_logs",
		query: `
			SELECT l.id, l.workout_day_id, d.day_name, l.completed_date, l.duration_minutes, LEFT(l.note,1000) AS note
			FROM fitness_app.workout_logs l
			JOIN fitness_app.workout_days d ON d.id=l.workout_day_id AND d.user_id=l.user_id AND d.is_deleted=0
			WHERE l.user_id=? AND l.is_deleted=0
			ORDER BY l.completed_date DESC, l.id DESC
			LIMIT 30
		`,
	},
	{
		name: "exercise_logs",
		query: `
			SELECT l.workout_log_id, e.name, l.set_number, l.reps, l.weight_kg, w.completed_date
			FROM fitness_app.exercise_logs l
			JOIN fitness_app.workout_logs w ON w.id=l.workout_log_id
			JOIN fitness_app.exercises e ON e.id=l.exercise_id
			WHERE w.user_id=? AND w.is_deleted=0 AND l.is_deleted=0 AND e.is_deleted=0
			ORDER BY w.completed_date DESC, l.id DESC
			LIMIT 100
		`,
	},
}

func GetChatFitnessContext(ctx context.Context, userID int) (map[string]any, error) {
	result := map[string]any{"scope": "Bounded recent snapshot, not lifetime history. Empty sections mean no available records. Plans: 10 each; days: 70; scheduled exercises: 300; weight/workout logs: 30 each; exercise sets: 100. Notes/instructions truncated to 1000 characters."}
	for _, section := range fitnessContextQueries {
		records, err := readFitnessSection(ctx, section.query, userID)
		if err != nil {
			return nil, err
		}
		result[section.name] = records
	}
	return result, nil
}

func readFitnessSection(ctx context.Context, query string, userID int) ([]map[string]any, error) {
	rows, err := database.MySQL.QueryContext(ctx, query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	columns, err := rows.Columns()
	if err != nil {
		return nil, err
	}
	records := make([]map[string]any, 0)
	for rows.Next() {
		values := make([]any, len(columns))
		pointers := make([]any, len(columns))
		for i := range values {
			pointers[i] = &values[i]
		}
		if err := rows.Scan(pointers...); err != nil {
			return nil, err
		}
		record := make(map[string]any, len(columns))
		for i, name := range columns {
			if bytes, ok := values[i].([]byte); ok {
				record[name] = string(bytes)
			} else {
				record[name] = values[i]
			}
		}
		records = append(records, record)
	}
	return records, rows.Err()
}
