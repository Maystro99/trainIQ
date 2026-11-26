clear the db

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
