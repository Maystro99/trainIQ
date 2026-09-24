CREATE DATABASE IF NOT EXISTS fitness_app CHARACTER
SET
    utf8mb4 COLLATE utf8mb4_unicode_ci;

-- USERS
CREATE TABLE
    IF NOT EXISTS fitness_app.users (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(100) NOT NULL,
        email VARCHAR(150) NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        sync_version BIGINT DEFAULT 1,
        is_deleted TINYINT DEFAULT 0
    ) ENGINE = InnoDB;

-- USER PROFILES
CREATE TABLE
    IF NOT EXISTS fitness_app.user_profiles (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT NOT NULL UNIQUE,
        age INT,
        gender VARCHAR(20),
        height_cm DECIMAL(5, 2),
        weight_kg DECIMAL(5, 2),
        body_fat VARCHAR(30),
        target_weight_kg DECIMAL(5, 2),
        goal VARCHAR(30) NOT NULL,
        activity_level VARCHAR(30),
        training_days_per_week INT,
        place VARCHAR(30),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        sync_version BIGINT DEFAULT 1,
        is_deleted TINYINT DEFAULT 0,
        INDEX idx_profile_user (user_id),
        FOREIGN KEY (user_id) REFERENCES fitness_app.users (id) ON DELETE CASCADE
    ) ENGINE = InnoDB;

-- PLANS
CREATE TABLE
    IF NOT EXISTS fitness_app.plans (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT NOT NULL,
        daily_calories INT NOT NULL,
        protein_g DECIMAL(6, 2),
        carbs_g DECIMAL(6, 2),
        fats_g DECIMAL(6, 2),
        plan_status VARCHAR(20) DEFAULT 'active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        sync_version BIGINT DEFAULT 1,
        is_deleted TINYINT DEFAULT 0,
        INDEX idx_plans_user (user_id),
        FOREIGN KEY (user_id) REFERENCES fitness_app.users (id) ON DELETE CASCADE
    ) ENGINE = InnoDB;

-- WORKOUT PLANS
CREATE TABLE
    IF NOT EXISTS fitness_app.workout_plans (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT NOT NULL,
        type VARCHAR(30) NOT NULL,
        goal VARCHAR(30),
        days_per_week INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        sync_version BIGINT DEFAULT 1,
        is_deleted TINYINT DEFAULT 0,
        INDEX idx_wp_user (user_id),
        FOREIGN KEY (user_id) REFERENCES fitness_app.users (id) ON DELETE CASCADE
    ) ENGINE = InnoDB;

-- WORKOUT DAYS
CREATE TABLE
    IF NOT EXISTS fitness_app.workout_days (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT NOT NULL,
        workout_plan_id BIGINT NOT NULL,
        day_name VARCHAR(50) NOT NULL,
        focus_area VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        sync_version BIGINT DEFAULT 1,
        is_deleted TINYINT DEFAULT 0,
        INDEX idx_wd_plan (workout_plan_id),
        INDEX idx_wd_user (user_id,is_deleted,workout_plan_id,id),
        FOREIGN KEY (workout_plan_id) REFERENCES fitness_app.workout_plans (id) ON DELETE CASCADE
    ) ENGINE = InnoDB;

-- EXERCISES (GLOBAL STATIC DATA)
CREATE TABLE
    IF NOT EXISTS fitness_app.exercises (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        muscle_group VARCHAR(50) NOT NULL,
        equipment VARCHAR(50),
        difficulty VARCHAR(30),
        exercise_type VARCHAR(20) NOT NULL DEFAULT 'gym',
        instructions TEXT,
        video_url TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        sync_version BIGINT DEFAULT 1,
        is_deleted TINYINT DEFAULT 0
    ) ENGINE = InnoDB;

-- WORKOUT DAY EXERCISES
CREATE TABLE
    IF NOT EXISTS fitness_app.workout_day_exercises (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        workout_day_id BIGINT NOT NULL,
        exercise_id BIGINT NOT NULL,
        sets_count INT,
        reps_text VARCHAR(20),
        rest_seconds INT,
        exercise_order INT,
        minutes VARCHAR(20),
        sync_version BIGINT DEFAULT 1,
        is_deleted TINYINT DEFAULT 0,
        INDEX idx_wde_day (workout_day_id),
        FOREIGN KEY (workout_day_id) REFERENCES fitness_app.workout_days (id) ON DELETE CASCADE,
        FOREIGN KEY (exercise_id) REFERENCES fitness_app.exercises (id) ON DELETE CASCADE
    ) ENGINE = InnoDB;

-- WEIGHT LOGS
CREATE TABLE
    IF NOT EXISTS fitness_app.weight_logs (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT NOT NULL,
        weight_kg DECIMAL(5, 2) NOT NULL,
        log_date DATE NOT NULL,
        note TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        sync_version BIGINT DEFAULT 1,
        is_deleted TINYINT DEFAULT 0,
        INDEX idx_weight_user (user_id),
        FOREIGN KEY (user_id) REFERENCES fitness_app.users (id) ON DELETE CASCADE
    ) ENGINE = InnoDB;

-- WORKOUT LOGS
CREATE TABLE
    IF NOT EXISTS fitness_app.workout_logs (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT NOT NULL,
        workout_day_id BIGINT NOT NULL,
        completed_date DATE NOT NULL,
        duration_minutes INT,
        note TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        sync_version BIGINT DEFAULT 1,
        is_deleted TINYINT DEFAULT 0,
        INDEX idx_wl_user (user_id),
        FOREIGN KEY (user_id) REFERENCES fitness_app.users (id) ON DELETE CASCADE,
        FOREIGN KEY (workout_day_id) REFERENCES fitness_app.workout_days (id) ON DELETE CASCADE
    ) ENGINE = InnoDB;

-- EXERCISE LOGS
CREATE TABLE
    IF NOT EXISTS fitness_app.exercise_logs (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        workout_log_id BIGINT NOT NULL,
        exercise_id BIGINT NOT NULL,
        set_number INT,
        reps INT,
        weight_kg DECIMAL(6, 2),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        sync_version BIGINT DEFAULT 1,
        is_deleted TINYINT DEFAULT 0,
        FOREIGN KEY (workout_log_id) REFERENCES fitness_app.workout_logs (id) ON DELETE CASCADE
    ) ENGINE = InnoDB;

-- CHAT
CREATE TABLE
    IF NOT EXISTS fitness_app.chat_messages (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT NOT NULL,
        sender VARCHAR(10) NOT NULL,
        message TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        sync_version BIGINT DEFAULT 1,
        is_deleted TINYINT DEFAULT 0,
        INDEX idx_chat_user (user_id),
        FOREIGN KEY (user_id) REFERENCES fitness_app.users (id) ON DELETE CASCADE
    ) ENGINE = InnoDB;

-- SESSION
CREATE TABLE
    IF NOT EXISTS fitness_app.sessions (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT NOT NULL,
        token TEXT NOT NULL,
        browser TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        sync_version BIGINT DEFAULT 1,
        is_deleted TINYINT DEFAULT 0,
        INDEX idx_session_user (user_id),
        FOREIGN KEY (user_id) REFERENCES fitness_app.users (id) ON DELETE CASCADE
    ) ENGINE = InnoDB;

-- VERY IMPORTANT: SYNC QUEUE
CREATE TABLE
    IF NOT EXISTS fitness_app.sync_queue (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        table_name VARCHAR(50),
        record_id BIGINT,
        operation VARCHAR(10), -- INSERT UPDATE DELETE
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        processed TINYINT DEFAULT 0
    ) ENGINE = InnoDB;
