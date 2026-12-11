Run the Docker commands from the `backend` folder.

start docker (database, backend and web frontend)

```
docker compose --profile app up -d --build
```

Web: http://localhost:8081, API: http://localhost:9090, Adminer: the `ADMINER_PORT` in `.env`.

To start only MySQL and Adminer (when using `go run .` and `npx expo start`):

```
docker compose up -d
```

stop docker (the data is kept)

```
docker compose --profile app down
```

rebuild the db (**deletes all data**, then creates an empty database)

```
docker compose --profile app down -v
docker compose --profile app up -d --build
```

The backend creates the tables and loads the exercises when it starts. If you use `go run .` instead, replace the second command with `docker compose up -d`, wait for MySQL to be ready, then start the backend.

clear the db (empties the tables, MySQL must be running)

```
set -a && . ./.env && set +a

docker exec -e MYSQL_PWD="$MYSQL_ROOT_PASSWORD" fitness_mysql mysql -uroot fitness_app -e "
SET FOREIGN_KEY_CHECKS=0;
TRUNCATE chat_messages; TRUNCATE exercise_logs; TRUNCATE exercises; TRUNCATE plans;
TRUNCATE sessions; TRUNCATE sync_queue; TRUNCATE user_profiles; TRUNCATE users;
TRUNCATE weight_logs; TRUNCATE workout_day_exercises; TRUNCATE workout_days;
TRUNCATE workout_logs; TRUNCATE workout_plans;
SET FOREIGN_KEY_CHECKS=1;"
FOREIGN_KEY_CHECKS=0
```
