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
      database.exec('BEGIN IMMEDIATE')
      try {
        const results = statements.map(statement => statement.execute())
        database.exec('COMMIT')
        return results
      } catch (error) {
        database.exec('ROLLBACK')
        throw error
      }
    },
  }
}
