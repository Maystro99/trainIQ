-- USERS
CREATE TABLE
    IF NOT EXISTS users (
        id INTEGER PRIMARY KEY,
        username TEXT,
        email TEXT,
        password_hash TEXT,
        created_at DATETIME,
        updated_at DATETIME,
        sync_status INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0
    );

-- USER PROFILES
CREATE TABLE
    IF NOT EXISTS user_profiles (
        id INTEGER PRIMARY KEY,
        user_id INTEGER UNIQUE,
        age INTEGER,
        gender TEXT,
        height_cm REAL,
        weight_kg REAL,
        body_fat TEXT,
        target_weight_kg REAL,
        goal TEXT,
        activity_level TEXT,
        training_days_per_week INTEGER,
        place TEXT,
        created_at DATETIME,
        updated_at DATETIME,
        sync_status INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0
    );

-- PLANS
CREATE TABLE
    IF NOT EXISTS plans (
        id INTEGER PRIMARY KEY,
        user_id INTEGER,
        daily_calories INTEGER,
        protein_g REAL,
        carbs_g REAL,
        fats_g REAL,
        plan_status TEXT,
        created_at DATETIME,
        updated_at DATETIME,
        sync_status INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0
    );

-- WORKOUT PLANS
CREATE TABLE
    IF NOT EXISTS workout_plans (
        id INTEGER PRIMARY KEY,
        user_id INTEGER,
        type TEXT,
        goal TEXT,
        days_per_week INTEGER,
        created_at DATETIME,
        updated_at DATETIME,
        sync_status INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0
    );

-- WORKOUT DAYS
CREATE TABLE
    IF NOT EXISTS workout_days (
        id INTEGER PRIMARY KEY,
        user_id INTEGER,
        workout_plan_id INTEGER,
        day_name TEXT,
        focus_area TEXT,
        created_at DATETIME,
        updated_at DATETIME,
        sync_status INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0
    );

-- EXERCISES
CREATE TABLE
    IF NOT EXISTS exercises (
        id INTEGER PRIMARY KEY,
        name TEXT,
        muscle_group TEXT,
        equipment TEXT,
        difficulty TEXT,
        exercise_type TEXT NOT NULL DEFAULT 'gym',
        instructions TEXT,
        video_url TEXT,
        created_at DATETIME,
        updated_at DATETIME,
        sync_status INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0
    );

-- WORKOUT DAY EXERCISES
CREATE TABLE
    IF NOT EXISTS workout_day_exercises (
        id INTEGER PRIMARY KEY,
        workout_day_id INTEGER,
        exercise_id INTEGER,
        sets_count INTEGER,
        reps_text TEXT,
        rest_seconds INTEGER,
        exercise_order INTEGER,
        minutes TEXT,
        sync_status INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0
    );

-- WEIGHT LOGS
CREATE TABLE
    IF NOT EXISTS weight_logs (
        id INTEGER PRIMARY KEY,
        user_id INTEGER,
        weight_kg REAL,
        log_date DATE,
        note TEXT,
        created_at DATETIME,
        updated_at DATETIME,
        sync_status INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0
    );

-- WORKOUT LOGS
CREATE TABLE
    IF NOT EXISTS workout_logs (
        id INTEGER PRIMARY KEY,
        user_id INTEGER,
        workout_day_id INTEGER,
        completed_date DATE,
        duration_minutes INTEGER,
        note TEXT,
        created_at DATETIME,
        updated_at DATETIME,
        sync_status INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0
    );

-- EXERCISE LOGS
CREATE TABLE
    IF NOT EXISTS exercise_logs (
        id INTEGER PRIMARY KEY,
        workout_log_id INTEGER,
        exercise_id INTEGER,
        set_number INTEGER,
        reps INTEGER,
        weight_kg REAL,
        duration_minutes INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME,
        updated_at DATETIME,
        sync_status INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0
    );

-- CHAT MESSAGES
CREATE TABLE
    IF NOT EXISTS chat_messages (
        id INTEGER PRIMARY KEY,
        user_id INTEGER,
        sender TEXT,
        message TEXT,
        created_at DATETIME,
        sync_status INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0
    );

-- SESSION
CREATE TABLE
    IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY,
        user_id INTEGER,
        token TEXT,
        browser TEXT,
        created_at DATETIME,
        updated_at DATETIME,
        sync_status INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0
    );

-- SYNC QUEUE
CREATE TABLE
    IF NOT EXISTS sync_queue (
        id INTEGER PRIMARY KEY,
        table_name TEXT,
        record_id INTEGER,
        operation TEXT,
        created_at DATETIME,
        processed INTEGER DEFAULT 0
    );