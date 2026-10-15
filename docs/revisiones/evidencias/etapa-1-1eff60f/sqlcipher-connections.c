#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "sqlite3.h"

static void required(sqlite3 *db, const char *sql) {
  char *err = NULL;
  int rc = exsqlite3_exec(db, sql, NULL, NULL, &err);
  if (rc != SQLITE_OK) { fprintf(stderr, "unexpected rc=%d: %s\n", rc, err); exit(1); }
  exsqlite3_free(err);
}
static int show(void *unused, int n, char **values, char **names) {
  for (int i=0;i<n;i++) printf("%s=%s\n", names[i], values[i] ? values[i] : "NULL");
  return 0;
}
int main(int argc, char **argv) {
  if (argc != 2) return 2;
  sqlite3 *main_db = NULL, *txn_db = NULL;
  if (exsqlite3_open(argv[1], &main_db) != SQLITE_OK) return 3;
  const char *key_sql = "PRAGMA key = 'synthetic-review-key-no-user-data';";
  required(main_db, key_sql);
  exsqlite3_exec(main_db, "PRAGMA cipher_version;", show, NULL, NULL);
  required(main_db, "PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY); INSERT INTO schema_migrations VALUES(1);");
  if (exsqlite3_open(argv[1], &txn_db) != SQLITE_OK) return 4;
  required(txn_db, "BEGIN;");
  char *err = NULL;
  int rc = exsqlite3_exec(txn_db, "CREATE TABLE ledgers(id TEXT PRIMARY KEY);", NULL, NULL, &err);
  printf("new_connection_without_key: rc=%d, error=%s\n", rc, err ? err : "none");
  exsqlite3_free(err);
  required(txn_db, "ROLLBACK;");
  if (rc != SQLITE_NOTADB) return 5;
  required(txn_db, key_sql);
  required(txn_db, "BEGIN; CREATE TABLE ledgers(id TEXT PRIMARY KEY); COMMIT;");
  printf("new_connection_with_key: CREATE TABLE succeeded\n");
  exsqlite3_exec(main_db, "PRAGMA foreign_keys;", show, NULL, NULL);
  exsqlite3_exec(txn_db, "PRAGMA foreign_keys;", show, NULL, NULL);
  exsqlite3_close(txn_db); exsqlite3_close(main_db);
  return 0;
}
