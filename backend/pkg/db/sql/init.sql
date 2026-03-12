CREATE TABLE
    IF NOT EXISTS users (
        id BIGSERIAL PRIMARY KEY,
        full_name VARCHAR(100) NOT NULL,
        email VARCHAR(150) NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

CREATE TABLE
    IF NOT EXISTS user_profiles (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL UNIQUE,
        age INT,
        gender VARCHAR(20),
        height_cm DECIMAL(5, 2),
        weight_kg DECIMAL(5, 2),
        target_weight_kg DECIMAL(5, 2),
        goal VARCHAR(30) NOT NULL,
        activity_level VARCHAR(30),
        training_days_per_week INT,
        experience_level VARCHAR(30),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_user_profiles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

CREATE TABLE
    IF NOT EXISTS plans (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL,
        daily_calories INT NOT NULL,
        protein_g DECIMAL(6, 2),
        carbs_g DECIMAL(6, 2),
        fats_g DECIMAL(6, 2),
        plan_status VARCHAR(20) DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_plans_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

CREATE TABLE
    IF NOT EXISTS workout_plans (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL,
        title VARCHAR(100) NOT NULL,
        goal VARCHAR(30),
        days_per_week INT,
        level VARCHAR(30),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_workout_plans_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

CREATE TABLE
    IF NOT EXISTS workout_days (
        id BIGSERIAL PRIMARY KEY,
        workout_plan_id BIGINT NOT NULL,
        day_name VARCHAR(50) NOT NULL,
        focus_area VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_workout_days_plan FOREIGN KEY (workout_plan_id) REFERENCES workout_plans (id) ON DELETE CASCADE
    );

CREATE TABLE
    IF NOT EXISTS exercises (
        id BIGSERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        muscle_group VARCHAR(50) NOT NULL,
        equipment VARCHAR(50),
        difficulty VARCHAR(30),
        instructions TEXT,
        video_url TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

CREATE TABLE
    IF NOT EXISTS workout_day_exercises (
        id BIGSERIAL PRIMARY KEY,
        workout_day_id BIGINT NOT NULL,
        exercise_id BIGINT NOT NULL,
        sets_count INT,
        reps_text VARCHAR(20),
        rest_seconds INT,
        exercise_order INT,
        CONSTRAINT fk_wde_day FOREIGN KEY (workout_day_id) REFERENCES workout_days (id) ON DELETE CASCADE,
        CONSTRAINT fk_wde_exercise FOREIGN KEY (exercise_id) REFERENCES exercises (id) ON DELETE CASCADE
    );

CREATE TABLE
    IF NOT EXISTS weight_logs (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL,
        weight_kg DECIMAL(5, 2) NOT NULL,
        log_date DATE NOT NULL,
        note TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_weight_logs_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );

CREATE TABLE
    IF NOT EXISTS workout_logs (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL,
        workout_day_id BIGINT NOT NULL,
        completed_date DATE NOT NULL,
        duration_minutes INT,
        note TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_workout_logs_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        CONSTRAINT fk_workout_logs_day FOREIGN KEY (workout_day_id) REFERENCES workout_days (id) ON DELETE CASCADE
    );

CREATE TABLE
    IF NOT EXISTS exercise_logs (
        id BIGSERIAL PRIMARY KEY,
        workout_log_id BIGINT NOT NULL,
        exercise_id BIGINT NOT NULL,
        set_number INT,
        reps INT,
        weight_kg DECIMAL(6, 2),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_exercise_logs_workout_log FOREIGN KEY (workout_log_id) REFERENCES workout_logs (id) ON DELETE CASCADE,
        CONSTRAINT fk_exercise_logs_exercise FOREIGN KEY (exercise_id) REFERENCES exercises (id) ON DELETE CASCADE
    );

CREATE TABLE
    IF NOT EXISTS chat_messages (
        id BIGSERIAL PRIMARY KEY,
        user_id BIGINT NOT NULL,
        sender VARCHAR(10) NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_chat_messages_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );