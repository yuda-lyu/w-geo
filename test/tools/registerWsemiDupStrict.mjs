import { register } from 'node:module'


//用法: node --import ./test/tools/registerWsemiDupStrict.mjs <腳本>
register('./hookWsemiDupStrict.mjs', import.meta.url)
