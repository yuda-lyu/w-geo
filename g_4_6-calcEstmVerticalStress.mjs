import calcEstmVerticalStress from './src/calcEstmVerticalStress.mjs'


let ltdtIn
let ltdtOut

ltdtIn = [
    {
        depth: 1,
        rd: 17.5,
        rsat: 18.5,
    },
    {
        depth: 3,
        rd: 18.0,
        rsat: 19.0,
    },
]
ltdtOut = calcEstmVerticalStress(ltdtIn)
console.log(ltdtOut)
// => [
//   { depth: 1, rd: 17.5, rsat: 18.5, sv: 17.34375, svp: 8.146875 },
//   { depth: 3, rd: 18, rsat: 19, sv: 56.046875, svp: 26.616875 }
// ]

ltdtIn = [
    {
        depth: 1,
        rd: 17.5,
        rsat: 18.5,
    },
    {
        depth: 2,
    },
    {
        depth: 3,
        rd: 18.0,
        rsat: 19.0,
    },
]
ltdtOut = calcEstmVerticalStress(ltdtIn)
console.log(ltdtOut)
// => [
//   { depth: 1, rd: 17.5, rsat: 18.5, sv: 17.34375, svp: 8.146875 },
//   { depth: 2, rd: 17.75, rsat: 18.75, sv: 37.234375, svp: 17.614375 },
//   { depth: 3, rd: 18, rsat: 19, sv: 56.046875, svp: 26.616875 }
// ]

//只給sv或只給svp者, 保留所給之值, 另一值以靜水壓補足, 水位取常時與設計之較淺者(與兩者皆未給時之推估一致)
//補出之有效應力較小, 但液化分析之安全係數不一定較小(有效應力較小時打擊數之修正倍率較大), 須採用特定水位之有效應力者請sv與svp皆給
ltdtIn = [
    {
        depth: 1,
        rd: 17.5,
        rsat: 18.5,
    },
    {
        depth: 2,
        sv: 38,
    },
    {
        depth: 3,
        rd: 18.0,
        rsat: 19.0,
        svp: 40,
    },
]
ltdtOut = calcEstmVerticalStress(ltdtIn, { waterLevelUsual: 2, waterLevelDesign: 1 })
console.log(ltdtOut)
// => [
//   { depth: 1, rd: 17.5, rsat: 18.5, sv: 16.40625, svp: 15.191875000000001 },
//   { depth: 2, sv: 38, rd: 17.75, rsat: 18.75, svp: 28.189999999999998 },
//   { depth: 3, rd: 18, rsat: 19, svp: 40, sv: 59.620000000000005 }
// ]


//node g_4_6-calcEstmVerticalStress.mjs
