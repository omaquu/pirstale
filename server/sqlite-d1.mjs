export function createSqliteD1(database) {
  function prepare(sql, values = []) {
    const statement = database.prepare(sql)
    const positional = /\?[1-9]\d*/.test(sql)
      ? [Object.fromEntries(values.map((value, index) => [`?${index + 1}`, value]))]
      : values

    function run() {
      const { changes } = statement.run(...positional)
      return { results: [], meta: { changes: Number(changes) }, success: true }
    }

    function all() {
      return { results: statement.all(...positional), success: true }
    }

    return {
      bind: (...bindings) => prepare(sql, bindings),
      first: () => statement.get(...positional) ?? null,
      all,
      run,
      execute: statement.columns().length ? all : run,
    }
  }

  return {
    prepare,
    batch(statements) {
      const nested = database.isTransaction
      database.exec(nested ? 'SAVEPOINT workshop_batch' : 'BEGIN IMMEDIATE')
      try {
        const results = statements.map(statement => statement.execute())
        database.exec(nested ? 'RELEASE workshop_batch' : 'COMMIT')
        return results
      } catch (error) {
        if (database.isTransaction) database.exec(nested ? 'ROLLBACK TO workshop_batch; RELEASE workshop_batch' : 'ROLLBACK')
        throw error
      }
    },
  }
}