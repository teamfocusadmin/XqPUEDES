import { dispatch } from './mail.js'
import { openStore } from './store.js'
const db = await openStore()
try {
  await dispatch(db)
} finally {
  await db.close()
}
