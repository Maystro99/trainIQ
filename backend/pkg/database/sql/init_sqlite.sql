-- USERS
CREATE TABLE
    users (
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
    user_profiles (
        id INTEGER PRIMARY KEY,
        user_id INTEGER UNIQUE,
        age INTEGER,
        gender TEXT,
        height_cm REAL,
        weight_kg REAL,
        target_weight_kg REAL,
        goal TEXT,
        activity_level TEXT,
        training_days_per_week INTEGER,
        experience_level TEXT,
        created_at DATETIME,
        updated_at DATETIME,
        sync_status INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0
    );

-- WORKOUT PLANS
CREATE TABLE
    workout_plans (
        id INTEGER PRIMARY KEY,
        user_id INTEGER,
        title TEXT,
        goal TEXT,
        days_per_week INTEGER,
        level TEXT,
        created_at DATETIME,
        updated_at DATETIME,
        sync_status INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0
    );

-- WORKOUT DAYS
CREATE TABLE
    workout_days (
        id INTEGER PRIMARY KEY,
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
    exercises (
        id INTEGER PRIMARY KEY,
        name TEXT,
        muscle_group TEXT,
        equipment TEXT,
        difficulty TEXT,
        instructions TEXT,
        video_url TEXT,
        created_at DATETIME,
        updated_at DATETIME
    );

-- WEIGHT LOGS
CREATE TABLE
    weight_logs (
        id INTEGER PRIMARY KEY,
        user_id INTEGER,
        weight_kg REAL,
        log_date DATE,
        note TEXT,
        created_at DATETIME,
        updated_at DATETIME,
        sync_status INTEGER DEFAULT 1
    );

-- WORKOUT LOGS
CREATE TABLE
    workout_logs (
        id INTEGER PRIMARY KEY,
        user_id INTEGER,
        workout_day_id INTEGER,
        completed_date DATE,
        duration_minutes INTEGER,
        note TEXT,
        created_at DATETIME,
        updated_at DATETIME,
        sync_status INTEGER DEFAULT 1
    );

-- CHAT
CREATE TABLE
    chat_messages (
        id INTEGER PRIMARY KEY,
        user_id INTEGER,
        sender TEXT,
        message TEXT,
        created_at DATETIME,
        sync_status INTEGER DEFAULT 1
    );

-- MOBILE SYNC QUEUE
CREATE TABLE
    sync_queue (
        id INTEGER PRIMARY KEY,
        table_name TEXT,
        record_id INTEGER,
        operation TEXT,
        created_at DATETIME
    );